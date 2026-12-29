// Land of Fighters: la pantalla de la pelea. El dibujo, los controles de uno o dos jugadores (teclado, joystick y pantalla),
// la máquina, la barra de arriba (energía, round y reloj) y los carteles.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { GamePad } from './GamePad';
import { TouchGrips } from './TouchGrips';
import { pixelRatio } from './fitScreen';
import { padKey, useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { POWERS, POWER_WAIT, characterOf, hurtFighter, isKick, isPower, newFighter, kindOf, noFighterInput, type CharacterId, type FighterInput, type StageId } from './landFighters';
import { newAi, think } from './landFightersAi';
import { POWER_TEXT, type PowerEvent } from './landFightersPowers';
import { COUNT_AT, DAMAGE, FULL, LAST, ROUNDS, ROUND_TIME, isDone, newMatch, percent, stepMatch, takeEvents, type Match, type MatchEvent, type Side } from './landFightersMatch';
import type { FighterView } from './landFightersView';
import { FACES } from './landFightersPics';
import { hushLof, keepLofPower, lofCountReady, playLofBell, playLofCount, playLofFall, playLofHit, playLofPain, playLofPower, playLofServo, playLofSplash, playLofStep, playLofSwing, playLofVoice, preloadLofSounds, preloadLofVoices, setLofLoop } from './sounds';

export interface FightSetup { n: number; ids: [CharacterId, CharacterId]; two: boolean; level: number; stage: StageId; title: string; labels: [string, string] }
// La sección Test: el reloj no corre, la energía se recupera sola y el rival se queda quieto.
export interface TestApi { ko: (side: Side) => void; up: () => void }
export interface TestMode { bones: boolean; slow: boolean; guard: boolean; music: boolean; crowd: boolean; panel: (api: TestApi) => ReactNode }
export interface FightResult { winner: Side; how: NonNullable<Match['how']>; hp: [number, number]; hits: [number, number]; round: number }
type Act = keyof FighterInput;
type Owner = readonly [Side, Act];

const MOVE_WASD: Record<string, Act> = { KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'down' };
const MOVE_ARROWS: Record<string, Act> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'down' };
const HIT_KEYS: Record<string, Act> = { KeyC: 'power', Space: 'block', KeyZ: 'punch', KeyJ: 'punch', KeyF: 'punch', KeyX: 'kick', KeyK: 'kick', KeyG: 'kick' };
const LEFT_KEYS: Record<string, Act> = { ...MOVE_WASD, KeyF: 'punch', KeyG: 'kick', KeyZ: 'punch', KeyX: 'kick', KeyC: 'power', KeyH: 'power', Space: 'block' };
const RIGHT_KEYS: Record<string, Act> = { ...MOVE_ARROWS, Enter: 'punch', NumpadEnter: 'punch', Numpad0: 'punch', KeyK: 'punch', ShiftRight: 'kick', NumpadDecimal: 'kick', KeyL: 'kick', KeyJ: 'block', Numpad1: 'block', KeyI: 'power', Numpad2: 'power' };
// Qué hace cada tecla y de quién es: solo, sirven las flechas y WASD; de a dos, cada uno tiene las suyas.
export function ownerOf(code: string, two: boolean): Owner | null {
  const pad = padKey(code); if (pad) return [two ? pad[0] : 0, pad[1] as Act];
  if (!two) { const a = MOVE_ARROWS[code] ?? MOVE_WASD[code] ?? HIT_KEYS[code]; return a ? [0, a] : null; }
  const l = LEFT_KEYS[code], r = RIGHT_KEYS[code]; return l ? [0, l] : r ? [1, r] : null;
}
// Los ataques que explotan: ahí se ve solo la explosión, sin la estrella del golpe.
const BLASTS = new Set<string>(['missiles', 'firePunches', 'bigFire', 'grenades']);
const STEP = 1 / 120, MUSIC = 0.45, CROWD = 0.3;
// Cuánto pesa el paso metálico: los robots grandes, fuerte; los cyborgs, menos.
const STEPS = { robot: 1, cyborg: 0.45, human: 0, creature: 0 } as const;
interface Hud { charge: [number, number]; buff: [boolean, boolean]; hp: [number, number]; clock: number; round: number; golden: boolean; phase: Match['phase'] }
interface Banner { id: number; text: string; sub?: string; kind: 'round' | 'count' | 'go' | 'ko' | 'end' }
const hudOf = (m: Match): Hud => ({ charge: m.f.map(f => Math.floor((1 - f.charge / POWER_WAIT) * 25) / 25) as [number, number], buff: m.f.map(f => f.buff > 0) as [boolean, boolean], hp: [percent(m.hp[0]), percent(m.hp[1])], clock: Math.ceil(m.clock), round: m.round, golden: m.golden, phase: m.phase });

