// Land of Fighters: la lógica del luchador (caminar, saltar, agacharse, piñas y patadas), sin nada de dibujo.
// Las medidas son en metros y segundos. El modelo articulado está en landFightersRig.ts.

// Los personajes para elegir. `step`: el largo del paso comparado con el del Modelo. `body`: medio cuerpo, en metros (lo que ocupa frente al rival).
export type CharacterId = 'modelo' | 'red' | 'f11' | 'tony' | 'champ' | 'mantis' | 'karate' | 'inferno' | 'duro' | 'ninja' | 'cyborg' | 'dracula' | 'verde' | 'shark' | 'mutante' | 'ranger' | 'spider';
export const CHARACTERS: { id: CharacterId; name: string; text: string; step: number; body: number }[] = [
  { id: 'modelo', name: 'Modelo', text: 'Humano · liviano y ágil', step: 1, body: 0.43 },
  { id: 'red', name: 'Red Destroyer', text: 'Robot · pesado y fuerte', step: 0.95, body: 0.62 },
  { id: 'f11', name: 'F11-800', text: 'Robot · alado y filoso', step: 0.95, body: 0.58 },
  { id: 'tony', name: 'Tony', text: 'Muay thai · rápido', step: 1, body: 0.43 },
  { id: 'champ', name: 'Champ', text: 'Boxeador · una mole', step: 1, body: 0.53 },
  { id: 'mantis', name: 'Mantis', text: 'Insecto · guadañas', step: 1, body: 0.50 },
  { id: 'karate', name: 'Karate Man', text: 'Karateca · cinturón negro', step: 1, body: 0.44 },
  { id: 'inferno', name: 'Inferno', text: 'Esqueleto · infernal', step: 1, body: 0.47 },
  { id: 'duro', name: 'El Duro', text: 'MMA · tatuado y duro', step: 1, body: 0.44 },
  { id: 'ninja', name: 'Black Ninja', text: 'Ninja · dos katanas', step: 1, body: 0.44 },
  { id: 'cyborg', name: 'Cyborg Heart', text: 'Cyborg · puro corazón', step: 1, body: 0.52 },
  { id: 'dracula', name: 'Drácula', text: 'Vampiro · con capa', step: 1, body: 0.5 },
  { id: 'verde', name: 'Green Ninja', text: 'Ninja · camuflado', step: 1, body: 0.44 },
  { id: 'shark', name: 'Evil Shark', text: 'Tiburón · con pinches', step: 1, body: 0.52 },
  { id: 'mutante', name: 'Mutante X', text: 'Mutante · garras tóxicas', step: 1, body: 0.56 },
  { id: 'ranger', name: 'Ranger', text: 'Cyborg · cresta roja', step: 1, body: 0.46 },
  { id: 'spider', name: 'Spider', text: 'Araña · seis garras', step: 1, body: 0.54 },
];
// Los escenarios. `dim`: cuánto se apaga el fondo para que se destaquen los personajes.
export type StageId = 'octagono' | 'hangar';
export const STAGES: { id: StageId; name: string; dim: number }[] = [{ id: 'octagono', name: 'Octágono', dim: 0.06 }, { id: 'hangar', name: 'Hangar', dim: 0.3 }];
export type Move = 'jab' | 'cross' | 'kick' | 'airPunch' | 'airKick' | 'lowJab' | 'lowCross' | 'lowKick';
export interface FighterInput { left: boolean; right: boolean; jump: boolean; down: boolean; punch: boolean; kick: boolean }
export const noFighterInput = (): FighterInput => ({ left: false, right: false, jump: false, down: false, punch: false, kick: false });

// Cuánto dura cada golpe, cuándo pega y desde cuándo se puede encadenar otro.
export const MOVES: Record<Move, { time: number; hit: number; chain: number }> = {
  jab: { time: 0.42, hit: 0.13, chain: 0.22 },
  cross: { time: 0.56, hit: 0.18, chain: 0.32 },
  kick: { time: 0.86, hit: 0.34, chain: 0.62 },
  airPunch: { time: 0.5, hit: 0.19, chain: 0.36 },
  airKick: { time: 0.6, hit: 0.2, chain: 0.5 },
  lowJab: { time: 0.42, hit: 0.13, chain: 0.24 },
  lowCross: { time: 0.52, hit: 0.17, chain: 0.34 },
  lowKick: { time: 0.66, hit: 0.24, chain: 0.52 },
};
export const WALK_SPEED = 1.75, BACK_SPEED = 1.4, JUMP_V = 5.7, GRAVITY = 14, CROUCH_T = 0.11, LAND_T = 0.26, ARENA = 3.9;
const AIR_SPEED = 2.6, COMBO_T = 0.55, BUFFER_T = 0.22;

