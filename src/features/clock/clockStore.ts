// Alarmas, temporizador y cronómetro del reloj. Se guardan en el navegador y siguen andando en cualquier sección
// (el que los vigila es ClockHub). escritorio-personal y MiniJuegos están en la misma dirección
// (leandrobaldor.github.io), así que los dos ven las mismas alarmas.

export type Alarm = { id: string; time: string; days: number[]; on: boolean; next: number | null };
export type Ring = { kind: 'alarma' | 'temporizador'; label: string; at: number };
export type ClockState = {
  alarms: Alarm[];
  timer: { total: number; left: number; endAt: number | null }; // en milisegundos; endAt = andando
  watch: { startAt: number | null; acc: number; laps: number[] };
  snooze: { at: number; label: string } | null;
  ring: Ring | null;
  h12: boolean;
};

const KEY = 'escritorio-personal:reloj';
/** Si la compu estaba dormida, la alarma suena igual hasta 10 minutos tarde; sonando, se corta a los 10 minutos. */
export const LATE = 10 * 60_000;
export const SNOOZE = 5 * 60_000;
export const MAX_TIMER = (99 * 3600 + 59 * 60 + 59) * 1000;

export const EMPTY: ClockState = {
  alarms: [], timer: { total: 5 * 60_000, left: 5 * 60_000, endAt: null }, watch: { startAt: null, acc: 0, laps: [] }, snooze: null, ring: null, h12: false,
};

/** Próxima vez que toca una alarma después de `from`. Sin días elegidos: hoy o mañana. */
export function nextAt(time: string, days: number[], from: number): number | null {
  const [h, m] = time.split(':').map(Number), base = new Date(from);
  for (let d = 0; d <= 7; d++) {
    const at = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d, h, m);
    if (at.getTime() > from && (!days.length || days.includes(at.getDay()))) return at.getTime();
  }
  return null;
}

/** Lo que pasa al llegar a `now`. Si no pasa nada devuelve el mismo objeto. */
export function advance(s: ClockState, now: number): ClockState {
  let out = s;
  const ring = (kind: Ring['kind'], label: string, due: number) => { if (now - due < LATE) out = { ...out, ring: { kind, label, at: now } }; };
  if (s.ring && now - s.ring.at >= LATE) out = { ...out, ring: null };
  if (s.timer.endAt !== null && now >= s.timer.endAt) {
    const due = s.timer.endAt;
    out = { ...out, timer: { ...s.timer, endAt: null, left: s.timer.total } };
    ring('temporizador', formatTimer(s.timer.total), due);
  }
  if (s.snooze && now >= s.snooze.at) { const { at, label } = s.snooze; out = { ...out, snooze: null }; ring('alarma', label, at); }
  for (const a of s.alarms) {
    if (!a.on || a.next === null || now < a.next) continue;
    const next = a.days.length ? nextAt(a.time, a.days, now) : null;
    out = { ...out, alarms: out.alarms.map(x => x.id === a.id ? { ...x, on: next !== null, next } : x) };
    ring('alarma', a.time, a.next);
  }
  return out;
}

export const pending = (s: ClockState) => s.timer.endAt !== null || !!s.snooze || !!s.ring || s.alarms.some(a => a.on);