// Las teclas de cada uno, para la ayuda.
export function Controls({ two }: { two: boolean }) {
  const K = ({ k }: { k: string }) => <kbd>{k}</kbd>;
  const row = (title: string, move: string[], punch: string[], kick: string[], block: string[], power: string) => <div className="lof-keys"><b>{title}</b>
    <span><K k={move[0]} /><K k={move[1]} /> caminar</span><span><K k={move[2]} /> saltar</span><span><K k={move[3]} /> agacharse</span>
    <span>{punch.map(k => <K key={k} k={k} />)} piña</span><span>{kick.map(k => <K key={k} k={k} />)} patada</span><span>{block.map(k => <K key={k} k={k} />)} bloquear</span><span><K k={power} /> ataque especial</span></div>;
  return two ? <div className="lof-keys-two">{row('JUGADOR 1', ['A', 'D', 'W', 'S'], ['F'], ['G'], ['ESPACIO'], 'C')}{row('JUGADOR 2', ['←', '→', '↑', '↓'], ['ENTER', 'K'], ['SHIFT', 'L'], ['J'], 'I')}</div>
    : row('CONTROLES', ['←', '→', '↑', '↓'], ['Z'], ['X'], ['ESPACIO'], 'C');
}

export function Fight({ setup, onEnd, onExit, test }: { setup: FightSetup; onEnd: (r: FightResult) => void; onExit: () => void; test?: TestMode }) {
  const { ids, two, level, stage, title, labels } = setup;
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const match = useMemo(() => newMatch(ids), [ids]);
  const input = useRef<[FighterInput, FighterInput]>([noFighterInput(), noFighterInput()]);
  const tapped = useRef<[Set<Act>, Set<Act>]>([new Set(), new Set()]); // un toque muy corto también cuenta
  const [state, setState] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const [hud, setHud] = useState<Hud>(() => hudOf(match)), [banner, setBanner] = useState<Banner | null>(null), [hurt, setHurt] = useState<[number, number]>([0, 0]);
  const live = useRef({ state, onEnd, test }); useEffect(() => { live.current = { state, onEnd, test }; });
  const testing = !!test;
  const [testApi, setTestApi] = useState<TestApi | null>(null);
  const [touch] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  useJoystick(state === 'error' ? 'menu' : state === 'loading' ? 'playing' : state, two ? JOY.fighters2 : JOY.fighters);

  const press = useCallback((side: Side, a: Act, on: boolean) => { if (on && live.current.state !== 'playing') return; input.current[side][a] = on; if (on) tapped.current[side].add(a); }, []);
  const rest = useCallback(() => { input.current = [noFighterInput(), noFighterInput()]; tapped.current.forEach(t => t.clear()); }, []);
  const togglePause = useCallback(() => { rest(); setState(s => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s)); }, [rest]);

  useEffect(() => {
    preloadLofSounds(); preloadLofVoices(ids); let frame = 0, gone = false, clean = () => {}; const ai = newAi(level);
    void import('./landFightersView').then(async ({ createFighterView }) => {
      const el = stageRef.current, canvas = canvasRef.current; if (gone || !el || !canvas) return;
      const v: FighterView = await createFighterView(canvas, ids[0], ids[1], stage); if (gone) return;
      if (testing) setTestApi({
        up: () => { for (const s of [0, 1] as const) { const f = match.f[s]; if (f.hurt === 'ko') match.f[s] = { ...newFighter(f.id), x: f.x, face: f.face, count: f.count, taken: f.taken }; } match.hp = [FULL, FULL]; v.clean(); },
        ko: side => {
          const f = match.f[side]; if (f.hurt === 'ko') return; const dir = -f.face, k = kindOf(f.id);
          v.hit({ x: f.x, y: f.y + 1.45, dir, victim: f.id, force: 1.5 }); hurtFighter(f, 'ko', dir, 4, 1);
          playLofHit(k === 'robot' || k === 'cyborg', 1.5); playLofSplash(1.5); if (k === 'human' || k === 'cyborg') playLofPain();
        },
      });
      if (testing && match.phase === 'intro') { match.phase = 'fight'; match.phaseT = 0; match.events = []; }
      const size = () => v.resize(el.clientWidth, el.clientHeight, Math.min(pixelRatio(touch ? 1.5 : 2), 2200 / Math.max(1, el.clientWidth)));
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      let last = performance.now(), time = 0, left = 0, shown = '', bannerId = 0, fell = false, ended = false, crowd = CROWD;
      const kinds = ids.map(kindOf), metal = (s: Side) => kinds[s] === 'robot' || kinds[s] === 'cyborg';
      const sound = () => { const on = !document.hidden && !ended; setLofLoop('musica', on && live.current.test?.music !== false ? MUSIC * (live.current.state === 'paused' ? 0.4 : 1) : 0); setLofLoop('publico', on && live.current.test?.crowd !== false ? crowd : 0); }; sound(); const timer = window.setInterval(sound, 250);
      const say = (text: string, kind: Banner['kind'], sub?: string) => setBanner({ id: ++bannerId, text, kind, sub });
      const name = (s: Side) => characterOf(ids[s]).name;
      const power = (e: PowerEvent) => { v.power(e, 'side' in e ? match.f[e.side].face : 1); playLofPower(e.type === 'shot' || e.type === 'boom' ? `${e.type}-${e.kind}` : e.type === 'buff' ? match.f[e.side].move === 'electric' ? 'electric' : 'aura' : e.type, 'side' in e ? e.side : 0); };
      const servo = (s: Side) => { if (metal(s)) playLofServo(kinds[s] === 'cyborg'); };
      const show = (e: MatchEvent) => {
        if (e.type === 'round') { say(e.golden ? 'ROUND DE ORO' : `ROUND ${e.round}`, 'round', e.golden ? 'El primero que pega, gana' : e.round === ROUNDS ? 'Último round' : undefined); crowd = CROWD; }
        else if (e.type === 'count') { say(String(e.n), 'count'); if (e.n === 3) playLofCount(); }
        else if (e.type === 'talk') { if (match.f[e.side].hurt !== 'ko') playLofVoice(ids[e.side], e.side); }
        else if (e.type === 'start') playLofBell(1, 1.7); // (la campana, cuando termina de decir FIGHT)
        else if (e.type === 'fight') { say('FIGHT!', 'go'); window.setTimeout(() => { if (!gone) setBanner(b => (b?.kind === 'go' ? null : b)); }, 950); }
        else if (e.type === 'shot' || e.type === 'boom' || e.type === 'stick' || e.type === 'quake' || e.type === 'buff' || e.type === 'leap' || e.type === 'flame') power(e);
        else if (e.type === 'swing' && isPower(e.move) && e.move !== 'firePunches' && e.move !== 'starPunches') { playLofPower(`start-${e.move}`, e.side); servo(e.side); }
        else if (e.type === 'swing') { playLofSwing(isKick(e.move)); servo(e.side); }
        else if (e.type === 'jump') { servo(e.side); }
        else if (e.type === 'step') playLofStep(STEPS[kinds[e.side]], e.soft);
        else if (e.type === 'block') { playLofHit(metal(e.side), 0.6, true); v.spark({ x: e.x, y: e.y, dir: e.dir, victim: ids[e.side], bare: BLASTS.has(e.move), force: 0.5 }); }
        else if (e.type === 'hit' && e.soft) v.hit({ x: e.x, y: e.y, dir: e.dir, victim: ids[e.side], bare: BLASTS.has(e.move), force: 0.22 });
        else if (e.type === 'hit') {
          const force = Math.max(0.55, Math.min(2, (e.ko ? 5.6 : e.damage / DAMAGE) / 3.6));
          v.hit({ x: e.x, y: e.y, dir: e.dir, victim: ids[e.side], bare: BLASTS.has(e.move), force }); playLofHit(metal(e.side), force); playLofSplash(force); if (kinds[e.side] === 'human' || kinds[e.side] === 'cyborg') playLofPain(); setHurt(h => (e.side ? [h[0], h[1] + 1] : [h[0] + 1, h[1]]));
        } else if (e.type === 'ko') { say('K.O.', 'ko', `${name(e.side ? 0 : 1)} noqueó a ${name(e.side)}`); crowd = 0.75; }
        else if (e.type === 'warning') playLofBell(1);
        else if (e.type === 'bell') { playLofBell(3); if (match.phase === 'break') { const [a, b] = [percent(match.hp[0]), percent(match.hp[1])]; say(`FIN DEL ROUND ${match.round}`, 'end', match.round < ROUNDS ? `${name(0)} ${a}% · ${name(1)} ${b}%` : '¡Empate! Se define en el round de oro'); } }
        else if (e.type === 'over' && match.how === 'points') { say('¡TIEMPO!', 'end', `Gana ${name(e.winner)} con ${percent(match.hp[e.winner])}% de energía`); crowd = 0.75; }
      };
      const advance = (dt: number) => {
        // el golpe final, en cámara lenta
        const slow = match.phase === 'over' && match.how !== 'points' && match.phaseT < 0.5 ? 0.35 : live.current.test?.slow ? 0.22 : 1; dt *= slow; time += dt; left += dt;
        while (left >= STEP) {
          left -= STEP; const got = ([0, 1] as const).map(s => { const i = { ...input.current[s] }; for (const a of tapped.current[s]) i[a] = true; tapped.current[s].clear(); return i; }) as [FighterInput, FighterInput];
          if (testing) { match.clock = ROUND_TIME; for (const s of [0, 1] as const) { if (match.hp[s] < 40) match.hp[s] = FULL; if (!isPower(match.f[s].move)) match.f[s].charge = 0; } got[1] = { ...noFighterInput(), block: !!live.current.test?.guard }; }
          else if (!two && match.phase === 'fight') got[1] = think(ai, match.f[1], match.f[0], { mine: match.hp[1], his: match.hp[0], left: match.clock, threat: match.shots.some(s => s.side === 0 && !s.stuck) }, STEP);
          stepMatch(match, got, STEP); for (const e of takeEvents(match)) show(e);
        }
        for (const s of [0, 1] as const) { const f = match.f[s]; keepLofPower(s, f.move === 'barrage' || f.move === 'flame' || (f.buff > 0 && f.hurt !== 'ko')); }
        const loser = match.f.find(f => f.hurt === 'ko'); if (!loser) fell = false; if (loser && !fell && loser.hurtT > 0.52) { fell = true; playLofFall(); }
        const key = JSON.stringify(hudOf(match)); if (key !== shown) { shown = key; setHud(hudOf(match)); }
        if (isDone(match) && !ended) { ended = true; live.current.onEnd({ winner: match.winner!, how: match.how!, hp: [percent(match.hp[0]), percent(match.hp[1])], hits: [...match.hits], round: match.round }); }
        return dt;
      };
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = live.current.state === 'paused' ? 0 : Math.min(match.phase === 'intro' ? 0.3 : 0.05, Math.max(0, now - last) / 1000); last = now; // (en el conteo no se saltea tiempo: el cartel va con la voz)
        if (live.current.state === 'paused') { hushLof(); if (match.phase === 'intro' && match.phaseT > COUNT_AT) match.phaseT = COUNT_AT; // (si pausan en pleno conteo, al volver se cuenta de nuevo)
          keepLofPower(0, false); keepLofPower(1, false); }
        const real = dt ? advance(dt) : 0; v.setBones(!!live.current.test?.bones); v.render(match.f[0], match.f[1], time, real, match.shots);
      };
      if (import.meta.env.DEV) (window as unknown as { __lof?: unknown }).__lof = { // (para revisar un instante exacto en desarrollo)
        match, view: v, fighter: () => match.f[0], foe: () => match.f[1], hold: (a: Act, on: boolean, side: Side = 0) => { input.current[side][a] = on; if (on) tapped.current[side].add(a); },
        manual: () => cancelAnimationFrame(frame), step: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) v.render(match.f[0], match.f[1], time, advance(1 / 60), match.shots); },
      };
      const from = performance.now(); while (!testing && !lofCountReady() && performance.now() - from < 2500) await new Promise(r => setTimeout(r, 60)); // (que el primer conteo ya esté cargado)
      if (gone) { ro.disconnect(); clearInterval(timer); return; }
      last = performance.now(); frame = requestAnimationFrame(loop); setState('playing');
      clean = () => { ro.disconnect(); clearInterval(timer); };
    }).catch(() => { if (!gone) setState('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); keepLofPower(0, false); keepLofPower(1, false); hushLof(); clean(); setLofLoop('musica', 0); setLofLoop('publico', 0); };
  }, [ids, level, match, stage, two, touch, testing]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const down = e.type === 'keydown', now = live.current.state;
      if (down && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); togglePause(); return; }
      const o = ownerOf(e.code, two); if (!o || (down && now !== 'playing')) return;
      e.preventDefault(); if (!e.repeat) press(o[0], o[1], down);
    };
    const hide = () => { if (document.hidden) { rest(); setState(s => (s === 'playing' ? 'paused' : s)); } };
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', rest); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', rest); document.removeEventListener('visibilitychange', hide); };
  }, [press, rest, togglePause, two]);

  const hold = (a: Act, side: Side = 0) => ({
    onPointerDown: (e: RPointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); press(side, a, true); },
    onPointerUp: () => press(side, a, false), onPointerCancel: () => press(side, a, false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const kick = <button type="button" className="kf-cast" aria-label="Patada" {...hold('kick')}>🦵</button>;
  const extra = <>{kick}<button type="button" className="kf-cast lof-shield" aria-label="Bloquear" {...hold('block')}>🛡️</button><button type="button" className={`kf-cast lof-power-key${hud.charge[0] >= 1 ? '' : ' kf-cast--off'}`} aria-label="Ataque especial" {...hold('power')}>⚡</button></>;
  const who = (s: Side) => { const c = characterOf(ids[s]), hp = hud.hp[s], low = hp <= LAST && hp > 0; return <div className={`lof-hud-side lof-hud-side--${s + 1}${low ? ' lof-hud-side--low' : ''}`}>
    <img src={FACES[ids[s]]} alt="" draggable={false} />
    <div><span className="lof-hud-name"><b>{c.name}</b><small>{low ? '¡A UN GOLPE DEL K.O.!' : labels[s]}</small></span>
      <div key={hurt[s]} className={`lof-life${hurt[s] ? ' lof-life--hit' : ''}`} role="meter" aria-label={`Energía de ${c.name}`} aria-valuemin={0} aria-valuemax={FULL} aria-valuenow={hp}><u style={{ width: `${hp}%` }} /><i style={{ width: `${hp}%` }} /><em style={{ [s ? 'right' : 'left']: `${LAST}%` }} /><span data-testid={`lof-life-${s}`}>{hp}%</span></div>
      <div className={`lof-charge${hud.charge[s] >= 1 ? ' lof-charge--ready' : ''}${hud.buff[s] ? ' lof-charge--buff' : ''}`} role="meter" aria-label={`Ataque especial de ${c.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.charge[s] * 100)}><i style={{ width: `${hud.charge[s] * 100}%` }} /><span>{hud.buff[s] ? 'DOBLE DAÑO' : hud.charge[s] >= 1 ? '⚡ ESPECIAL LISTO' : ''}</span></div></div>
  </div>; };
  const pad = (s: Side) => <div className={`lof-pad lof-pad--${s + 1}`} aria-label={`Controles del jugador ${s + 1}`}>
    <div className="lof-pad-move">{([['jump', '▲'], ['left', '◀'], ['down', '▼'], ['right', '▶']] as const).map(([a, t]) => <button key={a} type="button" className={`lof-pad-${a}`} aria-label={`${{ jump: 'Saltar', left: 'Izquierda', down: 'Agacharse', right: 'Derecha' }[a]} (jugador ${s + 1})`} {...hold(a, s)}>{t}</button>)}</div>
    <div className="lof-pad-hit"><button type="button" className="lof-pad-kick" aria-label={`Patada (jugador ${s + 1})`} {...hold('kick', s)}>🦵</button><button type="button" className="lof-pad-block" aria-label={`Bloquear (jugador ${s + 1})`} {...hold('block', s)}>🛡️</button><button type="button" className="lof-pad-punch" aria-label={`Piña (jugador ${s + 1})`} {...hold('punch', s)}>👊</button><button type="button" className={`lof-pad-power${hud.charge[s] >= 1 ? '' : ' lof-pad-power--off'}`} aria-label={`Ataque especial (jugador ${s + 1})`} {...hold('power', s)}>⚡</button></div>
  </div>;

  return <>
    {!two && <TouchGrips actionLabel="👊" actionKey="z" extra={extra} />}
    <div className="lof-hud">
      {who(0)}
      <div className="lof-hud-mid"><span>{title}</span><strong className={hud.clock <= 10 && !hud.golden ? 'lof-hurry' : ''} data-testid="lof-clock">{hud.golden || testing ? '∞' : hud.clock}</strong>
        <small data-testid="lof-round">{testing ? 'MOVIMIENTOS' : hud.golden ? 'ROUND DE ORO' : `ROUND ${hud.round}`}</small><span className="lof-dots" aria-hidden="true">{Array.from({ length: ROUNDS }, (_, i) => <i key={i} className={i < hud.round - 1 ? 'done' : i === hud.round - 1 ? 'now' : ''} />)}</span></div>
      {who(1)}
      <div className="lof-tools"><button type="button" className="lof-pause" aria-label={state === 'paused' ? 'Seguir' : 'Pausa'} onClick={e => { e.currentTarget.blur(); togglePause(); }}>{state === 'paused' ? '▶' : '❚❚'}</button><button type="button" className="runner-back lof-pause" aria-label="Salir al menú" title="Salir al menú" onClick={onExit}>⌂</button></div>
    </div>
    <div className="runner-stage lof-stage" ref={stageRef}>
      <canvas ref={canvasRef} className="lof-canvas" role="img" aria-label={`${characterOf(ids[0]).name} contra ${characterOf(ids[1]).name} en el ${stage === 'hangar' ? 'hangar' : 'octágono'}`} data-testid="lof-canvas" />
      {banner && state !== 'loading' && <div key={banner.id} className={`lof-banner lof-banner--${banner.kind}`} role="status" data-testid="lof-banner">{banner.text}{banner.sub && <small>{banner.sub}</small>}</div>}
      {state === 'loading' && <div className="runner-overlay" role="status"><div><h2>Preparando la pelea…</h2></div></div>}
      {state === 'error' && <div className="runner-overlay" role="alert"><div><h2>No se pudieron cargar los dibujos</h2><p>Revisá la conexión y probá de nuevo.</p><button type="button" className="lof-go" onClick={onExit}>Volver al menú</button></div></div>}
      {state === 'paused' && <div className="runner-overlay" role="dialog" aria-label="Pausa"><div><h2>Pausa</h2><Controls two={two} /><p>Son {ROUNDS} rounds de {ROUND_TIME / 60} minuto. La guardia alta aguanta los golpes altos, pero no los bajos (salvo agachado). Agachado esquivás los golpes altos y saltando, los bajos. {characterOf(ids[0]).name}, con la C: {POWER_TEXT[POWERS[ids[0]]].toLowerCase()}. Dos veces la flecha de atrás: paso rápido para atrás. Con {LAST}% de energía quedás a un golpe del K.O.</p>
        <div className="lof-row"><button type="button" className="lof-ghost kf-secondary" onClick={onExit}>Abandonar</button><button type="button" className="lof-go" autoFocus onClick={togglePause}>Seguir</button></div></div></div>}
      {test && testApi && test.panel(testApi)}
      {two && touch && <div className="lof-pads">{pad(0)}{pad(1)}</div>}
    </div>
    {!two && <GamePad action={{ hold: hold('punch'), label: 'Piña' }} actionLabel="👊" extra={<div className="lof-extra">{extra}</div>}
      dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('jump'), aria: 'Saltar' }, down: { hold: hold('down'), aria: 'Agacharse' } }} />}
  </>;
}
