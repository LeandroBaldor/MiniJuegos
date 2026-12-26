import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GamePad } from './GamePad';
import { TouchGrips } from './TouchGrips';
import { pixelRatio, useFitScreen } from './fitScreen';
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { CHARACTERS, STAGES, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput, type StageId } from './landFighters';
import type { FighterView } from './landFightersView';
import './landFighters.css';

// Land of Fighters (en construcción), en 2D: se elige un personaje y un escenario (el octágono o el hangar) y se lo prueba. Camina, salta, se agacha, tira piñas
// y patadas (también bajas) y mira siempre al rival, que por ahora está parado en guardia. El Modelo (humano) es la base del esqueleto y las poses; los demás usan las mismas con sus medidas.
type Act = keyof FighterInput;
type Screen = 'select' | 'loading' | 'playing' | 'paused' | 'error';
const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', ArrowDown: 'down', KeyS: 'down',
  Space: 'punch', KeyZ: 'punch', KeyJ: 'punch', KeyX: 'kick', KeyK: 'kick',
};
const STEP = 1 / 120, START = 0.95; // (START: a qué distancia del centro arranca cada uno)

// El personaje en su tarjeta, en guardia; el que está marcado muestra una piña y una patada cada tanto.
function Preview({ id, active }: { id: CharacterId; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), live = useRef(active);
  useEffect(() => { live.current = active; }, [active]);
  useEffect(() => {
    let frame = 0, gone = false;
    void import('./landFightersView').then(async ({ loadPuppet, drawShadow }) => {
      const puppet = await loadPuppet(id), c = ref.current, ctx = c?.getContext('2d'); if (gone || !c || !ctx) return;
      const f = newFighter(id), k = pixelRatio(2); let last = performance.now(), time = 0, left = 0, next = 0.7, n = 0, tick = 0;
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop); if (!live.current && tick++ % 4) return; // (los que no están marcados se mueven con menos cuadros: son muchos)
        const dt = Math.min(0.08, Math.max(0, now - last) / 1000); last = now; time += dt; left += dt;
        const i = noFighterInput(); if (live.current && (next -= dt) <= 0) { next = 1.7; i[n++ % 2 ? 'kick' : 'punch'] = true; }
        while (left >= STEP) { left -= STEP; stepFighter(f, i, STEP); i.punch = i.kick = false; }
        const w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const m = Math.min(h / 2.7, w / 2.25); ctx.setTransform(m, 0, 0, -m, w * 0.49, h * 0.93); ctx.imageSmoothingQuality = 'high'; ctx.clearRect(-9, -9, 18, 18);
        drawShadow(ctx, id, 0); puppet.draw(ctx, f, time, dt);
      };
      frame = requestAnimationFrame(loop); c.dataset.ready = 'true';
    }).catch(() => {});
    return () => { gone = true; cancelAnimationFrame(frame); };
  }, [id]);
  return <canvas ref={ref} aria-hidden="true" />;
}

