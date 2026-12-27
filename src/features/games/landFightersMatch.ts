// Land of Fighters: la pelea. Tres rounds de un minuto con una sola barra de energía por luchador (de 100% para abajo).
// Los golpes bajan la energía hasta el 10%; ahí queda a un golpe del K.O. Si nadie cae, gana el que tiene más energía; si
// terminan iguales hay un round de oro: el primero que pega, gana.
import { ARENA, HITS, MOVES, characterOf, hurtFighter, isKick, isLow, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput, type Move } from './landFighters';

export const ROUNDS = 3, ROUND_TIME = 60, FULL = 100, LAST = 10, START = 1.25;
// Cuánto saca cada golpe comparado con la tabla HITS: poquito, para que una pelea pareja llegue al tercer round.
export const DAMAGE = 0.45;
export const MAX_GAP = 5; // lo más que se pueden separar (así la cámara no se aleja tanto)
export const INTRO_T = 2.3, FIGHT_AT = 1.45, BREAK_T = 3.4, KO_T = 4, POINTS_T = 3.6;
const HIT_WINDOW = 0.08, AIR_WINDOW = 0.2, CHAIN_T = 1.1, SAFE_T = 0.55, BLOCKED = 0.12, PACE = 0.72; // (PACE: metros por paso)

export type Side = 0 | 1;
export type MatchEvent =
  | { type: 'round'; round: number; golden: boolean } | { type: 'fight' } | { type: 'bell' } | { type: 'warning' }
  | { type: 'swing'; side: Side; move: Move }
  | { type: 'step'; side: Side; soft: boolean } | { type: 'jump'; side: Side }
  | { type: 'block'; side: Side; move: Move; x: number; y: number; dir: number } // side: el que bloqueó
  | { type: 'hit'; side: Side; move: Move; x: number; y: number; dir: number; damage: number; ko: boolean } // side: el que lo recibe
  | { type: 'danger'; side: Side } | { type: 'ko'; side: Side } | { type: 'over'; winner: Side };
