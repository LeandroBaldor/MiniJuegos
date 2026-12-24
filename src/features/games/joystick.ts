// Joystick de verdad (USB, Bluetooth o inalámbrico, de cualquier marca) en todos los minijuegos.
// El navegador lo entrega con la "Gamepad API". Acá se lee, se lleva a un mismo juego de botones (el de Xbox: A abajo,
// B derecha, X izquierda, Y arriba) y se traduce a las teclas que cada juego ya entiende. Los juegos solo dicen, con
// `useJoystick`, qué botones usan mientras se juega; en los menús alcanza con esto: la cruz o la palanca mueven, A elige,
// B vuelve, START sigue y SELECT sale a la lista de juegos.
import { useEffect, useRef } from 'react';

export const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'] as const;
export type Btn = (typeof BUTTONS)[number];
export type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
export type ButtonMap = Partial<Record<Btn, number>>;
export interface PadState { lx: number; ly: number; rx: number; ry: number; btn: Record<Btn, boolean> }
// Lo que se necesita del control del navegador (así se puede probar sin uno de verdad).
export interface RawPad { id: string; index: number; mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }

// ------------------------------------------------------------------ Leer un control
const DEAD = 0.18;
const ZERO: PadState = { lx: 0, ly: 0, rx: 0, ry: 0, btn: Object.fromEntries(BUTTONS.map(b => [b, false])) as Record<Btn, boolean> };
const axis = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? 0 : Math.max(-1, Math.min(1, v)));
// La zona muerta es redonda y lo que queda se reparte de 0 a 1 (así apuntar despacito es posible).
export function stick(x: number, y: number): [number, number] {
  const d = Math.hypot(x, y); if (d < DEAD) return [0, 0];
  const k = Math.min(1, (d - DEAD) / (1 - DEAD)) / d;
  return [x * k, y * k];
}
// Muchos controles viejos o genéricos mandan la cruz como un solo eje con 8 posiciones (suelta, queda fuera de −1…1).
export function hatDirs(v: number | undefined): Dir[] {
  if (v === undefined || v < -1.05 || v > 1.05) return [];
  const k = (v + 1) * 3.5, n = Math.round(k); if (Math.abs(k - n) > 0.12) return [];
  return ([['up'], ['up', 'right'], ['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left']] as Dir[][])[n] ?? [];
}
export const isSony = (id: string) => /054c|playstation|dualshock|dualsense|^wireless controller/i.test(id);
export const isNintendo = (id: string) => /057e|nintendo|joy-con|switch pro/i.test(id);

// Los botones de un control que el navegador no conoce: el orden más común de cada tipo. Si no coincide, se configura.
function guessMap(p: RawPad): ButtonMap {
  const face: ButtonMap = isSony(p.id) ? { x: 0, a: 1, b: 2, y: 3 } : { a: 0, b: 1, x: 2, y: 3 };
  if (p.axes.length >= 6 && p.buttons.length <= 11) return { ...face, lb: 4, rb: 5, select: 6, start: 7, l3: 9, r3: 10 }; // (tipo Xbox: los gatillos son ejes)
  return { ...face, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, l3: 10, r3: 11 };
}
const STANDARD: ButtonMap = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };

// `rest`: los ejes como estaban al conectarlo. Un eje "clavado" (volantes, receptores raros) no cuenta hasta que se mueve.
export function readPad(p: RawPad, custom?: ButtonMap, rest?: (number | null)[]): PadState {
  const std = p.mapping === 'standard';
  const ax = p.axes.map((v, i) => {
    const r = rest?.[i]; if (r === undefined || r === null) return v;
    if (Math.abs(v - r) > 0.2) { rest![i] = null; return v; }
    return 0;
  });
  const on = (i: number | undefined) => { const b = i === undefined ? undefined : p.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
  const map: ButtonMap = { ...(std ? STANDARD : guessMap(p)), ...custom };
  // un botón configurado a mano no puede seguir haciendo lo que hacía antes
  if (custom) { const taken = Object.values(custom); for (const b of BUTTONS) if (custom[b] === undefined && map[b] !== undefined && taken.includes(map[b]!)) delete map[b]; }
  const btn = Object.fromEntries(BUTTONS.map(b => [b, on(map[b])])) as Record<Btn, boolean>;
  let right: [number, number] = [axis(ax[2]), axis(ax[3])];
  if (!std) {
    if (p.axes.length === 8) { // cruz en los ejes 6 y 7, gatillos en 2 y 5
      right = [axis(ax[3]), axis(ax[4])];
      if (ax[2] > 0.3) btn.lt = true; if (ax[5] > 0.3) btn.rt = true;
      if (ax[6] < -0.5) btn.left = true; if (ax[6] > 0.5) btn.right = true; if (ax[7] < -0.5) btn.up = true; if (ax[7] > 0.5) btn.down = true;
    } else if (p.axes.length > 8) { right = [axis(ax[2]), axis(ax[5])]; for (const d of hatDirs(p.axes[9])) btn[d] = true; }
  }
  const [lx, ly] = stick(axis(ax[0]), axis(ax[1])), [rx, ry] = stick(...right);
  return { lx, ly, rx, ry, btn };
}
// Para dónde apunta: la cruz o la palanca izquierda (para arriba y abajo hay que inclinarla más, así no se salta sin querer).
export function dirsOf(s: PadState): Record<Dir, boolean> {
  return { left: s.btn.left || s.lx < -0.35, right: s.btn.right || s.lx > 0.35, up: s.btn.up || s.ly < -0.55, down: s.btn.down || s.ly > 0.55 };
}

// ------------------------------------------------------------------ Lo que dice cada juego
type Key = readonly [key: string, code: string];
type Slot = Btn | 'rup' | 'rdown' | 'rleft' | 'rright'; // (r…: la palanca derecha)
export interface Profile {
  hint: string; // la ayuda: {a} {b} {x} {y} {lb}… se cambian por el nombre del botón en ese control
  keys: Partial<Record<Slot, Key>>;
  split?: boolean; // dos personas: el primer control es el jugador 1 y el segundo, el 2 (ver `padKey`)
  cursor?: boolean; // la palanca izquierda mueve una flecha en la pantalla, como el mouse
}
// Con `split`, cada control manda su propio código ("Pad1:left"), que no choca con ninguna tecla.
export function padKey(code: string): [0 | 1, string] | null {
  const m = /^Pad([12]):(\w+)$/.exec(code); return m ? [m[1] === '1' ? 0 : 1, m[2]] : null;
}
export interface Frame { lx: number; ly: number; rx: number; ry: number; down: (b: Btn) => boolean; hit: (b: Btn) => boolean; dt: number }
export interface Options {
  frame?: (f: Frame) => void; // para apuntar: se llama en cada cuadro mientras se juega
  turn?: () => number | null; // juegos por turnos con varios controles: de quién es el turno (solo ese control juega)
}
interface Entry extends Options { status: string; profile: Profile | (() => Profile | null) }

let entry: Entry | null = null;
// `status` es el estado del juego: con 'playing' manda el perfil, con 'paused' START sigue, y en lo demás es un menú.
export function useJoystick(status: string, profile: Entry['profile'], options?: Options) {
  const live = useRef<Entry | null>(null);
  useEffect(() => { const e = live.current ??= { status, profile }; e.status = status; e.profile = profile; e.frame = options?.frame; e.turn = options?.turn; });
  useEffect(() => { const e = live.current; entry = e; announce(); return () => { if (entry === e) entry = null; release(); announce(); }; }, []);
  useEffect(() => { announce(); }, [status]);
}
const profileOf = (e: Entry): Profile | null => (typeof e.profile === 'function' ? e.profile() : e.profile);

// ------------------------------------------------------------------ Los controles conectados
export interface PadInfo { index: number; id: string; known: boolean }
interface Live { info: PadInfo; rest: (number | null)[]; state: PadState; before: Record<Btn, boolean>; muted: Set<Btn>; wait: boolean }
const pads = new Map<number, Live>();
const listeners = new Set<() => void>();
export interface Status { pads: PadInfo[]; status: string | null; hint: string | null }
let snapshot: Status = { pads: [], status: null, hint: null };
export const joystickStatus = () => snapshot;
export const onJoystick = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
function announce() {
  const p = entry && profileOf(entry), list = [...pads.values()].map(l => l.info);
  snapshot = { pads: list, status: entry?.status ?? null, hint: p ? withNames(p.hint, list[0]?.id ?? '') : null };
  listeners.forEach(f => f());
}
export function buttonName(b: Btn, id: string): string {
  if (isSony(id)) return ({ a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', start: 'OPTIONS', select: 'SHARE' } as Partial<Record<Btn, string>>)[b] ?? b.toUpperCase();
  if (isNintendo(id)) return ({ a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', start: '+', select: '−' } as Partial<Record<Btn, string>>)[b] ?? b.toUpperCase();
  return b.toUpperCase();
}
export const withNames = (text: string, id: string) => text.replace(/\{(\w+)\}/g, (_, b: string) => buttonName(b as Btn, id));

// Los botones configurados a mano, por modelo de control.
const STORE = 'escritorio-personal-juegos:joystick';
function readMaps(): Record<string, ButtonMap> { try { const v = JSON.parse(localStorage.getItem(STORE) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
let maps: Record<string, ButtonMap> | null = null;
export function saveButtonMap(id: string, map: ButtonMap | null) {
  maps = { ...readMaps() }; if (map) maps[id] = map; else delete maps[id];
  try { localStorage.setItem(STORE, JSON.stringify(maps)); } catch { /* sin almacenamiento */ }
}
// Mientras se configura, el próximo botón que se aprieta va acá y no al juego.
let capture: ((index: number, button: number) => void) | null = null, rawBefore = new Set<string>();
export function captureButton(f: typeof capture) { capture = f; release(); muteAll(true); }

// ------------------------------------------------------------------ Mandar teclas al juego
const held = new Map<string, Key>();
const fire = (type: 'keydown' | 'keyup', [key, code]: Key) => { const e = new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; };
const tap = (key: Key) => { const used = fire('keydown', key); fire('keyup', key); return used; };
function hold(want: Map<string, Key>) {
  for (const [c, k] of [...held]) if (!want.has(c)) { held.delete(c); fire('keyup', k); }
  for (const [c, k] of want) if (!held.has(c)) { held.set(c, k); fire('keydown', k); }
}
function release() { hold(new Map()); pointerCancel(); }
// Lo que está apretado al cambiar de pantalla no cuenta hasta soltarlo (así el A del menú no hace saltar al empezar).
function muteAll(withDirs: boolean) {
  for (const l of pads.values()) {
    for (const b of BUTTONS) if (l.state.btn[b] && (withDirs || !DIRS.includes(b as Dir))) l.muted.add(b);
    if (withDirs && (l.state.lx || l.state.ly)) l.wait = true; // (la palanca, hasta que vuelve al medio)
  }
}
const down = (l: Live, b: Btn) => l.state.btn[b] && !l.muted.has(b), hit = (l: Live, b: Btn) => down(l, b) && !l.before[b];
const view = (l: Live): PadState => ({ ...l.state, ...(l.wait ? { lx: 0, ly: 0 } : {}), btn: Object.fromEntries(BUTTONS.map(b => [b, down(l, b)])) as Record<Btn, boolean> });

const ENTER: Key = ['Enter', 'Enter'], ESC: Key = ['Escape', 'Escape'], PAUSE: Key = ['p', 'KeyP'];
const ARROWS: Record<Dir, Key> = { up: ['ArrowUp', 'ArrowUp'], down: ['ArrowDown', 'ArrowDown'], left: ['ArrowLeft', 'ArrowLeft'], right: ['ArrowRight', 'ArrowRight'] };

// ------------------------------------------------------------------ Los menús
const GRIDS = '.kf-grid, .kf-stagegrid, .lom-grid, .lom-stage-grid'; // (esas se recorren con las flechas)
const GO = '[data-pad-start], .lom-go, .land-go, .tiro-go, .tiro-primary'; // el botón de seguir de cada pantalla (START)
const OUTER = 'header, .runner-bar, .factory-toolbar, a[href$="#/juegos"]'; // la barra de arriba y la salida
function targets(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled])')].filter(el => {
    if (el.closest('.joy, .gpad, .grips') || el.tabIndex < 0) return false;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === 'hidden') return false;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true; // (más abajo en la página)
    const top = document.elementFromPoint(x, y); return !top || el.contains(top) || top.contains(el) || !!el.closest('label')?.contains(top);
  });
}
// El más cercano para ese lado (primero los que están en la misma fila o columna).
export function nearest(from: DOMRect, list: { r: DOMRect }[], dir: Dir): number {
  const h = dir === 'left' || dir === 'right', s = dir === 'right' || dir === 'down' ? 1 : -1; let best = -1, cost = Infinity;
  list.forEach(({ r }, i) => {
    const c = h ? r.left + r.width / 2 - from.left - from.width / 2 : r.top + r.height / 2 - from.top - from.height / 2; if (c * s < 3) return;
    const gap = Math.max(0, h ? (s > 0 ? r.left - from.right : from.left - r.right) : s > 0 ? r.top - from.bottom : from.top - r.bottom);
    const side = Math.max(0, h ? Math.max(r.top - from.bottom, from.top - r.bottom) : Math.max(r.left - from.right, from.left - r.right));
    const off = Math.abs(h ? r.top + r.height / 2 - from.top - from.height / 2 : r.left + r.width / 2 - from.left - from.width / 2);
    const k = gap + side * 6 + off * 0.25 + Math.abs(c) * 0.1; if (k < cost) { cost = k; best = i; }
  });
  return best;
}
let chosen: HTMLElement | null = null; // el botón marcado con el joystick
function focus(el: HTMLElement) { chosen = el; document.body.classList.add('joy-on'); el.focus({ preventScroll: true }); el.scrollIntoView?.({ block: 'center', inline: 'nearest' }); }
function current(list: HTMLElement[]) { const a = document.activeElement as HTMLElement | null; return a && list.includes(a) ? a : null; }
function first(list: HTMLElement[]) {
  const box = list.filter(el => el.closest('[role="dialog"], .runner-overlay, .games-list')), main = box.length ? box : list.filter(el => el.closest('.runner, main section'));
  // ni "volver" ni los botones de un dibujito (sonido, pantalla completa)
  const good = main.filter(el => !el.closest(OUTER) && !el.matches('.kf-secondary') && /^[^‹←]*\p{L}{2}/u.test(el.textContent ?? ''));
  return good[0] ?? main[0] ?? list[0];
}
function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value); // (como si lo moviera la persona, para que React se entere)
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
}
function menuMove(dir: Dir) {
  if (tap(ARROWS[dir])) { chosen?.blur(); chosen = null; return; } // el juego usa las flechas en esta pantalla
  const list = targets(); if (!list.length) return;
  const cur = current(list); if (!cur) { focus(first(list)); return; }
  const s = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  if (s && cur instanceof HTMLInputElement && cur.type === 'range') { const lo = Number(cur.min || 0), hi = Number(cur.max || 100), st = Math.max(Number(cur.step) || 1, (hi - lo) / 20); setValue(cur, String(Math.max(lo, Math.min(hi, Number(cur.value) + s * st)))); return; }
  if (s && cur instanceof HTMLSelectElement) { const n = cur.selectedIndex + s; if (cur.options[n]) setValue(cur, cur.options[n].value); return; }
  const rest = list.filter(el => el !== cur), i = nearest(cur.getBoundingClientRect(), rest.map(el => ({ r: el.getBoundingClientRect() })), dir);
  if (i >= 0) focus(rest[i]); else if (!s) scroll(dir === 'down' ? 160 : -160);
}
function menuCycle(step: number) { // LB y RB: los botones sueltos de la pantalla, de a uno
  const all = targets().filter(el => !el.closest(GRIDS)), inner = all.filter(el => !el.closest(OUTER)), list = inner.length ? inner : all; if (!list.length) return;
  const cur = current(list), i = cur ? list.indexOf(cur) : step > 0 ? -1 : list.length;
  focus(list[(i + step + list.length) % list.length]);
}
function menuChoose() {
  const list = targets(), cur = current(list);
  if (cur && cur === chosen) { cur.click(); return; } // lo marcó con el joystick
  if (tap(ENTER)) return;
  const el = current(targets()); if (el) el.click(); else if (list.length) focus(first(list));
}
function menuStart() { const el = targets().find(t => t.matches(GO)); if (el) el.click(); else menuChoose(); }
function scroll(dy: number) {
  let el = (document.activeElement ?? document.body) as HTMLElement | null;
  if (el === document.body) el = document.elementFromPoint(innerWidth / 2, innerHeight / 2) as HTMLElement | null;
  for (; el && el !== document.body; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY)) { el.scrollTop += dy; return; }
  window.scrollBy(0, dy);
}

