// Land of Fighters: el rival que maneja la máquina. Aprieta los mismos botones que una persona: se acerca, elige el golpe
// según la distancia y lo que hace el otro, encadena piñas, esquiva (agachándose, saltando o retrocediendo) y se cuida cuando
// le queda poca energía. `level`: 0 fácil, 1 normal, 2 difícil (en el Mundial va subiendo, con valores intermedios).
import { MOVES, isLow, noFighterInput, type Fighter, type FighterInput } from './landFighters';
import { reachOf } from './landFightersMatch';

type Button = 'punch' | 'kick' | 'jump';
export interface Ai { level: number; t: number; walk: -1 | 0 | 1; duck: number; block: number; queue: { b: Button; low: boolean; at: number }[]; seen: number; range: number }
export const newAi = (level: number): Ai => ({ level, t: 0.4, walk: 0, duck: 0, block: 0, queue: [], seen: 0, range: 0.9 });
// Un valor entre el fácil, el normal y el difícil.
const by = (l: number, a: number, b: number, c: number) => (l <= 1 ? a + (b - a) * Math.max(0, l) : b + (c - b) * Math.min(1, l - 1));

export function think(ai: Ai, me: Fighter, foe: Fighter, state: { mine: number; his: number; left: number }, dt: number, rand: () => number = Math.random): FighterInput {
  const out = noFighterInput(), l = ai.level, d = Math.abs(foe.x - me.x), punch = reachOf(me.id, 'jab', foe.id), kick = reachOf(me.id, 'kick', foe.id);
  ai.t -= dt; ai.duck -= dt; ai.block -= dt; for (const q of ai.queue) q.at -= dt;
  if (me.hurt) { ai.queue = []; ai.t = Math.min(ai.t, by(l, 0.35, 0.18, 0.06)); return out; }
  const careful = state.mine <= 12 && state.his > 25, press = state.left < 15 && state.mine < state.his;
  // Ve venir un golpe: muchas veces lo bloquea; si no, a veces lo esquiva y contesta.
  const id = foe.count.punch + foe.count.kick;
  if (foe.move && id !== ai.seen && foe.moveT < MOVES[foe.move].hit) {
    ai.seen = id;
    if (d < reachOf(foe.id, foe.move, me.id) + 0.15 && !me.move) {
     if (rand() < by(l, 0.34, 0.5, 0.62) + (careful ? 0.12 : 0)) { // la guardia; las difíciles se agachan si viene abajo
      ai.queue = []; ai.block = 0.45 + rand() * 0.35; ai.walk = 0; ai.t = ai.block; if (isLow(foe.move) && rand() < by(l, 0.15, 0.45, 0.8)) ai.duck = ai.block;
      if (rand() < by(l, 0.2, 0.5, 0.8)) ai.queue.push({ b: rand() < 0.6 ? 'punch' : 'kick', low: rand() < 0.3, at: ai.block + 0.02 });
     } else if (rand() < by(l, 0.08, 0.24, 0.5)) {
      ai.queue = []; const r = rand();
      if (isLow(foe.move)) { if (r < 0.55) ai.queue.push({ b: 'jump', low: false, at: 0 }, { b: 'kick', low: false, at: 0.3 }); else { ai.walk = -1; ai.t = 0.3; } }
      else if (r < 0.75) { ai.duck = 0.42; ai.walk = 0; ai.t = 0.42; if (rand() < by(l, 0.2, 0.55, 0.85)) ai.queue.push({ b: rand() < 0.5 ? 'kick' : 'punch', low: true, at: MOVES[foe.move].hit + 0.05 }); }
      else { ai.walk = -1; ai.t = 0.35; }
     }
    }
  }
  if (ai.t <= 0 && !ai.queue.length) {
    ai.t = by(l, 0.72, 0.46, 0.28) * (0.6 + rand() * 0.8); ai.walk = 0;
    ai.range = rand() < 0.55 ? punch * 0.93 : kick * 0.93;
    const goes = by(l, 0.42, 0.64, 0.84) + (press ? 0.2 : 0) - (careful ? 0.2 : 0);
    if (d > Math.max(punch, kick)) { // lejos: se acerca, a veces saltando
      const r = rand();
      if (r < 0.1 && d < kick + 1.1) ai.queue.push({ b: 'jump', low: false, at: 0 }, { b: rand() < 0.6 ? 'kick' : 'punch', low: false, at: 0.38 });
      else ai.walk = r < goes + 0.2 ? 1 : r < 0.92 ? 0 : -1;
    } else if (rand() < goes) {
      const near = d <= punch, r = rand(), low = foe.duck ? r < 0.5 : r < 0.24;
      if (low) ai.queue.push({ b: near && rand() < 0.5 ? 'punch' : 'kick', low: true, at: 0 });
      else if (foe.duck) { if (r < 0.75) ai.queue.push({ b: 'jump', low: false, at: 0 }, { b: 'kick', low: false, at: 0.34 }); else ai.walk = -1; }
      else if (near && r < 0.72) { ai.queue.push({ b: 'punch', low: false, at: 0 }); if (rand() < by(l, 0.25, 0.6, 0.9)) ai.queue.push({ b: 'punch', low: false, at: 0.2 }); if (rand() < by(l, 0, 0.18, 0.4)) ai.queue.push({ b: 'kick', low: rand() < 0.4, at: 0.52 }); }
      else { ai.queue.push({ b: 'kick', low: false, at: 0 }); if (rand() < by(l, 0.1, 0.3, 0.45)) ai.queue.push({ b: 'kick', low: false, at: 0.25 }); }
    } else { const r = rand(); ai.walk = r < 0.45 ? -1 : r < 0.7 ? 1 : 0; if (r > 0.86) ai.duck = 0.35; else if (r > 0.45) { ai.block = 0.35 + rand() * 0.4; ai.t = Math.max(ai.t, ai.block); } }
  }
  const q = ai.queue[0]; let low = ai.duck > 0;
  if (q) { if (q.low) low = true; if (q.at <= 0) { if (!me.prev[q.b]) { out[q.b] = true; ai.queue.shift(); } } }
  if (me.move && isLow(me.move)) low = true;
  out.down = low; out.block = ai.block > 0 && !me.move;
  let walk = ai.walk; if (walk > 0 && d < ai.range) walk = 0; // (ya está a tiro)
  if (q?.b === 'jump' || (me.phase !== 'ground' && me.phase !== 'land')) walk = d > 0.9 ? 1 : 0; // salta hacia el rival
  if (!low && walk) out[(walk > 0) === (me.face > 0) ? 'right' : 'left'] = true;
  return out;
}