export interface Fighter {
  id: CharacterId; x: number; y: number; vx: number; vy: number;
  face: 1 | -1; // para dónde mira: siempre hacia el rival
  duck: boolean; // agachado
  phase: 'ground' | 'crouch' | 'air' | 'land';
  phaseT: number;
  move: Move | null; moveT: number;
  walked: number; // metros caminados (marca el paso)
  combo: number; // tiempo que queda para que la próxima piña sea con la otra mano
  want: { kind: 'punch' | 'kick' | 'jump'; t: number } | null; // el último botón, por si se apretó un poco antes
  prev: FighterInput;
  count: { punch: number; kick: number; jump: number };
}
export const newFighter = (id: CharacterId = 'modelo'): Fighter => ({
  id, x: 0, y: 0, vx: 0, vy: 0, face: 1, duck: false, phase: 'ground', phaseT: 0, move: null, moveT: 0, walked: 0, combo: 0, want: null, prev: noFighterInput(), count: { punch: 0, kick: 0, jump: 0 },
});

const bodyOf = (id: CharacterId) => CHARACTERS.find(c => c.id === id)!.body;
const isKick = (m: Move) => m === 'kick' || m === 'airKick' || m === 'lowKick';
export const isLow = (m: Move) => m === 'lowJab' || m === 'lowCross' || m === 'lowKick';

function begin(f: Fighter, move: Move) { f.move = move; f.moveT = 0; f.want = null; f.count[isKick(move) ? 'kick' : 'punch']++; }

// `foe`: el rival. Sin rival mira siempre a la derecha.
export function stepFighter(f: Fighter, input: FighterInput, dt: number, foe?: Pick<Fighter, 'id' | 'x' | 'y'>) {
  for (const k of ['punch', 'kick', 'jump'] as const) if (input[k] && !f.prev[k]) f.want = { kind: k, t: BUFFER_T };
  f.prev = { ...input };
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  f.phaseT += dt; f.combo = Math.max(0, f.combo - dt);

  if (f.move) {
    f.moveT += dt; const m = MOVES[f.move];
    if (f.moveT >= m.time) f.move = null;
  }
  // Mira al rival; si lo pasa por arriba se da vuelta. En medio de un golpe termina el golpe primero.
  const gap = foe ? foe.x - f.x : 1;
  if (!f.move && Math.abs(gap) > 0.04) f.face = gap > 0 ? 1 : -1;
  const grounded = f.phase === 'ground' || f.phase === 'land';
  f.duck = f.move ? isLow(f.move) : grounded && input.down;
  const free = !f.move || f.moveT >= MOVES[f.move].chain;
  if (f.want && free) {
    const { kind } = f.want;
    if (grounded) {
      const low = input.down;
      if (kind === 'punch') { const second = f.combo > 0; begin(f, low ? (second ? 'lowCross' : 'lowJab') : second ? 'cross' : 'jab'); f.combo = second ? 0 : COMBO_T; f.phase = 'ground'; }
      else if (kind === 'kick') { begin(f, low ? 'lowKick' : 'kick'); f.combo = 0; f.phase = 'ground'; }
      else { f.move = null; f.want = null; f.phase = 'crouch'; f.phaseT = 0; f.count.jump++; }
      f.duck = f.move ? isLow(f.move) : f.phase !== 'crouch' && input.down;
    } else if (f.phase === 'air' && kind !== 'jump' && !f.move) begin(f, kind === 'punch' ? 'airPunch' : 'airKick');
  }
  if (f.want && (f.want.t -= dt) <= 0) f.want = null;

  // Los pies: en el piso acelera y frena rápido; pegando no camina; en el aire conserva el envión.
  const goal = f.phase === 'air' ? dir * AIR_SPEED : f.phase === 'ground' && !f.move && !f.duck ? dir * (dir === f.face ? WALK_SPEED : BACK_SPEED) : f.phase === 'crouch' ? f.vx : 0;
  const rate = f.phase === 'air' ? 5 : 14;
  f.vx += Math.max(-rate * dt, Math.min(rate * dt, goal - f.vx));
  const x0 = f.x; f.x = Math.max(-ARENA, Math.min(ARENA, f.x + f.vx * dt));
  // El rival ocupa su lugar: no se lo atraviesa caminando, y si se cae encima lo corre para el costado más cercano.
  if (foe && f.y - foe.y < 0.6) {
    const room = bodyOf(f.id) + bodyOf(foe.id), side = f.x === foe.x ? -f.face : Math.sign(f.x - foe.x), over = room - Math.abs(f.x - foe.x);
    if (over > 0) { f.x = Math.max(-ARENA, Math.min(ARENA, f.x + side * Math.min(over, 5 * dt))); if (f.vx * side < 0 && !(f.phase === 'air' && f.vy > 0)) f.vx = 0; } // (subiendo conserva el envión, así lo pasa por arriba)
  }
  if (Math.abs(f.x) >= ARENA) f.vx = 0;
  if (f.phase === 'ground') f.walked += (f.x - x0) * f.face / CHARACTERS.find(c => c.id === f.id)!.step;

  if (f.phase === 'crouch' && f.phaseT >= CROUCH_T) { f.phase = 'air'; f.phaseT = 0; f.vy = JUMP_V; if (dir) f.vx = dir * AIR_SPEED; }
  else if (f.phase === 'air') {
    f.y += f.vy * dt - GRAVITY * dt * dt / 2; f.vy -= GRAVITY * dt;
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.phase = 'land'; f.phaseT = 0; f.move = null; }
  } else if (f.phase === 'land' && f.phaseT >= LAND_T) { f.phase = 'ground'; f.phaseT = 0; }
}
