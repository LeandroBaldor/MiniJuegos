// Land of Machines: las voces de la partida (corrección 18). Mira lo que pasó en cada paso de la partida y decide qué
// voz decir, siempre desde el lado de la persona: si le pegan, si pierde o destruye una máquina, si le queda una sola
// o al rival, si su equipo baja del 50% y cada acción de su turno (primer, segundo y último movimiento).
import { ACTIONS, alive, teamHp, type Game, type GameEvent, type Team } from './landMachinesSim';

export type VoiceKey = 'perdimos-una' | 'dano' | 'queda-una' | 'mov-1' | 'mov-2' | 'mov-3' | 'enemigo-destruido' | 'bajo-50' | 'ultimo-enemigo' | 'ganamos' | 'perdimos-batalla';
export const VOICE_KEYS: VoiceKey[] = ['perdimos-una', 'dano', 'queda-una', 'mov-1', 'mov-2', 'mov-3', 'enemigo-destruido', 'bajo-50', 'ultimo-enemigo', 'ganamos', 'perdimos-batalla'];
// (corrección 19: también "hemos ganado / perdido la batalla" con el cartel del final)
// lo más importante pisa a lo menos importante si se juntan muchas voces
export const VOICE_PRIORITY: Record<VoiceKey, number> = {
  ganamos: 4, 'perdimos-batalla': 4, // (corrección 19: cuando aparece el cartel del resultado)
  'queda-una': 3, 'ultimo-enemigo': 3, 'perdimos-una': 2, 'enemigo-destruido': 2, 'bajo-50': 2, dano: 1, 'mov-1': 0, 'mov-2': 0, 'mov-3': 0,
};

export interface VoiceState { game: Game | null; half: [boolean, boolean]; lastOurs: [boolean, boolean]; lastEnemy: [boolean, boolean]; acts: Set<string>; hurt: Set<string> }
export const newVoiceState = (): VoiceState => ({ game: null, half: [false, false], lastOurs: [false, false], lastEnemy: [false, false], acts: new Set(), hurt: new Set() });

const size = (g: Game, t: Team) => g.ms.filter(m => m.team === t).length;

/** Las voces que tocan después de un paso de la partida (con los eventos de ese paso). */
export function voiceCues(g: Game, st: VoiceState, events: GameEvent[]): VoiceKey[] {
  if (st.game !== g) Object.assign(st, newVoiceState(), { game: g });
  const out: VoiceKey[] = [];
  const human = (t: Team) => g.humans[t];
  const enemyOfHuman = (t: Team) => !human(t) && human((1 - t) as Team); // las voces del rival, solo si el rival es la computadora
  let lost = false, killed = false, hurt = false;
  for (const e of events) {
    if (e.type === 'hit' && e.dmg > 0) {
      const m = g.ms[e.i];
      if (m && human(m.team)) {
        const key = `${g.turns}-${g.actions}-${m.team}`; // una vez por disparo
        if (!st.hurt.has(key)) { st.hurt.add(key); hurt = true; }
      }
    } else if (e.type === 'dead') {
      const m = g.ms[e.i];
      if (!m) continue;
      if (human(m.team)) lost = true;
      else if (enemyOfHuman(m.team)) killed = true;
    }
  }
  // queda una sola máquina (de la persona o del rival): reemplaza al aviso de la máquina perdida o destruida
  let lastOurs = false, lastEnemy = false;
  for (const t of [0, 1] as Team[]) {
    const n = alive(g, t).length;
    if (n !== 1 || size(g, t) < 2) continue;
    if (human(t) && !st.lastOurs[t]) { st.lastOurs[t] = true; lastOurs = true; }
    if (enemyOfHuman(t) && !st.lastEnemy[t]) { st.lastEnemy[t] = true; lastEnemy = true; }
  }
  if (lastOurs) out.push('queda-una'); else if (lost) out.push('perdimos-una');
  if (lastEnemy) out.push('ultimo-enemigo'); else if (killed) out.push('enemigo-destruido');
  if (hurt && !lost && !lastOurs) out.push('dano');
  // la barra de arriba de la persona baja del 50%
  for (const t of [0, 1] as Team[]) {
    if (human(t) && !st.half[t] && alive(g, t).length > 0 && teamHp(g, t) < 50) { st.half[t] = true; out.push('bajo-50'); }
  }
  // cada acción de la persona en su turno: empieza a moverse o dispara
  const t = g.turnTeam;
  if (human(t) && (g.phase === 'turn' || g.phase === 'shot')) {
    const shot = events.some(e => e.type === 'launch' || e.type === 'second');
    const k = g.move === 'moving' && g.phase === 'turn' ? g.actions : shot ? g.actions - 1 : -1;
    if (k >= 0 && k < ACTIONS) {
      const key = `${g.turns}-${k}`;
      if (!st.acts.has(key)) { st.acts.add(key); out.push((['mov-1', 'mov-2', 'mov-3'] as const)[k]); }
    }
  }
  return out;
}