// ------------------------------------------------------------------ La flecha en la pantalla (para los juegos de mouse)
const ptr = { x: -1, y: -1, over: null as Element | null, down: null as { el: Element; button: number } | null, el: null as HTMLElement | null, wheelAt: 0 };
function pointer(type: string, el: Element, button: number, shift = false) {
  const init = { bubbles: true, cancelable: true, clientX: ptr.x, clientY: ptr.y, button, buttons: ptr.down ? (ptr.down.button === 2 ? 2 : 1) : 0, shiftKey: shift };
  if (type === 'click') el.dispatchEvent(new MouseEvent('click', { ...init, detail: 1 }));
  else if (typeof PointerEvent === 'function') el.dispatchEvent(new PointerEvent(type, { ...init, pointerId: 9001, pointerType: 'mouse', isPrimary: true }));
}
function pointerCancel() {
  if (ptr.down) { const { el, button } = ptr.down; ptr.down = null; if (document.contains(el)) pointer('pointercancel', el, button); }
  ptr.el?.remove(); ptr.el = null; ptr.over = null;
}
function pointerFrame(f: Frame) {
  if (!ptr.el) { ptr.el = document.createElement('div'); ptr.el.className = 'joy-cursor'; ptr.el.setAttribute('aria-hidden', 'true'); document.body.append(ptr.el); if (ptr.x < 0) { ptr.x = innerWidth / 2; ptr.y = innerHeight / 2; } }
  const v = Math.hypot(f.lx, f.ly), sp = (0.35 + 0.65 * v) * Math.max(700, innerWidth * 0.75) * f.dt, shift = f.down('lb');
  const x = Math.max(1, Math.min(innerWidth - 2, ptr.x + f.lx * sp)), y = Math.max(1, Math.min(innerHeight - 2, ptr.y + f.ly * sp)), moved = x !== ptr.x || y !== ptr.y;
  ptr.x = x; ptr.y = y; ptr.el.style.transform = `translate(${x}px, ${y}px)`;
  const at = document.elementFromPoint(x, y) ?? document.body;
  if (at !== ptr.over) { if (ptr.over && document.contains(ptr.over)) pointer('pointerout', ptr.over, -1); ptr.over = at; pointer('pointerover', at, -1); }
  if (moved) pointer('pointermove', ptr.down?.el ?? at, -1, shift);
  if (!ptr.down) for (const [b, button] of [['a', 0], ['x', 2]] as const) if (f.hit(b)) { ptr.down = { el: at, button }; pointer('pointerdown', at, button, shift); break; }
  if (ptr.down && !f.down(ptr.down.button === 2 ? 'x' : 'a')) {
    const { el, button } = ptr.down; ptr.down = null;
    if (document.contains(el)) { pointer('pointerup', el, button, shift); if (button === 0 && (el === at || el.contains(at) || at.contains(el))) pointer('click', el, 0, shift); }
  }
  const z = (f.down('rt') ? 1 : 0) - (f.down('lt') ? 1 : 0), now = performance.now();
  if (z && now - ptr.wheelAt > 70) { ptr.wheelAt = now; at.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: -100 * z })); }
}