const two = (n: number) => String(n).padStart(2, '0');
/** Cuenta regresiva HH:MM:SS: redondea para arriba, así llega a 00:00:00 justo cuando suena. */
export function formatTimer(ms: number) {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
export function formatWatch(ms: number) {
  const c = Math.floor(Math.max(0, ms) / 10), h = Math.floor(c / 360_000);
  return { main: `${h ? `${two(h)}:` : ''}${two(Math.floor(c / 6000) % 60)}:${two(Math.floor(c / 100) % 60)}`, cents: two(c % 100) };
}
export const timerLeft = (s: ClockState, now: number) => s.timer.endAt === null ? s.timer.left : Math.max(0, s.timer.endAt - now);
export const watchTime = (s: ClockState, now: number) => s.watch.acc + (s.watch.startAt === null ? 0 : Math.max(0, now - s.watch.startAt));
/** Partes de una hora "HH:MM" para mostrar en 24 h o en 12 h. */
export function hourParts(h: number, m: number, h12: boolean) {
  return { hm: `${two(h12 ? h % 12 || 12 : h)}:${two(m)}`, suffix: h12 ? (h < 12 ? 'AM' : 'PM') : '24H' };
}

let state = EMPTY, raw: string | null = null;
const listeners = new Set<() => void>();
// Siempre se parte de lo guardado: puede haberlo cambiado otra pestaña.
function load() {
  try {
    const text = localStorage.getItem(KEY);
    if (text === raw) return;
    raw = text;
    const v = text ? JSON.parse(text) as Partial<ClockState> : {};
    state = { ...EMPTY, ...v, alarms: Array.isArray(v.alarms) ? v.alarms : [], timer: { ...EMPTY.timer, ...v.timer }, watch: { ...EMPTY.watch, ...v.watch } };
  } catch { /* Sin almacenamiento o dañado: queda lo que hay en memoria. */ }
}
const notify = () => listeners.forEach(f => f());
export const getClock = () => state;
export function update(fn: (s: ClockState) => ClockState) {
  load();
  const next = fn(state);
  if (next === state) return;
  state = next;
  try { const text = JSON.stringify(next); localStorage.setItem(KEY, text); raw = text; } catch { /* Sigue en memoria. */ }
  notify();
}
export function onClock(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
if (typeof window !== 'undefined') {
  load();
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); notify(); } });
}

export const saveAlarm = (id: string | null, time: string, days: number[]) => update(s => {
  const alarm: Alarm = { id: id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, time, days, on: true, next: nextAt(time, days, Date.now()) };
  return { ...s, alarms: [...s.alarms.filter(a => a.id !== id), alarm].sort((a, b) => a.time.localeCompare(b.time)) };
});
export const toggleAlarm = (id: string) => update(s => ({ ...s, alarms: s.alarms.map(a => a.id === id ? { ...a, on: !a.on, next: a.on ? null : nextAt(a.time, a.days, Date.now()) } : a) }));
export const removeAlarm = (id: string) => update(s => ({ ...s, alarms: s.alarms.filter(a => a.id !== id) }));
export const stopRing = () => update(s => ({ ...s, ring: null }));
export const snoozeRing = () => update(s => ({ ...s, ring: null, snooze: { at: Date.now() + SNOOZE, label: s.ring?.label ?? '' } }));
export const cancelSnooze = () => update(s => ({ ...s, snooze: null }));
export const setTimer = (ms: number) => update(s => { const total = Math.min(MAX_TIMER, Math.max(0, ms)); return { ...s, timer: { total, left: total, endAt: null } }; });
export const startTimer = () => update(s => s.timer.left > 0 ? { ...s, timer: { ...s.timer, endAt: Date.now() + s.timer.left } } : s);
export const pauseTimer = () => update(s => ({ ...s, timer: { ...s.timer, left: timerLeft(s, Date.now()), endAt: null } }));
export const resetTimer = () => update(s => ({ ...s, timer: { ...s.timer, left: s.timer.total, endAt: null } }));
export const toggleWatch = () => update(s => ({ ...s, watch: s.watch.startAt === null ? { ...s.watch, startAt: Date.now() } : { ...s.watch, startAt: null, acc: watchTime(s, Date.now()) } }));
export const lapWatch = () => update(s => ({ ...s, watch: { ...s.watch, laps: [...s.watch.laps, watchTime(s, Date.now())] } }));
export const resetWatch = () => update(s => ({ ...s, watch: EMPTY.watch }));
export const toggleH12 = () => update(s => ({ ...s, h12: !s.h12 }));
