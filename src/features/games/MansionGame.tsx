import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TouchGrips } from './TouchGrips';
import { GamePad } from './GamePad';
import { pixelRatio, useFitScreen } from './fitScreen';
import {
  npcVisible, DOC_TOTAL, ECLIPSE, FLOOR_ORDER, MAX_HP, OLD_SAVE_KEY, SAVE_KEY, attack, choose, clockText, closeDoc, curFloor, cycleLight, dialogNode, dialogOptions,
  dialogText, drinkTea, fromSave, interact, newGame, respawn, step, takeEvents, throwWater, toSave, toggleLight, view,
  type Game, type Input, type Mode, type Save,
} from './mansion';
import { CHAPTERS, DOCS, DOC_ORDER, ENDINGS, EVIDENCE, ITEMS, NPCS, SIDE_QUESTS, chapterDone, type Ending, type NpcId } from './mansionStory';
import { LIGHTS, LIGHT_ORDER, available, isLit, lightFrac, type LightType } from './mansionLight';
import { T, drawGame, drawMinimap, drawPrompt, flashLightning, minimapSize } from './mansionArt';
import { iconUrl } from './mansionSprites';
import { lineOfSight } from './mansionWorld';
import { FLOORS, type FloorId } from './mansionData';
import { THUNDER_HITS, hasSample, mansionAudio, setAmbient, setMusicDeep, setSteps, sfx, startAmbient, startMusic, stopAmbient, stopMusic, thunderTime } from './mansionSound';
import { FEMALE_LOOKS, preloadArt } from './mansionImages';
import { PORTRAIT_NAME, PORTRAIT_WALL, PORTRAIT_YEAR } from './mansionPortraits';
import './mansion.css';
import valdemar from './mansionValdemar.png';

const RECORD_KEY = 'escritorio-personal-juegos:mansion-record';
const OPTS_KEY = 'escritorio-personal-juegos:mansion-opciones';
export function readMansionRecord(): { escapes: number; best: number | null; endings: string[] } {
  try { const r = JSON.parse(localStorage.getItem(RECORD_KEY) ?? 'null'); return { escapes: Number(r?.escapes) || 0, best: Number(r?.best) || null, endings: Array.isArray(r?.endings) ? r.endings : [] }; } catch { return { escapes: 0, best: null, endings: [] }; }
}
function saveRecord(time: number, ending: Ending) {
  const r = readMansionRecord();
  if (ending !== 'salida') return; // solo cuenta salir de la mansión
  try { localStorage.setItem(RECORD_KEY, JSON.stringify({ escapes: r.escapes + 1, best: r.best === null ? Math.round(time) : Math.min(r.best, Math.round(time)), endings: [...new Set([...r.endings, ending])] })); } catch { /* sin almacenamiento */ }
}
function readSave(): Save | null { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'); return s?.v === 2 ? s : null; } catch { return null; } }
function writeSave(g: Game) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(toSave(g))); } catch { /* sin almacenamiento */ } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* nada */ } }
function hadOldSave() { try { return !!localStorage.getItem(OLD_SAVE_KEY); } catch { return false; } }
function readReduce() { try { return localStorage.getItem(OPTS_KEY) === 'reduce'; } catch { return false; } }
export const formatMansionTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

type Status = 'ready' | 'intro' | 'playing' | 'paused';

