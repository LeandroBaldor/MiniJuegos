// Land of Fighters: los ataques especiales (la tecla C), uno por personaje. Acá está la lógica: en qué momento del movimiento sale
// cada proyectil, cómo vuela y cuándo pega. Las poses están en landFightersRig.ts y landFightersArms.ts, y el dibujo (misiles, fuego,
// murciélagos…) en landFightersFx.ts. Medidas en metros y segundos.
import { ARENA, POWERS, type CharacterId, characterOf, growOf, isBuff, isTiny, type Fighter, type Power } from './landFighters';
import { lyingX, onBody, strikeBody } from './landFightersFinish';
import type { Match, MatchEvent, Side } from './landFightersMatch';
import { performStrike, stepCurses, unmask } from './landFightersStrikes';

export type ShotKind = 'missile' | 'bullet' | 'fire' | 'thorn' | 'bigFire' | 'star' | 'bat' | 'sting' | 'acid' | 'grenade' | 'dragon' | 'fist'
  | 'orb' | 'rocket' | 'fish' | 'moon' | 'dragonet' | 'bomb' | 'cross' | 'spit';
export interface Shot {
  n: number; kind: ShotKind; move: Power; side: Side; volley: number; i: number; // i: cuál de la tanda
  x: number; y: number; vx: number; vy: number; t: number; dir: 1 | -1;
  stuck: { x: number; y: number; t: number; weak: boolean } | null; // la granada: pegada al rival (o en el piso) y hace cuánto
  floor: boolean; who?: CharacterId; // who: de quién es (el misil de los tres cyborgs cambia de color)
  back?: boolean; // back: el brazo de Frankenstein, volviendo a su cuerpo
}
// Lo que sale en cada ataque y cuándo (segundos desde que empieza). `x`, `y`: de dónde, medido desde los pies.
export const VOLLEYS: Partial<Record<Power, { kind: ShotKind; at: number[]; x: number; y: number }>> = {
  missiles: { kind: 'missile', at: [0.56, 0.68, 0.8, 0.92, 1.04], x: -0.45, y: 1.85 },
  barrage: { kind: 'bullet', at: Array.from({ length: 30 }, (_, i) => 0.5 + i * 0.1), x: 0.85, y: 1.36 }, // (tres segundos de disparos)
  firePunches: { kind: 'fire', at: [0.3, 0.57, 0.84, 1.11, 1.38], x: 0.8, y: 1.4 },
  mouthSpikes: { kind: 'thorn', at: [0.6, 0.72, 0.84, 0.96, 1.08], x: 0.35, y: 1.6 },
  bigFire: { kind: 'bigFire', at: [0.76], x: 0.6, y: 1.4 },
  starPunches: { kind: 'star', at: [0.24, 0.46, 0.68, 0.9, 0.95], x: 0.8, y: 1.4 }, // (cuatro piñas, cinco estrellas: la última tira dos)
  bats: { kind: 'bat', at: [0.64, 0.75, 0.86, 0.97, 1.08], x: 0.2, y: 1.3 },
  acid: { kind: 'acid', at: [0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05], x: 0.55, y: 1.4 },
  grenades: { kind: 'grenade', at: [0.52, 0.63, 0.74, 0.85, 0.96], x: 0.8, y: 1.4 },
  chestSpikes: { kind: 'sting', at: [0.6, 0.72, 0.84, 0.96, 1.08], x: 0.25, y: 1.25 },
  fireDragon: { kind: 'dragon', at: [0.66], x: 0.85, y: 1.35 },
  rocketArms: { kind: 'fist', at: [0.66, 0.8], x: 0.85, y: 1.34 },
  energyPunches: { kind: 'orb', at: [0.3, 0.57, 0.84, 1.11, 1.38], x: 0.8, y: 1.4 },
  rocket: { kind: 'rocket', at: [0.62], x: -0.45, y: 1.85 },
  piranhas: { kind: 'fish', at: [0.62, 0.76, 0.9, 1.04, 1.18], x: 0.55, y: 1.5 },
  redMoon: { kind: 'moon', at: [0.66], x: 0.85, y: 1.35 },
  goldCross: { kind: 'cross', at: [0.66], x: 0.85, y: 1.35 },
  dragonKicks: { kind: 'dragonet', at: [0.3, 0.6, 0.9, 1.2, 1.5], x: 0.9, y: 1.05 },
  airstrike: { kind: 'bomb', at: Array.from({ length: 10 }, (_, i) => 0.55 + i * 0.11), x: 0, y: 8 }, // (caen del cielo sobre el rival)
  spits: { kind: 'spit', at: Array.from({ length: 10 }, (_, i) => 0.6 + i * 0.085), x: 0.55, y: 1.5 },
};
// El lanzallamas: llega hasta el rival esté donde esté. `front`: hasta dónde llegó el fuego a los t segundos de prenderlo.
export const FLAME = { from: 0.5, to: 2.05, every: 0.155 }, frontOf = (t: number) => 0.9 + t * 15;
// El láser de Black Destroyer: un rayo que llega al instante. Los rayos de Thor: caen tres y lo dejan electrocutado SHOCK segundos.
export const LASER = { from: 0.62, to: 1.5, every: 0.15 }, THUNDER = [0.62, 0.82, 1.02], SHOCK = 2;
// El ataque de Pupo Man: se corta la luz un segundo, cuando vuelve ya no está y el rival recibe golpes de la nada durante cinco
// segundos; se corta otra vez y, al volver, está donde estaba. `gone` y `back`: cuándo desaparece y aparece (siempre a oscuras).
export const BLACKOUT = { off: 0.4, gone: 0.9, on: 1.4, off2: 6.4, back: 6.9, on2: 7.4, hits: Array.from({ length: 12 }, (_, i) => 1.6 + i * 0.4) };
export function darkOf(f: Fighter): number { // qué tan apagado está todo (1 = negro)
  if (f.move !== 'blackout') return 0; const t = f.moveT, B = BLACKOUT, one = (a: number, b: number) => (t < a || t > b + 0.1 ? 0 : t < a + 0.05 ? (t - a) / 0.05 : t <= b ? 1 : 1 - (t - b) / 0.1); return Math.max(one(B.off, B.on), one(B.off2, B.on2));
}
// Lo que pasa a cada momento, igual en la pelea y en el entrenamiento. `strike`: un golpe de la nada.
export function stepBlackout(f: Fighter, was: number, lights: (on: boolean) => void, strike: (i: number) => void) {
  const now = f.moveT, at = (t: number) => was < t && now >= t, B = BLACKOUT; if (at(B.off) || at(B.off2)) lights(false); if (at(B.on) || at(B.on2)) lights(true); if (at(B.gone)) f.hidden = true; if (at(B.back)) f.hidden = false; B.hits.forEach((t, i) => { if (at(t)) strike(i); });
}
export const STOMP_AT = 0.62, BUFF_AT = 0.62, BUFF_T = 10, LEAP = { from: 0.42, to: 1.02, speed: 9 }, FUSE = 2;
// Dura en vuelo, radio con el que pega y velocidad.
export const FLIGHT: Record<ShotKind, { life: number; r: number; speed: number }> = {
  missile: { life: 2.6, r: 0.12, speed: 8.5 }, bullet: { life: 0.75, r: 0.05, speed: 17 }, fire: { life: 1.5, r: 0.2, speed: 7.5 }, thorn: { life: 1.2, r: 0.07, speed: 11 }, bigFire: { life: 2, r: 0.36, speed: 6.2 },
  star: { life: 1.2, r: 0.1, speed: 11.5 }, bat: { life: 3, r: 0.16, speed: 5 }, sting: { life: 1.2, r: 0.07, speed: 11 }, acid: { life: 2.5, r: 0.12, speed: 6.5 }, grenade: { life: 9, r: 0.08, speed: 6.5 }, dragon: { life: 2.6, r: 0.34, speed: 6 }, fist: { life: 1.35, r: 0.17, speed: 10.5 },
  orb: { life: 1.5, r: 0.18, speed: 8.5 }, rocket: { life: 2.8, r: 0.2, speed: 9 }, fish: { life: 3, r: 0.17, speed: 5.6 }, moon: { life: 2.4, r: 0.4, speed: 6.2 }, dragonet: { life: 2, r: 0.17, speed: 7.5 }, bomb: { life: 1.5, r: 0.14, speed: 11 }, cross: { life: 2.4, r: 0.36, speed: 6.6 }, spit: { life: 1.2, r: 0.09, speed: 12 },
};
// Los que estallan al pegar: de qué tamaño. Los que buscan al rival: cuánto doblan (radianes por segundo).
export const BLASTS: Partial<Record<ShotKind, number>> = { missile: 0.7, fire: 0.7, bigFire: 1.3, dragon: 1.3, acid: 0.4, orb: 0.6, rocket: 1.25, moon: 1.1, cross: 1.1, dragonet: 0.6, bomb: 0.6, spit: 0.35 };
export const HOMING: Partial<Record<ShotKind, number>> = { missile: 8.5, rocket: 7.5, bat: 5.5, fish: 5.5 };
const lifts = (s: Shot) => s.kind === 'missile' || s.kind === 'rocket'; // (salen de la espalda para arriba y después doblan)
// Las granadas se reparten por el cuerpo: a qué altura (de 0 a 1) se pega cada una.
export const GRENADE_AT = [0.74, 0.36, 0.84, 0.56, 0.16];
export const FALL = 9; // la gravedad del ácido y de las granadas
// Cómo aplica el daño la pelea (`wound` en landFightersMatch.ts). `last`: el último de la tanda, el que lo voltea. `soft`: lastima sin voltear.
export type Wound = (m: Match, side: Side, move: Power, x: number, y: number, dir: 1 | -1, o: { volley: number; last?: boolean; soft?: boolean; weak?: boolean }) => 'hit' | 'block' | 'none';

