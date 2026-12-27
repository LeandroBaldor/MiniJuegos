// Land of Fighters: el rival que maneja la máquina. Aprieta los mismos botones que una persona. Tiene reflejos: ve venir la
// piña o la patada y bloquea, da un paso rápido para atrás, se agacha o salta, y enseguida contesta. Si el otro erra un golpe,
// lo castiga; si está con la guardia alta, le pega abajo. `level`: 0 fácil, 1 normal, 2 difícil (con valores intermedios).
import { MOVES, POWERS, isKick, isPower, isSpecial, isLow, noFighterInput, type Fighter, type FighterInput } from './landFighters';
import { FLAME } from './landFightersPowers';
import { reachOf } from './landFightersMatch';

type Button = 'punch' | 'kick' | 'jump' | 'power';
export interface Ai { level: number; t: number; walk: -1 | 0 | 1; duck: number; block: number; dash: boolean; queue: { b: Button; low: boolean; at: number }[]; seen: number; missed: number; range: number; alert: boolean }
export const newAi = (level: number): Ai => ({ level, t: 0.4, walk: 0, duck: 0, block: 0, dash: false, queue: [], seen: 0, missed: 0, range: 0.9, alert: false });
// Un valor entre el fácil, el normal y el difícil.
const by = (l: number, a: number, b: number, c: number) => (l <= 1 ? a + (b - a) * Math.max(0, l) : b + (c - b) * Math.min(1, l - 1));

