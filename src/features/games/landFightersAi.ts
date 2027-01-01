// Land of Fighters: el rival que maneja la máquina. Aprieta los mismos botones que una persona. Tiene reflejos: ve venir la
// piña o la patada y bloquea, da un paso rápido para atrás, se agacha o salta, y enseguida contesta. Encadena golpes altos y
// bajos, y al terminar la combinación se cubre o se aleja. Si el otro erra un golpe,
// lo castiga; si está con la guardia alta, le pega abajo. `level`: 0 fácil, 1 normal, 2 difícil (con valores intermedios).
import { BEATS, MOVES, isTriple, POWERS, isKick, isBuff, isPower, isSpecial, isLow, isPunch, noFighterInput, slides, SLIDE, type Fighter, type FighterInput, type Move } from './landFighters';
import { reachOf } from './landFightersMatch';

type Button = 'punch' | 'kick' | 'jump' | 'power';
export interface Ai { level: number; t: number; walk: -1 | 0 | 1; duck: number; block: number; dash: boolean; queue: { b: Button; low: boolean; at: number }[]; seen: number; missed: number; range: number; alert: boolean; after: boolean; heat: number }
export const newAi = (level: number): Ai => ({ level, t: 0.4, walk: 0, duck: 0, block: 0, dash: false, queue: [], seen: 0, missed: 0, range: 0.9, alert: false, after: false, heat: 0 });
// Cuándo termina de pegar (los que pegan varias veces, el último golpe).
const lastHit = (m: Move) => { const b = BEATS[m]; return b ? b[b.length - 1].at : MOVES[m].hit; };
// Un valor entre el fácil, el normal y el difícil.
const by = (l: number, a: number, b: number, c: number) => (l <= 1 ? a + (b - a) * Math.max(0, l) : b + (c - b) * Math.min(1, l - 1));