// La carta que aparece después de salir por la puerta, firmada por Ambrosio (las dos últimas líneas son la firma).
const CARTA_AMBROSIO = [
  'Mansión Valdemar, marzo.',
  'Con el correr de los días, las cosas fueron volviendo a la normalidad en la mansión. Esa misma mañana las puertas de afuera se abrieron solas y los relojes volvieron a andar.',
  'Los invitados fueron recuperando algunos recuerdos, pero muy pocos. La señora Matilde ya no le habla a la pared. La señora Inés duerme con la luz prendida. El doctor Funes dice que no recuerda nada, y que lo prefiere así. Casi todo lo de aquella noche quedó en el olvido. Quizás sea mejor.',
  'El interrogante más grande de todos es el señor Demian. Nunca lo encontramos. Lo buscamos en cada habitación, en el jardín, en el sótano y en las catacumbas, pero la puerta por la que salió ya no está. No se supo nada de él en todos estos días. Desapareció.',
  'Su habitación, la número 7, sigue preparada, con una vela nueva sobre la mesa. Esperamos volver a verlo.',
  'Siempre a su servicio,',
  'Ambrosio, primer mayordomo',
];
type Tab = 'luz' | 'llaves' | 'objetos' | 'docs' | 'misiones' | 'pistas' | 'mapa';
const TABS: [Tab, string, string][] = [['luz', '🕯', 'Luz'], ['llaves', '🗝', 'Llaves'], ['objetos', '🎒', 'Objetos'], ['docs', '📜', 'Notas'], ['misiones', '📖', 'Misiones'], ['pistas', '🔍', 'Evidencias'], ['mapa', '🗺', 'Mapa']];
interface Hud {
  hp: number; phase: Game['phase']; msg: string | null; dialog: string | null; touched: string[]; who: string | null; title: string | null; text: string; options: string[];
  reading: string | null; ending: Ending | null; clock: string; late: boolean; urgent: boolean; chapter: number; objective: string; room: string; floor: FloorId; floorName: string;
  light: { type: LightType | null; left: number; frac: number; on: boolean; lit: boolean }; sources: { type: LightType; label: string }[];
  inv: [string, number][]; docs: string[]; evidence: string[]; journal: Game['journal']; chapters: { title: string; done: boolean; current: boolean; objectives: { label: string; hint: string; done: boolean }[] }[]; hint: string;
  side: { title: string; hint: string; done: boolean }[]; hidden: boolean; cross: number; time: number; deaths: number; floors: FloorId[]; mode: Mode; started: boolean; souls: number; memories: number; seals: number;
}
function hudOf(g: Game): Hud {
  const v = view(g), L = g.light, n = dialogNode(g);
  const chapters = CHAPTERS.map((c, i) => ({ title: c.title, done: chapterDone(v, c), current: i === g.chapter, objectives: c.objectives.map(o => ({ label: typeof o.label === 'function' ? o.label(v) : o.label, hint: typeof o.hint === 'function' ? o.hint(v) : o.hint ?? '', done: o.done(v) })) }));
  const cur = chapters[g.chapter], next = cur?.objectives.find(o => !o.done);
  const who = n ? (n.who === 'cosa' ? n.title ?? '' : NPCS[n.who as NpcId].name) : null;
  return {
    hp: Math.ceil(g.p.hp), phase: g.phase, msg: g.msg?.text ?? null, dialog: g.dialog, touched: g.seq.retratos ?? [], who, title: n ? (n.who === 'cosa' ? null : n.title ?? NPCS[n.who as NpcId].role) : null,
    text: g.dialog ? dialogText(g) : '', options: g.dialog ? dialogOptions(g).map(o => o.label) : [], reading: g.reading, ending: g.ending,
    clock: g.mode === 'normal' && !g.flags.has('final') ? clockText(g.clock) : '', late: g.clock > ECLIPSE - 45, urgent: g.clock > ECLIPSE - 15, chapter: g.chapter, objective: next ? next.label : cur ? '' : 'Saliste.', hint: next?.hint ?? '',
    room: g.world.rooms[g.room]?.name ?? '', floor: g.floor, floorName: curFloor(g).name,
    light: { type: L.type, left: Math.ceil(L.left), frac: lightFrac(L), on: L.on, lit: isLit(L) },
    sources: available(g.inv, L).map(t => ({ type: t, label: (t === 'lampara' || t === 'linterna') ? `${formatMansionTime(L.type === t ? L.left : L.tank[t])}` : `×${g.inv[t] ?? 0}${L.type === t ? ' + la prendida' : ''}` })),
    inv: Object.entries(g.inv).filter(([, k]) => k > 0), docs: DOC_ORDER.filter(d => g.docs.has(d)), evidence: g.evidence, journal: g.journal.slice(0, 30), chapters,
    side: SIDE_QUESTS.filter(s => s.started(v) || s.done(v)).map(s => ({ title: s.title, hint: s.hint, done: s.done(v) })), hidden: !!g.p.hidden, cross: Math.ceil(g.p.cross),
    time: Math.floor(g.time), deaths: g.deaths, floors: FLOOR_ORDER.filter(f => [...g.explored].some(i => g.world.rooms[i].floor === f)), mode: g.mode, started: g.flags.has('cap1'),
    souls: v.souls, memories: v.memories, seals: v.seals,
  };
}
const FLOOR_NAME = Object.fromEntries(FLOORS.map(f => [f.id, f.name])) as Record<FloorId, string>;
const FLOOR_SHORT = Object.fromEntries(FLOORS.map(f => [f.id, f.short])) as Record<FloorId, string>;
const ENDING_SFX: Record<Ending, string> = { salida: 'endgood', eclipse: 'endbad' };

