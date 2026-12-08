// Land of Machines: el Mundial (corrección 16). Como el Mundial de Kombat Fútbol: 16 equipos en un cuadro de octavos,
// cuartos, semifinal y final. Cada una de las 16 máquinas es un equipo de 3 copias de sí misma. Juegan hasta 4 personas
// (cada una elige su máquina; no se cruzan en octavos); los demás equipos los maneja la computadora y sus partidos se
// sortean según lo fuerte que es cada máquina. Cada fase en un escenario al azar. El que pierde queda afuera.
import { MACHINE_IDS, MACHINES, machineStats, type MachineId } from './landMachinesData';

export const CUP_ROUNDS = ['Octavos', 'Cuartos', 'Semifinal', 'Final'] as const;
export const MAX_CUP_PLAYERS = 4, CUP_TEAM = 3;
export interface CupMatch { a: MachineId; b: MachineId; winner: MachineId | null }
export interface LomCup { humans: MachineId[]; rounds: CupMatch[][]; stages: number[]; champion: MachineId | null }

const shuffle = <T,>(list: T[], rand: () => number) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// En qué partido de octavos va cada persona: 0 y 4 son de mitades distintas del cuadro, 2 y 6 también (así tardan en cruzarse)
const SEEDS = [0, 4, 2, 6];

export function newLomCup(humans: MachineId[], rand: () => number = Math.random, stageCount = 16): LomCup {
  const people = humans.slice(0, MAX_CUP_PLAYERS);
  const others = shuffle(MACHINE_IDS.filter(id => !people.includes(id)), rand);
  const slots: (MachineId | null)[] = Array(16).fill(null);
  people.forEach((id, k) => { slots[SEEDS[k] * 2 + (rand() < 0.5 ? 0 : 1)] = id; });
  for (let i = 0; i < 16; i++) if (!slots[i]) slots[i] = others.pop()!;
  const r0: CupMatch[] = Array.from({ length: 8 }, (_, k) => ({ a: slots[k * 2]!, b: slots[k * 2 + 1]!, winner: null }));
  // los escenarios de cada fase: 4 distintos al azar (del 1 al 15)
  const stages = shuffle(Array.from({ length: stageCount - 1 }, (_, i) => i + 1), rand).slice(0, CUP_ROUNDS.length);
  return { humans: people, rounds: [r0], stages, champion: null };
}
export const isHuman = (cup: LomCup, id: MachineId) => cup.humans.includes(id);
export const playerNo = (cup: LomCup, id: MachineId) => cup.humans.indexOf(id) + 1;
// El próximo partido de una persona en esta fase (si juegan dos personas entre sí, two = true).
export function humanMatch(cup: LomCup, round: number): { index: number; match: CupMatch; two: boolean } | null {
  const list = cup.rounds[round] ?? [];
  for (let index = 0; index < list.length; index++) {
    const m = list[index];
    if (m.winner === null && (isHuman(cup, m.a) || isHuman(cup, m.b))) return { index, match: m, two: isHuman(cup, m.a) && isHuman(cup, m.b) };
  }
  return null;
}
export function setWinner(cup: LomCup, round: number, index: number, winner: MachineId): LomCup {
  const rounds = cup.rounds.map((r, i) => (i === round ? r.map((m, k) => (k === index ? { ...m, winner } : m)) : r));
  return { ...cup, rounds };
}
// Lo fuerte que es una máquina (para sortear los partidos de la computadora)
export function machinePower(id: MachineId) { const s = machineStats(MACHINES[id]); return s.potencia + s.alcance * 0.6 + s.blindaje * 0.8 + s.velocidad * 0.3 + s.vuelo * 0.3; }
function simulate(m: CupMatch, rand: () => number): MachineId {
  const pa = machinePower(m.a), pb = machinePower(m.b), chance = pa / (pa + pb);
  return rand() < 0.15 + chance * 0.7 ? m.a : m.b;
}
// La dificultad de la computadora en cada fase: la elegida en octavos, una más en cuartos, difícil en semis y final.
export const cupDifficulty = (base: 0 | 1 | 2, round: number): 0 | 1 | 2 => (round >= 2 ? 2 : Math.min(2, base + round)) as 0 | 1 | 2;
// Termina la fase (sortea los partidos que quedan) y arma la siguiente. Si ya no queda ninguna persona, se juega todo
// hasta el final (para mostrar quién sale campeón). done: 'champion' (ganó una persona), 'out' (todas afuera) o null.
export function advanceCup(cup: LomCup, round: number, rand: () => number = Math.random): { cup: LomCup; round: number; done: 'champion' | 'out' | null } {
  let rounds = cup.rounds.map(r => r.map(m => ({ ...m })));
  let r = round;
  for (;;) {
    for (const m of rounds[r]) if (m.winner === null) m.winner = simulate(m, rand);
    const winners = rounds[r].map(m => m.winner!);
    if (winners.length === 1) {
      const champion = winners[0];
      return { cup: { ...cup, rounds, champion }, round: r, done: isHuman(cup, champion) ? 'champion' : 'out' };
    }
    const next = Array.from({ length: winners.length / 2 }, (_, k) => ({ a: winners[k * 2], b: winners[k * 2 + 1], winner: null }));
    rounds = [...rounds, next];
    r++;
    if (next.some(m => isHuman(cup, m.a) || isHuman(cup, m.b))) return { cup: { ...cup, rounds }, round: r, done: null };
  }
}
// ¿Cayó esta persona? (perdió algún partido)
export const isOut = (cup: LomCup, id: MachineId) => cup.rounds.some(r => r.some(m => m.winner !== null && (m.a === id || m.b === id) && m.winner !== id));
