// El reloj a pantalla completa: día y fecha arriba, la hora gigante en el medio y abajo alarmas, temporizador y
// cronómetro. El borde de la pantalla es la esfera: 60 segundos marcados todo alrededor.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  type Alarm, cancelSnooze, formatHour, formatTimer, formatWatch, getClock, lapWatch, onClock, pauseTimer, pending, removeAlarm, resetTimer, resetWatch,
  saveAlarm, setTimer, startTimer, timerLeft, toggleAlarm, toggleWatch, watchTime,
} from './clockStore';
import { Digits } from './Digits';
import './clock.css';

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const two = (n: number) => String(n).padStart(2, '0');
const useClock = () => useSyncExternalStore(onClock, getClock);

function useNow(ms: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (ms === null) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

// Marcas alrededor de la pantalla: cuatro por segundo, empezando arriba al medio y en el sentido del reloj.
function edgeTicks(w: number, h: number) {
  const half = (w + h) / 2, list: { second: number; d: string }[] = [];
  for (let i = 0; i < 240; i++) {
    const step = i % 60, quarter = Math.floor(i / 60);
    if (step < 2 || step > 58) continue; // lugar para el 60, 15, 30 y 45
    const along = step / 60 * half, side = quarter % 2 ? h / 2 : w / 2, long = i % 20 === 0 ? 15 : i % 4 === 0 ? 11 : 6;
    if (Math.abs(along - side) < 20) continue; // las esquinas
    const first = along < side, d = along - side, p = 5;
    const [x, y, dx, dy] = [
      first ? [w / 2 + along, p, 0, 1] : [w - p, d, -1, 0],
      first ? [w - p, h / 2 + along, -1, 0] : [w - d, h - p, 0, -1],
      first ? [w / 2 - along, h - p, 0, -1] : [p, h - d, 1, 0],
      first ? [p, h / 2 - along, 1, 0] : [d, p, 0, 1],
    ][quarter];
    list.push({ second: i / 4, d: `M${x.toFixed(1)} ${y.toFixed(1)}l${dx * long} ${dy * long}` });
  }
  return list;
}

function Edge({ second }: { second: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ticks = useMemo(() => w && h ? edgeTicks(w, h) : [], [w, h]);
  const path = (lit: boolean) => ticks.filter(t => (t.second <= second) === lit).map(t => t.d).join('');
  return <svg className="ck-edge" ref={ref} aria-hidden="true">
    <path d={path(false)} className="ck-edge-off" /><path d={path(true)} className="ck-edge-on" />
    <g className="ck-edge-num">
      <text x={w / 2} y={18}>60</text><text x={w / 2} y={h - 6}>30</text>
      <text transform={`translate(${w - 18} ${h / 2}) rotate(90)`} y={0}>15</text><text transform={`translate(18 ${h / 2}) rotate(-90)`} y={0}>45</text>
    </g>
  </svg>;
}

const Icon = ({ d }: { d: string }) => <svg className="ck-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const BELL = 'M12 2a2 2 0 0 0-2 2v.6A6.5 6.5 0 0 0 5.5 11v4.5L3.5 18v1h17v-1l-2-2.5V11A6.5 6.5 0 0 0 14 4.6V4a2 2 0 0 0-2-2ZM9.5 20.5a2.5 2.5 0 0 0 5 0Z';
const GLASS = 'M5 2h14v3h-1.5v2.5c0 2-1.5 3.300-3.300 4.5 1.800 1.200 3.300 2.5 3.300 4.5V19H19v3H5v-3h1.5v-2.5c0-2 1.5-3.300 3.300-4.5C8 10.800 6.5 9.5 6.5 7.5V5H5Z';
const WATCH = 'M9 1h6v2.5h-1.700v1.600a8.5 8.5 0 1 1-2.600 0V3.5H9ZM10.900 8v6.200h2.200V8Z';

function dayText(days: number[]) {
  if (!days.length) return 'Una vez';
  if (days.length === 7) return 'Todos los días';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Lunes a viernes';
  return WEEK.filter(d => days.includes(d)).map(d => DAYS[d].slice(0, 3)).join(' ');
}

// La hora de la alarma, siempre de 00:00 a 23:59. No se usa el casillero de hora del navegador porque muestra AM y PM
// según el idioma de la compu. Al completar la hora pasa solo a los minutos.
function TimeField({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const [draft, setDraft] = useState<{ i: number; text: string } | null>(null);
  const minutes = useRef<HTMLInputElement>(null);
  const parts = value.split(':'), tops = [23, 59];
  const put = (i: number, n: number) => onChange(parts.map((p, k) => k === i ? two(n) : p).join(':'));
  const change = (i: number, typed: string) => {
    const digits = typed.replace(/\D/g, '').slice(-2), n = Math.min(tops[i], Number(digits));
    setDraft({ i, text: Number(digits) > tops[i] ? two(n) : digits });
    put(i, n);
    if (i === 0 && (digits.length === 2 || n > 2)) minutes.current?.focus();
  };
  return <div className="ck-time" role="group" aria-label="Hora de la alarma, de 00:00 a 23:59">
    {['Hora de la alarma', 'Minutos de la alarma'].map((name, i) => <span key={name}>{i > 0 && ':'}<input ref={i ? minutes : undefined} inputMode="numeric" autoComplete="off" aria-label={name}
      value={draft?.i === i ? draft.text : parts[i]} onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()} onBlur={() => setDraft(null)} onChange={e => change(i, e.target.value)}
      onKeyDown={e => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0, size = tops[i] + 1; if (d) { e.preventDefault(); setDraft(null); put(i, (Number(parts[i]) + d + size) % size); } }} /></span>)}
  </div>;
}

function Alarms() {
  const { alarms, snooze } = useClock();
  const [editing, setEditing] = useState<string | null>(null);
  const [time, setTime] = useState('07:00');
  const [days, setDays] = useState<number[]>([]);
  const edit = (a: Alarm) => { setEditing(a.id); setTime(a.time); setDays(a.days); };
  const done = () => { setEditing(null); setDays([]); };
  return <>
    <form className="ck-form" onSubmit={e => { e.preventDefault(); saveAlarm(editing, time, days); done(); }}>
      <TimeField value={time} onChange={setTime} />
      <div className="ck-days" role="group" aria-label="Días en que se repite">
        {WEEK.map(d => <button key={d} type="button" aria-pressed={days.includes(d)} aria-label={DAYS[d]} title={DAYS[d]}
          onClick={() => setDays(l => l.includes(d) ? l.filter(x => x !== d) : [...l, d])}>{d === 3 ? 'X' : DAYS[d][0]}</button>)}
      </div>
      <button type="submit" className="ck-btn ck-btn--main">{editing ? 'Guardar' : 'Agregar'}</button>
      {editing && <button type="button" className="ck-btn" onClick={done}>Cancelar</button>}
    </form>
    <ul className="ck-list" aria-label="Alarmas guardadas">
      {snooze && <li><span className="ck-alarm"><b className="ck-seg">{two(new Date(snooze.at).getHours())}:{two(new Date(snooze.at).getMinutes())}</b><span>Pospuesta</span></span>
        <button type="button" className="ck-x" aria-label="Cancelar la alarma pospuesta" onClick={cancelSnooze}>×</button></li>}
      {alarms.map(a => <li key={a.id} className={a.on ? undefined : 'is-off'}>
        <button type="button" className="ck-alarm" title="Cambiar esta alarma" aria-label={`Cambiar la alarma de las ${a.time}`} onClick={() => edit(a)}><b className="ck-seg">{a.time}</b><span>{dayText(a.days)}</span></button>
        <button type="button" role="switch" className="ck-switch" aria-checked={a.on} aria-label={`Alarma de las ${a.time}`} onClick={() => toggleAlarm(a.id)} />
        <button type="button" className="ck-x" aria-label={`Borrar la alarma de las ${a.time}`} onClick={() => { removeAlarm(a.id); if (editing === a.id) done(); }}>×</button>
      </li>)}
      {!alarms.length && !snooze && <li className="ck-empty">Elegí la hora y tocá Agregar. Sin días marcados, suena una sola vez.</li>}
    </ul>
  </>;
}

function Timer() {
  const s = useClock(), running = s.timer.endAt !== null, now = useNow(running ? 200 : null);
  const left = timerLeft(s, now), { total } = s.timer, fresh = !running && left === total;
  const percent = total ? Math.min(100, Math.round(left / total * 100)) : 0;
  // Se puede escribir cualquier número (90 minutos, 200 segundos): al salir del casillero se acomoda en horas,
  // minutos y segundos. Mientras se escribe queda tal cual.
  const [draft, setDraft] = useState<string[] | null>(null);
  const secs = Math.ceil(left / 1000), fields = draft ?? [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60].map(two);
  const change = (i: number, text: string) => {
    const next = fields.map((f, k) => k === i ? text.replace(/\D/g, '').slice(0, 4) : f), [h, m, sec] = next.map(Number);
    setDraft(next);
    setTimer((h * 3600 + m * 60 + sec) * 1000);
  };
  const go = () => { setDraft(null); startTimer(); };
  return <>
    {running
      ? <div className="ck-big ck-seg" role="timer" aria-label="Tiempo que falta">{formatTimer(left)}</div>
      : <div className="ck-big ck-seg ck-fields">{['Horas', 'Minutos', 'Segundos'].map((name, i) => <span key={name}>{i > 0 && ':'}<label><input inputMode="numeric" autoComplete="off" aria-label={name} value={fields[i]} style={{ width: `${Math.max(2, fields[i].length) * .82 + .3}em` }}
        onFocus={e => e.target.select()} onClick={e => e.currentTarget.select()} onBlur={() => setDraft(null)} onChange={e => change(i, e.target.value)}
        onKeyDown={e => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); change(i, two(Math.max(0, Number(fields[i]) + d))); } if (e.key === 'Enter') go(); }} /><small>{name}</small></label></span>)}</div>}
    <div className="ck-charge" aria-hidden="true"><span>{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < Math.ceil(percent / 5) ? 'on' : undefined} style={{ color: `hsl(${i < 6 ? 130 : Math.max(-10, 130 - (i - 5) * 10)} 100% 50%)` }} />)}</span><b>{percent}%</b></div>
    <div className="ck-days ck-presets" role="group" aria-label="Tiempos rápidos">{[1, 5, 10, 15, 30, 60].map(m => <button key={m} type="button" aria-label={`${m} minutos`} aria-pressed={total === m * 60_000} disabled={running} onClick={() => setTimer(m * 60_000)}>{m}’</button>)}</div>
    <div className="ck-actions">
      {running ? <button type="button" className="ck-btn ck-btn--main" onClick={pauseTimer}>Pausar</button>
        : <button type="button" className="ck-btn ck-btn--main" disabled={left <= 0} onClick={go}>{fresh ? 'Iniciar' : 'Seguir'}</button>}
      <button type="button" className="ck-btn" disabled={fresh} onClick={resetTimer}>Reiniciar</button>
    </div>
  </>;
}

