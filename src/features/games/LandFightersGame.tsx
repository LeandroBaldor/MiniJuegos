import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GamePad } from './GamePad';
import { TouchGrips } from './TouchGrips';
import { fitScale, pixelRatio, useFitScreen } from './fitScreen';
import { useJoystick } from './joystick';
import { JOY } from './joystickProfiles';
import { CHARACTERS, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput } from './landFighters';
import type { FighterView } from './landFightersView';
import './landFighters.css';

// Land of Fighters (en construcción), en 3D: se elige un personaje y se lo prueba en el hangar. Camina, salta, tira piñas
// y patadas. El Modelo (humano) es la base del esqueleto y las poses; los robots usan las mismas con sus medidas.
type Act = keyof FighterInput;
type Screen = 'select' | 'loading' | 'playing' | 'paused' | 'error';
const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump',
  Space: 'punch', KeyZ: 'punch', KeyJ: 'punch', KeyX: 'kick', KeyK: 'kick',
};
const STEP = 1 / 120;
const isTouch = () => !!window.matchMedia?.('(pointer: coarse)').matches;
const detail = () => (isTouch() ? 0.0098 : 0.0076); // (el tamaño de los cuadraditos de la malla del Modelo)

export function LandOfFighters() {
  const fit = useFitScreen();
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<FighterView | null>(null), fighter = useRef<Fighter>(newFighter()), input = useRef(noFighterInput());
  const tapped = useRef(new Set<Act>()); // un toque muy corto también cuenta
  const [screen, setScreen] = useState<Screen>('select'), [cursor, setCursor] = useState(0), [picked, setPicked] = useState<CharacterId | null>(null);
  const [bones, setBones] = useState(false), [slow, setSlow] = useState(false);
  const live = useRef({ screen, slow, cursor, bones });
  useEffect(() => { live.current = { screen, slow, cursor, bones }; }, [screen, slow, cursor, bones]);
  useJoystick(screen === 'playing' || screen === 'paused' ? screen : 'menu', JOY.fighters);
  const press = useCallback((a: Act, on: boolean) => { if (on && live.current.screen !== 'playing') return; input.current[a] = on; if (on) tapped.current.add(a); }, []);
  const rest = useCallback(() => { input.current = noFighterInput(); tapped.current.clear(); }, []);
  const togglePause = useCallback(() => { rest(); setScreen(s => (s === 'playing' ? 'paused' : s === 'paused' ? 'playing' : s)); }, [rest]);
  const choose = useCallback((i: number) => { rest(); setCursor(i); setPicked(CHARACTERS[i].id); setScreen('loading'); }, [rest]);
  const back = useCallback(() => { rest(); setPicked(null); setScreen('select'); }, [rest]);

  // Las tarjetas: cada personaje en guardia; el que está marcado muestra una piña, una patada y un salto.
  const cards = useRef<(HTMLCanvasElement | null)[]>([]), choosing = screen === 'select';
  useEffect(() => {
    if (!choosing) return;
    let frame = 0, gone = false, clean = () => {};
    void import('./landFightersView').then(({ createShowroom }) => {
      if (gone) return; const room = createShowroom(); clean = room.dispose;
      CHARACTERS.forEach((c, i) => { const el = cards.current[i]; if (el) room.add(c.id, el, detail()).catch(() => {}); });
      const loop = (now: number) => { frame = requestAnimationFrame(loop); room.frame(now, live.current.cursor, pixelRatio(isTouch() ? 1.25 : 1.5)); }; frame = requestAnimationFrame(loop);
    }).catch(() => { if (!gone) setScreen('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); clean(); };
  }, [choosing]);

  useEffect(() => {
    if (!picked) return;
    let frame = 0, gone = false, clean = () => {}; fighter.current = newFighter(picked);
    void import('./landFightersView').then(async ({ createFighterView }) => {
      const el = stageRef.current, canvas = canvasRef.current; if (gone || !el || !canvas) return;
      const v = await createFighterView(canvas, picked, detail()); if (gone) { v.dispose(); return; }
      view.current = v; v.setBones(live.current.bones);
      const size = () => v.resize(el.clientWidth, el.clientHeight, Math.min(pixelRatio(isTouch() ? 1.5 : 2), 2200 / Math.max(1, el.clientWidth)));
      size(); const ro = new ResizeObserver(size); ro.observe(el);
      let last = performance.now(), time = 0, left = 0;
      const advance = (dt: number) => {
        time += dt; left += dt;
        while (left >= STEP) { left -= STEP; const i = { ...input.current }; for (const a of tapped.current) i[a] = true; tapped.current.clear(); stepFighter(fighter.current, i, STEP); }
      };
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        const dt = live.current.screen === 'paused' ? 0 : Math.min(0.05, Math.max(0, now - last) / 1000) * (live.current.slow ? 0.2 : 1); last = now;
        if (dt) advance(dt); v.render(fighter.current, time, dt);
      };
      if (import.meta.env.DEV) (window as unknown as { __lof?: unknown }).__lof = { // (para revisar un instante exacto en desarrollo)
        fighter: () => fighter.current, view: v, hold: (a: Act, on: boolean) => press(a, on),
        manual: () => cancelAnimationFrame(frame), step: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) { advance(1 / 60); v.render(fighter.current, time, 1 / 60); } },
      };
      frame = requestAnimationFrame(loop); setScreen('playing');
      clean = () => { ro.disconnect(); v.dispose(); view.current = null; };
    }).catch(() => { if (!gone) setScreen('error'); });
    return () => { gone = true; cancelAnimationFrame(frame); clean(); };
  }, [picked, press]);
  useEffect(() => { view.current?.setBones(bones); }, [bones]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const down = e.type === 'keydown', now = live.current.screen;
      if (now === 'select') { // ← → marcan, ENTER o ESPACIO eligen
        if (!down || e.repeat) return;
        const step = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
        if (step) { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); setCursor(c => (c + step + CHARACTERS.length) % CHARACTERS.length); }
        else if ((e.code === 'Enter' || e.code === 'Space') && !(document.activeElement as HTMLElement | null)?.matches('a, button')) { e.preventDefault(); choose(live.current.cursor); }
        return;
      }
      if (down && !e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); togglePause(); return; }
      const a = KEYS[e.code]; if (!a || now === 'error' || (down && now === 'paused')) return;
      e.preventDefault(); if (!e.repeat) press(a, down);
    };
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', rest);
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', rest); };
  }, [press, rest, togglePause, choose]);

  const hold = (a: Act) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); press(a, true); },
    onPointerUp: () => press(a, false), onPointerCancel: () => press(a, false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  // Arrastrando se mira al personaje desde cualquier lado; con doble clic vuelve la cámara de siempre.
  const drag = useRef<[number, number] | null>(null);
  const orbit = {
    onPointerDown: (e: React.PointerEvent) => { drag.current = [e.clientX, e.clientY]; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (!drag.current) return; const k = fitScale(); view.current?.orbit((e.clientX - drag.current[0]) / k, (e.clientY - drag.current[1]) / k); drag.current = [e.clientX, e.clientY]; },
    onPointerUp: () => { drag.current = null; }, onPointerCancel: () => { drag.current = null; }, onDoubleClick: () => view.current?.resetCamera(), onWheel: (e: React.WheelEvent) => view.current?.zoom(e.deltaY),
  };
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
        <button type="button" aria-pressed={bones} onClick={toggle(setBones)}>Esqueleto</button>
        <button type="button" aria-pressed={slow} onClick={toggle(setSlow)}>Cámara lenta</button>
        <button type="button" onClick={e => { e.currentTarget.blur(); togglePause(); }}>{screen === 'playing' ? 'Pausa' : 'Seguir'}</button>
      </>}
    </div>
    <div className="runner-stage lof-stage" ref={stageRef}>
      {picked && <canvas key={picked} ref={canvasRef} className="lof-canvas" role="img" aria-label={`${CHARACTERS.find(c => c.id === picked)!.name} en el hangar`} data-testid="lof-canvas" {...orbit} />}
      {ready && <p className="lof-help"><span><kbd>←</kbd><kbd>→</kbd> caminar</span><span><kbd>↑</kbd> saltar</span><span><kbd>Z</kbd> piña</span><span><kbd>X</kbd> patada</span><span>arrastrar y rueda: girar y acercar la cámara</span></p>}
      {screen === 'select' && <div className="runner-overlay lof-select">
        <h2>Elegí tu personaje</h2>
        <div className="lof-cards">
          {CHARACTERS.map((c, i) => <button key={c.id} type="button" className={`lof-card${i === cursor ? ' lof-card--on' : ''}`} aria-label={`Elegir ${c.name}`} data-testid={`lof-card-${c.id}`} onPointerMove={e => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) setCursor(i); }} onFocus={() => setCursor(i)} onClick={() => choose(i)}>
            <canvas ref={el => { cards.current[i] = el; }} aria-hidden="true" /><strong>{c.name}</strong><span>{c.text}</span>
          </button>)}
        </div>
        <p className="lof-tip"><kbd>←</kbd><kbd>→</kbd> cambiar <kbd>ENTER</kbd> elegir</p>
      </div>}
      {screen === 'loading' && <div className="runner-overlay" role="status"><div><h2>Preparando el hangar…</h2></div></div>}
      {screen === 'error' && <div className="runner-overlay" role="alert"><div><h2>No se pudo mostrar en 3D</h2><p>Puede que este navegador no tenga activados los gráficos 3D (WebGL). Probá con Chrome o activá la aceleración por hardware.</p><button type="button" onClick={back}>Volver a los personajes</button></div></div>}
      {screen === 'paused' && <div className="runner-overlay"><div><h2>Pausa</h2><button type="button" autoFocus onClick={togglePause}>Seguir</button></div></div>}
    </div>
    {screen === 'playing' && <GamePad action={{ hold: hold('punch'), label: 'Piña' }} actionLabel="👊" extra={kick}
      dirs={{ left: { hold: hold('left'), aria: 'Izquierda' }, right: { hold: hold('right'), aria: 'Derecha' }, up: { hold: hold('jump'), aria: 'Saltar' } }} />}
  </section>;
}