export function Mansion() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), miniRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null), liveRef = useRef(false);
  const input = useRef<Input>({ up: false, down: false, left: false, right: false, run: false });
  const [status, setStatus] = useState<Status>('ready');
  const [hud, setHud] = useState<Hud | null>(null);
  const mode: Mode = 'normal'; // solo se juega con reloj
  const [reduce, setReduce] = useState(readReduce);
  const [hasSave, setHasSave] = useState(() => !!readSave());
  const [oldSave] = useState(hadOldSave);
  const [record, setRecord] = useState(readMansionRecord);
  const [sel, setSel] = useState(0); const selRef = useRef(0); useEffect(() => { selRef.current = sel; }, [sel]);
  const [tab, setTab] = useState<Tab>('misiones');
  const [mapFloor, setMapFloor] = useState<FloorId | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number } | null>(null);
  // Después de salir por la puerta: 0 = carta de Ambrosio, 1 = ¿FIN?, 2 = resultados.
  const [epilogo, setEpilogo] = useState(0);
  const [runToggle, setRunToggle] = useState(false); const runRef = useRef(false); useEffect(() => { runRef.current = runToggle; }, [runToggle]);
  const statusRef = useRef(status); useEffect(() => { statusRef.current = status; }, [status]);
  useJoystick(status, () => { const p = gameRef.current?.phase; return p === 'play' ? JOY.mansion : p === 'dialog' ? JOY.mansionTexto : p === 'doc' ? JOY.mansionNota : null; });
  const mapFloorRef = useRef(mapFloor); useEffect(() => { mapFloorRef.current = mapFloor; }, [mapFloor]);

  const paint = useCallback((dt = 0) => {
    const stage = stageRef.current, canvas = canvasRef.current, g = gameRef.current;
    if (!stage || !canvas || !g) return;
    const dpr = pixelRatio(3), cw = Math.max(1, Math.round(stage.clientWidth * dpr)), ch = Math.max(1, Math.round(stage.clientHeight * dpr));
    const k = Math.max(1, Math.round(ch / (12.5 * T)));
    const W = Math.ceil(cw / k), H = Math.ceil(ch / k);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    // Escala entera para el escenario, con resoluci?n nativa para las apariciones.
    ctx.save();
    ctx.scale(k, k);
    const cam = drawGame(ctx, g, W, H, dt);
    ctx.restore();
    if (statusRef.current === 'playing') drawPrompt(ctx, g, cam, k, dpr, W);
    const mini = miniRef.current;
    if (mini) { const fl = mapFloorRef.current ?? g.floor, sz = minimapSize(g, fl); if (mini.width !== sz.w || mini.height !== sz.h) { mini.width = sz.w; mini.height = sz.h; } const mc = mini.getContext('2d'); if (mc) drawMinimap(mc, g, fl); }
  }, []);
  const sync = useCallback(() => { const g = gameRef.current; if (!g) return; const next = hudOf(g); setHud(prev => prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next); }, []);

  const begin = useCallback((how: 'new' | 'continue') => {
    mansionAudio(); startAmbient();
    try { localStorage.removeItem(OLD_SAVE_KEY); } catch { /* nada */ }
    const save = how === 'continue' ? readSave() : null;
    if (how === 'new') clearSave();
    const g = save ? fromSave(save, reduce) : newGame(mode, reduce);
    g.opts.reduce = reduce;
    gameRef.current = g; liveRef.current = true;
    if (how === 'new') writeSave(g);
    input.current = { up: false, down: false, left: false, right: false, run: false };
    setHasSave(true); setSel(0); setMapFloor(null);
    setBanner({ text: how === 'new' ? 'Capítulo I · El despertar' : CHAPTERS[Math.min(g.chapter, CHAPTERS.length - 1)].title, key: Date.now() });
    sync(); setStatus(how === 'new' ? 'intro' : 'playing'); paint();
  }, [mode, reduce, paint, sync]);
  const [savedKey, setSavedKey] = useState(0);
  const saveNow = useCallback(() => { const g = gameRef.current; if (!g || !liveRef.current || g.phase === 'end') return; writeSave(g); setHasSave(true); setSavedKey(Date.now()); sfx('select'); }, []);

  useEffect(() => {
    preloadArt();
    // La música y los truenos arrancan con el primer toque o tecla (el navegador no deja antes).
    const go = () => { mansionAudio(); startMusic(); };
    window.addEventListener('pointerdown', go, { once: true }); window.addEventListener('keydown', go, { once: true });
    go();
    if (!gameRef.current) { const g = newGame('tranquilo', readReduce()); g.light.type = 'vela_grande'; g.light.left = 300; gameRef.current = g; }
    paint();
    const stage = stageRef.current, ob = new ResizeObserver(() => paint()); if (stage) ob.observe(stage);
    return () => { ob.disconnect(); window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); };
  }, [paint]);
  useEffect(() => { try { localStorage.setItem(OPTS_KEY, reduce ? 'reduce' : ''); } catch { /* nada */ } const g = gameRef.current; if (g) g.opts.reduce = reduce; }, [reduce]);

  // El ciclo del juego.
  useEffect(() => {
    if (status !== 'playing') { if (status !== 'intro') stopAmbient(); return; }
    startAmbient();
    let frame = 0, last = performance.now(), saveT = 0, heart = 0, thunderT = -1, stepsT = 0, tickT = 0, stepMat = 'wood', ghostT = 0, boltT = 4, bolt2 = 0;
    const whisperAt = new Map<string, number>();
    const tick = (nowT: number) => {
      const g = gameRef.current; if (!g) return;
      const dt = Math.min(0.05, Math.max(0, (nowT - last) / 1000)); last = nowT;
      step(g, { ...input.current, run: input.current.run || runRef.current }, dt);
      const p = g.p, f = curFloor(g);
      const at = (x: number, y: number, name: string, base = 1) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); const gain = base * Math.pow(Math.max(0, 1 - d / 24), 1.4); sfx(name, dx / 9, gain, !lineOfSight(f, p.x, p.y, x, y)); };
      for (const e of takeEvents(g)) {
        switch (e.type) {
          case 'step': stepMat = e.mat; if (!hasSample('pasos')) sfx(`step:${e.mat}`, 0, e.run ? 0.9 : 0.55); break;
          case 'select': sfx('select'); break;
          case 'pickup': if (hasSample('recolectar')) sfx('collect'); else sfx(ITEMS[e.item]?.cat === 'llave' ? 'key' : 'pickup'); break;
          case 'doc': sfx(hasSample('recolectar') ? 'collect' : 'doc'); break;
          case 'door': at(e.x, e.y, e.slam ? 'slam' : 'door'); break;
          case 'locked': sfx('locked'); break;
          case 'unlock': sfx('unlock'); break;
          case 'hurt': sfx('hurt'); break;
          case 'swing': sfx('swing'); break;
          case 'repel': sfx('repel'); break;
          case 'throw': sfx('throw'); break;
          case 'splash': sfx('splash'); break;
          case 'talk': sfx('talk'); setSel(0); break;
          case 'stairs': sfx('stairs'); break;
          case 'floor': setBanner({ text: curFloor(g).name, key: nowT }); setMapFloor(null); break;
          case 'hide': sfx('hide'); break;
          case 'unhide': sfx('unhide'); break;
          case 'light': sfx(e.on ? 'lighton' : 'lightoff'); break;
          case 'lightout': sfx('lightout'); break;
          case 'match': sfx('match'); break;
          case 'chapter': sfx('chapter'); setBanner({ text: CHAPTERS[Math.min(g.chapter, CHAPTERS.length - 1)].title, key: nowT }); break;
          case 'evidence': sfx('evidence'); break;
          case 'dead': sfx('dead'); break;
          case 'boss': sfx('boss'); break;
          case 'note': sfx(`note:${e.note}`); break;
          case 'spotted': { const t = g.threats.filter(x => !x.gone && x.floor === g.floor && x.kind !== 'presencia' && x.kind !== 'estatua' && x.kind !== 'fantasma').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (t && (whisperAt.get(`t-${t.id}`) ?? 0) <= g.time) { whisperAt.set(`t-${t.id}`, g.time + 4); at(t.x, t.y, 'demon', 1.3); } }
            sfx('spotted', 0, 0.8); break;
          case 'wrong': sfx('wrong'); break;
          case 'sfx': at(e.x, e.y, e.name); break;
          case 'end': if (g.ending) { setEpilogo(0); sfx(ENDING_SFX[g.ending]); saveRecord(g.time, g.ending); setRecord(readMansionRecord()); clearSave(); liveRef.current = false; setHasSave(false); } break;
          case 'save': writeSave(g); break;
        }
      }
      // Truenos (arriba de la tierra).
      // Relámpagos en las ventanas justo cuando pega un trueno del mp3 (arriba de la tierra).
      const tt = thunderTime();
      if (tt >= 0) { if (THUNDER_HITS.some(h => h > thunderT && h <= tt) && !['sot', 'cat', 'rit'].includes(g.floor) && g.phase === 'play') flashLightning(g); thunderT = tt; }
      setMusicDeep(['sot', 'cat', 'rit'].includes(g.floor));
      // Más relámpagos sueltos de la tormenta: muy breves, a veces dobles (arriba de la tierra).
      boltT -= dt;
      if (boltT <= 0) { boltT = 5 + Math.random() * 9; if (!['sot', 'cat', 'rit'].includes(g.floor) && g.phase === 'play') { flashLightning(g, 0.09 + Math.random() * 0.06); if (Math.random() < 0.45) bolt2 = 0.16 + Math.random() * 0.12; } }
      if (bolt2 > 0) { bolt2 -= dt; if (bolt2 <= 0) flashLightning(g, 0.07); }
      // Pasos de las criaturas, cerca; el tic-tac de los relojes.
      stepsT -= dt;
      if (stepsT <= 0) {
        stepsT = 0.45;
        for (const t of g.threats) { if (t.floor !== g.floor || Math.hypot(t.vx, t.vy) < 0.2) continue; const name = t.kind === 'reptante' ? 'skitter' : t.kind === 'consumido' || t.kind === 'imitador' ? 'drag' : t.kind === 'estatua' ? 'stone' : t.ghostly ? (Math.random() < 0.2 ? 'whisper' : '') : 'heavystep'; if (name) at(t.x, t.y, name, 0.8); }
      }
      // Los pasos de Demian (mp3 en bucle) y los susurros de los fantasmas cercanos.
      setSteps(g.phase === 'play' && !p.hidden && !!p.moving, input.current.run || runRef.current, stepMat === 'grass' || stepMat === 'carpet');
      ghostT -= dt;
      if (ghostT <= 0 && g.phase === 'play') {
        ghostT = 0.5;
        const near: { key: string; x: number; y: number; female: boolean }[] = [];
        for (const n of g.npcs) if (!n.gone && n.floor === g.floor && NPCS[n.id].ghost && npcVisible(g, n)) near.push({ key: `n-${n.id}`, x: n.x, y: n.y, female: FEMALE_LOOKS.has(NPCS[n.id].look) });
        // Los demonios gruñen (demonio.mp3) cuando te persiguen o andan cerca.
        for (const t of g.threats) {
          if (t.gone || t.floor !== g.floor || t.kind === 'presencia' || t.kind === 'estatua' || t.kind === 'fantasma' || t.alpha < 0.5) continue;
          const dd = Math.hypot(t.x - p.x, t.y - p.y), key = `t-${t.id}`;
          if (dd > (t.state === 'chase' ? 14 : 8) || (whisperAt.get(key) ?? 0) > g.time) continue;
          whisperAt.set(key, g.time + (t.state === 'chase' ? 4 + Math.random() * 3 : 9 + Math.random() * 8));
          at(t.x, t.y, 'demon', 1.2);
          break;
        }
        for (const t of g.threats) if (!t.gone && t.kind === 'fantasma' && t.floor === g.floor) near.push({ key: `f-${t.id}`, x: t.x, y: t.y, female: t.id % 2 === 0 });
        g.apparitions.forEach((a, i) => { if (a.floor === g.floor) near.push({ key: `a-${i}-${a.look}`, x: a.x, y: a.y, female: FEMALE_LOOKS.has(a.look) }); });
        for (const w of near) {
          if (Math.hypot(w.x - p.x, w.y - p.y) > 10 || (whisperAt.get(w.key) ?? 0) > g.time) continue;
          whisperAt.set(w.key, g.time + 9 + Math.random() * 8);
          at(w.x, w.y, w.female ? 'ghost:f' : 'ghost:m', 1.1);
          break;
        }
      }
      tickT -= dt;
      if (tickT <= 0) { tickT = 1; const cl = f.furn.find(fu => fu.kind === 'clock' && Math.hypot(fu.x - p.x, fu.y - p.y) < 7); if (cl) at(cl.x, cl.y, 'tick', 0.6); }
      heart -= dt; if (p.hp < 35 && g.phase === 'play' && heart <= 0) { sfx('heart'); heart = 0.9; }
      saveT += dt; if (saveT > 20 && g.phase === 'play') { saveT = 0; writeSave(g); }
      const deep = ['sot', 'cat', 'rit'].includes(g.floor), room = g.world.rooms[g.room];
      setAmbient({ on: g.phase !== 'end', outdoor: deep ? 0 : room?.kind === 'garden' ? 1 : g.floor === 'p2' ? 0.8 : 0.5, deep, tense: Math.min(1, g.dir.tension / 100 + (g.threats.some(t => t.state === 'chase') ? 0.6 : 0)), breath: !!p.hidden || p.hp < 35, t: g.time });
      paint(dt); sync();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) { setStatus('paused'); stopMusic(); } else startMusic(); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); };
  }, [status, paint, sync]);
  useEffect(() => () => { stopAmbient(); stopMusic(); const g = gameRef.current; if (g && liveRef.current && g.phase !== 'end') writeSave(g); }, []);
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __mn: () => Game | null }).__mn = () => gameRef.current; }, []);

  const pickOption = useCallback((i: number) => { const g = gameRef.current; if (!g) return; choose(g, i); setSel(0); sync(); }, [sync]);
  const readDoc = useCallback((d: string) => { const g = gameRef.current; if (!g || (g.phase !== 'play' && g.phase !== 'doc')) return; g.reading = d; g.phase = 'doc'; sfx('doc'); sync(); }, [sync]);
  const shutDoc = useCallback(() => { const g = gameRef.current; if (!g) return; closeDoc(g); sync(); }, [sync]);
  const act = useCallback((what: 'use' | 'attack' | 'water' | 'tea' | 'light' | 'cycle', to?: LightType) => {
    const g = gameRef.current; if (!g || statusRef.current !== 'playing') return;
    if (what === 'use') interact(g); else if (what === 'attack') attack(g); else if (what === 'water') throwWater(g); else if (what === 'tea') drinkTea(g); else if (what === 'light') toggleLight(g); else cycleLight(g, to);
    sync();
  }, [sync]);

  // Teclado.
  useEffect(() => {
    const keys: Record<string, keyof Input> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const down = (ev: KeyboardEvent) => {
      const s = statusRef.current, g = gameRef.current;
      if (s === 'intro') { if (ev.key === 'e' || ev.key === 'E') { ev.preventDefault(); setStatus('playing'); } return; }
      if (!g) return;
      if (ev.key === 'Shift') input.current.run = true;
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
      else if (k === 'f') toggleLight(g);
      else if (k === 'l') cycleLight(g);
      else if (k === 'm') setTab('mapa');
    };
    const up = (ev: KeyboardEvent) => { if (ev.key === 'Shift') input.current.run = false; const key = keys[ev.key]; if (key) input.current[key] = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [pickOption, sync]);
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev; }; }, []);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 3000); return () => clearTimeout(t); }, [banner]);

  const hold = (key: keyof Input) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); input.current[key] = true; },
    onPointerUp: () => { input.current[key] = false; }, onPointerLeave: () => { input.current[key] = false; }, onPointerCancel: () => { input.current[key] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const tap = (what: 'use' | 'attack' | 'water' | 'light') => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); act(what); }, onContextMenu: (e: React.MouseEvent) => e.preventDefault() });
  const extraBtns = (main: 'use' | 'attack') => <div className="mn-pad-extra">
    {main === 'use' ? <button type="button" className="kf-cast mn-cast" aria-label="Crucifijo" {...tap('attack')}>✝</button> : <button type="button" className="kf-cast mn-cast" aria-label="Usar, hablar o esconderse" {...tap('use')}>E</button>}
    <button type="button" className="kf-cast mn-cast" aria-label="Tirar agua bendita" {...tap('water')}>💧</button>
    <button type="button" className="kf-cast mn-cast" aria-label="Prender o apagar la luz" {...tap('light')}>🕯</button>
    <button type="button" className={`kf-cast mn-cast${runToggle ? ' mn-on' : ''}`} aria-label="Correr" aria-pressed={runToggle} onPointerDown={e => { e.preventDefault(); setRunToggle(v => !v); }}>🏃</button>
  </div>;

  const playing = status === 'playing' && hud;
  const keysHeld = (hud?.inv ?? []).filter(([id]) => ITEMS[id]?.cat === 'llave');
  const objects = (hud?.inv ?? []).filter(([id]) => ITEMS[id]?.cat === 'objeto' || (ITEMS[id]?.cat === 'luz' && ['aceite', 'pilas'].includes(id)));
  const itemGrid = (list: [string, number][]) => list.length === 0 ? <p className="mn-empty">Nada todavía.</p> : <ul className="mn-inv" data-testid="mn-inv">
    {list.map(([id, n]) => <li key={id}><button type="button" className={picked === id ? 'mn-sel' : ''} title={ITEMS[id].name} aria-label={`${ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`} onClick={() => setPicked(p => p === id ? null : id)}>
      <img src={iconUrl(ITEMS[id].icon)} alt="" width={48} height={48} draggable={false} /><span className="mn-inv-name">{ITEMS[id].name}</span>{n > 1 && <b>×{n}</b>}
    </button></li>)}
  </ul>;
  const desc = picked && hud?.inv.some(([id]) => id === picked) ? <div className="mn-item-desc"><strong>{ITEMS[picked].name}</strong><MansionPhoto id={picked} /><p>{ITEMS[picked].desc}</p>{picked === 'te' && <button type="button" onClick={() => act('tea')}>Tomar el té</button>}</div> : null;
  const L = hud?.light;

  return <section className="runner mansion" style={fit} aria-label="Otros Mundos 1: La Mansión Embrujada">
    <TouchGrips actionLabel="✝" extra={extraBtns('attack')} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Otros Mundos 1: La Mansión Embrujada</h1>
      {playing && <div className="runner-scores">
        {hud.clock && <span className={hud.urgent ? 'mn-late mn-urgent' : hud.late ? 'mn-late' : ''}>🕰 <strong data-testid="mn-clock">{hud.clock}</strong></span>}
        <span>Cap. <strong data-testid="mn-chapter">{Math.min(hud.chapter + 1, CHAPTERS.length)}/{CHAPTERS.length}</strong></span>
        <span>📜 <strong data-testid="mn-story">{hud.docs.length}/{DOC_TOTAL}</strong></span>
      </div>}
      {(status === 'playing' || status === 'paused') && <button type="button" className="mn-savebtn" onClick={saveNow} title="Guardar partida" aria-label="Guardar partida">💾<span> Guardar</span></button>}
      {(status === 'playing' || status === 'paused') && <button type="button" onClick={() => setStatus(s => s === 'playing' ? 'paused' : 'playing')}>{status === 'playing' ? 'Pausa' : 'Seguir'}</button>}
    </div>
    <div className="mn-body">
      <div className="runner-stage mn-stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label="La mansión" data-testid="mn-canvas" />
        {playing && <div className="mn-room" data-testid="mn-room">{hud.room}<small>{hud.floorName}</small></div>}
        {playing && L && <div className={`mn-lightchip${L.frac < 0.22 && L.lit ? ' mn-low' : ''}`} data-testid="mn-light">
          {L.type ? <>{L.lit ? '🕯' : '◌'} {LIGHTS[L.type].name}{!L.on && ' (apagada)'} <b>{formatMansionTime(L.left)}</b><i><em style={{ width: `${L.frac * 100}%` }} /></i></> : <>◌ Sin luz <small>(L para elegir otra)</small></>}
        </div>}
        {savedKey > 0 && <div key={savedKey} className="mn-saved" role="status" data-testid="mn-saved">💾 Partida guardada</div>}
        {playing && hud.hidden && <div className="mn-hidechip" role="status">Escondido · tecla E para salir</div>}
        {playing && banner && hud?.phase !== 'end' && <div key={banner.key} className="mn-banner" role="status">{banner.text.split(' · ').map((part, i) => <span key={i}>{part}</span>)}</div>}
        {playing && hud.msg && hud.phase === 'play' && <div className="mn-msg" role="status" data-testid="mn-msg">{hud.msg}</div>}
        {playing && hud.phase === 'dialog' && hud.who !== null && <div className="mn-dialog" role="dialog" aria-label={hud.who} data-testid="mn-dialog">
          <div className="mn-dialog-who"><strong>{hud.who}</strong>{hud.title && <small>{hud.title}</small>}</div>
          <MansionPhoto id={hud.dialog} />
          <p className="mn-dialog-text">{hud.text}</p>
          {hud.dialog === 'retratos' && <div className="mn-portraits" data-testid="mn-portraits">
            {PORTRAIT_WALL.map((id, i) => { const at = hud.touched.indexOf(id); return <button type="button" key={id} className={at >= 0 ? 'mn-touched' : ''} onClick={() => pickOption(i)}>
              <MansionPhoto id={id} /><span className="mn-plaque">{PORTRAIT_YEAR[id]}</span><small>{PORTRAIT_NAME[id]}</small>{at >= 0 && <b className="mn-order">{at + 1}</b>}
            </button>; })}
          </div>}
          <ol className={`mn-dialog-options${hud.options.length > 5 ? ' mn-grid' : ''}`}>
            {hud.options.map((label, i) => hud.dialog === 'retratos' && i < 4 ? null : <li key={i}><button type="button" className={i === sel ? 'mn-sel' : ''} onMouseEnter={() => setSel(i)} onClick={() => pickOption(i)}><b>{i + 1}</b>{label}</button></li>)}
          </ol>
        </div>}
        {playing && hud.phase === 'doc' && hud.reading && <div className="mn-doc-wrap" role="dialog" aria-label={DOCS[hud.reading].title} data-testid="mn-doc" onClick={shutDoc}>
          <article className="mn-doc mn-paper" onClick={e => e.stopPropagation()}>
            <h2>{DOCS[hud.reading].title}</h2>
            <MansionPhoto id={hud.reading} />
            {DOCS[hud.reading].text.split('\n').map((l, i) => <p key={i}>{l || ' '}</p>)}
            <button type="button" onClick={shutDoc} autoFocus>Cerrar <kbd>E</kbd></button>
          </article>
        </div>}
        {playing && hud.phase === 'dead' && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          <div><h2 id="mn-title" className="mn-red">Te desmayaste…</h2><p>Algo te arrastró de vuelta a un lugar seguro.{hud.mode === 'normal' ? ' Pero el reloj siguió andando.' : ''}</p>
            <button type="button" autoFocus onClick={() => { const game = gameRef.current; if (game) { respawn(game); sync(); } }}>Despertar</button></div>
        </div>}
        {playing && hud.phase === 'end' && hud.ending === 'salida' && epilogo === 0 && <div className="runner-overlay mn-over mn-epi-full" role="dialog" aria-label="Carta de Ambrosio">
          <div className="mn-paper-wrap mn-epilogo">
            <article className="mn-paper mn-carta" data-testid="mn-carta">
              {CARTA_AMBROSIO.map((l, i) => <p key={i} className={i >= CARTA_AMBROSIO.length - 2 ? 'mn-firma' : undefined}>{l}</p>)}
            </article>
            <button type="button" autoFocus onClick={() => setEpilogo(1)}>Siguiente</button>
          </div>
        </div>}
        {playing && hud.phase === 'end' && hud.ending === 'salida' && epilogo === 1 && <div className="runner-overlay mn-over mn-fin-wrap mn-epi-full" role="dialog" aria-label="¿Fin?">
          <div className="mn-fin"><p className="mn-fin-text" data-testid="mn-fin">¿FIN?</p><button type="button" autoFocus onClick={() => setEpilogo(2)}>Continuar</button></div>
        </div>}
        {playing && hud.phase === 'end' && hud.ending && (hud.ending !== 'salida' || epilogo >= 2) && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          <div>
            <h2 id="mn-title" className={ENDINGS[hud.ending].good ? 'mn-gold' : 'mn-red'}>{ENDINGS[hud.ending].title}</h2>
            {ENDINGS[hud.ending].text.split('\n').map((l, i) => l ? <p key={i}>{l}</p> : null)}
            <ul className="mn-stats"><li>Tiempo <strong>{formatMansionTime(hud.time)}</strong></li><li>Historia <strong>{hud.docs.length}/{DOC_TOTAL}</strong></li><li>Almas <strong>{hud.souls}/4</strong></li><li>Recuerdos <strong>{hud.memories}/4</strong></li><li>Desmayos <strong>{hud.deaths}</strong></li></ul>
            <div className="mn-actions"><button type="button" autoFocus onClick={() => setStatus('ready')}>Volver al menú</button></div>
          </div>
        </div>}
        {status !== 'playing' && <div className="runner-overlay mn-over" role="dialog" aria-labelledby="mn-title">
          {status === 'ready' && <div className="mn-start">
            <h2 id="mn-title" className="mn-logo">Otros Mundos 1: La Mansión Embrujada</h2>
            <p className="mn-intro">No sabés quién sos ni cómo llegaste. Estás atrapado en una mansión a oscuras. Resolvé los acertijos para descubrir qué pasó y poder salir.</p>
            {oldSave && <p className="mn-note">La mansión cambió: la partida de Mansión Umbral no se puede seguir. Empezá una nueva.</p>}
            <p className="runner-keys"><kbd>WASD</kbd> caminar · <kbd>Shift</kbd> correr · <kbd>E</kbd> usar, hablar, esconderse · <kbd>F</kbd> prender/apagar la luz · <kbd>L</kbd> cambiar de luz · <kbd>Espacio</kbd> crucifijo · <kbd>Q</kbd> agua bendita · <kbd>T</kbd> té · <kbd>Esc</kbd> pausa</p>
            <label className="mn-check"><input type="checkbox" checked={reduce} onChange={e => setReduce(e.target.checked)} /> Reducir parpadeos y destellos</label>
            <div className="mn-actions">
              {hasSave && <button type="button" autoFocus onClick={() => begin('continue')}>Continuar partida</button>}
              <button type="button" className={hasSave ? 'mn-secondary' : ''} autoFocus={!hasSave} onClick={() => begin('new')}>Nueva partida</button>
            </div>
            {record.escapes > 0 && <p className="mn-record">🚪 Saliste de la mansión {record.escapes} {record.escapes === 1 ? 'vez' : 'veces'}{record.best ? ` · mejor tiempo ${formatMansionTime(record.best)}` : ''}</p>}
          </div>}
          {status === 'intro' && <div className="mn-paper-wrap">
            <div className="mn-prologue">
              <article className="mn-paper" data-testid="mn-paper" aria-label="Comienzo">
                <p>Demian despertó en una mansión desconocida, sin recordar cómo había llegado allí.</p>
                <p>Todo estaba sumido en la oscuridad. Los pasillos parecían abandonados y un silencio inquietante invadía cada habitación. Sin embargo, extraños sonidos resonaban entre las paredes.</p>
                <p>Algo se ocultaba en las sombras. Demian sabía que no estaba solo.</p>
                <p>Para escapar, deberá descubrir qué ocurrió en aquel lugar y desentrañar los oscuros secretos que esconde la mansión.</p>
                <p>Pero el tiempo corre y hay algo que debe saber:</p>
                <p className="mn-paper-warn">Tiene hasta las 3:33 de la madrugada. Si no logra escapar antes de esa hora, quedará atrapado en la mansión para toda la eternidad.</p>
              </article>
              <figure className="mn-valdemar">
                <img src={valdemar} alt="La fachada gótica de la mansión bajo los rayos de una tormenta" />
                <figcaption>Mansión Valdemar</figcaption>
              </figure>
            </div>
            <button type="button" autoFocus onClick={() => setStatus('playing')}>Comenzar</button>
          </div>}
          {status === 'paused' && <div><h2 id="mn-title">Pausa</h2><p>Guardá la partida para retomarla después desde Continuar partida. También se guarda sola cada tanto.</p>
            <label className="mn-check"><input type="checkbox" checked={reduce} onChange={e => setReduce(e.target.checked)} /> Reducir parpadeos y destellos</label>
            <div className="mn-actions"><button type="button" autoFocus onClick={() => setStatus('playing')}>Seguir</button><button type="button" className="mn-secondary" onClick={saveNow}>💾 Guardar partida</button><Link className="mn-link" to="/juegos">Salir</Link></div></div>}
        </div>}
      </div>
      <aside className="mn-panel" aria-label="Lo que llevás">
        <div className="mn-bars">
          <div className="mn-bar mn-bar--hp" aria-label={`Vida ${hud?.hp ?? MAX_HP}`}><span>❤ Vida</span><i style={{ width: `${(hud?.hp ?? MAX_HP) / MAX_HP * 100}%` }} /><b data-testid="mn-hp">{hud?.hp ?? MAX_HP}</b></div>
          <div className="mn-bar mn-bar--wax" aria-label="Luz"><span>🕯 {L?.type ? LIGHTS[L.type].name : 'Sin luz'}</span><i style={{ width: `${(L?.frac ?? 0) * 100}%` }} /><b>{L?.type ? formatMansionTime(L.left) : '—'}</b></div>
        </div>
        <section className="mn-box mn-now">
          <h3>{hud ? CHAPTERS[Math.min(hud.chapter, CHAPTERS.length - 1)].title : 'Otros Mundos 1: La Mansión Embrujada'}</h3>
          <p className="mn-mission-title" data-testid="mn-objective">{hud ? (hud.objective || '—') : 'Empezá una partida.'}</p>
          {hud?.hint && <p className="mn-mission-hint" data-testid="mn-hint">💡 {hud.hint}</p>}
        </section>
        <nav className="mn-tabs" role="tablist" aria-label="Categorías">
          {TABS.map(([id, icon, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'mn-on' : ''} title={label} onClick={() => setTab(id)}><span aria-hidden="true">{icon}</span><small>{label}</small></button>)}
        </nav>
        <section className="mn-box mn-tabbox" role="tabpanel" data-testid={`mn-tab-${tab}`}>
          {tab === 'luz' && <>
            <h3>Iluminación</h3>
            {L?.type ? <p className="mn-light-now">Llevás: <strong>{LIGHTS[L.type].name}</strong> · {formatMansionTime(L.left)} {L.on ? '' : '(apagada)'}</p> : <p className="mn-empty">No llevás ninguna luz prendida.</p>}
            <ul className="mn-sources">{(hud?.sources ?? []).map(s => <li key={s.type}><button type="button" className={L?.type === s.type ? 'mn-sel' : ''} onClick={() => act('cycle', s.type)}><img src={iconUrl(ITEMS[s.type].icon)} alt="" width={32} height={32} /><span>{LIGHTS[s.type].name}<small>{s.label} · alcance {LIGHTS[s.type].r} · {formatMansionTime(LIGHTS[s.type].dur)}</small></span></button></li>)}</ul>
            {LIGHT_ORDER.every(t => !(hud?.sources ?? []).some(s => s.type === t)) && <p className="mn-empty">Sin fuentes de luz de repuesto. Buscá velas, fósforos, aceite o pilas. Los mayordomos guardan alguna vela.</p>}
            <p className="mn-hint"><kbd>F</kbd> prende o apaga (apagada te ven menos, pero vos tampoco ves). <kbd>L</kbd> cambia de fuente. Con un fósforo se prenden los candelabros de la casa.</p>
          </>}
          {tab === 'llaves' && <><h3>Llaves</h3>{itemGrid(keysHeld)}{desc}</>}
          {tab === 'objetos' && <><h3>Objetos</h3>{itemGrid(objects)}{desc}{hud && hud.cross > 0 && <p className="mn-hint">Crucifijo: vuelve a servir en {hud.cross} s.</p>}</>}
          {tab === 'docs' && <><h3>Notas y documentos · {hud?.docs.length ?? 0}/{DOC_TOTAL}</h3>
            <ul className="mn-docs">{DOC_ORDER.map(d => hud?.docs.includes(d) ? <li key={d}><button type="button" onClick={() => readDoc(d)}>📜 {DOCS[d].title}</button></li> : <li key={d} className="mn-missing">· · ·</li>)}</ul></>}
          {tab === 'misiones' && <><h3>Misiones</h3>
            <ul className="mn-chapters">{(hud?.chapters ?? CHAPTERS.map(c => ({ title: c.title, done: false, current: false, objectives: [] }))).map((c, i) => (c.done || c.current) ? <li key={i} className={c.done ? 'mn-done' : 'mn-cur'}><strong>{c.done ? '✓ ' : ''}{c.title}</strong>
              {c.current && <ul className="mn-objectives">{c.objectives.map((o, j) => <li key={j} className={o.done ? 'mn-done' : ''}>{o.done ? '✓' : '○'} {o.label}{!o.done && o.hint && <small className="mn-obj-hint">{o.hint}</small>}</li>)}</ul>}</li> : <li key={i} className="mn-missing">· · ·</li>)}</ul>
            {(hud?.side.length ?? 0) > 0 && <><h3 className="mn-h3b">Secundarias</h3><ul className="mn-objectives">{hud!.side.map(s => <li key={s.title} className={s.done ? 'mn-done' : ''} title={s.hint}>{s.done ? '✓' : '○'} {s.title}<small>{s.hint}</small></li>)}</ul></>}
          </>}
          {tab === 'pistas' && <><h3>Evidencias</h3>
            {(hud?.evidence.length ?? 0) === 0 ? <p className="mn-empty">Todavía nada.</p> : <ul className="mn-evidence">{hud!.evidence.map(e => <li key={e}>🔍 {EVIDENCE[e]}<MansionPhoto id={e === 'retrato_cubierto' ? 'retrato_destapado' : e} /></li>)}</ul>}
            <h3 className="mn-h3b">Diario de investigación</h3>
            <ul className="mn-journal" data-testid="mn-journal">{(hud?.journal ?? []).map((j, i) => <li key={i}><small>{j.at}</small> {j.text}</li>)}</ul></>}
          {tab === 'mapa' && <><h3>Mapa · {FLOOR_NAME[mapFloor ?? hud?.floor ?? 'p1']}</h3>
            <div className="mn-floors" role="group" aria-label="Piso">{FLOOR_ORDER.map(fl => <button key={fl} type="button" disabled={!hud?.floors.includes(fl)} className={(mapFloor ?? hud?.floor) === fl ? 'mn-on' : ''} onClick={() => setMapFloor(fl)} aria-label={FLOOR_NAME[fl]}>{FLOOR_SHORT[fl]}</button>)}</div>
            <canvas ref={miniRef} className="mn-mini" aria-label="Mapa de los cuartos que recorriste" />
            <p className="mn-legend"><i className="mn-dot" /> puerta cerrada · <i className="mn-dot mn-dot--y" /> escalera · ▫ vos</p>
            {hud?.room && <p className="mn-legend">Estás en: <strong>{hud.room}</strong></p>}</>}
        </section>
      </aside>
    </div>
    <GamePad action={{ hold: tap('use'), label: 'E', aria: 'Usar o hablar' }} actionLabel="E" extra={extraBtns('use')}
      dirs={{ up: { hold: hold('up'), aria: 'Arriba' }, down: { hold: hold('down'), aria: 'Abajo' }, left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' } }} />
  </section>;
}

// Column and row in the photographic plate. The ritual spans the last row.
const photos: Record<string, [number, number, string]> = {
  edmundo: [0, 0, PORTRAIT_NAME.edmundo],
  boda: [1, 0, PORTRAIT_NAME.boda],
  elena: [2, 0, PORTRAIT_NAME.elena],
  familia: [0, 1, PORTRAIT_NAME.familia],
  retrato_destapado: [1, 1, 'La Voz con el manuscrito abierto'],
  retrato_cubierto: [2, 1, 'Un retrato bajo una tela negra'],
  foto_1: [0, 2, ITEMS.foto_1.desc],
  foto_2: [1, 2, ITEMS.foto_2.desc],
  foto_3: [2, 2, ITEMS.foto_3.desc],
  fotografia: [0, 2, ITEMS.fotografia.desc],
};

function MansionPhoto({ id }: { id: string | null }) {
  if (!id) return null;
  const photo = photos[id === 'placa_retrato' ? 'familia' : id === 'retratos_ok' ? 'foto_1' : id];
  if (!photo) return null;
  const [x, y, alt] = photo;
  return <span role="img" aria-label={alt} className="mn-photo" data-photo={id}
    style={{ backgroundPosition: (x * 50) + '% ' + (y * 50) + '%' }} />;
}
