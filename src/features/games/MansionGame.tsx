import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TouchGrips } from './TouchGrips';
import { GamePad } from './GamePad';
import { pixelRatio, useFitScreen } from './fitScreen';
import {
  DOC_TOTAL, MAX_HP, MAX_WAX, SAVE_KEY, ZONE_NAME, attack, choose, clockText, closeDoc, dialogNode, dialogOptions, dialogText, drinkTea,
  fromSave, isDark, newGame, respawn, step, takeEvents, throwWater, toSave, use as interact, ECLIPSE,
  type Game, type Input, type Mode, type Save, type Zone,
} from './mansion';
import { DOCS, DOC_ORDER, ENDINGS, ITEMS, MISSIONS, NPCS, missionDone, type DocId, type ItemId, type Speaker } from './mansionStory';
import { MINI_H, MINI_W, T, drawGame, drawMinimap, drawPrompt, flashLightning } from './mansionArt';
import { iconUrl } from './mansionSprites';
import { mansionAudio, setMansionAmbient, sfx, startMansionAmbient, stopMansionAudio } from './mansionSound';
import './mansion.css';

const RECORD_KEY = 'escritorio-personal-juegos:mansion-record';
export function readMansionRecord(): { escapes: number; best: number | null } {
  try { const r = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null'); return { escapes: Number(r?.escapes) || 0, best: Number(r?.best) || null }; } catch { return { escapes: 0, best: null }; }
}
function saveRecord(time: number) {
  const r = readMansionRecord();
  try { localStorage.setItem(RECORD_KEY, JSON.stringify({ escapes: r.escapes + 1, best: r.best === null ? Math.round(time) : Math.min(r.best, Math.round(time)) })); } catch { /* sin almacenamiento */ }
}
function readSave(): Save | null { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'); return s?.v === 1 ? s : null; } catch { return null; } }
function writeSave(g: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(toSave(g))); } catch { /* sin almacenamiento */ } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* nada */ } }
export const formatMansionTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

type Status = 'ready' | 'playing' | 'paused';
interface Hud {
  hp: number; wax: number; clock: string; late: boolean; phase: Game['phase']; dialog: string | null; reading: DocId | null; msg: string | null;
  inv: [ItemId, number][]; docs: DocId[]; mission: number; objectives: boolean[]; dark: boolean; zone: Zone; ending: Game['ending']; time: number; deaths: number; candle: boolean;
  who: Speaker | null; text: string; options: string[]; mode: Mode; closed: boolean; started: boolean; room: string; boss: number | null;
}
function hudOf(g: Game): Hud {
  const v = { flags: g.flags, inv: g.inv, docs: g.docs };
  const mi = MISSIONS.findIndex(m => !missionDone(v, m));
  return {
    hp: Math.ceil(g.p.hp), wax: Math.ceil(g.p.wax), clock: g.mode === 'normal' && !g.flags.has('portal_cerrado') ? clockText(g.clock) : '', late: g.clock > ECLIPSE - 40,
    phase: g.phase, dialog: g.dialog, reading: g.reading, msg: g.msg?.text ?? null,
    inv: (Object.entries(g.inv) as [ItemId, number][]).filter(([, n]) => n > 0), docs: DOC_ORDER.filter(d => g.docs.has(d)),
    mission: mi < 0 ? MISSIONS.length : mi, objectives: mi < 0 ? [] : MISSIONS[mi].objectives.map(o => o.done(v)),
    dark: isDark(g), zone: g.zone, ending: g.ending, time: Math.floor(g.time), deaths: g.deaths, candle: !!g.inv.vela && !!g.inv.fosforos,
    who: dialogNode(g)?.who ?? null, text: g.dialog ? dialogText(g) : '', options: g.dialog ? dialogOptions(g).map(o => o.label) : [],
    mode: g.mode, closed: g.flags.has('portal_cerrado'), started: g.flags.has('m1_ok'), room: g.roomName[g.room] ?? '',
    boss: (() => { const b = g.enemies.find(e => e.kind === 'boss' && e.alive && !e.dead); return b ? Math.max(0, b.hp / b.max) : null; })(),
  };
}
const hudKey = (h: Hud) => JSON.stringify(h);

const ITEM_ORDER: ItemId[] = ['vela', 'fosforos', 'crucifijo', 'agua', 'te', 'cabo', 'llave_hierro', 'llave_plata', 'llave_invernadero', 'llave_dorada', 'llave_sotano', 'pendulo', 'muneca', 'relicario', 'codice', 'lagrima'];

