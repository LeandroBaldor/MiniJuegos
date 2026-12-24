// El cartelito del joystick (qué botón hace qué en el juego que está abierto) y la pantalla para configurar los
// botones, por si un control raro los manda en otro orden.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { type Btn, type ButtonMap, type PadInfo, buttonName, captureButton, joystickStatus, onJoystick, saveButtonMap, startJoystick } from './joystick';
import './joystick.css';

const STEPS: [Btn, string][] = [
  ['a', 'el botón de ABAJO (saltar, elegir)'], ['b', 'el botón de la DERECHA (volver)'], ['x', 'el botón de la IZQUIERDA (atacar, disparar)'], ['y', 'el botón de ARRIBA'],
  ['lb', 'el de atrás a la IZQUIERDA (L1)'], ['rb', 'el de atrás a la DERECHA (R1)'], ['lt', 'el gatillo IZQUIERDO (L2)'], ['rt', 'el gatillo DERECHO (R2)'], ['select', 'SELECT (salir a los juegos)'], ['start', 'START (pausa)'],
];

function Setup({ pad, onClose }: { pad: PadInfo; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [map, setMap] = useState<ButtonMap>({});
  const next = (m: ButtonMap) => { setMap(m); if (step + 1 < STEPS.length) setStep(step + 1); else { saveButtonMap(pad.id, Object.keys(m).length ? m : null); onClose(); } };
  useEffect(() => {
    captureButton((index, button) => { if (index === pad.index && !Object.values(map).includes(button)) next({ ...map, [STEPS[step][0]]: button }); });
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('keydown', esc, true); captureButton(null); };
  }, [onClose]);
  return <div className="joy joy-setup" role="dialog" aria-modal="true" aria-labelledby="joy-title">
    <div>
      <h2 id="joy-title">🎮 Configurar botones</h2>
      <p>{step + 1} de {STEPS.length} · Apretá <strong>{STEPS[step][1]}</strong></p>
      <div className="joy-actions">
        <button type="button" onClick={() => next(map)}>No lo tiene</button>
        <button type="button" onClick={() => { saveButtonMap(pad.id, null); onClose(); }}>Dejar los de siempre</button>
        <button type="button" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  </div>;
}

export function JoystickHub() {
  const { pathname } = useLocation(), on = pathname === '/' || pathname.startsWith('/juegos');
  useEffect(() => (on ? startJoystick() : undefined), [on]);
  return on ? <Hint key={pathname} /> : null;
}

function Hint() {
  const { pads, status, hint } = useSyncExternalStore(onJoystick, joystickStatus);
  const [setup, setSetup] = useState(false);
  const pad = pads[0], playing = status === 'playing', connected = !!pad;
  // Jugando, cada ayuda se ve unos segundos y una sola vez; en pausa y en la lista, siempre.
  const [shown, setShown] = useState<string[]>([]), seen = !!hint && shown.includes(hint);
  useEffect(() => { if (!playing || !connected || seen || !hint) return; const id = setTimeout(() => setShown(l => [...l, hint]), 8000); return () => clearTimeout(id); }, [playing, connected, seen, hint]);
  if (!pad) return null;
  if (setup) return <Setup pad={pad} onClose={() => setSetup(false)} />;
  if (playing ? seen || !hint : status !== null && status !== 'paused') return null;
  const n = (b: Btn) => buttonName(b, pad.id), silent = typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false;
  return <div className={`joy joy-hint${playing ? ' joy-hint--playing' : ''}`} role="status">
    <span>🎮 {hint ? `${hint} · ${n('start')}: pausa` : `${pads.length > 1 ? `${pads.length} joysticks conectados` : 'Joystick conectado'} · ${n('a')}: elegir · ${n('b')}: volver · ${n('select')}: salir del juego`}
      {silent && ' · Hacé un clic en la página para que haya sonido'}</span>
    {!playing && <button type="button" onClick={() => setSetup(true)}>{pad.known ? 'Configurar botones' : '¿No coinciden los botones? Configurar'}</button>}
  </div>;
}