function Stopwatch() {
  const s = useClock(), running = s.watch.startAt !== null, now = useNow(running ? 33 : null);
  const time = watchTime(s, now), { main, cents } = formatWatch(time), { laps } = s.watch;
  return <>
    <div className="ck-big ck-seg" role="timer" aria-label="Cronómetro">{main}<small>.{cents}</small></div>
    <div className="ck-actions">
      <button type="button" className="ck-btn ck-btn--main" onClick={toggleWatch}>{running ? 'Pausar' : time ? 'Seguir' : 'Iniciar'}</button>
      <button type="button" className="ck-btn" disabled={!running} onClick={lapWatch}>Vuelta</button>
      <button type="button" className="ck-btn" disabled={running || !time} onClick={resetWatch}>Reiniciar</button>
    </div>
    <ol className="ck-list ck-laps" aria-label="Vueltas">
      {laps.map((lap, i) => { const a = formatWatch(lap - (laps[i - 1] ?? 0)), b = formatWatch(lap); return <li key={i}><span>Vuelta {i + 1}</span><b className="ck-seg">{a.main}.{a.cents}</b><span className="ck-seg">{b.main}.{b.cents}</span></li>; }).reverse()}
    </ol>
  </>;
}

const TOOLS = [
  { id: 'alarma', name: 'Alarmas', icon: BELL, Panel: Alarms },
  { id: 'temporizador', name: 'Temporizador', icon: GLASS, Panel: Timer },
  { id: 'cronometro', name: 'Cronómetro', icon: WATCH, Panel: Stopwatch },
];

