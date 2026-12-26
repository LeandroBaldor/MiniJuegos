import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GamePad } from './GamePad';
import { TouchGrips } from './TouchGrips';
import { fitScale, pixelRatio, useFitScreen } from './fitScreen';
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { newFighter, noFighterInput, stepFighter, type Fighter, type FighterInput } from './landFighters';
import type { FighterView } from './landFightersView';
import './landFighters.css';

// Land of Fighters (en construcción): por ahora, el luchador base en la sala de prueba. Camina, salta, tira piñas y
// patadas. Las estructuras de robot se van a enganchar a sus huesos (`view.bone('foreL')`, etc.).
type Act = keyof FighterInput;
const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump',
  Space: 'punch', KeyZ: 'punch', KeyJ: 'punch', KeyX: 'kick', KeyK: 'kick',
};
const STEP = 1 / 120;

export function LandOfFighters() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<FighterView | null>(null), fighter = useRef<Fighter>(newFighter()), input = useRef(noFighterInput());
  const tapped = useRef(new Set<Act>()); // un toque muy corto también cuenta
  const [state, setState] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const [bones, setBones] = useState(false), [slow, setSlow] = useState(false);
  const live = useRef({ paused: false, slow: false });
  useEffect(() => { live.current = { paused: state === 'paused', slow }; }, [state, slow]);
  useJoystick(state === 'loading' || state === 'error' ? 'menu' : state, JOY.fighters);
  const press = useCallback((a: Act, on: boolean) => { if (on && live.current.paused) return; input.current[a] = on; if (on) tapped.current.add(a); }, []);
  const togglePause = useCallback(() => { input.current = noFighterInput(); tapped.current.clear(); setState(s => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s)); }, []);

  useEffect(() => {
    let frame = 0, gone = false, clean = () => {};
    void import('./landFightersView').then(({ createFighterView }) => {
      const el = stageRef.current, canvas = canvasRef.current; if (gone || !el || !canvas) return;
      const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
      const v = view.current = createFighterView(canvas, touch ? 0.0088 : 0.0072);
      const size = () => v.resize(el.clientWidth, el.clientHeight, Math.min(pixelRatio(touch ? 1.5 : 2), 2200 / Math.max(1, el.clientWidth)));
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      let last = performance.now(), time = 0, left = 0;
      const advance = (dt: number) => {
        time += dt; left += dt;
        while (left >= STEP) { left -= STEP; const i = { ...input.current }; for (const a of tapped.current) i[a] = true; tapped.current.clear(); stepFighter(fighter.current, i, STEP); }
      };
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = Math.min(0.05, Math.max(0, now - last) / 1000) * (live.current.slow ? 0.2 : 1); last = now;
        if (live.current.paused) { v.render(fighter.current, time, 0); return; }
        advance(dt); v.render(fighter.current, time, dt);
      };
      if (import.meta.env.DEV) (window as unknown as { __lof?: unknown }).__lof = { // (para revisar un instante exacto en desarrollo)
        fighter: () => fighter.current, view: v, hold: (a: Act, on: boolean) => press(a, on),
        manual: () => cancelAnimationFrame(frame), step: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) { advance(1 / 60); v.render(fighter.current, time, 1 / 60); } },
      };
      frame = requestAnimationFrame(loop); setState('playing');
      clean = () => { ro.disconnect(); v.dispose(); view.current = null; };
    }).catch(() => { if (!gone) setState('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); clean(); };
  }, [press]);
  useEffect(() => { view.current?.setBones(bones); }, [bones]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const down = e.type === 'keydown';
      if (down && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); togglePause(); return; }
      const a = KEYS[e.code]; if (!a || (down && live.current.paused)) return;
      e.preventDefault(); if (!e.repeat) press(a, down);
    };
    const off = () => { input.current = noFighterInput(); };
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', off);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', off); };
  }, [press, togglePause]);

  const hold = (a: Act) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); press(a, true); },
    onPointerUp: () => press(a, false), onPointerCancel: () => press(a, false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  // Arrastrando se mira al luchador desde cualquier lado; con doble clic vuelve la cámara de siempre.
  const drag = useRef<[number, number] | null>(null);
  const orbit = {
    onPointerDown: (e: React.PointerEvent) => { drag.current = [e.clientX, e.clientY]; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (!drag.current) return; const k = fitScale(); view.current?.orbit((e.clientX - drag.current[0]) / k, (e.clientY - drag.current[1]) / k); drag.current = [e.clientX, e.clientY]; },
    onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; }, onDoubleClick: () => view.current?.resetCamera(),
    onWheel: (e: React.WheelEvent) => view.current?.zoom(e.deltaY),
  };
  const kick = <button type="button" className="kf-cast" aria-label="Patada" {...hold('kick')}>🦵</button>;
  const ready = state === 'playing' || state === 'paused';
  const toggle = (set: typeof setBones) => (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.blur(); set(v => !v); }; // (sin el foco: la barra espaciadora es la piña)

  return <section className="runner lof" style={fit} aria-label="Land of Fighters">
    <TouchGrips actionLabel="👊" extra={kick} />
    <div className="runner-bar">
      <Link className="runner-back" to="/juegos">‹ Juegos</Link>
      <h1>Land of Fighters <span className="lof-wip">En construcción</span></h1>
      {ready && <>
        <button type="button" aria-pressed={bones} onClick={toggle(setBones)}>Esqueleto</button>
        <button type="button" aria-pressed={slow} onClick={toggle(setSlow)}>Cámara lenta</button>
        <button type="button" onClick={e => { e.currentTarget.blur(); togglePause(); }}>{state === 'playing' ? 'Pausa' : 'Seguir'}</button>
      </>}
    </div>
    <div className="runner-stage lof-stage" ref={stageRef}>
      <canvas ref={canvasRef} role="img" aria-label="El luchador en la sala de prueba" data-testid="lof-canvas" {...orbit} />
      {ready && <p className="lof-help"><span><kbd>←</kbd><kbd>→</kbd> caminar</span><span><kbd>↑</kbd> saltar</span><span><kbd>Z</kbd> piña</span><span><kbd>X</kbd> patada</span><span>arrastrar y rueda: girar y acercar la cámara</span></p>}
      {state === 'loading' && <div className="runner-overlay" role="status"><div><h2>Armando al luchador…</h2></div></div>}
      {state === 'error' && <div className="runner-overlay" role="alert"><div><h2>No se pudo mostrar en 3D</h2><p>Este navegador no tiene activados los gráficos 3D (WebGL). Probá con Chrome o activá la aceleración por hardware.</p></div></div>}
      {state === 'paused' && <div className="runner-overlay"><div><h2>Pausa</h2><button type="button" autoFocus onClick={togglePause}>Seguir</button></div></div>}
    </div>
    {state === 'playing' && <GamePad action={{ hold: hold('punch'), label: 'Piña' }} actionLabel="👊" extra={kick}
      dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('jump'), aria: 'Saltar' } }} />}
  </section>;
}