export const heightOf = (f: Fighter) => (f.duck ? 1.15 : 1.75) * growOf(f.id), aimOf = (f: Fighter) => f.y + (f.duck ? 0.72 : 1.15) * growOf(f.id);
export const touches = (foe: Fighter, x: number, y: number, r: number) => foe.hurt !== 'ko' && !foe.hidden && Math.abs(x - foe.x) < characterOf(foe.id).body * 0.62 + r && y > foe.y - r && y < foe.y + heightOf(foe) + r;
let serial = 0;
function launch(m: Match, side: Side, move: Power, i: number) {
  const f = m.f[side], foe = m.f[side ? 0 : 1], v = VOLLEYS[move]!, fl = FLIGHT[v.kind], g = growOf(f.id), x = f.x + f.face * v.x * g, y = f.y + v.y * g, down = m.finish && m.finish.burst === null && m.winner === side ? lyingX(foe) : null, far = Math.max(0.3, ((down ?? foe.x) - x) * f.face), T = far / fl.speed;
  const s: Shot = { n: ++serial, kind: v.kind, move, side, who: f.id, volley: f.volley, i, x, y, vx: f.face * fl.speed, vy: 0, t: 0, dir: f.face, stuck: null, floor: false };
  const drift = Math.max(-1, Math.min(1, ((i * 37) % 11) / 5 - 1)); // (cada uno sale un poco distinto, siempre igual)
  if (v.kind === 'bomb') { s.x = (down ?? foe.x) + drift * 0.5; s.y = v.y; s.vx = 0; s.vy = -fl.speed; }
  else if (v.kind === 'missile' || v.kind === 'rocket') { s.vx = f.face * (1.5 + i * 0.3); s.vy = 3 + 0.4 * drift; }
  else if (v.kind === 'bat' || v.kind === 'fish') { s.vx = f.face * 3; s.vy = 1.6 * drift + 0.8; }
  else if (v.kind === 'acid' || v.kind === 'grenade') { const t = Math.max(0.28, T), aim = down !== null ? 0.3 : v.kind === 'grenade' ? foe.y + heightOf(foe) * GRENADE_AT[i] : aimOf(foe) + 0.22 * drift; s.vx = f.face * far / t; s.vy = Math.max(down === null ? -3.4 : -9, Math.min(4.6, (aim - y) / t + FALL * t / 2)); }
  else if (down !== null) { const to = far + 0.4 * drift; s.vy = (0.28 - y) / Math.max(0.12, to / fl.speed); } // (al que está tirado)
  else if (isTiny(foe.id)) s.vy = Math.max(-9, (aimOf(foe) + 0.05 * drift - y) / Math.max(0.12, T)); // (al chiquito le apunta para abajo)
  else if (v.kind === 'bullet') s.vy = 0.5 * drift - 0.35;
  else s.vy = Math.max(-2.2, Math.min(2.2, (aimOf(foe) + 0.18 * drift - y) / Math.max(0.12, T))); // apunta al cuerpo
  m.shots.push(s); m.events.push({ type: 'shot', side, kind: v.kind, x: s.x, y: s.y });
}
// Lo que hace el que está tirando su ataque. `was`: por dónde iba el movimiento en el paso anterior.
function perform(m: Match, side: Side, was: number, wound: Wound) {
  const f = m.f[side], foe = m.f[side ? 0 : 1], mv = f.move as Power, now = f.moveT, at = (t: number) => was < t && now >= t, gap = (foe.x - f.x) * f.face;
  const v = VOLLEYS[mv]; if (v) v.at.forEach((t, i) => { if (at(t)) launch(m, side, mv, i); });
  performStrike(m, side, was, wound); if (f.move !== mv) return; // (los de los 19 nuevos; Diabliator pasa a tirar el del rival)
  if (mv === 'flame') {
    if (at(FLAME.from)) m.events.push({ type: 'flame', side });
    for (let t = FLAME.from + 0.12, i = 0; t < FLAME.to; t += FLAME.every, i++) if (at(t) && gap > 0 && gap < frontOf(now - FLAME.from) && foe.y < 1.2) wound(m, side, mv, foe.x - f.face * 0.2, aimOf(foe), f.face, { volley: f.volley, soft: i % 3 !== 0, last: t + FLAME.every >= FLAME.to });
  }
  if (mv === 'blackout') {
    if (f.hidden && now < BLACKOUT.off2 && m.phase !== 'fight' && (!m.finish || m.finish.stage === 'wait')) f.moveT = BLACKOUT.off2 - 0.001; // (se terminó el round, o ya lo noqueó: vuelve)
    stepBlackout(f, was, on => m.events.push({ type: 'lights', side, on }), i => { const dir = i % 2 ? 1 : -1; wound(m, side, mv, foe.x - dir * characterOf(foe.id).body * 0.4, foe.y + heightOf(foe) * [0.8, 0.45, 0.62, 0.3][i % 4], dir, { volley: f.volley, last: i === BLACKOUT.hits.length - 1, weak: foe.guard }); }); // (con la guardia alta aguanta los de los dos lados)
  }
  if (mv === 'stomp' && at(STOMP_AT)) {
    m.events.push({ type: 'quake', side, x: f.x + f.face * 0.35 });
    if (foe.y < 0.3) wound(m, side, mv, foe.x, foe.y + 0.5, (Math.sign(foe.x - f.x) || f.face) as 1 | -1, { volley: f.volley, last: true }); // (en el aire no lo agarra)
  }
  if (mv === 'laser') {
    if (at(LASER.from)) m.events.push({ type: 'laser', side });
    for (let t = LASER.from + 0.04, i = 0; t < LASER.to; t += LASER.every, i++) if (at(t) && gap > 0 && foe.y < 1.2) wound(m, side, mv, foe.x - f.face * 0.2, aimOf(foe), f.face, { volley: f.volley, soft: i % 2 !== 0, last: t + LASER.every >= LASER.to });
  }
  if (mv === 'thunder') THUNDER.forEach((t, i) => {
    if (!at(t) || foe.hurt === 'ko') return; m.events.push({ type: 'bolt', side, x: foe.x, y: foe.y + heightOf(foe) * 0.9 });
    if (wound(m, side, mv, foe.x, aimOf(foe), (Math.sign(foe.x - f.x) || f.face) as 1 | -1, { volley: f.volley, last: i === THUNDER.length - 1 }) === 'hit' && (foe.hurt as string) !== 'ko') { if (!foe.shock) m.events.push({ type: 'shock', side: side ? 0 : 1 }); foe.shock = foe.stun = SHOCK; foe.hurtT = 0; }
  });
  if (isBuff(mv) && at(BUFF_AT)) { f.buff = BUFF_T; m.events.push({ type: 'buff', side }); }
  if (mv === 'torpedo') {
    if (at(LEAP.from)) m.events.push({ type: 'leap', side });
    if (!f.landed && now >= LEAP.from && now < LEAP.to && gap > -0.2 && gap < characterOf(f.id).body + characterOf(foe.id).body + 0.45 && foe.y < f.y + 1.05 && foe.hurt !== 'ko') { f.landed = true; f.vx = -f.face * 1.8; f.vy = 1.6; wound(m, side, mv, foe.x - f.face * 0.2, foe.y + 1.1, f.face, { volley: f.volley, last: true }); }
  }
}
// Los brazos de Frankenstein: salen como misiles y, peguen o no, vuelven a su lugar. `dockOf`: dónde se enganchan.
export const HOLD = 1.3; // (con los brazos afuera, el movimiento espera acá)
export const dockOf = (f: Fighter): [number, number] => { const v = VOLLEYS.rocketArms!, g = growOf(f.id); return [f.x + f.face * v.x * g, f.y + v.y * g]; };
export function flyBack(s: Shot, f: Fighter, dt: number): boolean { // devuelve si todavía no llegó
  const [x, y] = dockOf(f), dx = x - s.x, dy = y - s.y, l = Math.hypot(dx, dy), v = 15; s.t += dt; if (l <= v * dt + 0.02) return false;
  s.vx = dx / l * v; s.vy = dy / l * v; s.x += s.vx * dt; s.y += s.vy * dt; return true;
}
export function holdArms(f: Fighter, out: Shot[]) { // cuáles están afuera; mientras tanto, los espera con los hombros firmes
  f.flown = 0; for (const s of out) if (s.kind === 'fist') f.flown |= 1 << s.i; if (f.flown && f.move === 'rocketArms' && f.moveT > HOLD) f.moveT = HOLD;
}
const boom = (m: Match, s: Shot, size: number) => m.events.push({ type: 'boom', kind: s.kind, x: s.x, y: s.y, size });
function fly(m: Match, s: Shot, dt: number, wound: Wound): boolean {
  const foe = m.f[s.side ? 0 : 1], fl = FLIGHT[s.kind], last = s.i === VOLLEYS[s.move]!.at.length - 1; s.t += dt;
  const hit = (o: { soft?: boolean; weak?: boolean } = {}) => wound(m, s.side, s.move, s.x, s.y, s.dir, { volley: s.volley, last, ...o });
  if (s.kind === 'fist') {
    const me = m.f[s.side]; if (me.hurt === 'ko' || me.id !== 'frank') return false;
    if (s.back) { if (flyBack(s, me, dt)) return true; m.events.push({ type: 'dock', side: s.side, x: s.x, y: s.y }); return false; }
    s.x += s.vx * dt; s.y += s.vy * dt; const lying = m.finish?.stage === 'power' && m.winner === s.side && foe.hurt === 'ko' && onBody(foe, s.x, s.y, fl.r);
    if (lying) { boom(m, s, 0.7); strikeBody(m, s.side, s.move, s.x, s.y, s.dir); s.back = true; }
    else if (touches(foe, s.x, s.y, fl.r)) { hit(); boom(m, s, 0.7); s.back = true; }
    else if (s.t > fl.life || s.y < 0.12 || Math.abs(s.x) > ARENA + 0.4) s.back = true;
    return true;
  }
  if (s.stuck) { // la granada, esperando
    s.stuck.t += dt; if (!s.floor) { s.x = foe.x + s.stuck.x * foe.face; s.y = foe.y + s.stuck.y * (foe.duck ? 0.65 : 1); if (foe.hurt === 'ko') { s.floor = true; s.y = 0.08; } }
    if (s.stuck.t < FUSE + s.i * 0.07) return true;
    boom(m, s, 0.8); if (m.finish) strikeBody(m, s.side, s.move, s.x, s.y, s.dir); if (!s.floor || (Math.abs(foe.x - s.x) < 0.8 && foe.y < 0.7)) hit({ weak: s.stuck.weak }); return false;
  }
  const down = m.finish?.stage === 'power' && m.winner === s.side && foe.hurt === 'ko' ? foe : null, body = (x: number, y: number) => strikeBody(m, s.side, s.move, x, y, s.dir); // el remate: apunta al cuerpo tirado
  const bend = HOMING[s.kind], burst = BLASTS[s.kind];
  if (bend && (!lifts(s) || s.t > 0.2 + s.i * 0.02)) { // buscan al rival
    const sp = lifts(s) ? Math.min(fl.speed, 4.5 + s.t * 6) : fl.speed, a = Math.atan2(s.vy, s.vx), to = down ? Math.atan2(0.25 - s.y, lyingX(down) - s.x) : Math.atan2(aimOf(foe) - s.y, foe.x - s.x), d = Math.atan2(Math.sin(to - a), Math.cos(to - a)), turn = bend * (down ? 1.6 : 1) * dt, b = a + Math.max(-turn, Math.min(turn, d));
    s.vx = Math.cos(b) * sp; s.vy = Math.sin(b) * sp;
  }
  if (s.kind === 'acid' || s.kind === 'grenade') s.vy -= FALL * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (down && onBody(down, s.x, s.y, fl.r)) {
    if (s.kind === 'grenade') { s.floor = true; s.stuck = { x: 0, y: 0, t: 0, weak: false }; m.events.push({ type: 'stick', side: s.side, x: s.x, y: s.y }); return true; }
    if (burst) boom(m, s, burst);
    body(s.x, s.y); return false;
  }
  if (touches(foe, s.x, s.y, fl.r)) {
    if (s.kind === 'grenade') { s.stuck = { x: (s.x - foe.x) * foe.face, y: (s.y - foe.y) / (foe.duck ? 0.65 : 1), t: 0, weak: foe.guard }; m.events.push({ type: 'stick', side: s.side, x: s.x, y: s.y }); return true; }
    hit({ soft: s.kind === 'bullet' ? s.i % 4 !== 0 : (s.kind === 'acid' || s.kind === 'spit' || s.kind === 'bomb') && s.i % 2 === 1 && !last });
    if (burst) boom(m, s, burst);
    return false;
  }
  if (s.y <= 0.06) {
    if (s.kind === 'grenade') { s.y = 0.08; s.floor = true; s.stuck = { x: 0, y: 0, t: 0, weak: false }; return true; }
    if (down) body(s.x, s.y); // (pegó al lado: cuenta igual)
    if (s.kind === 'bat' || s.kind === 'fish') { s.y = 0.06; s.vy = Math.abs(s.vy); return true; }
    s.y = 0.05; boom(m, s, s.kind === 'bigFire' || s.kind === 'dragon' ? 1 : s.kind === 'fire' ? 0.3 : burst ?? 0.3); return false;
  }
  if (s.t > fl.life) { if (lifts(s)) boom(m, s, burst! * 0.85); return false; }
  return Math.abs(s.x) < ARENA + 2.2;
}
export function stepPowers(m: Match, was: [number, number], dt: number, wound: Wound) {
  for (const s of [0, 1] as const) { const f = m.f[s]; if (f.move && isPowerMove(f) && f.moveT > was[s]) perform(m, s, was[s], wound); }
  m.shots = m.shots.filter(s => fly(m, s, dt, wound));
  stepCurses(m, dt, wound);
  for (const s of [0, 1] as const) { const f = m.f[s]; holdArms(f, m.shots.filter(o => o.side === s)); if (unmask(f)) m.events.push({ type: 'poof', side: s, x: f.x, y: f.y + 1, look: 'red' }); }
}
const isPowerMove = (f: Fighter) => f.move !== null && f.move in POWER_TEXT;
// Lo que hace el ataque de cada uno (los tres cyborgs comparten ataque y cambia el color).
const TINTS: Partial<Record<CharacterId, string>> = { armor: 'azul', redman: 'rojo', reptile: 'verde' };
export const powerText = (id: CharacterId) => POWER_TEXT[POWERS[id]] + (TINTS[id] ? ` ${TINTS[id]} que busca al rival` : '');
export const POWER_TEXT: Record<Power, string> = {
  missiles: 'Cinco misiles de la espalda que buscan al rival', barrage: 'Dispara con los dos brazos durante 3 segundos', firePunches: 'Cinco piñas con cinco bolas de fuego', stomp: 'Un pisotón que hace temblar todo', mouthSpikes: 'Cinco pinches por la boca',
  electric: 'Electricidad: 10 segundos con el doble de daño', bigFire: 'Una bola de fuego enorme por la boca', aura: 'Aura celeste: 10 segundos con el doble de daño', starPunches: 'Cuatro piñas y cinco estrellas ninja', flame: 'Lanzallamas con el brazo',
  bats: 'Cinco murciélagos que buscan al rival', torpedo: 'Se lanza como un misil', acid: 'Escupe ácido', grenades: 'Cinco granadas que se pegan y explotan a los 2 segundos', chestSpikes: 'Cinco pinches desde el pecho',
  laser: 'Un láser rojo que sale de la cabeza', fireDragon: 'Un dragón de fuego que vuela hacia el rival', rocketArms: 'Dispara los dos brazos como misiles y después vuelven a su cuerpo', thunder: 'Rayos del cielo que electrocutan 2 segundos', blackout: 'Se apagan las luces, desaparece y pega de la nada durante 5 segundos',
  goldFire: 'Prende fuego al rival con un fuego dorado durante 5 segundos', energyPunches: 'Cinco piñas con cinco bolas de energía azul', rocket: 'Un misil', shadowCombo: 'Desaparece, aparece atrás del rival y le pega tres piñas y tres patadas', mimic: 'Se convierte en su rival y le tira su propio ataque', piranhas: 'Cinco pirañas que salen de su boca',
  tigerRush: 'Salta hacia el rival y le pega ocho piñas', redMoon: 'Una luna roja que vuela hacia el rival', blackSmoke: 'Un humo negro cubre al rival durante 5 segundos', tripleSmash: 'Salta sobre el rival y le baja los brazos tres veces', lavaRain: 'Una lluvia de lava sobre el rival durante 5 segundos', missileKick: 'Una patada voladora como un misil',
  quakeLift: 'Un salto que levanta al rival, lo atrae y lo recibe con un gancho', dragonKicks: 'Cinco patadas y cinco dragones', airstrike: 'Diez misiles que caen del cielo', goldCross: 'Una cruz dorada y luminosa', spits: 'Diez escupitajos verdes',
};
export type PowerEvent = Extract<MatchEvent, { type: 'shot' | 'boom' | 'stick' | 'quake' | 'buff' | 'leap' | 'flame' | 'laser' | 'bolt' | 'shock' | 'dock' | 'lights' | 'curse' | 'poof' }>;
