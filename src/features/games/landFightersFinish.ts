// Land of Fighters: el remate. Después del K.O., cuando el cuerpo ya está en el piso, el ganador toma distancia, le tira su
// ataque especial y el noqueado explota en partes (el dibujo de los pedazos está en landFightersGibs.ts).
// Los que no tiran nada (Karate Man y El Duro) se cargan de energía y lo rematan de una patada.
import { ARENA, characterOf, growOf, isBuff, isPower, smallOf, noFighterInput, POWERS, MOVES, type Fighter, type FighterInput, type Power } from './landFighters';
import { CURSES } from './landFightersStrikes';
import { BLACKOUT, FLAME, LASER, STOMP_AT, THUNDER } from './landFightersPowers';
import type { Match, Side } from './landFightersMatch';

export const LIE_T = 1.45, SCATTER_T = 3.4; // cuándo empieza (el cuerpo ya quedó quieto) y cuánto se ven caer los pedazos
const LIMIT = 11; // (por las dudas: nunca tarda más que esto)
export interface Finish { stage: 'wait' | 'back' | 'power' | 'walk' | 'done'; t: number; n: number; volley: number; burst: number | null } // n: impactos; burst: en qué momento (phaseT) explotó
export const newFinish = (): Finish => ({ stage: 'wait', t: 0, n: 0, volley: -1, burst: null });
// Cuántos impactos aguanta el cuerpo antes de explotar.
const NEED: Partial<Record<Power, number>> = { missiles: 5, barrage: 16, firePunches: 5, mouthSpikes: 5, starPunches: 5, bats: 5, acid: 6, chestSpikes: 5, bigFire: 1, fireDragon: 1, grenades: 1, rocketArms: 2, energyPunches: 5, rocket: 1, piranhas: 5, redMoon: 1, goldCross: 1, dragonKicks: 5, airstrike: 8, spits: 9, shadowCombo: 6, tigerRush: 8, tripleSmash: 3 };
// El noqueado cae para atrás: gira sobre los talones (cerca de la jaula se corre para adentro). `lyingX`: dónde queda el medio del cuerpo.
export const fallOffset = (o: Pick<Fighter, 'id' | 'x' | 'face'>) => { const k = smallOf(o.id); return Math.max(0.62 * k, 1.85 * k - (ARENA + o.face * o.x)); };
export const lyingX = (o: Pick<Fighter, 'id' | 'x' | 'face'>) => o.x + o.face * (fallOffset(o) - 1.3 * smallOf(o.id));
// ¿Un proyectil toca al que está tirado?
export const onBody = (o: Fighter, x: number, y: number, r: number) => Math.abs(x - lyingX(o)) < 0.85 * growOf(o.id) + r * 0.5 && y < 0.45 * growOf(o.id) + r;

