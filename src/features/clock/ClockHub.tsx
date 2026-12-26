// Vigila las alarmas y el temporizador en cualquier sección (también jugando) y, cuando tocan, hace sonar la alarma
// y muestra el cartel para apagarla. También da la señal de cada hora en punto.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { advance, getClock, hourMark, onClock, snoozeRing, stopRing, update } from './clockStore';
import alarmUrl from './assets/alarma.mp3';
import hourUrl from './assets/hora.mp3';
import './clock.css';

// La señal de la hora: una vez cuando el reloj pasa a HH:00:00. Con varias pestañas abiertas suena una sola: las demás
// esperan el turno y ven que esa hora ya sonó (si la primera no pudo, porque nadie tocó esa página, prueba la otra).
const CHIMED = 'escritorio-personal:reloj-hora';
function chime(mark: number) {
  const play = async () => {
    try { if (Number(localStorage.getItem(CHIMED)) === mark) return; } catch { /* Sin almacenamiento: suena igual. */ }
    try {
      await new Audio(hourUrl).play();
      localStorage.setItem(CHIMED, String(mark));
    } catch { /* El navegador no deja sonar hasta que se toca la página. */ }
  };
  if (navigator.locks) navigator.locks.request('reloj-hora', play).catch(() => {}); else void play();
}

let lastMark: number | null = null;
function check() {
  const now = Date.now(), mark = hourMark(now);
  update(s => advance(s, now));
  // Solo si se la vio cambiar recién: al abrir la página o al despertar la compu a mitad de hora no suena. Si justo
  // suena una alarma, alcanza con la alarma.
  if (lastMark !== null && mark !== lastMark && now - mark < 5000 && !getClock().ring) chime(mark);
  lastMark = mark;
}

// El navegador frena los temporizadores de las pestañas de atrás (hasta uno por minuto), pero no los de un Worker.
function startTicker() {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = check;
    return () => { worker.terminate(); URL.revokeObjectURL(url); };
  } catch {
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }
}

// Suena en bucle hasta que se apaga. Con dos pestañas abiertas suena una sola (la que consigue el turno). Si el
// navegador no deja sonar porque todavía no se tocó la página, arranca con el primer toque o tecla.
function startSound() {
  const audio = new Audio(alarmUrl);
  audio.loop = true;
  let over = false, release = () => {};
  const events = ['pointerdown', 'keydown'] as const;
  const play = () => {
    events.forEach(e => window.removeEventListener(e, play, true));
    if (over) return;
    audio.play().then(() => { if (over) audio.pause(); }, () => {
      release();
      if (!over) events.forEach(e => window.addEventListener(e, turn, true));
    });
  };
  const abort = new AbortController();
  const turn = () => {
    events.forEach(e => window.removeEventListener(e, turn, true));
    if (over) return;
    if (!navigator.locks) { play(); return; }
    navigator.locks.request('reloj-alarma', { signal: abort.signal }, () => over ? undefined : new Promise<void>(done => { release = done; play(); })).catch(() => {});
  };
  turn();
  return () => {
    over = true; abort.abort(); release(); audio.pause();
    events.forEach(e => window.removeEventListener(e, turn, true));
  };
}

export function ClockHub() {
  const s = useSyncExternalStore(onClock, getClock), { ring } = s, ringing = !!ring;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { check(); return startTicker(); }, []);
  useEffect(() => {
    if (!ringing) return;
    const title = document.title, before = document.activeElement as HTMLElement | null, stop = startSound();
    document.title = '⏰ ¡Suena la alarma!';
    if (document.pointerLockElement) document.exitPointerLock();
    // El foco va al cartel y no al botón: así, si estabas jugando, la barra espaciadora no la apaga sin querer.
    box.current?.focus();
    return () => { stop(); document.title = title; before?.focus?.(); };
  }, [ringing]);
  if (!ring) return null;
  const timer = ring.kind === 'temporizador';
  return createPortal(<div className="ck-ring" role="alertdialog" aria-modal="true" aria-labelledby="ck-ring-title" tabIndex={-1} ref={box}>
    <div className="ck-ring-box">
      <p id="ck-ring-title">{timer ? 'Terminó el temporizador' : 'Alarma'}</p>
      <strong className="ck-seg">{ring.label}</strong>
      <div className="ck-actions">
        <button type="button" className="ck-btn ck-btn--main" onClick={stopRing}>Apagar</button>
        {!timer && <button type="button" className="ck-btn" onClick={snoozeRing}>Posponer 5 minutos</button>}
      </div>
    </div>
  </div>, document.body);
}