export function Mansion() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), miniRef = useRef<HTMLCanvasElement>(null);
  const lowRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const liveRef = useRef(false); // hay una partida empezada (no el fondo del menú)
  const input = useRef<Input>({ up: false, down: false, left: false, right: false });
  const [status, setStatus] = useState<Status>('ready');
  const [hud, setHud] = useState<Hud | null>(null);
  const [mode, setMode] = useState<Mode>('normal');
  const [hasSave, setHasSave] = useState(() => !!readSave());
  const [record, setRecord] = useState(readMansionRecord);
  const [sel, setSel] = useState(0); // la opción marcada del diálogo
  const selRef = useRef(0); useEffect(() => { selRef.current = sel; }, [sel]);
  const [picked, setPicked] = useState<ItemId | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number } | null>(null);
  const statusRef = useRef(status); useEffect(() => { statusRef.current = status; }, [status]);
  const hudRef = useRef(hud); useEffect(() => { hudRef.current = hud; }, [hud]);

  const paint = useCallback((dt = 0) => {
    const stage = stageRef.current, canvas = canvasRef.current, g = gameRef.current;
    if (!stage || !canvas || !g) return;
    const dpr = pixelRatio(3), cw = Math.max(1, Math.round(stage.clientWidth * dpr)), ch = Math.max(1, Math.round(stage.clientHeight * dpr));
    const k = Math.max(1, Math.round(ch / (13.5 * T)));
    const W = Math.ceil(cw / k), H = Math.ceil(ch / k);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    if (!lowRef.current) lowRef.current = document.createElement('canvas');
    const low = lowRef.current;
    if (low.width !== W || low.height !== H) { low.width = W; low.height = H; }
    const lc = low.getContext('2d'), ctx = canvas.getContext('2d');
    if (!lc || !ctx) return;
    const cam = drawGame(lc, g, W, H, dt);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, W * k, H * k);
    drawPrompt(ctx, g, cam, k, dpr, W);
    const mini = miniRef.current?.getContext('2d');
    if (mini) drawMinimap(mini, g);
  }, []);

  const sync = useCallback(() => { const g = gameRef.current; if (!g) return; const next = hudOf(g); setHud(prev => prev && hudKey(prev) === hudKey(next) ? prev : next); }, []);

  const begin = useCallback((how: 'new' | 'continue') => {
    mansionAudio(); startMansionAmbient();
    const save = how === 'continue' ? readSave() : null;
    if (how === 'new') clearSave();
    const g = save ? fromSave(save) : newGame(mode);
    gameRef.current = g; liveRef.current = true;
    if (how === 'new') { g.reading = 'carta'; g.phase = 'doc'; writeSave(g); }
    input.current = { up: false, down: false, left: false, right: false };
    setHasSave(true); setSel(0);
    setBanner({ text: ZONE_NAME[g.zone], key: Date.now() });
    sync(); setStatus('playing'); paint();
  }, [mode, paint, sync]);

  // Pantalla de inicio: la entrada de la mansión de fondo.
  useEffect(() => {
    if (!gameRef.current) { const g = newGame(); gameRef.current = g; }
    paint();
    const stage = stageRef.current; if (!stage) return;
    const ob = new ResizeObserver(() => paint()); ob.observe(stage);
    return () => ob.disconnect();
  }, [paint]);

  // El ciclo del juego.
  useEffect(() => {
    if (status !== 'playing') { setMansionAmbient({ on: false, dark: false, cellar: false }); return; }
    let frame = 0, last = performance.now(), saveT = 0, heart = 0, thunderT = 8 + Math.random() * 20;
    const tick = (nowT: number) => {
      const g = gameRef.current; if (!g) return;
      const dt = Math.min(0.05, Math.max(0, (nowT - last) / 1000)); last = nowT;
      step(g, input.current, dt);
      for (const e of takeEvents(g)) {
        switch (e.type) {
          case 'step': sfx('step'); break;
          case 'pickup': sfx(ITEMS[e.item].key ? 'key' : 'pickup'); break;
          case 'doc': sfx('doc'); break;
          case 'gate': sfx('gate'); break;
          case 'locked': sfx('locked'); break;
          case 'hurt': sfx('hurt'); break;
          case 'swing': sfx('swing'); break;
          case 'hit': sfx('hit'); break;
          case 'kill': sfx(e.kind === 'ghost' || e.kind === 'shade' || e.kind === 'cornelio' ? 'killGhost' : 'killDemon'); break;
          case 'throw': sfx('throw'); break;
          case 'splash': sfx('splash'); break;
          case 'flicker': sfx('flicker'); break;
          case 'blackout': sfx('blackout'); flashLightning(); break;
          case 'lights': sfx('lights'); break;
          case 'talk': sfx('talk'); setSel(0); break;
          case 'boss': sfx('boss'); break;
          case 'fire': sfx('fire'); break;
          case 'closed': sfx('closed'); flashLightning(); break;
          case 'zone': setBanner({ text: ZONE_NAME[e.zone], key: nowT }); break;
          case 'dead': sfx('dead'); break;
          case 'won': sfx('won'); saveRecord(g.time); clearSave(); liveRef.current = false; setHasSave(false); setRecord(readMansionRecord()); break;
          case 'lost': sfx('lost'); if (g.ending === 'eclipse') { clearSave(); liveRef.current = false; setHasSave(false); } break;
          case 'tea': sfx('tea'); break;
          case 'wax': sfx('wax'); break;
          case 'sense': sfx(e.kind === 'ghost' ? 'ghost' : e.kind === 'imp' ? 'imp' : e.kind === 'hound' ? 'hound' : 'cornelio'); break;
          case 'chime': sfx('chime'); break;
          case 'mission': sfx('mission'); break;
          case 'save': writeSave(g); break;
        }
      }
      // Truenos de la tormenta de afuera (no en el sótano).
      thunderT -= dt;
      if (thunderT <= 0) { thunderT = 15 + Math.random() * 30; if (g.zone !== 'S' && g.phase === 'play') { flashLightning(); sfx('thunder'); } }
      // El corazón cuando queda poca vida.
      heart -= dt; if (g.p.hp < 30 && g.phase === 'play' && heart <= 0) { sfx('heart'); heart = 0.9; }
      saveT += dt; if (saveT > 15 && g.phase === 'play') { saveT = 0; writeSave(g); }
      setMansionAmbient({ on: g.phase !== 'won' && g.phase !== 'lost', dark: isDark(g) && g.zone !== 'S', cellar: g.zone === 'S' && !g.flags.has('portal_cerrado') });
      paint(dt); sync();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) setStatus('paused'); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); };
  }, [status, paint, sync]);
  // Al salir se guarda (solo si hay una partida empezada: el fondo del menú no cuenta).
  useEffect(() => () => { stopMansionAudio(); const g = gameRef.current; if (g && liveRef.current && g.phase !== 'won') writeSave(g); }, []);

  const pickOption = useCallback((i: number) => { const g = gameRef.current; if (!g) return; choose(g, i); setSel(0); sync(); }, [sync]);
  const readDoc = useCallback((d: DocId) => { const g = gameRef.current; if (!g || (g.phase !== 'play' && g.phase !== 'doc')) return; g.reading = d; g.phase = 'doc'; sfx('doc'); sync(); }, [sync]);
  const shutDoc = useCallback(() => { const g = gameRef.current; if (!g) return; closeDoc(g); sync(); }, [sync]);
  const act = useCallback((what: 'use' | 'attack' | 'water' | 'tea') => {
    const g = gameRef.current; if (!g || statusRef.current !== 'playing') return;
    if (what === 'use') interact(g); else if (what === 'attack') attack(g); else if (what === 'water') throwWater(g); else drinkTea(g);
  }, []);

  // Teclado.
  useEffect(() => {
    const keys: Record<string, keyof Input> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const down = (ev: KeyboardEvent) => {
      const s = statusRef.current, g = gameRef.current;
      if (!g) return;
      if ((ev.key === 'p' || ev.key === 'P' || ev.key === 'Escape') && (s === 'playing' || s === 'paused')) {
        if (ev.key === 'Escape' && g.phase === 'doc') { closeDoc(g); sync(); return; }
        setStatus(s === 'playing' ? 'paused' : 'playing'); return;
      }
      if (s !== 'playing') return;
      const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (g.phase === 'doc') { if (k === ' ' || k === 'e' || k === 'Enter') { ev.preventDefault(); closeDoc(g); sync(); } return; }
      if (g.phase === 'dialog') {
        const n = dialogOptions(g).length;
        if (k === 'ArrowUp' || k === 'w') { ev.preventDefault(); setSel(v => (v - 1 + n) % n); }
        else if (k === 'ArrowDown' || k === 's') { ev.preventDefault(); setSel(v => (v + 1) % n); }
        else if (k === ' ' || k === 'e' || k === 'Enter') { ev.preventDefault(); if (!ev.repeat) pickOption(Math.min(selRef.current, n - 1)); }
        else if (/^[1-9]$/.test(k) && Number(k) <= n) pickOption(Number(k) - 1);
        return;
      }
      if (g.phase !== 'play') return;
      if (keys[ev.key]) { ev.preventDefault(); input.current[keys[ev.key]] = true; return; }
      if (ev.repeat) return;
      if (k === ' ') { ev.preventDefault(); attack(g); }
      else if (k === 'e' || k === 'Enter') { ev.preventDefault(); interact(g); }
      else if (k === 'q') throwWater(g);
      else if (k === 't') drinkTea(g);
    };
    const up = (ev: KeyboardEvent) => { const key = keys[ev.key]; if (key) input.current[key] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [pickOption, sync]);

  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __mn: () => Game | null }).__mn = () => gameRef.current; }, []);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2600); return () => clearTimeout(t); }, [banner]);

  const hold = (key: keyof Input) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); input.current[key] = true; },
    onPointerUp: () => { input.current[key] = false; }, onPointerLeave: () => { input.current[key] = false; }, onPointerCancel: () => { input.current[key] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const tap = (what: 'use' | 'attack' | 'water') => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); act(what); }, onContextMenu: (e: React.MouseEvent) => e.preventDefault() });

  const who = hud?.who ? (hud.who === 'caja' ? { name: 'Caja fuerte', role: 'Estudio del señor' } : hud.who === 'portal' ? { name: 'La puerta roja', role: 'Sótano' } : NPCS[hud.who]) : null;
  const mission = hud && hud.mission < MISSIONS.length ? MISSIONS[hud.mission] : null;
  const inv = hud ? ITEM_ORDER.filter(i => hud.inv.some(([id]) => id === i)).map(i => [i, hud.inv.find(([id]) => id === i)![1]] as [ItemId, number]) : [];
  const playing = status === 'playing' && hud;

  return <section className="runner mansion" style={fit} aria-label="Mansión Umbral">
    <TouchGrips actionLabel="Cruz" extra={<><button type="button" className="kf-cast mn-cast" aria-label="Usar o hablar" {...tap('use')}>E</button><button type="button" className="kf-cast mn-cast" aria-label="Tirar agua bendita" {...tap('water')}>💧</button></>} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Mansión Umbral</h1>
      {playing && <div className="runner-scores">
        {hud.clock && <span className={hud.late ? 'mn-late' : ''}>🕰 <strong data-testid="mn-clock">{hud.clock}</strong></span>}
        <span>📜 <strong data-testid="mn-story">{hud.docs.length}/{DOC_TOTAL}</strong></span>
        <span>Misión <strong data-testid="mn-mission">{Math.min(hud.mission + 1, MISSIONS.length)}/{MISSIONS.length}</strong></span>
      </div>}
      {(status === 'playing' || status === 'paused') && <button type="button" onClick={() => setStatus(s => s === 'playing' ? 'paused' : 'playing')}>{status === 'playing' ? 'Pausa' : 'Seguir'}</button>}
    </div>
    <div className="mn-body">
      <div className="runner-stage mn-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label="La mansión" data-testid="mn-canvas" />
        {playing && <div className="mn-room" data-testid="mn-room">{hud.room}</div>}
        {playing && hud.boss !== null && <div className="mn-boss" role="status"><span>Malaquías, heraldo de Azaroth</span><i><b style={{ width: `${hud.boss * 100}%` }} /></i></div>}
        {playing && banner && <div key={banner.key} className="mn-banner" role="status">{banner.text}</div>}
        {playing && hud.dark && hud.phase === 'play' && <div className="mn-dark" role="status">{hud.zone === 'S' ? '🕯 El sótano no tiene luz' : '⚡ Se cortó la luz'}{!hud.candle && ' · ¡No tenés con qué alumbrar!'}</div>}
        {playing && hud.msg && hud.phase === 'play' && <div className="mn-msg" role="status" data-testid="mn-msg">{hud.msg}</div>}
        {playing && hud.phase === 'dialog' && who && <div className="mn-dialog" role="dialog" aria-label={who.name} data-testid="mn-dialog">
          <div className="mn-dialog-who"><strong>{who.name}</strong><small>{who.role}</small></div>
          <p className="mn-dialog-text">{hud.text}</p>
          <ol className="mn-dialog-options">
            {hud.options.map((label, i) => <li key={i}><button type="button" className={i === sel ? 'mn-sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => pickOption(i)}><b>{i + 1}</b>{label}</button></li>)}
          </ol>
        </div>}
        {playing && hud.phase === 'doc' && hud.reading && <div className="mn-doc-wrap" role="dialog" aria-label={DOCS[hud.reading].title} data-testid="mn-doc" onClick={shutDoc}>
          <article className="mn-doc" onClick={e => e.stopPropagation()}>
            <h2>{DOCS[hud.reading].title}</h2>
            {DOCS[hud.reading].text.split('\n').map((l, i) => <p key={i}>{l || ' '}</p>)}
            <button type="button" onClick={shutDoc} autoFocus>Cerrar <kbd>E</kbd></button>
          </article>
        </div>}
        {playing && hud.phase === 'dead' && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          <div><h2 id="mn-title" className="mn-red">Te desmayaste…</h2><p>Algo te arrastró de vuelta a un lugar seguro.{hud.mode === 'normal' && !hud.closed ? ' Pero el reloj siguió andando.' : ''}</p>
            <button type="button" autoFocus onClick={() => { const game = gameRef.current; if (game) { respawn(game); sync(); } }}>Despertar</button></div>
        </div>}
        {playing && (hud.phase === 'won' || hud.phase === 'lost') && hud.ending && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          <div>
            <h2 id="mn-title" className={hud.phase === 'won' ? 'mn-gold' : 'mn-red'}>{hud.phase === 'won' ? '¡Escapaste de la mansión!' : hud.ending === 'eclipse' ? 'Las 3:33' : 'La Orden te reclamó'}</h2>
            {ENDINGS[hud.ending].split('\n').map((l, i) => l ? <p key={i}>{l}</p> : null)}
            {hud.phase === 'won' && <ul className="mn-stats"><li>Tiempo <strong>{formatMansionTime(hud.time)}</strong></li><li>Historia descifrada <strong>{hud.docs.length}/{DOC_TOTAL}</strong></li><li>Desmayos <strong>{hud.deaths}</strong></li></ul>}
            <div className="mn-actions">
              {hud.phase === 'lost' && hud.ending === 'forward' && <button type="button" autoFocus onClick={() => begin('continue')}>Volver al último lugar seguro</button>}
              <button type="button" className={hud.phase === 'lost' && hud.ending === 'forward' ? 'mn-secondary' : ''} autoFocus={!(hud.phase === 'lost' && hud.ending === 'forward')} onClick={() => setStatus('ready')}>{hud.phase === 'won' ? 'Volver a jugar' : 'Empezar de nuevo'}</button>
            </div>
          </div>
        </div>}
        {status !== 'playing' && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          {status === 'ready' && <div className="mn-start">
            <h2 id="mn-title" className="mn-logo">Mansión Umbral</h2>
            <p className="mn-intro">Te llegó una carta fechada en 1891: «Venga esta noche, antes de las 3:33». Apenas entraste a la mansión Valdemar, la puerta se cerró sola. Para salir vas a tener que descubrir qué pasó acá.</p>
            <p className="runner-keys"><kbd>WASD</kbd>/flechas caminar · <kbd>E</kbd> hablar y usar · <kbd>Espacio</kbd> crucifijo · <kbd>Q</kbd> agua bendita · <kbd>T</kbd> té · <kbd>Esc</kbd> pausa</p>
            <div className="mn-modes" role="group" aria-label="Modo">
              <button type="button" aria-pressed={mode === 'normal'} className={mode === 'normal' ? 'mn-on' : ''} onClick={() => setMode('normal')}><b>🕰 Normal</b><small>A las 3:33 llega el eclipse (unos 90 minutos de juego)</small></button>
              <button type="button" aria-pressed={mode === 'tranquilo'} className={mode === 'tranquilo' ? 'mn-on' : ''} onClick={() => setMode('tranquilo')}><b>🕯 Tranquilo</b><small>Sin reloj: explorá a tu ritmo</small></button>
            </div>
            <div className="mn-actions">
              {hasSave && <button type="button" autoFocus onClick={() => begin('continue')}>Continuar partida</button>}
              <button type="button" className={hasSave ? 'mn-secondary' : ''} autoFocus={!hasSave} onClick={() => begin('new')}>Nueva partida</button>
            </div>
            {record.escapes > 0 && <p className="mn-record">🏆 Escapaste {record.escapes} {record.escapes === 1 ? 'vez' : 'veces'}{record.best ? ` · mejor tiempo ${formatMansionTime(record.best)}` : ''}</p>}
          </div>}
          {status === 'paused' && <div><h2 id="mn-title">Pausa</h2><p>La partida se guarda sola.</p><div className="mn-actions"><button type="button" autoFocus onClick={() => setStatus('playing')}>Seguir</button><Link className="mn-link" to="/juegos">Salir</Link></div></div>}
        </div>}
      </div>
      <aside className="mn-panel" aria-label="Lo que llevás">
        <div className="mn-bars">
          <div className="mn-bar mn-bar--hp" aria-label={`Vida ${hud?.hp ?? MAX_HP}`}><span>❤ Vida</span><i style={{ width: `${(hud?.hp ?? MAX_HP) / MAX_HP * 100}%` }} /><b data-testid="mn-hp">{hud?.hp ?? MAX_HP}</b></div>
          <div className="mn-bar mn-bar--wax" aria-label={`Cera ${hud?.wax ?? MAX_WAX}`}><span>🕯 Cera</span><i style={{ width: `${(hud?.wax ?? MAX_WAX) / MAX_WAX * 100}%` }} /><b>{hud?.candle ? hud.wax : '—'}</b></div>
        </div>
        <section className="mn-box">
          <h3>Misión {Math.min((hud?.mission ?? 0) + 1, MISSIONS.length)}/{MISSIONS.length}</h3>
          {mission ? <>
            <p className="mn-mission-title" data-testid="mn-mission-title">{mission.title}</p>
            <p className="mn-where">📍 {mission.where}</p>
            <ul className="mn-objectives">{mission.objectives.map((o, i) => <li key={i} className={hud?.objectives[i] ? 'mn-done' : ''}>{hud?.objectives[i] ? '✓' : '○'} {o.label}</li>)}</ul>
          </> : <p className="mn-mission-title">{hud ? '¡Saliste de la mansión!' : 'Empezá una partida.'}</p>}
        </section>
        <section className="mn-box">
          <h3>Inventario</h3>
          {inv.length === 0 ? <p className="mn-empty">Todavía no tenés nada.</p> : <ul className="mn-inv" data-testid="mn-inv">
            {inv.map(([id, n]) => <li key={id}><button type="button" className={picked === id ? 'mn-sel' : ''} title={ITEMS[id].name} aria-label={`${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`} onClick={() => setPicked(p => p === id ? null : id)}>
              <img src={iconUrl(id)} alt="" width={48} height={48} draggable={false} />{n > 1 && <b>{n}</b>}
            </button></li>)}
          </ul>}
          {picked && hud?.inv.some(([id]) => id === picked) && <div className="mn-item-desc"><strong>{ITEMS[picked].name}</strong><p>{ITEMS[picked].desc}</p>{picked === 'te' && <button type="button" onClick={() => act('tea')}>Tomar el té</button>}</div>}
        </section>
        <section className="mn-box">
          <h3>Diario · historia {hud?.docs.length ?? 0}/{DOC_TOTAL}</h3>
          <ul className="mn-docs">{DOC_ORDER.map(d => hud?.docs.includes(d) ? <li key={d}><button type="button" onClick={() => readDoc(d)}>📜 {DOCS[d].title}</button></li> : <li key={d} className="mn-missing">· · ·</li>)}</ul>
        </section>
        <section className="mn-box mn-mapbox">
          <h3>Mapa</h3>
          <canvas ref={miniRef} width={MINI_W} height={MINI_H} className="mn-mini" aria-label="Mapa de los cuartos que recorriste" />
          {hud?.started && <p className="mn-legend"><i className="mn-dot" /> puerta cerrada</p>}
        </section>
      </aside>
    </div>
    <GamePad action={{ hold: tap('attack'), label: 'Cruz', aria: 'Crucifijo' }} actionLabel="✝"
      extra={<div className="mn-pad-extra"><button type="button" className="kf-cast mn-cast" aria-label="Usar o hablar" {...tap('use')}>E</button><button type="button" className="kf-cast mn-cast" aria-label="Tirar agua bendita" {...tap('water')}>💧</button></div>}
      dirs={{ up: { hold: hold('up'), aria: 'Arriba' }, down: { hold: hold('down'), aria: 'Abajo' }, left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' } }} />
  </section>;
}
