// Land of Fighters: la pelea. Tres rounds de un minuto con una sola barra de energía por luchador (de 100% para abajo).
// Los golpes bajan la energía hasta el 10%; ahí queda a un golpe del K.O. Si nadie cae, gana el que tiene más energía; si
// terminan iguales hay un round de oro: el primero que pega, gana.
import { finished, newFinish, stepFinish, type Finish } from './landFightersFinish';
import type { CurseKind } from './landFightersStrikes';
import { stepPowers, type Shot, type ShotKind, type Wound } from './landFightersPowers';
import { growOf, isTiny, smallOf, BEATS, beatAt, isTriple, buildOf, ARENA, HITS, MOVES, characterOf, hurtFighter, isKick, isLow, isPower, isSpecial, specialOf, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter, type FighterInput, type Move } from './landFighters';

export const ROUNDS = 3, ROUND_TIME = 60, FULL = 100, LAST = 10, START = 1.25;
// Cuánto saca cada golpe comparado con la tabla HITS: poquito, para que una pelea pareja llegue al tercer round.
export const DAMAGE = 0.45;
// Antes de cada round: el cartel, el conteo grabado (COUNT_AT: cuándo arranca; COUNT: en qué momento de la grabación dice 3, 2, 1 y FIGHT) y, al terminar, la campana.
export const COUNT_AT = 1, COUNT = [0.06, 1.15, 2.05, 2.86] as const, INTRO_T = COUNT_AT + 3.8;
// Las voces: cada luchador habla cada 15 segundos, turnándose para no pisarse (TALK_AT: la primera vez de cada uno).
export const TALK_EVERY = 15, TALK_AT = [2, 9.5] as const;
export const BREAK_T = 3.4, POINTS_T = 3.6;
const HIT_WINDOW = 0.08, AIR_WINDOW = 0.2, CHAIN_T = 1.1, SAFE_T = 0.55, BLOCKED = 0.12, BLOCKED_POWER = 0.3, PACE = 0.72, SLAM_DOWN = 0.32; // (PACE: metros por paso; SLAM_DOWN: cuándo empieza a bajar el brazo después del gancho)

export type Side = 0 | 1;
export type MatchEvent =
  | { type: 'round'; round: number; golden: boolean } | { type: 'count'; n: number } | { type: 'fight' } | { type: 'start' } | { type: 'talk'; side: Side } | { type: 'bell' } | { type: 'warning' }
  | { type: 'swing'; side: Side; move: Move }
  | { type: 'step'; side: Side; soft: boolean } | { type: 'jump'; side: Side }
  | { type: 'block'; side: Side; move: Move; x: number; y: number; dir: number } // side: el que bloqueó
  | { type: 'hit'; side: Side; move: Move; x: number; y: number; dir: number; damage: number; ko: boolean; soft?: boolean } // side: el que lo recibe. soft: lo lastima sin moverlo
  | { type: 'shot'; side: Side; kind: ShotKind; x: number; y: number } | { type: 'boom'; kind: ShotKind; x: number; y: number; size: number } | { type: 'stick'; side: Side; x: number; y: number }
  | { type: 'quake'; side: Side; x: number } | { type: 'dock'; side: Side; x: number; y: number } | { type: 'lights'; side: Side; on: boolean } | { type: 'buff' | 'leap' | 'flame' | 'laser' | 'shock'; side: Side } | { type: 'bolt'; side: Side; x: number; y: number } // (shock: el que quedó electrocutado)
  | { type: 'curse'; side: Side; kind: CurseKind; x: number; y: number } | { type: 'poof'; side: Side; x: number; y: number; look: 'dark' | 'red' } // (curse: el que la tiene encima; poof: el humo del que desaparece o se transforma)
  | { type: 'jolt' | 'burst'; side: Side; x: number; y: number; dir: number } // el remate: un impacto en el cuerpo tirado, y cuando explota en partes
  | { type: 'danger'; side: Side } | { type: 'ko'; side: Side } | { type: 'over'; winner: Side };
