// Land of Fighters: la pantalla del Entrenamiento. Un solo luchador en el octágono, las cajas que caen, el puntaje, los tres
// rounds con su conteo y el resultado. La lógica está en landFightersTraining.ts.
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { GamePad } from './GamePad';
import { TouchGrips } from './TouchGrips';
import { pixelRatio } from './fitScreen';
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { Controls, ownerOf } from './LandFightersFight';
import { CHARACTERS, POWERS, POWER_WAIT, characterOf, isKick, kindOf, manSized, noFighterInput, type CharacterId, type FighterInput } from './landFighters';
import { COUNT_AT, DAMAGE, ROUNDS } from './landFightersMatch';
import { FACES } from './landFightersPics';
import { POWER_TEXT, powerText } from './landFightersPowers';
import { mimicOf } from './landFightersStrikes';
import { getUp, knockOut, newTraining, setFoe, setTimed, stepTraining, takeTraining, trainingDone, type Training, type TrainingEvent } from './landFightersTraining';
import type { FighterView } from './landFightersView';
import { hushLof, keepLofPower, lofCountReady, playLofBell, playLofCount, playLofFall, playLofHit, playLofPain, playLofPower, playLofServo, playLofSplash, playLofStep, playLofSwing, playLofVoice, playWinFanfare, preloadLofSounds, preloadLofVoices, setLofLoop } from './sounds';

type Act = keyof FighterInput;
const STEP = 1 / 120, MUSIC = 0.45, CROWD = 0.3, SLOW = 0.22, STEPS = { robot: 1, cyborg: 0.45, human: 0, creature: 0 } as const;
interface Hud { score: number; clock: number | null; // (null: sin límite de tiempo)
  round: number; charge: number; buff: boolean }
interface Banner { id: number; text: string; sub?: string; kind: 'round' | 'count' | 'go' | 'end' }
const hudOf = (t: Training): Hud => ({ score: t.score, clock: t.timed ? Math.ceil(t.clock) : null, round: t.round, charge: Math.floor((1 - t.f.charge / POWER_WAIT) * 25) / 25, buff: t.f.buff > 0 });
const boxes = (n: number) => `${n} ${n === 1 ? 'caja' : 'cajas'}`;