export function think(ai: Ai, me: Fighter, foe: Fighter, state: { mine: number; his: number; left: number; threat?: boolean }, dt: number, rand: () => number = Math.random): FighterInput {
  const out = noFighterInput(), l = ai.level, d = Math.abs(foe.x - me.x), punch = reachOf(me.id, 'jab', foe.id), kick = reachOf(me.id, 'kick', foe.id);
  ai.t -= dt; ai.duck -= dt; ai.block -= dt; for (const q of ai.queue) q.at -= dt;
  if (me.hurt && me.hurt !== 'block') { ai.queue = []; ai.block = rand() < by(l, 0.2, 0.55, 0.85) ? 0.3 : ai.block; ai.t = Math.min(ai.t, by(l, 0.32, 0.14, 0.05)); return out; } // (apenas se recupera, se cubre)
  const careful = state.mine <= 12 && state.his > 20, press = state.left < 15 && state.mine < state.his, id = foe.count.punch + foe.count.kick;
  const push = (b: Button, low: boolean, at: number) => { ai.queue.push({ b, low, at }); };
  // Contesta con lo que llega: de cerca, la piña y el gancho; más lejos, la patada.
  const answer = (at: number) => { ai.t = Math.max(ai.t, at + 0.1); if (foe.guard && !foe.duck && rand() < 0.8) push('kick', true, at); else if (d <= punch * 0.98 && rand() < 0.6) { push('punch', false, at); push('punch', false, at + 0.18); } else push('kick', rand() < 0.25, at); };

  // Reflejos: ve venir el golpe (los niveles más difíciles, antes).
  if (foe.move && id !== ai.seen && foe.moveT >= by(l, 0.1, 0.055, 0.025)) {
    ai.seen = id; const mv = foe.move, late = foe.moveT > MOVES[mv].hit;
    if (!isPower(mv) && !late && !me.move && me.phase !== 'air' && d < reachOf(foe.id, mv, me.id) + (isSpecial(mv) ? 0.9 : 0.3)) {
      const back = by(l, 0.12, 0.3, 0.42) * (isKick(mv) ? 1.35 : 0.8), cover = by(l, 0.42, 0.66, 0.86) + (careful ? 0.1 : 0), r = rand(); ai.queue = []; ai.walk = 0;
      if (r < back && me.dashWait <= 0) { ai.dash = true; ai.t = 0.22; if (rand() < by(l, 0.2, 0.55, 0.85)) answer(MOVES[mv].hit + 0.02); }
      else if (rand() < cover) {
        ai.block = MOVES[mv].hit + 0.22 + rand() * 0.2; ai.t = ai.block; if (isLow(mv) && rand() < by(l, 0.25, 0.68, 0.92)) ai.duck = ai.block;
        if (rand() < by(l, 0.2, 0.5, 0.8)) answer(ai.block + 0.01);
      } else if (rand() < by(l, 0.1, 0.35, 0.7)) {
        if (isLow(mv)) { push('jump', false, 0); push('kick', false, 0.62); } else { ai.duck = 0.4; ai.t = 0.4; if (rand() < by(l, 0.2, 0.55, 0.85)) push(rand() < 0.5 ? 'kick' : 'punch', true, MOVES[mv].hit + 0.05); }
      }
    }
  }
  // Le tiran con el ataque especial: se cubre y no baja la guardia hasta que pasa.
  const threat = !!state.threat || (isPower(foe.move) && foe.move !== 'electric' && foe.move !== 'aura' && foe.moveT > 0.25 && (foe.move !== 'flame' || d < FLAME.range + 0.3) && foe.moveT < MOVES[foe.move].time - 0.35);
  if (!threat) ai.alert = false;
  else if (!ai.alert) { ai.alert = true; if (rand() < by(l, 0.3, 0.6, 0.85)) { ai.queue = []; ai.walk = 0; ai.block = 0.7; ai.t = 0.5; if (foe.move === 'stomp' && rand() < 0.5) { ai.block = 0; push('jump', false, 0.12); } } }
  else if (ai.block > 0 && ai.block < 0.1) ai.block = 0.3;
  // Mientras el otro sigue pegando, no baja la guardia.
  if (ai.block > 0 && ai.block < 0.12 && foe.move && foe.moveT < MOVES[foe.move].hit && d < 1.9 && rand() < by(l, 0.3, 0.7, 0.95)) ai.block = 0.25;
  // El otro erró: lo agarra volviendo del golpe.
  if (foe.move && !isPower(foe.move) && id !== ai.missed && !foe.landed && foe.moveT > MOVES[foe.move].hit + 0.09 && !me.move && me.phase === 'ground') { ai.missed = id; if (d < kick * 1.05 && rand() < by(l, 0.15, 0.5, 0.85)) { ai.queue = []; ai.block = 0; ai.duck = 0; answer(0); } }

  if (ai.t <= 0 && !ai.queue.length) {
    ai.t = by(l, 0.66, 0.4, 0.24) * (0.6 + rand() * 0.8); ai.walk = 0;
    ai.range = rand() < 0.55 ? punch * 0.93 : kick * 0.93;
    const goes = by(l, 0.4, 0.56, 0.68) + (press ? 0.22 : 0) - (careful ? 0.22 : 0) + (me.buff > 0 ? 0.28 : 0); // (con el doble de daño sale a buscarlo)
    const mine = POWERS[me.id], good = mine === 'flame' ? d < 2.3 : mine === 'torpedo' ? d > 1.2 && d < 4.2 : mine === 'electric' || mine === 'aura' ? d > 1.5 : mine === 'stomp' ? foe.y < 0.1 : d > 1.25;
    if (me.charge <= 0 && good && !foe.guard && me.phase === 'ground' && rand() < by(l, 0.14, 0.32, 0.5)) { push('power', false, 0); ai.t = 0.4; }
    else if (d > Math.max(punch, kick)) { // lejos: se acerca, a veces saltando
      const r = rand();
      if (r < 0.09 && d > 1.8 && d < kick + 1.5) { push('jump', false, 0); push(rand() < 0.65 ? 'kick' : 'punch', false, 0.66); }
      else ai.walk = r < goes + 0.28 ? 1 : r < 0.92 ? 0 : -1;
      if (!ai.walk && d < kick + 0.6) ai.block = ai.t;
    } else if (rand() < goes) {
      const near = d <= punch, r = rand();
      if (foe.guard && !foe.duck && rand() < by(l, 0.3, 0.65, 0.9)) push(near && r < 0.4 ? 'punch' : 'kick', true, 0); // por abajo de la guardia
      else if (foe.duck) { if (r < 0.5) push('kick', true, 0); else if (r < 0.8) { push('jump', false, 0); push('kick', false, 0.6); } else ai.dash = true; }
      else if (r < 0.2) push(near && rand() < 0.5 ? 'punch' : 'kick', true, 0);
      else if (near && r < 0.72) { push('punch', false, 0); if (rand() < by(l, 0.3, 0.65, 0.9)) push('punch', false, 0.18); }
      else { push('kick', false, 0); if (rand() < by(l, 0.15, 0.42, 0.6)) push('kick', false, 0.25); }
    } else { // aguanta: guardia, o se va para atrás
      const r = rand(); if (r < 0.22) ai.dash = true; else if (r < 0.4) ai.walk = -1; else { ai.block = 0.35 + rand() * 0.45; ai.t = Math.max(ai.t, ai.block); }
    }
  }
  const q = ai.queue[0]; let low = ai.duck > 0;
  if (q) { if (q.low) low = true; if (q.at <= 0 && !me.prev[q.b]) { out[q.b] = true; ai.queue.shift(); } }
  if (me.move && isLow(me.move)) low = true;
  if (ai.dash) { ai.dash = false; if (me.phase === 'ground' && !me.move) { out.dash = true; low = false; } }
  out.down = low; out.block = ai.block > 0 && !me.move && !out.dash;
  let walk = ai.walk; if (walk > 0 && d < ai.range) walk = 0; // (ya está a tiro)
  if (q?.b === 'jump' || (me.phase !== 'ground' && me.phase !== 'land')) walk = d > 0.9 ? 1 : 0; // salta hacia el rival
  if (!low && walk) out[(walk > 0) === (me.face > 0) ? 'right' : 'left'] = true;
  return out;
}