export interface Match {
  f: [Fighter, Fighter]; hp: [number, number];
  round: number; golden: boolean; clock: number;
  phase: 'intro' | 'fight' | 'break' | 'over'; phaseT: number;
  winner: Side | null; how: 'ko' | 'points' | 'golden' | null;
  hits: [number, number]; // golpes que metió cada uno
  stop: number; late: [Late, Late]; // el instante congelado de cada golpe y lo que apretaron mientras tanto
  chain: [{ n: number; t: number }, { n: number; t: number }]; safe: [number, number]; // no se puede encerrar a alguien pegándole sin parar
  shots: Shot[]; spent: [number, number]; // lo que está volando; y qué ataque lo dejó en el 10% (ese mismo no puede noquearlo)
  finish: Finish | null; // el remate después del K.O.
  events: MatchEvent[];
}
export function newMatch(ids: [CharacterId, CharacterId]): Match {
  const m: Match = {
    f: [newFighter(ids[0]), newFighter(ids[1])], hp: [FULL, FULL], round: 1, golden: false, clock: ROUND_TIME, phase: 'intro', phaseT: 0, winner: null, how: null,
    hits: [0, 0], stop: 0, late: [new Set(), new Set()], chain: [{ n: 0, t: 0 }, { n: 0, t: 0 }], safe: [0, 0], shots: [], spent: [-1, -1], finish: null, events: [{ type: 'round', round: 1, golden: false }],
  };
  corners(m); return m;
}
export const takeEvents = (m: Match) => m.events.splice(0);
export const percent = (hp: number) => Math.ceil(hp - 1e-9);
function corners(m: Match) {
  m.shots = [];
  for (const s of [0, 1] as const) { const { id, mask, count, taken, charge, volley } = m.f[s]; m.f[s] = { ...newFighter(mask ?? id), x: s ? START : -START, face: s ? -1 : 1, count, taken, charge, volley }; }
}
// A qué distancia (entre los centros de los dos) llega un golpe.
export const reachOf = (id: CharacterId, move: Move, foe: CharacterId) => characterOf(id).reach[isKick(move) ? 1 : 0] * (move === 'lowKick' ? 0.9 : 1) + characterOf(foe).body * 0.5 + 0.12;
// ¿El golpe pasa de largo? Agachado se esquivan los golpes altos y saltando, los bajos.
export function dodged(move: Move, me: Fighter, foe: Fighter): boolean {
  if (isLow(move)) return foe.y > (move === 'lowKick' ? 0.25 : 0.7);
  if (move === 'jumpKick' || move === 'flipKick' || move === 'dropKick') return foe.duck;
  if (isTriple(move)) return move === 'diagKick' ? foe.duck : move === 'smash' || move === 'frontKick' ? false : foe.y > (move === 'rush' && me.beat >= 0 ? 3 : 1.1);
  if (move === 'slam') return false; // (baja de arriba: agacharse no alcanza)
  if (move === 'airPunch' || move === 'airKick') return foe.duck ? me.y > (move === 'airKick' ? 0.75 : 0.35) : Math.abs(me.y - foe.y) > 1.2;
  return foe.duck || foe.y > 0.75;
}
// La guardia alta tapa la cara y el pecho; los golpes bajos pasan por abajo, salvo que bloquee agachado.
export const blocks = (move: Move, me: Fighter, foe: Fighter) => foe.guard && (foe.x - me.x) * foe.face < 0 && (foe.duck || !isLow(move));
export function strikes(m: Match, side: Side): Move | null {
  const f = m.f[side], foe = m.f[side ? 0 : 1], mv = f.move;
  if (!mv || isPower(mv) || (f.landed && !BEATS[mv]) || foe.hurt === 'ko' || foe.hidden) return null;
  const beats = BEATS[mv], n = beats ? beatAt(mv, f.moveT) : 0; if (m.safe[side ? 0 : 1] > 0 && f.beat < 0) return null; // (una vez que entró el primero, entran todos)
  const hit = beats ? beats[n]?.at ?? 9 : MOVES[mv].hit, air = mv === 'diagKick' || mv === 'frontKick' || mv === 'smash' || mv === 'launcher' || mv === 'airPunch' || mv === 'airKick' || mv === 'jumpKick' || mv === 'upper' || isSpecial(mv);
  if (f.moveT < hit || f.moveT > hit + (air ? AIR_WINDOW : HIT_WINDOW) || (beats && n <= f.beat)) return null;
  const ahead = (foe.x - f.x) * f.face; if (ahead < -0.1 || ahead > reachOf(f.id, mv, foe.id)) return null;
  return dodged(mv, f, foe) ? null : mv;
}
export function land(m: Match, side: Side, mv: Move) {
  const other = (side ? 0 : 1) as Side, f = m.f[side], foe = m.f[other], beats = BEATS[mv], n = beats ? beatAt(mv, f.moveT) : 0, last = !beats || n === beats.length - 1, h = beats?.[n] ?? HITS[mv], dir = f.face;
  const attacker = characterOf(f.id), build = buildOf(attacker.body);
  // Si ya apretó el segundo golpe, el primero lo deja cerca para que el otro llegue; el gancho de los pesados lo levanta y lo espera arriba.
  const follow = mv === 'kick' && (f.want?.kind === 'kick' || f.want?.kind === 'triKick') ? 0.35 : mv === 'jab' && f.want?.kind === 'triPunch' ? 0.35 : mv === 'upper' && specialOf(f.id) === 'slam' ? 0.35 : 1;
  const power = attacker.power * build.power * (f.buff > 0 ? 2 : 1), // (con la electricidad o el aura, el doble)
    push = h.push * build.push * follow;
  f.landed = true; f.beat = n;
  const small = smallOf(foe.id), aimed = f.y + h.y * smallOf(f.id), y = isTiny(foe.id) ? foe.y + growOf(foe.id) : Math.max(foe.y + 0.2, Math.min(foe.y + (foe.duck ? 1.15 : 1.6) * small, aimed)), x = foe.x - dir * characterOf(foe.id).body * 0.45;
  if (blocks(mv, f, foe)) { // la guardia aguanta: pierde muy poco, no sangra y nunca es K.O.
    m.hp[other] = Math.max(Math.min(m.hp[other], LAST), m.hp[other] - (m.golden ? 0 : h.damage * DAMAGE * power * BLOCKED));
    hurtFighter(foe, 'block', dir, push * 0.55, 0.2); foe.taken--; m.stop = 0.03; m.events.push({ type: 'block', side: other, move: mv, x, y, dir }); return;
  }
  m.hits[side]++;
  const ko = m.golden || m.hp[other] <= LAST + 1e-6, damage = Math.min(m.hp[other], ko ? m.hp[other] : h.damage * DAMAGE * power), before = m.hp[other];
  m.hp[other] = ko ? 0 : Math.max(LAST, m.hp[other] - damage);
  hurtFighter(foe, ko ? 'ko' : isLow(mv) && mv !== 'lowKick' ? 'low'  : (isTiny(f.id) ? aimed - foe.y : h.y) < 0.9 ? 'low' : 'high', dir, push * (ko ? 0.75 : 1), h.stun, ko ? 0 : mv === 'upper' && specialOf(f.id) === 'slam' ? 5.9 : h.lift); foe.flung = !ko && (isSpecial(mv) || (isTriple(mv) && last));
  // Contra la jaula no puede retroceder: el que se corre es el que pega.
  if (Math.abs(foe.x + dir * 0.35) >= ARENA) f.vx = -dir * push * 0.7;
  const c = m.chain[other]; c.n = c.t > 0 ? c.n + 1 : 1; c.t = CHAIN_T; if (!last) c.n = Math.min(c.n, 3) - 1; else if (c.n >= 4) { c.n = 0; m.safe[other] = h.stun + SAFE_T; }
  m.stop = ko ? 0.16 : isSpecial(mv) || (isTriple(mv) && last) ? 0.12 : h.damage > 3 ? 0.075 : 0.045;
  m.events.push({ type: 'hit', side: other, move: mv, x, y, dir, damage: before - m.hp[other], ko });
  if (ko) { m.events.push({ type: 'ko', side: other }); finish(m, side, m.golden ? 'golden' : 'ko'); }
  else if (before > LAST && m.hp[other] <= LAST) m.events.push({ type: 'danger', side: other });
}
// Lo que hacen los ataques de la tecla C. La guardia no los para del todo, pero sacan mucho menos.
export const wound: Wound = (m, side, mv, x, y, dir, o) => {
  const other = (side ? 0 : 1) as Side, foe = m.f[other], h = HITS[mv]; if (m.phase !== 'fight' || foe.hurt === 'ko' || foe.hidden) return 'none';
  const before = m.hp[other], stuck = m.spent[other] === o.volley && before <= LAST + 1e-6, soft = o.soft && !m.golden && before > LAST;
  if (o.weak || (foe.guard && dir * foe.face < 0)) {
    m.hp[other] = Math.max(Math.min(before, LAST), before - (m.golden ? 0 : h.damage * DAMAGE * BLOCKED_POWER));
    if (!o.weak || foe.guard) { hurtFighter(foe, 'block', dir, h.push * 0.45, 0.2); foe.taken--; } m.events.push({ type: 'block', side: other, move: mv, x, y, dir }); return 'block';
  }
  const ko = m.golden || (before <= LAST + 1e-6 && !stuck); m.hp[other] = ko ? 0 : Math.max(Math.min(before, LAST), before - h.damage * DAMAGE); if (!ko && before > LAST && m.hp[other] <= LAST) m.spent[other] = o.volley;
  if (!soft) { m.hits[side]++; hurtFighter(foe, ko ? 'ko' : h.y < 0.9 ? 'low' : 'high', dir, h.push * (o.last ? 1.8 : 1), h.stun * (o.last ? 1.25 : 1), ko || !o.last ? 0 : h.lift); foe.flung = !ko && !!o.last && !!h.lift; m.stop = Math.max(m.stop, ko ? 0.16 : h.damage > 10 ? 0.12 : 0.02); }
  m.events.push({ type: 'hit', side: other, move: mv, x, y, dir, damage: before - m.hp[other], ko, soft });
  if (ko) { m.events.push({ type: 'ko', side: other }); finish(m, side, m.golden ? 'golden' : 'ko'); }
  else if (before > LAST && m.hp[other] <= LAST) m.events.push({ type: 'danger', side: other });
  return 'hit';
};
function finish(m: Match, winner: Side, how: NonNullable<Match['how']>) {
  if (how === 'points') {
    const loser = m.f[winner === 0 ? 1 : 0];
    loser.move = null; loser.want = null; loser.duck = false; loser.guard = false;
    loser.hurt = 'ko'; loser.hurtT = 0; loser.vx = 0; loser.dash = 0;
  }
  m.finish = how === 'points' ? null : newFinish(); m.winner = winner; m.how = how; m.phase = 'over'; m.phaseT = 0; m.events.push({ type: 'over', winner }); }