export function think(ai: Ai, me: Fighter, foe: Fighter, state: { mine: number; his: number; left: number; threat?: boolean }, dt: number, rand: () => number = Math.random): FighterInput {
  const out = noFighterInput(), l = ai.level, d = Math.abs(foe.x - me.x), punch = reachOf(me.id, 'jab', foe.id) + (slides(me.id) ? SLIDE * 0.8 : 0), kick = reachOf(me.id, 'kick', foe.id);
  ai.t -= dt; ai.heat = foe.move && !isPower(foe.move) ? 0.5 : ai.heat - dt; ai.duck -= dt; ai.block -= dt; for (const q of ai.queue) q.at -= dt;
  if (me.hurt && me.hurt !== 'block') { ai.queue = []; ai.block = rand() < by(l, 0.2, 0.75, 0.95) ? 0.34 : ai.block; ai.t = Math.min(ai.t, by(l, 0.32, 0.1, 0.03)); return out; } // (apenas se recupera, se cubre)
  if (foe.hidden) { ai.queue = []; if (ai.t <= 0) { ai.t = 0.5; ai.block = rand() < by(l, 0.15, 0.45, 0.7) ? 0.5 : 0; } out.block = ai.block > 0; return out; } // (no lo ve: se cubre como puede)
  const careful = state.mine <= 12 && state.his > 20, press = state.left < 15 && state.mine < state.his, id = foe.count.punch + foe.count.kick;
  const push = (b: Button, low: boolean, at: number) => { ai.queue.push({ b, low, at }); };
  // Una combinación: cada golpe es [botón, por abajo], y va saliendo a medida que termina el anterior. Después se cubre o se aleja.
  const chain = (list: [Button, boolean][], at = 0) => { ai.queue = []; list.forEach(([b, low], i) => push(b, low, at + i * 0.2)); ai.t = Math.max(ai.t, at + list.length * 0.2); ai.after = rand() < by(l, 0, 0.7, 0.92); };
  const CLOSE: [Button, boolean][][] = [[['punch', false], ['punch', false], ['kick', true]], [['punch', true], ['punch', true], ['kick', false]], [['kick', true], ['punch', false], ['punch', false]], [['punch', false], ['kick', true]], [['punch', false], ['punch', false], ['punch', false]]];
  const FAR: [Button, boolean][][] = [[['kick', false], ['kick', false], ['kick', false]], [['kick', false], ['kick', false]], [['kick', true], ['kick', false], ['kick', false]], [['kick', true], ['kick', true]], [['kick', false], ['kick', true]]];
  const combo = (at = 0) => { const from = d <= punch ? CLOSE : FAR; let list = from[Math.min(from.length - 1, Math.floor(rand() * from.length))]; if (foe.guard) list = list.map(([b, low]) => [b, foe.duck ? low : low || rand() < by(l, 0.3, 0.6, 0.85)]); chain(list, at); };
  // Contesta con lo que llega: de cerca, la piña y el gancho; más lejos, la patada.
  const answer = (at: number) => { if (rand() < by(l, 0, 0.5, 0.75)) { combo(at); return; } ai.t = Math.max(ai.t, at + 0.1); if (foe.guard && !foe.duck && rand() < 0.8) push('kick', true, at); else if (d <= punch * 0.98 && rand() < 0.6) { push('punch', false, at); push('punch', false, at + 0.18); } else push('kick', rand() < 0.25, at); };

  // Reflejos: ve venir el golpe (los niveles más difíciles, antes).
  if (foe.move && id !== ai.seen && foe.moveT >= by(l, 0.1, 0.035, 0.01)) {
    ai.seen = id; const mv = foe.move, late = foe.moveT > MOVES[mv].hit;
    if (!isPower(mv) && !late && !me.move && me.phase !== 'air' && d < reachOf(foe.id, mv, me.id) + (mv === 'rush' ? 2.4 : isSpecial(mv) || isTriple(mv) ? 0.9 : 0.3) + (isPunch(mv) && slides(foe.id) ? SLIDE : 0)) {
      const back = by(l, 0.12, 0.34, 0.42) * (isKick(mv) ? 1.35 : 0.8), cover = by(l, 0.42, 0.84, 0.96) + (careful ? 0.1 : 0), r = rand(); ai.queue = []; ai.walk = 0;
      if (r < back && me.dashWait <= 0) { ai.dash = true; ai.t = 0.22; if (rand() < by(l, 0.2, 0.7, 0.92)) answer(MOVES[mv].hit + 0.02); }
      else if (rand() < cover) {
        ai.block = lastHit(mv) + 0.22 + rand() * 0.2; ai.t = ai.block; if (isLow(mv) && rand() < by(l, 0.25, 0.85, 0.97)) ai.duck = ai.block;
        if (rand() < by(l, 0.2, 0.68, 0.92)) answer(ai.block + 0.01);
      } else if (rand() < by(l, 0.1, 0.35, 0.7)) {
        if (isLow(mv)) { push('jump', false, 0); push('kick', false, 0.62); } else { ai.duck = 0.4; ai.t = 0.4; if (rand() < by(l, 0.2, 0.55, 0.85)) push(rand() < 0.5 ? 'kick' : 'punch', true, MOVES[mv].hit + 0.05); }
      }
    }
  }
  // Le tiran con el ataque especial: se cubre y no baja la guardia hasta que pasa.
  const threat = !!state.threat || (isPower(foe.move) && !isBuff(foe.move) && foe.moveT > 0.25 && foe.moveT < MOVES[foe.move].time - 0.35);
  if (!threat) ai.alert = false;
  else if (!ai.alert) { ai.alert = true; if (rand() < by(l, 0.3, 0.8, 0.96)) { ai.queue = []; ai.walk = 0; ai.block = 0.7; ai.t = 0.5; if (foe.move === 'stomp' && rand() < 0.5) { ai.block = 0; push('jump', false, 0.12); } } }
  else if (ai.block > 0 && ai.block < 0.1) ai.block = 0.3;
  // Mientras el otro sigue pegando, no baja la guardia.
  if (ai.block > 0 && ai.block < 0.12 && foe.move && foe.moveT < lastHit(foe.move) && d < 1.9 && rand() < by(l, 0.3, 0.7, 0.95)) ai.block = 0.25;
  // Le viene saltando encima: se cubre o se corre.
  if (foe.phase === 'air' && foe.vy < 0 && !foe.move && !me.move && d < 1.7 && ai.block <= 0 && !ai.queue.length && rand() < by(l, 0, 0.06, 0.12)) { if (me.dashWait <= 0 && rand() < 0.35) ai.dash = true; else { ai.block = 0.4; ai.t = 0.4; } }
  // El otro erró: lo agarra volviendo del golpe.
  if (foe.move && !isPower(foe.move) && id !== ai.missed && !foe.landed && foe.moveT > MOVES[foe.move].hit + 0.09 && !me.move && me.phase === 'ground') { ai.missed = id; if (d < kick * 1.05 && rand() < by(l, 0.15, 0.7, 0.95)) { ai.queue = []; ai.block = 0; ai.duck = 0; answer(0); } }

  // Terminó la combinación: no se queda regalado.
  if (ai.after && !ai.queue.length && !me.move && me.phase === 'ground') { ai.after = false; if (me.dashWait <= 0 && rand() < 0.4) ai.dash = true; else { ai.block = 0.3 + rand() * 0.15; ai.t = ai.block * 0.8; } }

  if (ai.t <= 0 && !ai.queue.length) {
    ai.t = by(l, 0.66, 0.3, 0.16) * (0.6 + rand() * 0.8); ai.walk = 0;
    ai.range = rand() < 0.55 ? punch * 0.93 : kick * 0.93;
    const goes = by(l, 0.4, 0.6, 0.72) + (press ? 0.22 : 0) - (careful ? 0.22 : 0) + (me.buff > 0 ? 0.28 : 0); // (con el doble de daño sale a buscarlo)
    const mine = POWERS[me.id], good = mine === 'flame' ? d < 6 && foe.y < 0.3 : mine === 'torpedo' ? d > 1.2 && d < 4.2 : isBuff(mine) ? d > 1.5 : mine === 'thunder' ? foe.shock <= 0 : mine === 'blackout' ? true : mine === 'stomp' || mine === 'quakeLift' ? foe.y < 0.1 : mine === 'goldFire' || mine === 'blackSmoke' || mine === 'lavaRain' ? !foe.curse : mine === 'missileKick' ? d > 1.2 && d < 5 : mine === 'tigerRush' || mine === 'tripleSmash' ? d > 0.9 && d < 4.5 : mine === 'shadowCombo' || mine === 'mimic' ? true : d > 1.25;
    if (me.charge <= 0 && good && !foe.guard && me.phase === 'ground' && rand() < by(l, 0.14, 0.45, 0.75)) { push('power', false, 0); ai.t = 0.4; }
    else if (d > Math.max(punch, kick)) { // lejos: se acerca, a veces saltando
      const r = rand();
      if (r < 0.09 && d > 1.8 && d < kick + 1.5) { push('jump', false, 0); push(rand() < 0.65 ? 'kick' : 'punch', false, 0.66); }
      else ai.walk = r < goes + 0.28 ? 1 : r < 0.92 ? 0 : -1;
      if (!ai.walk && d < kick + 0.6) ai.block = ai.t;
    } else if (ai.heat > 0 && !press && me.buff <= 0 && !foe.guard && rand() < by(l, 0, 0.6, 0.62)) { // el otro viene tirando golpes: lo espera cubierto y contesta
      ai.block = 0.3 + rand() * 0.25; ai.t = ai.block;
    } else if (rand() < goes) {
      const near = d <= punch, r = rand();
      if (!foe.duck && rand() < by(l, 0, 0.55, 0.8)) combo();
      else if (foe.guard && !foe.duck && rand() < by(l, 0.3, 0.65, 0.9)) push(near && r < 0.4 ? 'punch' : 'kick', true, 0); // por abajo de la guardia
      else if (foe.duck) { if (r < 0.5) push('kick', true, 0); else if (r < 0.8) { push('jump', false, 0); push('kick', false, 0.6); } else ai.dash = true; }
      else if (r < 0.2) push(near && rand() < 0.5 ? 'punch' : 'kick', true, 0);
      else if (near && r < 0.72) { push('punch', false, 0); if (rand() < by(l, 0.3, 0.85, 1)) push('punch', false, 0.18); }
      else { push('kick', false, 0); if (rand() < by(l, 0.15, 0.65, 0.85)) push('kick', false, 0.25); }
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