export interface Match {
  f: [Fighter, Fighter]; hp: [number, number];
  round: number; golden: boolean; clock: number;
  phase: 'intro' | 'fight' | 'break' | 'over'; phaseT: number;
  winner: Side | null; how: 'ko' | 'points' | 'golden' | null;
  hits: [number, number]; // golpes que metió cada uno
  stop: number; // el instante congelado de cada golpe
  chain: [{ n: number; t: number }, { n: number; t: number }]; safe: [number, number]; // no se puede encerrar a alguien pegándole sin parar
  events: MatchEvent[];
}
export function newMatch(ids: [CharacterId, CharacterId]): Match {
  const m: Match = {
    f: [newFighter(ids[0]), newFighter(ids[1])], hp: [FULL, FULL], round: 1, golden: false, clock: ROUND_TIME, phase: 'intro', phaseT: 0, winner: null, how: null,
    hits: [0, 0], stop: 0, chain: [{ n: 0, t: 0 }, { n: 0, t: 0 }], safe: [0, 0], events: [{ type: 'round', round: 1, golden: false }],
  };
  corners(m); return m;
}
export const takeEvents = (m: Match) => m.events.splice(0);
export const percent = (hp: number) => Math.ceil(hp - 1e-9);
function corners(m: Match) {
  for (const s of [0, 1] as const) { const id = m.f[s].id, count = m.f[s].count, taken = m.f[s].taken; m.f[s] = { ...newFighter(id), x: s ? START : -START, face: s ? -1 : 1, count, taken }; }
}
// A qué distancia (entre los centros de los dos) llega un golpe.
export const reachOf = (id: CharacterId, move: Move, foe: CharacterId) => characterOf(id).reach[isKick(move) ? 1 : 0] * (move === 'lowKick' ? 0.9 : 1) + characterOf(foe).body * 0.5 + 0.12;
// ¿El golpe pasa de largo? Agachado se esquivan los golpes altos y saltando, los bajos.
export function dodged(move: Move, me: Fighter, foe: Fighter): boolean {
  if (isLow(move)) return foe.y > (move === 'lowKick' ? 0.25 : 0.7);
  if (move === 'jumpKick') return foe.duck;
  if (move === 'airPunch' || move === 'airKick') return foe.duck ? me.y > (move === 'airKick' ? 0.75 : 0.35) : Math.abs(me.y - foe.y) > 1.2;
  return foe.duck || foe.y > 0.75;
}
// La guardia alta tapa la cara y el pecho; los golpes bajos pasan por abajo, salvo que bloquee agachado.
export const blocks = (move: Move, me: Fighter, foe: Fighter) => foe.guard && (foe.x - me.x) * foe.face < 0 && (foe.duck || !isLow(move));
function strikes(m: Match, side: Side): Move | null {
  const f = m.f[side], foe = m.f[side ? 0 : 1], mv = f.move;
  if (!mv || f.landed || foe.hurt === 'ko' || m.safe[side ? 0 : 1] > 0) return null;
  const { hit } = MOVES[mv], air = mv === 'airPunch' || mv === 'airKick' || mv === 'jumpKick' || mv === 'upper';
  if (f.moveT < hit || f.moveT > hit + (air ? AIR_WINDOW : HIT_WINDOW)) return null;
  const ahead = (foe.x - f.x) * f.face; if (ahead < -0.1 || ahead > reachOf(f.id, mv, foe.id)) return null;
  return dodged(mv, f, foe) ? null : mv;
}
function land(m: Match, side: Side, mv: Move) {
  const other = (side ? 0 : 1) as Side, f = m.f[side], foe = m.f[other], h = HITS[mv], dir = f.face;
  f.landed = true;
  const y = Math.max(foe.y + 0.2, Math.min(foe.y + (foe.duck ? 1.15 : 1.6), f.y + h.y)), x = foe.x - dir * characterOf(foe.id).body * 0.45;
  if (blocks(mv, f, foe)) { // la guardia aguanta: pierde muy poco, no sangra y nunca es K.O.
    m.hp[other] = Math.max(Math.min(m.hp[other], LAST), m.hp[other] - (m.golden ? 0 : h.damage * DAMAGE * characterOf(f.id).power * BLOCKED));
    hurtFighter(foe, 'block', dir, h.push * 0.55, 0.2); foe.taken--; m.stop = 0.03; m.events.push({ type: 'block', side: other, move: mv, x, y, dir }); return;
  }
  m.hits[side]++;
  const ko = m.golden || m.hp[other] <= LAST + 1e-6, damage = Math.min(m.hp[other], ko ? m.hp[other] : h.damage * DAMAGE * characterOf(f.id).power), before = m.hp[other];
  m.hp[other] = ko ? 0 : Math.max(LAST, m.hp[other] - damage);
  hurtFighter(foe, ko ? 'ko' : isLow(mv) && mv !== 'lowKick' ? 'low' : h.y < 0.9 ? 'low' : 'high', dir, h.push * (ko ? 0.75 : 1), h.stun, ko ? 0 : h.lift);
  // Contra la jaula no puede retroceder: el que se corre es el que pega.
  if (Math.abs(foe.x + dir * 0.35) >= ARENA) f.vx = -dir * h.push * 0.7;
  const c = m.chain[other]; c.n = c.t > 0 ? c.n + 1 : 1; c.t = CHAIN_T; if (c.n >= 4) { c.n = 0; m.safe[other] = h.stun + SAFE_T; }
  m.stop = ko ? 0.16 : h.damage > 3 ? 0.075 : 0.045;
  m.events.push({ type: 'hit', side: other, move: mv, x, y, dir, damage: before - m.hp[other], ko });
  if (ko) { m.events.push({ type: 'ko', side: other }); finish(m, side, m.golden ? 'golden' : 'ko'); }
  else if (before > LAST && m.hp[other] <= LAST) m.events.push({ type: 'danger', side: other });
}
function finish(m: Match, winner: Side, how: NonNullable<Match['how']>) { m.winner = winner; m.how = how; m.phase = 'over'; m.phaseT = 0; m.events.push({ type: 'over', winner }); }
export const overTime = (m: Match) => (m.how === 'points' ? POINTS_T : KO_T);
export const isDone = (m: Match) => m.phase === 'over' && m.phaseT >= overTime(m);