// Que la pantalla no se apague sola con el reloj abierto si hay algo por sonar (apagada, el celular frena la página).
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null, over = false;
    const ask = () => { if (document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(l => { if (over) void l.release(); else lock = l; }, () => {}); };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { over = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
  }, [on]);
}

export function ClockPage() {
  const s = useClock(), now = useNow(200), date = new Date(now);
  const [tool, setTool] = useState('alarma');
  const navigate = useNavigate(), inside = useLocation().key !== 'default';
  useAwake(pending(s));
  useEffect(() => {
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden'; // la página de atrás no se desplaza
    return () => { document.documentElement.style.overflow = overflow; if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  }, []);
  const full = () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {}); };
  const day = DAYS[date.getDay()], dmy = `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
  const next = [...s.alarms.filter(a => a.on && a.next !== null).map(a => a.next!), ...(s.snooze ? [s.snooze.at] : [])].sort((a, b) => a - b)[0];
  const nextDate = next === undefined ? null : new Date(next);
  const busy: Record<string, boolean> = { alarma: next !== undefined, temporizador: s.timer.endAt !== null, cronometro: s.watch.startAt !== null };
  return createPortal(<div className="ck" role="main" aria-label="Reloj">
    <Edge second={date.getSeconds()} />
    <div className="ck-face">
      <div className="ck-top">
        <button type="button" className="ck-btn ck-back" onClick={() => { if (inside) navigate(-1); else navigate('/'); }} aria-label="Volver">‹<span> Volver</span></button>
        <h1 className="ck-date"><time dateTime={`${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`} aria-label={`${day} ${dmy}`}><span>{day.toUpperCase()}</span> <span>{dmy}</span></time></h1>
        <button type="button" className="ck-btn ck-full" onClick={full} aria-label="Pantalla completa" title="Pantalla completa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg></button>
      </div>
      <div className="ck-status">
        <span title="Próxima alarma"><Icon d={BELL} /><b className="ck-seg">{nextDate ? formatHour(nextDate) : '--:--'}</b>{nextDate && <small>{nextDate.toDateString() === date.toDateString() ? 'hoy' : DAYS[nextDate.getDay()]}</small>}</span>
        <span title="Temporizador"><Icon d={GLASS} /><b className="ck-seg">{formatTimer(timerLeft(s, now))}</b></span>
      </div>
      <div className="ck-lcd"><div className="ck-lcd-in" role="timer" aria-label={`Son las ${two(date.getHours())}:${two(date.getMinutes())}`}>
        <span className="ck-hour"><Digits text={formatHour(date)} /></span>
        <span className="ck-side"><Digits text={two(date.getSeconds())} /></span>
      </div></div>
      <div className="ck-tools">
        <div className="ck-tabs" role="group" aria-label="Herramientas">{TOOLS.map(t => <button key={t.id} type="button" aria-pressed={tool === t.id} className={busy[t.id] ? 'is-busy' : undefined} onClick={() => setTool(t.id)}><Icon d={t.icon} />{t.name}</button>)}</div>
        {TOOLS.map(({ id, name, icon, Panel }) => <section key={id} className={`ck-tool ck-tool--${id}${tool === id ? ' is-open' : ''}`} aria-label={name}>
          <h2><Icon d={icon} />{name}</h2><Panel />
        </section>)}
      </div>
    </div>
  </div>, document.body);
}