export function LandOfFighters() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), cardsRef = useRef<HTMLDivElement>(null);
  const view = useRef<FighterView | null>(null), fighter = useRef<Fighter>(newFighter()), foe = useRef<Fighter>(newFighter()), input = useRef(noFighterInput());
  const tapped = useRef(new Set<Act>()); // un toque muy corto también cuenta
  const [screen, setScreen] = useState<Screen>('select'), [cursor, setCursor] = useState(0), [picked, setPicked] = useState<CharacterId | null>(null), [rival, setRival] = useState<CharacterId>('champ'), [stage, setStage] = useState<StageId>('octagono');
  const [bones, setBones] = useState(false), [slow, setSlow] = useState(false);
  const live = useRef({ screen, slow, cursor, bones });
  useEffect(() => { live.current = { screen, slow, cursor, bones }; }, [screen, slow, cursor, bones]);
  useJoystick(screen === 'playing' || screen === 'paused' ? screen : 'menu', JOY.fighters);
  const press = useCallback((a: Act, on: boolean) => { if (on && live.current.screen !== 'playing') return; input.current[a] = on; if (on) tapped.current.add(a); }, []);
  const rest = useCallback(() => { input.current = noFighterInput(); tapped.current.clear(); }, []);
  const togglePause = useCallback(() => { rest(); setScreen(s => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s)); }, [rest]);
  const choose = useCallback((i: number) => { rest(); setCursor(i); setPicked(CHARACTERS[i].id); setRival(r => (r === CHARACTERS[i].id ? CHARACTERS[(i + 1) % CHARACTERS.length].id : r)); setScreen('loading'); }, [rest]);
  const nextRival = useCallback(() => { rest(); setRival(r => { const at = CHARACTERS.findIndex(c => c.id === r), to = CHARACTERS[(at + 1) % CHARACTERS.length].id; return to === picked ? CHARACTERS[(at + 2) % CHARACTERS.length].id : to; }); }, [rest, picked]);
  const nextStage = useCallback(() => setStage(s => STAGES[(STAGES.findIndex(v => v.id === s) + 1) % STAGES.length].id), []);
  const back = useCallback(() => { rest(); setPicked(null); setScreen('select'); }, [rest]);

  useEffect(() => {
    if (!picked) return;
    let frame = 0, gone = false, clean = () => {}; fighter.current = { ...newFighter(picked), x: -START }; foe.current = { ...newFighter(rival), x: START, face: -1 };
    void import('./landFightersView').then(async ({ createFighterView }) => {
      const el = stageRef.current, canvas = canvasRef.current; if (gone || !el || !canvas) return;
      const v = await createFighterView(canvas, picked, rival, stage); if (gone) return;
      view.current = v; v.setBones(live.current.bones);
      const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
      const size = () => v.resize(el.clientWidth, el.clientHeight, Math.min(pixelRatio(touch ? 1.5 : 2), 2200 / Math.max(1, el.clientWidth)));
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      let last = performance.now(), time = 0, left = 0;
      const advance = (dt: number) => {
        time += dt; left += dt;
        while (left >= STEP) { left -= STEP; const i = { ...input.current }; for (const a of tapped.current) i[a] = true; tapped.current.clear(); stepFighter(fighter.current, i, STEP, foe.current); stepFighter(foe.current, noFighterInput(), STEP, { ...fighter.current, y: -9 }); } // (el rival no se corre: lo esquiva el que se mueve)
      };
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = live.current.screen === 'paused' ? 0 : Math.min(0.05, Math.max(0, now - last) / 1000) * (live.current.slow ? 0.2 : 1); last = now;
        if (dt) advance(dt); v.render(fighter.current, foe.current, time, dt);
      };
      if (import.meta.env.DEV) (window as unknown as { __lof?: unknown }).__lof = { // (para revisar un instante exacto en desarrollo)
        fighter: () => fighter.current, foe: () => foe.current, view: v, hold: (a: Act, on: boolean) => press(a, on),
        manual: () => cancelAnimationFrame(frame), step: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) { advance(1 / 60); v.render(fighter.current, foe.current, time, 1 / 60); } },
      };
      frame = requestAnimationFrame(loop); setScreen('playing');
      clean = () => { ro.disconnect(); view.current = null; };
    }).catch(() => { if (!gone) setScreen('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); clean(); };
  }, [picked, rival, stage, press]);
  useEffect(() => { view.current?.setBones(bones); }, [bones]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const down = e.type === 'keydown', now = live.current.screen;
      if (now === 'select') { // las flechas marcan, ENTER o ESPACIO eligen, E cambia el escenario
        if (!down || e.repeat) return;
        const step = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
        const row = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
        if (row) { // a la fila de abajo o de arriba, según cuántas tarjetas entran por fila
          e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); const grid = cardsRef.current, cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1;
          setCursor(c => { const to = c + row * cols; return to >= 0 && to < CHARACTERS.length ? to : c; });
        } else if (e.code === 'KeyE') { e.preventDefault(); nextStage(); }
        else if (step) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); setCursor(c => (c + step + CHARACTERS.length) % CHARACTERS.length); }
        else if ((e.code === 'Enter' || e.code === 'Space') && !(document.activeElement as HTMLElement | null)?.matches('a, button')) { e.preventDefault(); choose(live.current.cursor); }
        return;
      }
      if (down && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); togglePause(); return; }
      const a = KEYS[e.code]; if (!a || now === 'error' || (down && now === 'paused')) return;
      e.preventDefault(); if (!e.repeat) press(a, down);
    };
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', rest);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', rest); };
  }, [press, rest, togglePause, choose, nextStage]);

  const hold = (a: Act) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); press(a, true); },
    onPointerUp: () => press(a, false), onPointerCancel: () => press(a, false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const kick = <button type="button" className="kf-cast" aria-label="Patada" {...hold('kick')}>🦵</button>;
  const ready = screen === 'playing' || screen === 'paused';
  const toggle = (set: typeof setBones) => (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.blur(); set(v => !v); }; // (sin el foco: la barra espaciadora es la piña)

  return <section className="runner lof" style={fit} aria-label="Land of Fighters">
    <TouchGrips actionLabel={screen === 'select' ? 'Elegir' : '👊'} extra={ready ? kick : undefined} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Land of Fighters <span className="lof-wip">En construcción</span></h1>
      {ready && <>
        <button type="button" onClick={back}>Personajes</button>
        <button type="button" aria-label={`Cambiar rival (${CHARACTERS.find(c => c.id === rival)!.name})`} onClick={e => { e.currentTarget.blur(); nextRival(); }}>Rival</button>
        <button type="button" aria-pressed={bones} onClick={toggle(setBones)}>Esqueleto</button>
        <button type="button" aria-pressed={slow} onClick={toggle(setSlow)}>Cámara lenta</button>
        <button type="button" onClick={e => { e.currentTarget.blur(); togglePause(); }}>{screen === 'playing' ? 'Pausa' : 'Seguir'}</button>
      </>}
    </div>
    <div className="runner-stage lof-stage" ref={stageRef}>
      {picked && <canvas key={picked + rival + stage} ref={canvasRef} className="lof-canvas" role="img" aria-label={`${CHARACTERS.find(c => c.id === picked)!.name} en el ${stage === 'hangar' ? 'hangar' : 'octágono'}`} data-testid="lof-canvas" />}
      {ready && <p className="lof-help"><span><kbd>←</kbd><kbd>→</kbd> caminar</span><span><kbd>↑</kbd> saltar</span><span><kbd>↓</kbd> agacharse</span><span><kbd>Z</kbd> piña</span><span><kbd>X</kbd> patada</span></p>}
      {screen === 'select' && <div className="runner-overlay lof-select">
        <h2>Elegí tu personaje</h2>
        <div className="lof-cards" ref={cardsRef}>
          {CHARACTERS.map((c, i) => <button key={c.id} type="button" className={`lof-card${i === cursor ? ' lof-card--on' : ''}`} aria-label={`Elegir ${c.name}`} data-testid={`lof-card-${c.id}`} onPointerMove={e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setCursor(i); }} onFocus={() => setCursor(i)} onClick={() => choose(i)}>
            <Preview id={c.id} active={i === cursor} /><strong>{c.name}</strong><span>{c.text}</span>
          </button>)}
        </div>
        <div className="lof-stages" role="group" aria-label="Escenario"><span>Escenario</span>
          {STAGES.map(s => <button key={s.id} type="button" aria-pressed={s.id === stage} onClick={e => { e.currentTarget.blur(); setStage(s.id); }}>{s.name}</button>)}
        </div>
        <p className="lof-tip"><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> cambiar <kbd>ENTER</kbd> elegir <kbd>E</kbd> escenario</p>
      </div>}
      {screen === 'loading' && <div className="runner-overlay" role="status"><div><h2>Preparando la pelea…</h2></div></div>}
      {screen === 'error' && <div className="runner-overlay" role="alert"><div><h2>No se pudieron cargar los dibujos</h2><p>Revisá la conexión y probá de nuevo.</p><button type="button" onClick={back}>Volver a los personajes</button></div></div>}
      {screen === 'paused' && <div className="runner-overlay"><div><h2>Pausa</h2><button type="button" autoFocus onClick={togglePause}>Seguir</button></div></div>}
    </div>
    {screen === 'playing' && <GamePad action={{ hold: hold('punch'), label: 'Piña' }} actionLabel="👊" extra={kick}
      dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('jump'), aria: 'Saltar' }, down: { hold: hold('down'), aria: 'Agacharse' } }} />}
  </section>;
}