// ------------------------------------------------------------------ Cada cuadro
let screenKey: unknown = undefined, turnKey: number | null = null, lastT = 0, repeatDir: Dir | null = null, repeatAt = 0;
const connected = (): RawPad[] => { try { return [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected); } catch { return []; } };

export function stepJoystick(now: number, raw: RawPad[] = connected()) {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  // los que se conectaron o se desconectaron
  let changed = false;
  for (const i of [...pads.keys()]) if (!raw.some(p => p.index === i && p.id === pads.get(i)!.info.id)) { pads.delete(i); changed = true; }
  maps ??= readMaps();
  for (const p of raw) {
    let l = pads.get(p.index);
    if (!l) { l = { info: { index: p.index, id: p.id, known: p.mapping === 'standard' || !!maps[p.id] }, rest: [...p.axes], state: ZERO, before: ZERO.btn, muted: new Set(), wait: false }; pads.set(p.index, l); changed = true; }
    l.before = l.state.btn; l.state = readPad(p, maps[p.id], l.rest);
    for (const b of l.muted) if (!l.state.btn[b]) l.muted.delete(b);
    if (!l.state.lx && !l.state.ly) l.wait = false;
  }
  if (changed) { release(); announce(); }
  if (!pads.size) return;
  const list = [...pads.values()].sort((a, b) => a.info.index - b.info.index);

  if (capture) {
    const next = new Set<string>();
    for (const p of raw) p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) next.add(`${p.index}:${i}`); });
    const fresh = [...next].find(k => !rawBefore.has(k)); rawBefore = next;
    muteAll(true);
    if (fresh) { const [a, b] = fresh.split(':').map(Number); capture(a, b); }
    return;
  }
  rawBefore = new Set(raw.flatMap(p => p.buttons.flatMap((b, i) => (b.pressed || b.value > 0.5 ? [`${p.index}:${i}`] : []))));

  const e = entry, profile = e?.status === 'playing' ? profileOf(e) : null;
  const screen = profile ?? e?.status ?? 'list', turn = profile && list.length > 1 ? e?.turn?.() ?? null : null;
  if (screen !== screenKey || turn !== turnKey) { release(); muteAll(!profile || turn !== turnKey); chosen = null; repeatDir = null; screenKey = screen; turnKey = turn; announce(); }

  if (list.some(l => BUTTONS.some(b => hit(l, b)))) document.body.classList.add('joy-on');
  const any = (b: Btn) => list.some(l => hit(l, b));

  if (profile) {
    if (any('start')) { tap(PAUSE); return; }
    const playing = turn === null ? list : [list[turn % list.length]], want = new Map<string, Key>();
    playing.forEach((l, n) => {
      const s = view(l), d = profile.cursor ? s.btn : dirsOf(s);
      const on: Record<Slot, boolean> = { ...s.btn, up: d.up, down: d.down, left: d.left, right: d.right, rup: s.ry < -0.4, rdown: s.ry > 0.4, rleft: s.rx < -0.4, rright: s.rx > 0.4 };
      for (const [slot, key] of Object.entries(profile.keys) as [Slot, Key][]) {
        if (!on[slot]) continue;
        const k: Key = profile.split ? ['Pad', `Pad${(n % 2) + 1}:${key[1]}`] : key;
        want.set(k[1], k);
      }
    });
    hold(want);
    const far = (a: 'lx' | 'rx', b: 'ly' | 'ry') => playing.map(view).reduce((m, s) => (Math.hypot(s[a], s[b]) > Math.hypot(m[a], m[b]) ? s : m));
    const L = far('lx', 'ly'), R = far('rx', 'ry');
    const f: Frame = { lx: L.lx, ly: L.ly, rx: R.rx, ry: R.ry, dt, down: b => playing.some(l => down(l, b)), hit: b => playing.some(l => hit(l, b)) };
    if (profile.cursor) pointerFrame(f);
    e?.frame?.(f);
    return;
  }

  // Un menú (o la lista de juegos).
  const dirs = list.map(l => { const d = dirsOf(view(l)); return DIRS.filter(k => d[k]); }).find(d => d.length) ?? [];
  const dir = dirs.includes(repeatDir as Dir) ? repeatDir : dirs[0] ?? null;
  if (dir !== repeatDir) { repeatDir = dir; repeatAt = now + 380; if (dir) menuMove(dir); }
  else if (dir && now >= repeatAt) { repeatAt = now + 130; menuMove(dir); }
  const sy = list.reduce((m, l) => (Math.abs(l.state.ry) > Math.abs(m) ? l.state.ry : m), 0); if (sy) scroll(sy * 1100 * dt);
  if (any('a')) menuChoose();
  else if (any('start')) { if (e?.status === 'paused') tap(PAUSE); else menuStart(); }
  else if (any('b')) tap(ESC);
  else if (any('lb')) menuCycle(-1);
  else if (any('rb')) menuCycle(1);
  else if (any('select') && e) window.location.hash = '#/juegos';
}

// Arranca la lectura (solo gasta cuando hay un control conectado).
export function startJoystick(): () => void {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return () => {};
  let frame = 0;
  const loop = (now: number) => { frame = 0; const raw = connected(); try { if (document.hasFocus()) stepJoystick(now, raw); else release(); } catch (err) { console.error('Joystick', err); } if (raw.length) frame = requestAnimationFrame(loop); else stepJoystick(now, raw); };
  const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };
  const calm = () => document.body.classList.remove('joy-on'); // volvió al mouse
  const mouse = (e: PointerEvent) => { if (e.isTrusted) { calm(); if (!ptr.down) { ptr.x = e.clientX; ptr.y = e.clientY; } } };
  wake(); const timer = window.setInterval(wake, 1500); // (algunos navegadores no avisan que se conectó)
  window.addEventListener('gamepadconnected', wake); window.addEventListener('gamepaddisconnected', wake); window.addEventListener('pointermove', mouse);
  return () => { cancelAnimationFrame(frame); window.clearInterval(timer); window.removeEventListener('gamepadconnected', wake); window.removeEventListener('gamepaddisconnected', wake); window.removeEventListener('pointermove', mouse); release(); pads.clear(); calm(); announce(); };
}
