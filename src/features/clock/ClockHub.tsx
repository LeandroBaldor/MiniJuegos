// Vigila las alarmas y el temporizador en cualquier sección (también jugando) y, cuando tocan, hace sonar la alarma
// y muestra el cartel para apagarla.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { advance, getClock, onClock, pending, snoozeRing, stopRing, update } from './clockStore';
import alarmUrl from './assets/alarma.mp3';
import './clock.css';

const check = () => update(s => advance(s, Date.now()));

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
  const s = useSyncExternalStore(onClock, getClock), { ring } = s, waiting = pending(s), ringing = !!ring;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { check(); return waiting ? startTicker() : undefined; }, [waiting]);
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