export const isDone = (m: Match) => m.phase === 'over' && (m.how === 'points' ? m.phaseT >= POINTS_T : finished(m));

// En el instante congelado de cada golpe nadie se mueve, pero los botones que se aprietan ahí no se pierden.
const HITTING = ['punch', 'kick', 'jump', 'power'] as const;
export type Late = Set<(typeof HITTING)[number]>;
export function keepPress(f: Fighter, input: FighterInput, late: Late) { for (const k of HITTING) if (!input[k]) f.prev[k] = false; else if (!f.prev[k]) late.add(k); }
export function withLate(input: FighterInput, late: Late): FighterInput { if (!late.size) return input; const out = { ...input }; for (const k of late) out[k] = true; late.clear(); return out; }

export function stepMatch(m: Match, inputs: [FighterInput, FighterInput], dt: number) {
  if (m.stop > 0) { m.stop -= dt; for (const s of [0, 1] as const) keepPress(m.f[s], inputs[s], m.late[s]); return; }
  inputs = [withLate(inputs[0], m.late[0]), withLate(inputs[1], m.late[1])];
  const was = m.phaseT; m.phaseT += dt;
  if (m.phase === 'intro') { COUNT.forEach((at, i) => { if (was < COUNT_AT + at && m.phaseT >= COUNT_AT + at) m.events.push(i < 3 ? { type: 'count', n: 3 - i } : { type: 'fight' }); }); if (m.phaseT >= INTRO_T) { m.phase = 'fight'; m.phaseT = 0; m.events.push({ type: 'start' }); } }
  else if (m.phase === 'fight') {
    for (const s of [0, 1] as const) if (Math.floor((was - TALK_AT[s]) / TALK_EVERY) < Math.floor((m.phaseT - TALK_AT[s]) / TALK_EVERY) && m.phaseT >= TALK_AT[s]) m.events.push({ type: 'talk', side: s });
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
  for (const s of [0, 1] as const) { m.safe[s] = Math.max(0, m.safe[s] - dt); m.chain[s].t = Math.max(0, m.chain[s].t - dt); }
  const on = m.phase === 'fight', before = [m.f[0].count.punch + m.f[0].count.kick, m.f[1].count.punch + m.f[1].count.kick];
  const was2 = m.f.map(f => ({ x: f.x, walked: f.walked, phase: f.phase, jumps: f.count.jump, slam: f.move === 'slam' ? f.moveT : -1 })), moveT = m.f.map(f => (isPower(f.move) ? f.moveT : -1)) as [number, number];
  const beat0 = m.f.map(f => (f.move ? f.moveT : 9)), last = m.finish ? stepFinish(m, dt) : null;
  for (const s of [0, 1] as const) { const boss = last && s === m.winner; stepFighter(m.f[s], on ? inputs[s] : boss ? last.input : noFighterInput(), dt, boss ? last.aim : m.f[s ? 0 : 1]); }
  for (const s of [0, 1] as const) { // los pasos y los saltos, para los sonidos
    const f = m.f[s], w = was2[s]; if (f.phase === 'ground' && Math.floor(f.walked / PACE) !== Math.floor(w.walked / PACE)) m.events.push({ type: 'step', side: s, soft: false });
    if (w.phase === 'air' && f.phase === 'land') m.events.push({ type: 'step', side: s, soft: true });
    if (f.count.jump > w.jumps) m.events.push({ type: 'jump', side: s });
  }
  const w = m.winner; if (last && w !== null && m.f[w].move && m.f[w].count.punch + m.f[w].count.kick > before[w]) m.events.push({ type: 'swing', side: w, move: m.f[w].move! });
  if (!on) { stepPowers(m, moveT, dt, wound); return; }
  for (const s of [0, 1] as const) { const f = m.f[s]; if (f.move && f.move !== 'slam' && f.count.punch + f.count.kick > before[s]) m.events.push({ type: 'swing', side: s, move: f.move }); if (f.move === 'slam' && was2[s].slam < SLAM_DOWN && f.moveT >= SLAM_DOWN) m.events.push({ type: 'swing', side: s, move: 'slam' }); } // (el del brazo que baja suena cuando baja)
  // En los que pegan varias veces, cada golpe tiene su silbido.
  for (const s of [0, 1] as const) { const f = m.f[s]; if (f.move && BEATS[f.move] && !m.f[s].hurt) BEATS[f.move]!.forEach((b, i) => { if (i && beat0[s] < b.at - 0.07 && f.moveT >= b.at - 0.07) m.events.push({ type: 'swing', side: s, move: f.move! }); }); }
  // Los dos golpes se miran antes de aplicarlos: si pegan a la vez, reciben los dos.
  const a = strikes(m, 0), b = strikes(m, 1);
  if (a) land(m, 0, a);
  if (b && m.phase === 'fight') land(m, 1, b);
  stepPowers(m, moveT, dt, wound);
}
