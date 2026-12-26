// Land of Fighters: el Mundial, igual que el de Kombat Penales. 16 luchadores en un cuadro de octavos, cuartos, semifinal y
// final, con los cruces sorteados al azar. Pueden jugar hasta 8 personas, cada una con su luchador, y nunca se cruzan en
// octavos. Las peleas con alguna persona se juegan de a una, de arriba a abajo; las demás se simulan. Como los luchadores son
// 17, en cada Mundial queda afuera uno de la máquina, al azar.
import { CHARACTERS, characterOf, type CharacterId, type StageId } from './landFighters';

export const CUP_ROUNDS = ['Octavos de final', 'Cuartos de final', 'Semifinal', 'Final'] as const;
export const MAX_CUP_PLAYERS = 8;
// sa y sb: la energía con la que terminó cada uno (0 = noqueado). w: quién ganó.
export interface CupMatch { a: CharacterId; b: CharacterId; sa: number | null; sb: number | null; w: CharacterId | null }
export interface FightersCup { humans: CharacterId[]; rounds: CupMatch[][]; stages: StageId[]; champion: CharacterId | null }
export type Score = { score: [number, number]; winner: 0 | 1 };

const shuffle = <T,>(list: T[], rand: () => number) => list.map(x => [x, rand()] as const).sort((x, y) => x[1] - y[1]).map(x => x[0]);
const fresh = (a: CharacterId, b: CharacterId): CupMatch => ({ a, b, sa: null, sb: null, w: null });
export const isHuman = (cup: FightersCup, c: CharacterId) => cup.humans.includes(c);
export const playerNo = (cup: FightersCup, c: CharacterId) => cup.humans.indexOf(c) + 1; // 0 = la máquina

export function newCup(players: CharacterId[], rand: () => number = Math.random): FightersCup {
  const humans = [...new Set(players)].slice(0, MAX_CUP_PLAYERS), slots: (CharacterId | null)[] = Array(16).fill(null), games = shuffle([0, 1, 2, 3, 4, 5, 6, 7], rand);
  humans.forEach((h, i) => { slots[games[i] * 2 + (rand() < 0.5 ? 0 : 1)] = h; });
  const cpus = shuffle(CHARACTERS.map(c => c.id).filter(c => !humans.includes(c)), rand);
  for (let i = 0; i < 16; i++) slots[i] ??= cpus.pop()!;
  const stage = (): StageId => (rand() < 0.5 ? 'hangar' : 'octagono');
  return { humans, rounds: [Array.from({ length: 8 }, (_, i) => fresh(slots[i * 2]!, slots[i * 2 + 1]!))], stages: [stage(), stage(), stage(), 'octagono'], champion: null };
}
// La próxima pelea de personas de esa fase, con la persona a la izquierda (si son dos, la de arriba del cuadro).
export function nextHumanMatch(cup: FightersCup, round: number) {
  const list = cup.rounds[round] ?? [], index = list.findIndex(m => m.w === null && (isHuman(cup, m.a) || isHuman(cup, m.b))); if (index < 0) return null;
  const match = list[index], flipped = !isHuman(cup, match.a), chars: [CharacterId, CharacterId] = flipped ? [match.b, match.a] : [match.a, match.b];
  return { index, match, flipped, chars, humans: [true, isHuman(cup, chars[1])] as [boolean, boolean] };
}
export const humansIn = (cup: FightersCup, round: number) => (cup.rounds[round] ?? []).flatMap(m => [m.a, m.b]).filter(c => isHuman(cup, c));
// Anota una pelea (score y winner según el cuadro: 0 = el de arriba).
export const setMatch = (cup: FightersCup, round: number, index: number, r: Score): FightersCup => ({ ...cup, rounds: cup.rounds.map((list, i) => (i !== round ? list : list.map((m, j) => (j !== index ? m : { ...m, sa: r.score[0], sb: r.score[1], w: r.winner ? m.b : m.a })))) });
// Cómo termina una pelea entre dos de la máquina: a veces por K.O., a veces por energía.
export function simulate(m: CupMatch, rand: () => number): Score {
  const p = (c: CharacterId) => { const k = characterOf(c); return k.power * 2 + k.speed + k.reach[0] * 0.6; }, winner = rand() < 1 / (1 + Math.exp((p(m.b) - p(m.a)) * 2)) ? 0 : 1;
  const win = 24 + Math.floor(rand() * 66), lose = rand() < 0.68 ? 0 : 10 + Math.floor(rand() * (win - 12));
  return { score: winner ? [lose, win] : [win, lose], winner };
}
function finishRound(cup: FightersCup, round: number, rand: () => number): FightersCup {
  let c = cup; cup.rounds[round].forEach((m, i) => { if (m.w === null) c = setMatch(c, round, i, simulate(m, rand)); });
  const winners = c.rounds[round].map(m => m.w!);
  if (winners.length === 1) return { ...c, champion: winners[0] };
  return { ...c, rounds: [...c.rounds.slice(0, round + 1), Array.from({ length: winners.length / 2 }, (_, i) => fresh(winners[i * 2], winners[i * 2 + 1]))] };
}
// Después de anotar una pelea de personas: si quedan otras en la fase, sigue la misma; si no, se cierra. Si ya no queda
// ninguna persona, se simula hasta el campeón ('out'). reveal: la fase que se acaba de completar (para la animación del cuadro).
export function advanceCup(cup: FightersCup, round: number, rand: () => number = Math.random): { cup: FightersCup; round: number; reveal: number; done: 'champion' | 'out' | null } {
  if (nextHumanMatch(cup, round)) return { cup, round, reveal: 0, done: null };
  let c = finishRound(cup, round, rand), r = round;
  if (c.champion) return { cup: c, round: r, reveal: 4, done: isHuman(c, c.champion) ? 'champion' : 'out' };
  r++; if (humansIn(c, r).length) return { cup: c, round: r, reveal: r, done: null };
  while (!c.champion) { c = finishRound(c, r, rand); if (!c.champion) r++; }
  return { cup: c, round: r, reveal: 4, done: 'out' };
}
// Quién ocupa cada lugar del cuadro: fase c, posición k (de arriba a abajo; la primera mitad es el lado izquierdo).
export function cupSlot(cup: FightersCup, c: number, k: number) {
  const m = cup.rounds[c]?.[Math.floor(k / 2)]; if (!m) return null;
  const char = k % 2 ? m.b : m.a; return { char, score: k % 2 ? m.sb : m.sa, won: m.w === char, lost: m.w !== null && m.w !== char };
}
// La dificultad de la máquina va subiendo en cada fase.
export const cupLevel = (round: number) => [0.4, 0.85, 1.3, 1.8][round] ?? 1.8;