// Un impacto en el cuerpo: salta un poco y salpica. Con el último, explota.
export function strikeBody(m: Match, side: Side, move: Power | 'kick', x: number, y: number, dir: number) {
  const { finish } = m, other = (side ? 0 : 1) as Side, foe = m.f[other]; if (!finish || finish.burst !== null || m.winner !== side || (finish.stage !== 'power' && finish.stage !== 'walk')) return; // (lo que ya venía volando de antes no cuenta)
  finish.n++; if (move === 'kick' || finish.n >= (NEED[move] ?? 1e9)) { explode(m); return; }
  m.events.push({ type: 'jolt', side: other, x, y: Math.max(0.15, y), dir }); if (foe.y <= 0) { foe.phase = 'air'; foe.phaseT = 0; foe.y = 0.01; foe.vy = 0.9; }
}
export function explode(m: Match) {
  const { finish } = m; if (!finish || finish.burst !== null || m.winner === null) return; const other = (m.winner ? 0 : 1) as Side, foe = m.f[other];
  finish.burst = m.phaseT; finish.stage = 'done'; finish.t = 0; m.stop = 0.07; foe.vx = 0; m.events.push({ type: 'burst', side: other, x: lyingX(foe), y: 0.3, dir: Math.sign(foe.x - m.f[m.winner].x) || 1 });
}
// Lo que aprieta el ganador en cada paso. `aim`: el cuerpo tirado, para que lo mire a él.
export function stepFinish(m: Match, dt: number): { input: FighterInput; aim: { id: Fighter['id']; x: number; y: number; hurt: Fighter['hurt'] } } {
  const input = noFighterInput(), side = m.winner!, f = m.f[side], foe = m.f[side ? 0 : 1], k = m.finish!, x = lyingX(foe), aim = { id: foe.id, x, y: 0, hurt: foe.hurt }, mv = POWERS[f.id]; k.t += dt;
  const go = (stage: Finish['stage']) => { k.stage = stage; k.t = 0; }, gap = Math.abs(x - f.x), near = x > f.x ? 'right' : 'left', away = x > f.x ? 'left' : 'right', free = f.phase === 'ground' && !f.move && !f.hurt;
  if (k.stage !== 'done' && m.phaseT > LIMIT) { explode(m); return { input, aim }; }
  if (k.burst !== null && f.hidden && f.move === 'blackout' && f.moveT < BLACKOUT.off2 && m.phaseT - k.burst > 1.4) f.moveT = BLACKOUT.off2 - 0.001; // (Pupo Man vuelve a aparecer después de la explosión)
  if (k.stage === 'wait') { if (m.phaseT >= LIE_T && free) { f.duck = false; go('back'); } }
  else if (k.stage === 'back') { // toma distancia
    const want = (isBuff(mv) ? 1.9 : mv === 'stomp' || mv === 'quakeLift' ? 2 : 2.7) + (growOf(f.id) - 1) * 1.6;
    if (gap < want && k.t < 1.5 && Math.abs(f.x) < ARENA - 0.02) input[away] = true;
    else if (gap > want + 1.4 && k.t < 2.4) input[near] = true; // (lo mandó muy lejos: se acerca)
    else if (free && Math.abs(f.vx) < 0.5) { f.charge = 0; input.power = !f.prev.power; if (input.power) go('power'); }
  } else if (k.stage === 'power') {
    if (isPower(f.move)) k.volley = f.volley; const t = f.moveT, jolt = (from: number, every: number) => { if (t > from + (k.n + 1) * every) strikeBody(m, side, mv, x + (((k.n * 5) % 7) / 3 - 1) * 0.6, 0.25, f.face); };
    if (f.move === 'flame') { if (t > FLAME.from + 1.15) explode(m); else jolt(FLAME.from + 0.1, 0.25); }
    else if (f.move === 'laser') { if (t > LASER.from + 0.62) explode(m); else jolt(LASER.from, 0.16); }
    else if (f.move === 'blackout') { if (t > 3) explode(m); else jolt(1.35, 0.25); }
    else if (f.move === 'stomp') { if (t >= STOMP_AT) explode(m); }
    else if (f.move === 'thunder') { THUNDER.forEach((at, i) => { if (t < at || k.n > i || k.burst !== null) return; m.events.push({ type: 'bolt', side, x: x + [-0.5, 0.45, 0][i], y: 0.2 }); if (i === THUNDER.length - 1) explode(m); else strikeBody(m, side, mv, x, 0.25, f.face); }); }
    else if (f.move && f.move in CURSES) { const from = CURSES[f.move as Power]!.at; if (t > from + 0.85) explode(m); else jolt(from, 0.2); }
    else if (f.move === 'torpedo' || f.move === 'missileKick') { if (t > 0.42 && (gap < 0.85 || t > 1.05)) { f.landed = true; f.vx = -f.face * 1.8; f.vy = 1.6; explode(m); } }
    else if ((isBuff(mv) || mv === 'mimic') && !f.move && f.buff > 0) go('walk'); // (Diabliator, si copió a uno que se carga)
    else if (!f.move && k.t > 4.5) explode(m); // (algo no llegó)
  } else if (k.stage === 'walk') {
    const reach = 0.95 + characterOf(f.id).body * 0.5;
    if (f.move) { if (f.moveT >= MOVES[f.move].hit) strikeBody(m, side, 'kick', x, 0.25, f.face); }
    else if (gap > reach && k.t < 2.5) input[near] = true; else { input.down = true; input.kick = !f.prev.kick; }
    if (f.move === 'lowKick') input.down = true;
  }
  return { input, aim };
}
export const finished = (m: Match) => !!m.finish && m.finish.burst !== null && m.phaseT - m.finish.burst >= SCATTER_T;