// Arriba está el menú que tenía la sección Test: jugador, cámara lenta, música, público, noquearse y levantarse ; más la caída de cajas, el límite de tiempo y un rival que se queda quieto.
// `best`: el récord antes de empezar. `onScore`: avisa los puntos al terminar.
export function LandFightersTraining({ id, best, onScore, onExit, onPick, onAgain, onPlayer }: { id: CharacterId; best: number; onScore: (score: number) => void; onExit: () => void; onPick: () => void; onAgain: () => void; onPlayer: (id: CharacterId) => void }) {
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), [training] = useState(() => newTraining(id));
  const change = useRef<(next: CharacterId) => void>(() => {}), changeRival = useRef<(next: CharacterId | null) => void>(() => {});
  const input = useRef<FighterInput>(noFighterInput()), tapped = useRef(new Set<Act>()); // (un toque muy corto también cuenta)
  const [state, setState] = useState<'loading' | 'playing' | 'paused' | 'done' | 'error'>('loading'), [hud, setHud] = useState<Hud>(() => hudOf(training)), [banner, setBanner] = useState<Banner | null>(null);
  const [music, setMusic] = useState(true), [crowd, setCrowd] = useState(true), [slow, setSlow] = useState(false), [rain, setRain] = useState(true), [timed, setTimedOn] = useState(true), [rival, setRival] = useState<CharacterId | ''>(''), [record] = useState(best);
  const live = useRef({ state, onScore, music, crowd, slow }); useEffect(() => { live.current = { state, onScore, music, crowd, slow }; });
  const floor = useRef<{ ko: () => void; up: () => void; rain: (on: boolean) => void; timed: (on: boolean) => void } | null>(null);
  const [touch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  useJoystick(state === 'error' || state === 'done' ? 'menu' : state === 'loading' ? 'playing' : state, JOY.fighters);

  const press = useCallback((a: Act, on: boolean) => { if (on && live.current.state !== 'playing') return; input.current[a] = on; if (on) tapped.current.add(a); }, []);
  const rest = useCallback(() => { input.current = noFighterInput(); tapped.current.clear(); }, []);
  const togglePause = useCallback(() => { rest(); setState(s => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s)); }, [rest]);

  useEffect(() => {
    let id = training.f.id;
    preloadLofSounds(); preloadLofVoices([id]); let frame = 0, gone = false, clean = () => {};
    void import('./landFightersView').then(async ({ createFighterView, loadPuppet }) => {
      const el = stageRef.current, canvas = canvasRef.current; if (gone || !el || !canvas) return;
      const [v]: [FighterView, void] = await Promise.all([
        createFighterView(canvas, id, id),
        import('./landFightersCrates').then(m => m.prepareCrate()),
      ]); if (gone) return;
      const size = () => v.resize(el.clientWidth, el.clientHeight, Math.min(pixelRatio(touch ? 1.5 : 2), 2200 / Math.max(1, el.clientWidth)));
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      let last = performance.now(), time = 0, left = 0, shown = '', bannerId = 0, ended = false; const t = training;
      let kind = kindOf(id), request = 0;
      const copy = async (me: CharacterId, foe: CharacterId | null) => { if (me === 'diabliator') v.setMimic(0, await loadPuppet(mimicOf({ id: foe ?? 'diabliator', mask: null }))); }; // (en quién se convierte; sin rival, en Red Destroyer)
      await copy(id, null); if (gone) { ro.disconnect(); return; }
      change.current = async next => {
        const ticket = ++request;
        if (next === id) return;
        preloadLofVoices([next]);
        try {
          const model = await loadPuppet(next); await copy(next, t.foe?.id ?? null);
          if (gone || ticket !== request || t.phase === 'over') return;
          t.f.mask = null;
          id = next;
          kind = kindOf(next);
          t.f.id = t.ghost.id = next;
          v.setPlayer(next, model);
          onPlayer(next);
        } catch {
          if (!gone && ticket === request) setState('error');
        }
      };
      let asked = 0; changeRival.current = async next => { // el rival quieto: aparece cuando su dibujo ya está cargado
        const ticket = ++asked; setRival(next ?? ''); if (!next) { setFoe(t, null); v.setRival(null); await copy(id, null); return; }
        try { const model = await loadPuppet(next); await copy(id, next); if (gone || ticket !== asked) return; setFoe(t, next); v.setRival(model); } catch { if (!gone && ticket === asked) setState('error'); }
      };
      const sound = () => { const on = !document.hidden && !ended, l = live.current; setLofLoop('musica', on && l.music ? MUSIC * (l.state === 'paused' ? 0.4 : 1) : 0); setLofLoop('publico', on && l.crowd ? CROWD : 0); }; sound(); const timer = window.setInterval(sound, 250);
      const say = (text: string, k: Banner['kind'], sub?: string) => setBanner({ id: ++bannerId, text, kind: k, sub });
      const servo = () => { if (kind === 'robot' || kind === 'cyborg') playLofServo(kind === 'cyborg'); };
      const show = (e: TrainingEvent) => {
        if (e.type === 'round') { v.clean(); say(`ROUND ${e.round}`, 'round', e.round === 1 ? '¡Rompé todas las cajas que puedas!' : e.round === ROUNDS ? 'Último round' : undefined); }
        else if (e.type === 'count') { say(String(e.n), 'count'); if (e.n === 3) playLofCount(); }
        else if (e.type === 'fight') { say('FIGHT!', 'go'); window.setTimeout(() => { if (!gone) setBanner(b => (b?.kind === 'go' ? null : b)); }, 950); }
        else if (e.type === 'start') playLofBell(1, 1.7); // (la campana, cuando termina de decir FIGHT)
        else if (e.type === 'warning') playLofBell(1);
        else if (e.type === 'bell') { playLofBell(3); say(t.phase === 'over' ? '¡TIEMPO!' : `FIN DEL ROUND ${t.round}`, 'end', `Rompiste ${boxes(t.rounds[t.round - 1])}`); }
        else if (e.type === 'talk') playLofVoice(id, 0, 0);
        else if (e.type === 'crate') { v.power({ type: 'boom', kind: 'missile', x: e.x, y: e.y, size: 0.72 }, 1); v.point(e.x, e.y); playLofPower('boom-missile', 0); } // la explosión del juego
        else if (e.type === 'block') { playLofHit(false, 0.6, true); v.spark(); }
        else if (e.type === 'hit') { // el rival quieto
          const foe = t.foe; if (!foe) return; const k = kindOf(foe.id), metal = k === 'robot' || k === 'cyborg', force = e.soft ? 0.22 : Math.max(0.55, Math.min(2, e.damage / DAMAGE / 3.6));
          v.hit({ x: e.x, y: e.y, dir: e.dir, victim: foe.id, force, side: 1 }); if (e.soft) return; playLofHit(metal, force); playLofSplash(force); if (k === 'human' || k === 'cyborg') playLofPain();
        }
        else if (e.type === 'thud') playLofStep(0, e.speed < 4); // (las que caen fuerte suenan más)
        else if (e.type === 'jump') servo();
        else if (e.type === 'step') playLofStep(STEPS[kind], e.soft, manSized(id));
        else if (e.type === 'swing') { if (e.move in POWER_TEXT && e.move !== 'firePunches' && e.move !== 'starPunches' && e.move !== 'energyPunches') playLofPower(`start-${e.move}`, 0); else playLofSwing(isKick(e.move)); servo(); }
        else if (e.type !== 'over') { v.power(e, t.f.face); playLofPower(e.type === 'shot' || e.type === 'boom' ? `${e.type}-${e.kind}` : e.type === 'buff' ? POWERS[id] : e.type === 'lights' ? `lights-${e.on ? 'on' : 'off'}` : e.type === 'curse' ? `curse-${e.kind}` : e.type === 'poof' ? `poof-${e.look}` : e.type, e.type === 'shock' ? 1 : 0); }
      };
      floor.current = {
        ko: () => { const f = t.f; if (f.hurt === 'ko' || t.phase === 'over') return; const metal = kind === 'robot' || kind === 'cyborg'; v.hit({ x: f.x, y: f.y + 1.45, dir: -f.face, victim: id, force: 1.5 }); knockOut(t); playLofHit(metal, 1.5); playLofSplash(1.5); if (kind === 'human' || kind === 'cyborg') playLofPain(); window.setTimeout(() => { if (!gone) playLofFall(); }, 650); },
        up: () => { getUp(t); v.clean(); },
        rain: on => { t.rain = on; }, timed: on => setTimed(t, on),
      };
      const advance = (dt: number) => {
        time += dt; left += dt;
        while (left >= STEP) { left -= STEP; const i = { ...input.current }; for (const a of tapped.current) i[a] = true; tapped.current.clear(); stepTraining(t, i, STEP); for (const e of takeTraining(t)) show(e); }
        const f = t.f; keepLofPower(0, t.phase === 'fight' && (f.move === 'barrage' || f.move === 'flame' || f.move === 'laser' || f.buff > 0)); keepLofPower(1, !!t.foe && t.foe.shock > 0); keepLofPower(3, t.phase === 'fight' && !!(t.foe ?? t.ghost).curse);
        const key = JSON.stringify(hudOf(t)); if (key !== shown) { shown = key; setHud(hudOf(t)); }
        if (trainingDone(t) && !ended) { ended = true; setBanner(null); setState('done'); if (!t.eased) live.current.onScore(t.score); playWinFanfare(); }
        return dt;
      };
      const draw = (dt: number) => v.render(t.f, t.foe ?? t.ghost, time, dt, t.shots, t.crates);
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = live.current.state === 'paused' ? 0 : Math.min(t.phase === 'intro' ? 0.3 : 0.05, Math.max(0, now - last) / 1000) * (live.current.slow && t.phase !== 'intro' ? SLOW : 1); last = now; // (en el conteo no se saltea tiempo: el cartel va con la voz)
        if (live.current.state === 'paused') { hushLof(); for (const s of [0, 1, 3] as const) keepLofPower(s, false); if (t.phase === 'intro' && t.phaseT > COUNT_AT) t.phaseT = COUNT_AT; } // (si pausan en pleno conteo, al volver se cuenta de nuevo)
        draw(dt ? advance(dt) : 0);
      };
      if (import.meta.env.DEV) (window as unknown as { __lof?: unknown }).__lof = { // (para revisar un instante exacto en desarrollo)
        training: t, view: v, hold: (a: Act, on: boolean) => { input.current[a] = on; if (on) tapped.current.add(a); }, manual: () => cancelAnimationFrame(frame), step: (s: number, every = 1) => { let k = 0, real = 0; for (let n = 0; n < s - 1e-6; n += 1 / 60) { real += advance(1 / 60); if (++k % every === 0) { draw(real); real = 0; } } },
      };
      const from = performance.now(); while (!lofCountReady() && performance.now() - from < 2500) await new Promise(r => setTimeout(r, 60)); // (que el primer conteo ya esté cargado)
      if (gone) { ro.disconnect(); clearInterval(timer); return; }
      last = performance.now(); frame = requestAnimationFrame(loop); setState('playing');
      clean = () => { ro.disconnect(); clearInterval(timer); };
    }).catch(() => { if (!gone) setState('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); for (const s of [0, 1, 3] as const) keepLofPower(s, false); hushLof(); clean(); setLofLoop('musica', 0); setLofLoop('publico', 0); };
  }, [onPlayer, training, touch]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const down = e.type === 'keydown', now = live.current.state;
      if (down && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); togglePause(); return; }
      const o = ownerOf(e.code, false); if (!o || now === 'done' || (down && now !== 'playing')) return;
      e.preventDefault(); if (!e.repeat) press(o[1], down);
    };
    const hide = () => { if (document.hidden) { rest(); setState(s => (s === 'playing' ? 'paused' : s)); } };
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', rest); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', rest); document.removeEventListener('visibilitychange', hide); };
  }, [press, rest, togglePause]);

  const hold = (a: Act) => ({
    onPointerDown: (e: RPointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); press(a, true); },
    onPointerUp: () => press(a, false), onPointerCancel: () => press(a, false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const extra = <><button type="button" className="kf-cast" aria-label="Patada" {...hold('kick')}>🦵</button><button type="button" className={`kf-cast lof-power-key${hud.charge >= 1 ? '' : ' kf-cast--off'}`} aria-label="Ataque especial" {...hold('power')}>⚡</button></>;
  const c = characterOf(id);
  const button = (text: string, on: () => void, pressed?: boolean) => <button type="button" aria-pressed={pressed} onClick={e => { e.currentTarget.blur(); on(); }}>{text}</button>;

  return <>
    {state !== 'done' && <TouchGrips actionLabel="👊" actionKey="z" extra={extra} />}
    <div className="lof-hud lof-hud--training">
      <div className="lof-hud-side lof-hud-side--1"><img src={FACES[id]} alt="" draggable={false} />
        <div><span className="lof-hud-name"><b>{c.name}</b></span>
          <div className={`lof-charge${hud.charge >= 1 ? ' lof-charge--ready' : ''}${hud.buff ? ' lof-charge--buff' : ''}`} role="meter" aria-label={`Ataque especial de ${c.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.charge * 100)}><i style={{ width: `${hud.charge * 100}%` }} /><span>{hud.buff ? 'DOBLE FUERZA' : hud.charge >= 1 ? '⚡ ESPECIAL LISTO' : ''}</span></div></div></div>
      <div className="lof-hud-mid"><span>ENTRENAMIENTO</span><strong className={hud.clock !== null && hud.clock <= 10 ? 'lof-hurry' : ''} data-testid="lof-clock">{hud.clock ?? '∞'}</strong><small data-testid="lof-round">ROUND {hud.round}</small><span className="lof-dots" aria-hidden="true">{Array.from({ length: ROUNDS }, (_, i) => <i key={i} className={i < hud.round - 1 ? 'done' : i === hud.round - 1 ? 'now' : ''} />)}</span></div>
      <div className="lof-points"><small>PUNTOS</small><b key={hud.score} data-testid="lof-score">{hud.score}</b>{record > 0 && <span>Récord {record}</span>}</div>
      <div className="lof-tools"><button type="button" className="lof-pause" aria-label={state === 'paused' ? 'Seguir' : 'Pausa'} onClick={e => { e.currentTarget.blur(); togglePause(); }}>{state === 'paused' ? '▶' : '❚❚'}</button><button type="button" className="runner-back lof-pause" aria-label="Salir al menú" title="Salir al menú" onClick={onExit}>⌂</button></div>
    </div>
    <div className="runner-stage lof-stage" ref={stageRef}>
      <canvas ref={canvasRef} className="lof-canvas" role="img" aria-label={`Entrenamiento de ${c.name} en el octágono`} data-testid="lof-canvas" />
      {banner && state !== 'loading' && state !== 'done' && <div key={banner.id} className={`lof-banner lof-banner--${banner.kind}`} role="status" data-testid="lof-banner">{banner.text}{banner.sub && <small>{banner.sub}</small>}</div>}
      {(state === 'playing' || state === 'loading') && <div className="lof-test" role="group" aria-label="Opciones del entrenamiento" data-testid="lof-test">
        <label>Jugador <select disabled={state === 'loading'} value={id} data-testid="lof-test-me" onChange={e => { e.currentTarget.blur(); change.current(e.target.value as CharacterId); }}>{CHARACTERS.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label>Rival quieto <select disabled={state === 'loading'} value={rival} data-testid="lof-test-foe" onChange={e => { e.currentTarget.blur(); changeRival.current((e.target.value || null) as CharacterId | null); }}><option value="">Ninguno</option>{CHARACTERS.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        {button('Cámara lenta', () => setSlow(b => !b), slow)}{button('Música', () => setMusic(b => !b), music)}{button('Público', () => setCrowd(b => !b), crowd)}{button('Caída de cajas', () => { floor.current?.rain(!rain); setRain(!rain); }, rain)}{button('Límite de tiempo', () => { floor.current?.timed(!timed); setTimedOn(!timed); }, timed)}{button('Noquearme', () => floor.current?.ko())}{button('Levantar', () => floor.current?.up())}
      </div>}
      {state === 'loading' && <div className="runner-overlay" role="status"><div><h2>Preparando el entrenamiento…</h2></div></div>}
      {state === 'error' && <div className="runner-overlay" role="alert"><div><h2>No se pudieron cargar los dibujos</h2><p>Revisá la conexión y probá de nuevo.</p><button type="button" className="lof-go" onClick={onExit}>Volver al menú</button></div></div>}
      {state === 'paused' && <div className="runner-overlay" role="dialog" aria-label="Pausa"><div><h2>Pausa</h2><Controls two={false} /><p>Cada caja que rompés es 1 punto. Son {ROUNDS} rounds de 1 minuto. Podés saltar arriba de las cajas y pegar desde ahí. {c.name}, con la C: {powerText(id).toLowerCase()} (acá va siempre hacia adelante).</p>
        <div className="lof-row"><button type="button" className="lof-ghost kf-secondary" onClick={onExit}>Abandonar</button><button type="button" className="lof-go" autoFocus onClick={togglePause}>Seguir</button></div></div></div>}
      {state === 'done' && <div className="runner-overlay" role="dialog" aria-label="Resultado"><div className="lof-card lof-trained"><h2 className="lof-metal lof-metal--mid">¡Entrenamiento terminado!</h2>
        <p className="lof-trained-score"><b data-testid="lof-final">{hud.score}</b> {hud.score === 1 ? 'punto' : 'puntos'}</p>{hud.score > record && !training.eased && <p className="lof-trained-best">⭐ ¡Nuevo récord!</p>}
        <table className="lof-table"><tbody>{training.rounds.map((n, i) => <tr key={i}><th>ROUND {i + 1}</th><td><b>{boxes(n)}</b></td></tr>)}</tbody></table>
        <div className="lof-row"><button type="button" className="lof-ghost kf-secondary" onClick={onExit}>Menú</button><button type="button" className="lof-ghost" onClick={onPick}>Elegir luchador</button><button type="button" className="lof-go" data-pad-start data-testid="lof-train-again" onClick={onAgain} autoFocus>Otra vez ▶</button></div></div></div>}
    </div>
    {state !== 'done' && <GamePad action={{ hold: hold('punch'), label: 'Piña' }} actionLabel="👊" extra={<div className="lof-extra">{extra}</div>}
      dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('jump'), aria: 'Saltar' }, down: { hold: hold('down'), aria: 'Agacharse' } }} />}
  </>;
}