export function stepMatch(m: Match, inputs: [FighterInput, FighterInput], dt: number) {
  if (m.stop > 0) { m.stop -= dt; return; }
  const was = m.phaseT; m.phaseT += dt;
  if (m.phase === 'intro') { if (was < FIGHT_AT && m.phaseT >= FIGHT_AT) m.events.push({ type: 'fight' }); if (m.phaseT >= INTRO_T - 0.4) { m.phase = 'fight'; m.phaseT = 0; } }
  else if (m.phase === 'fight') {
    if (!m.golden) {
      const old = m.clock; m.clock = Math.max(0, m.clock - dt); if (old > 10 && m.clock <= 10) m.events.push({ type: 'warning' });
      if (m.clock <= 0) {
        m.events.push({ type: 'bell' }); m.phaseT = 0;
        if (m.round < ROUNDS || percent(m.hp[0]) === percent(m.hp[1])) m.phase = 'break';
        else finish(m, m.hp[0] > m.hp[1] ? 0 : 1, 'points');
      }
    }
  } else if (m.phase === 'break' && m.phaseT >= BREAK_T) {
    if (m.round >= ROUNDS) m.golden = true;
    m.round++; m.clock = ROUND_TIME; m.phase = 'intro'; m.phaseT = 0; m.safe = [0, 0]; corners(m); m.events.push({ type: 'round', round: m.round, golden: m.golden });
  }
  if (m.phase === 'over' && m.winner !== null && was < 0.9 && m.phaseT >= 0.9) { const w = m.f[m.winner]; w.move = null; w.want = null; w.duck = false; w.hurt = 'win'; w.hurtT = 0; w.vx = 0; }
  for (const s of [0, 1] as const) { m.safe[s] = Math.max(0, m.safe[s] - dt); m.chain[s].t = Math.max(0, m.chain[s].t - dt); }
  const on = m.phase === 'fight', before = [m.f[0].count.punch + m.f[0].count.kick, m.f[1].count.punch + m.f[1].count.kick];
  const was2 = m.f.map(f => ({ x: f.x, walked: f.walked, phase: f.phase, jumps: f.count.jump }));
  for (const s of [0, 1] as const) stepFighter(m.f[s], on ? inputs[s] : noFighterInput(), dt, m.f[s ? 0 : 1]);
  for (const s of [0, 1] as const) { // los pasos y los saltos, para los sonidos
    const f = m.f[s], w = was2[s]; if (f.phase === 'ground' && Math.floor(f.walked / PACE) !== Math.floor(w.walked / PACE)) m.events.push({ type: 'step', side: s, soft: false });
    if (w.phase === 'air' && f.phase === 'land') m.events.push({ type: 'step', side: s, soft: true });
    if (f.count.jump > w.jumps) m.events.push({ type: 'jump', side: s });
  }
  // No se alejan más que MAX_GAP: el que se va, frena.
  { const [a, b] = m.f, gap = Math.abs(a.x - b.x); if (gap > MAX_GAP) for (const s of [0, 1] as const) { const f = m.f[s], side = Math.sign(f.x - m.f[s ? 0 : 1].x), out = (f.x - was2[s].x) * side; if (out > 0) { f.x -= side * Math.min(out, gap - MAX_GAP); if (f.vx * side > 0) f.vx = 0; } } }
  if (!on) return;
  for (const s of [0, 1] as const) { const f = m.f[s]; if (f.move && f.count.punch + f.count.kick > before[s]) m.events.push({ type: 'swing', side: s, move: f.move }); }
  // Los dos golpes se miran antes de aplicarlos: si pegan a la vez, reciben los dos.
  const a = strikes(m, 0), b = strikes(m, 1);
  if (a) land(m, 0, a);
  if (b && m.phase === 'fight') land(m, 1, b);
}
