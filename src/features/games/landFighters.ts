// Land of Fighters: la lógica del luchador (caminar, saltar, agacharse, piñas y patadas), sin nada de dibujo.
// Las medidas son en metros y segundos. El esqueleto articulado está en landFightersRig.ts.

// Los personajes para elegir. `step`: el largo del paso comparado con el del esqueleto. `body`: medio cuerpo, en metros (lo que ocupa frente al rival).
// `blood`: el color de su sangre. `power`: cuánto lastima. `speed`: cuán rápido camina. `reach`: hasta dónde llega con el puño y con el pie, en metros (medido en el dibujo).
export type Blood = 'red' | 'yellow' | 'green' | 'black' | 'violet';
export type CharacterId = 'red' | 'f11' | 'tony' | 'champ' | 'mantis' | 'karate' | 'inferno' | 'duro' | 'ninja' | 'cyborg' | 'dracula' | 'verde' | 'shark' | 'mutante' | 'ranger' | 'spider' | 'destroyer' | 'dragon' | 'frank' | 'thor';
export const CHARACTERS: { id: CharacterId; name: string; text: string; step: number; body: number; blood: Blood; power: number; speed: number; reach: [number, number]; color: string }[] = [
  { id: 'red', name: 'Red Destroyer', text: 'Robot · pesado y fuerte', step: 1.09, body: 0.71, blood: 'yellow', power: 1.56, speed: 0.9, reach: [1.25, 1.22], color: '#ef4444' },
  { id: 'f11', name: 'F11-800', text: 'Robot · alado y filoso', step: 0.95, body: 0.58, blood: 'yellow', power: 1.2, speed: 0.98, reach: [1.09, 1.09], color: '#84e02c' },
  { id: 'tony', name: 'Tony', text: 'Muay thai · rápido', step: 1, body: 0.43, blood: 'red', power: 0.8, speed: 1.12, reach: [0.99, 1.14], color: '#f43f5e' },
  { id: 'champ', name: 'Champ', text: 'Boxeador · una mole', step: 1, body: 0.53, blood: 'red', power: 0.96, speed: 0.92, reach: [1.1, 1.14], color: '#eab308' },
  { id: 'mantis', name: 'Mantis', text: 'Insecto · guadañas', step: 1, body: 0.50, blood: 'green', power: 1.09, speed: 1.06, reach: [1.05, 1.19], color: '#4ade80' },
  { id: 'karate', name: 'Karate Man', text: 'Karateca · cinturón negro', step: 1, body: 0.44, blood: 'red', power: 1.24, speed: 1.1, reach: [0.98, 1.13], color: '#e2e8f0' },
  { id: 'inferno', name: 'Inferno', text: 'Esqueleto · infernal', step: 1, body: 0.47, blood: 'red', power: 1.09, speed: 1, reach: [1.1, 1.19], color: '#dc2626' },
  { id: 'duro', name: 'El Duro', text: 'MMA · tatuado y duro', step: 1, body: 0.44, blood: 'red', power: 1.22, speed: 1.06, reach: [1.01, 1.15], color: '#fb7185' },
  { id: 'ninja', name: 'Black Ninja', text: 'Ninja · dos katanas', step: 1, body: 0.44, blood: 'red', power: 0.95, speed: 1.12, reach: [1.09, 1.12], color: '#94a3b8' },
  { id: 'cyborg', name: 'Cyborg Heart', text: 'Cyborg · puro corazón', step: 1.15, body: 0.6, blood: 'yellow', power: 1.62, speed: 0.94, reach: [1.25, 1.3], color: '#a855f7' },
  { id: 'dracula', name: 'Drácula', text: 'Vampiro · con capa', step: 1, body: 0.5, blood: 'black', power: 1.09, speed: 1, reach: [1.08, 1.12], color: '#e11d48' },
  { id: 'verde', name: 'Green Ninja', text: 'Ninja · camuflado', step: 1, body: 0.44, blood: 'red', power: 0.86, speed: 1.12, reach: [1.08, 1.11], color: '#65a30d' },
  { id: 'shark', name: 'Evil Shark', text: 'Tiburón · con pinches', step: 1.15, body: 0.6, blood: 'red', power: 1.22, speed: 0.95, reach: [1.3, 1.33], color: '#60a5fa' },
  { id: 'mutante', name: 'Mutante X', text: 'Mutante · garras tóxicas', step: 1.2, body: 0.67, blood: 'violet', power: 1.06, speed: 0.9, reach: [1.43, 1.42], color: '#c084fc' },
  { id: 'ranger', name: 'Ranger', text: 'Cyborg · cresta roja', step: 1, body: 0.46, blood: 'yellow', power: 1.22, speed: 1.03, reach: [1.02, 1.13], color: '#22c55e' },
  { id: 'spider', name: 'Spider', text: 'Araña · seis garras', step: 1.15, body: 0.62, blood: 'green', power: 1.46, speed: 1.02, reach: [1.22, 1.32], color: '#f97316' },
  // Los del 29/12/2026: el mismo tamaño y las mismas habilidades que Red Destroyer, Black Ninja, Mutante X y Champ (pedido del usuario); después pidió más grandes a Black Destroyer (10%), Frankenstein (15%) y Thor (10%).
  { id: 'destroyer', name: 'Black Destroyer', text: 'Robot · cuatro ametralladoras', step: 1.2, body: 0.78, blood: 'yellow', power: 1.56, speed: 0.9, reach: [1.38, 1.34], color: '#b91c1c' },
  { id: 'dragon', name: 'Dragón Dorado', text: 'Samurái · fuego de dragón', step: 1, body: 0.44, blood: 'red', power: 0.95, speed: 1.12, reach: [1.09, 1.12], color: '#fbbf24' },
  { id: 'frank', name: 'Frankenstein', text: 'Monstruo · puro remiendo', step: 1.38, body: 0.77, blood: 'green', power: 1.06, speed: 0.9, reach: [1.64, 1.63], color: '#a3b84a' },
  { id: 'thor', name: 'Thor', text: 'Dios · del trueno', step: 1.1, body: 0.58, blood: 'red', power: 0.96, speed: 0.92, reach: [1.21, 1.25], color: '#38bdf8' },
];
// Los que el usuario pidió agrandar, comparados con su dibujo original (`step`, `body` y `reach` ya están con ese tamaño).
export const GROW: Partial<Record<CharacterId, number>> = { red: 1.15, cyborg: 1.15, shark: 1.15, spider: 1.15, mutante: 1.2, destroyer: 1.265, frank: 1.38, thor: 1.1 };
export const growOf = (id: CharacterId) => GROW[id] ?? 1;
// Qué es cada uno, para los sonidos: los robots y los cyborgs son de metal; los humanos y los cyborgs gritan.
export type Kind = 'human' | 'cyborg' | 'robot' | 'creature';
const KINDS: Record<CharacterId, Kind> = { red: 'robot', f11: 'robot', cyborg: 'cyborg', ranger: 'cyborg', tony: 'human', champ: 'human', karate: 'human', duro: 'human', ninja: 'human', verde: 'human', mantis: 'creature', inferno: 'creature', dracula: 'creature', shark: 'creature', mutante: 'creature', spider: 'creature', destroyer: 'robot', dragon: 'human', frank: 'creature', thor: 'human' };
export const kindOf = (id: CharacterId): Kind => KINDS[id];
export type Move = 'jab' | 'upper' | 'kick' | 'jumpKick' | 'airPunch' | 'airKick' | 'lowJab' | 'lowCross' | 'lowKick' | 'flipKick' | 'slam' | 'dropKick' | Power;
// El ataque especial de cada uno, con la tecla C (la lógica está en landFightersPowers.ts).
export type Power = 'missiles' | 'barrage' | 'firePunches' | 'stomp' | 'mouthSpikes' | 'electric' | 'bigFire' | 'aura' | 'starPunches' | 'flame' | 'bats' | 'torpedo' | 'acid' | 'grenades' | 'chestSpikes' | 'laser' | 'fireDragon' | 'darkAura' | 'thunder';
export const POWERS: Record<CharacterId, Power> = { red: 'missiles', f11: 'barrage', tony: 'firePunches', champ: 'stomp', mantis: 'mouthSpikes', karate: 'electric', inferno: 'bigFire', duro: 'aura', ninja: 'starPunches', cyborg: 'flame', dracula: 'bats', verde: 'starPunches', shark: 'torpedo', mutante: 'acid', ranger: 'grenades', spider: 'chestSpikes', destroyer: 'laser', dragon: 'fireDragon', frank: 'darkAura', thor: 'thunder' };
// Los que no pegan: por diez segundos sus golpes sacan el doble.
export const isBuff = (m: Move | null) => m === 'electric' || m === 'aura' || m === 'darkAura';
const POWER_SET = new Set<string>(Object.values(POWERS));
export const isPower = (m: Move | null): m is Power => m !== null && POWER_SET.has(m);
export const POWER_WAIT = 15; // cuánto tarda en recargarse, en segundos (lo pidió el usuario)
// El golpe especial de cada uno. flipKick: la segunda patada es con la pierna de adelante del plano y una vuelta entera hacia atrás.
// slam: después del gancho baja el brazo sobre el rival. dropKick: la segunda patada es saltando y con las dos piernas.
export type Special = 'flipKick' | 'slam' | 'dropKick';
const SPECIALS: Partial<Record<CharacterId, Special>> = { tony: 'flipKick', karate: 'flipKick', duro: 'flipKick', ninja: 'flipKick', verde: 'flipKick', red: 'slam', f11: 'slam', champ: 'slam', cyborg: 'slam', shark: 'slam', mutante: 'slam', mantis: 'dropKick', spider: 'dropKick', destroyer: 'slam', dragon: 'flipKick', frank: 'slam', thor: 'slam' };
export const specialOf = (id: CharacterId): Special | null => SPECIALS[id] ?? null;
export interface FighterInput { left: boolean; right: boolean; jump: boolean; down: boolean; punch: boolean; kick: boolean; block: boolean; power: boolean; dash?: boolean }
export const noFighterInput = (): FighterInput => ({ left: false, right: false, jump: false, down: false, punch: false, kick: false, block: false, power: false });

// Cuánto dura cada golpe, cuándo pega y desde cuándo se puede encadenar otro.
export const MOVES: Record<Move, { time: number; hit: number; chain: number }> = {
  jab: { time: 0.42, hit: 0.13, chain: 0.22 },
  upper: { time: 0.78, hit: 0.2, chain: 0.5 }, // el gancho para arriba, con el brazo de adelante y saltando
  kick: { time: 0.86, hit: 0.34, chain: 0.5 },
  jumpKick: { time: 0.7, hit: 0.2, chain: 0.7 }, // la segunda patada: con la otra pierna y saltando
  airPunch: { time: 0.5, hit: 0.19, chain: 0.36 },
  airKick: { time: 0.6, hit: 0.2, chain: 0.5 },
  lowJab: { time: 0.42, hit: 0.13, chain: 0.24 },
  lowCross: { time: 0.52, hit: 0.17, chain: 0.34 },
  lowKick: { time: 0.66, hit: 0.24, chain: 0.52 },
  flipKick: { time: 0.92, hit: 0.2, chain: 0.92 },
  slam: { time: 1.02, hit: 0.48, chain: 1.02 }, // (sale solo, desde el gancho; lento, para que se vea bajar el brazo)
  dropKick: { time: 0.8, hit: 0.24, chain: 0.8 },
  // Los ataques de la tecla C: primero junta impulso; `hit` es cuando sale el primero.
  missiles: { time: 1.6, hit: 0.56, chain: 1.6 }, barrage: { time: 3.85, hit: 0.5, chain: 3.85 }, firePunches: { time: 1.8, hit: 0.3, chain: 1.8 }, stomp: { time: 1.25, hit: 0.62, chain: 1.25 }, mouthSpikes: { time: 1.5, hit: 0.6, chain: 1.5 },
  electric: { time: 1.1, hit: 0.62, chain: 1.1 }, bigFire: { time: 1.4, hit: 0.76, chain: 1.4 }, aura: { time: 1.1, hit: 0.62, chain: 1.1 }, starPunches: { time: 1.35, hit: 0.24, chain: 1.35 }, flame: { time: 2.45, hit: 0.5, chain: 2.45 },
  bats: { time: 1.55, hit: 0.64, chain: 1.55 }, torpedo: { time: 1.5, hit: 0.42, chain: 1.5 }, acid: { time: 1.5, hit: 0.7, chain: 1.5 }, grenades: { time: 1.4, hit: 0.52, chain: 1.4 }, chestSpikes: { time: 1.5, hit: 0.6, chain: 1.5 },
  laser: { time: 2, hit: 0.62, chain: 2 }, fireDragon: { time: 1.6, hit: 0.66, chain: 1.6 }, darkAura: { time: 1.1, hit: 0.62, chain: 1.1 }, thunder: { time: 1.7, hit: 0.62, chain: 1.7 },
};
export const WALK_SPEED = 2, BACK_SPEED = 1.65, JUMP_V = 7.5, GRAVITY = 15.5, CROUCH_T = 0.11, LAND_T = 0.26, ARENA = 6.8;
const AIR_SPEED = 2.6, COMBO_T = 0.55, BUFFER_T = 0.22, AGAIN_T = 0.6, RISE_V = 5.6, UPPER_V = 6.1, LEAP_AT = 0.12, SLAM_AT = 0.31, SLAM_HANG = 0.3; // (LEAP_AT: cuándo despega en el gancho; SLAM_HANG: hasta cuándo queda suspendido cargando el brazo)
// El paso rápido para atrás: dos veces la flecha de atrás.
const DASH_T = 0.2, DASH_V = 4.4, DASH_WAIT = 0.3, DOUBLE_T = 0.26; // (AGAIN_T: apretar dos veces seguidas siempre saca el segundo golpe)

// Lo que hace cada golpe al que lo recibe: daño (en % de energía), empujón (m/s) y cuánto queda sentido (s). `y`: a qué altura pega.
export const HITS: Record<Move, { damage: number; push: number; stun: number; y: number; lift?: number }> = { // lift: lo levanta del piso
  jab: { damage: 2.1, push: 2.1, stun: 0.34, y: 1.42 },
  upper: { damage: 4.2, push: 2.6, stun: 0.56, y: 1.35, lift: 3.6 },
  kick: { damage: 4.6, push: 5.2, stun: 0.55, y: 1.45 },
  jumpKick: { damage: 5, push: 4, stun: 0.62, y: 0.95, lift: 3 },
  airPunch: { damage: 3.4, push: 3.8, stun: 0.44, y: 1.3 },
  airKick: { damage: 4.4, push: 5.2, stun: 0.52, y: 1.1 },
  lowJab: { damage: 1.7, push: 2.1, stun: 0.32, y: 0.98 },
  lowCross: { damage: 2.6, push: 3.2, stun: 0.4, y: 1 },
  lowKick: { damage: 2.8, push: 3, stun: 0.44, y: 0.32 },
  flipKick: { damage: 8.6, push: 4.6, stun: 0.8, y: 0.85, lift: 4.6 },
  slam: { damage: 4.4, push: 5.6, stun: 1.05, y: 1.4, lift: 3.4 },
  dropKick: { damage: 7.6, push: 7.4, stun: 1, y: 0.85, lift: 3.4 },
  // Los de la tecla C: el daño es de cada proyectil (no depende de la fuerza del personaje); `lift`, solo con el último.
  missiles: { damage: 2.6, push: 1.4, stun: 0.34, y: 1.2, lift: 3.4 }, barrage: { damage: 0.72, push: 0.7, stun: 0.16, y: 1.3 }, firePunches: { damage: 2.7, push: 1.8, stun: 0.42, y: 1.3, lift: 3 }, stomp: { damage: 14, push: 2.4, stun: 1.1, y: 0.4, lift: 6.4 }, mouthSpikes: { damage: 3.3, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 },
  electric: { damage: 0, push: 0, stun: 0, y: 1 }, bigFire: { damage: 15, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, aura: { damage: 0, push: 0, stun: 0, y: 1 }, starPunches: { damage: 2.4, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 }, flame: { damage: 2.1, push: 0.8, stun: 0.3, y: 1.2, lift: 2.6 },
  bats: { damage: 3.3, push: 1, stun: 0.3, y: 1.3, lift: 2.4 }, torpedo: { damage: 12.5, push: 7.5, stun: 1.1, y: 1.1, lift: 3.6 }, acid: { damage: 1.8, push: 0.9, stun: 0.3, y: 1.3, lift: 2.2 }, grenades: { damage: 3.9, push: 1.6, stun: 0.4, y: 1.1, lift: 4 }, chestSpikes: { damage: 3.3, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 },
  laser: { damage: 2.8, push: 0.5, stun: 0.3, y: 1.3, lift: 2.8 }, fireDragon: { damage: 18, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, darkAura: { damage: 0, push: 0, stun: 0, y: 1 }, thunder: { damage: 3.2, push: 0.2, stun: 0.4, y: 1.4 },
};
// Cómo quedó: golpeado arriba o abajo, golpeado con la guardia alta (bloqueó) o noqueado.
export type Hurt = 'high' | 'low' | 'block' | 'ko';
export interface Fighter {
  id: CharacterId; x: number; y: number; vx: number; vy: number;
  face: 1 | -1; // para dónde mira: siempre hacia el rival
  duck: boolean; // agachado
  guard: boolean; // bloqueando con la guardia alta
  phase: 'ground' | 'crouch' | 'air' | 'land';
  phaseT: number;
  move: Move | null; moveT: number;
  walked: number; // metros caminados (marca el paso)
  again: number; // lo mismo para que la próxima patada sea saltando
  combo: number; // tiempo que queda para que la próxima piña sea con la otra mano
  want: { kind: 'punch' | 'kick' | 'jump' | 'power'; t: number } | null; // el último botón, por si se apretó un poco antes
  prev: FighterInput;
  count: { punch: number; kick: number; jump: number };
  hurt: Hurt | null; hurtT: number; stun: number; // qué le pasa, desde cuándo y cuánto dura
  flung: boolean; // salió volando por un golpe especial
  landed: boolean; // el golpe que está tirando ya pegó
  taken: number; // golpes recibidos
  charge: number; volley: number; buff: number; // la tecla C: cuánto falta para que se recargue, cuántas veces la usó y cuánto le queda del doble de daño
  shock: number; // electrocutado por Thor: cuánto le queda sin poder moverse
  dash: number; dashWait: number; tapped: number; // el paso rápido para atrás: cuánto le queda, cuánto falta para otro y hace cuánto tocó la flecha
}
export const newFighter = (id: CharacterId = 'tony'): Fighter => ({
  id, x: 0, y: 0, vx: 0, vy: 0, face: 1, duck: false, guard: false, again: 0, phase: 'ground', phaseT: 0, move: null, moveT: 0, walked: 0, combo: 0, want: null, prev: noFighterInput(), count: { punch: 0, kick: 0, jump: 0 }, hurt: null, hurtT: 0, stun: 0, flung: false, landed: false, taken: 0, charge: 0, volley: 0, buff: 0, shock: 0, dash: 0, dashWait: 0, tapped: 9,
});


const light = { pace: 1.22, jump: 1.115, power: 0.94, push: 0.92, tempo: 1.015 };
const medium = { pace: 1, jump: 1, power: 1, push: 1, tempo: 1 };
const heavy = { pace: 0.82, jump: 0.93, power: 1.24, push: 1.38, tempo: 0.9 };
export const buildOf = (body: number) => body <= 0.46 ? light : body >= 0.52 ? heavy : medium;
export const characterOf = (id: CharacterId) => CHARACTERS.find(c => c.id === id)!;
const bodyOf = (id: CharacterId) => characterOf(id).body;
export const isKick = (m: Move) => m === 'kick' || m === 'jumpKick' || m === 'airKick' || m === 'lowKick' || m === 'flipKick' || m === 'dropKick';
export const isSpecial = (m: Move): m is Special => m === 'flipKick' || m === 'slam' || m === 'dropKick';
export const isLow = (m: Move) => m === 'lowJab' || m === 'lowCross' || m === 'lowKick';

// Los humanos y los de baja estatura se deslizan enteros hacia adelante en cada piña del piso, para llegar más lejos (pedido del
// usuario). SLIDE_V: con qué velocidad salen; SLIDE: cuánto avanzan antes de pegar, en metros.
const SLIDE_V = 5.2; export const SLIDE = 0.5;
export const slides = (id: CharacterId) => kindOf(id) === 'human' || growOf(id) === 1;
export const isPunch = (m: Move | null) => m === 'jab' || m === 'upper' || m === 'lowJab' || m === 'lowCross';
function begin(f: Fighter, move: Move) { f.move = move; f.moveT = 0; f.want = null; f.landed = false; if (isPunch(move) && slides(f.id)) f.vx = f.face * SLIDE_V; else if (move === 'upper' || move === 'lowCross') f.vx = f.face * 2.2; f.count[isKick(move) ? 'kick' : 'punch']++; }

// Recibe un golpe: se corta lo que estaba haciendo y sale para atrás. `dir`: para dónde lo empujan.
export function hurtFighter(f: Fighter, kind: Hurt, dir: number, push: number, stun: number, lift = 0) {
  f.move = null; f.want = null; f.combo = 0; f.again = 0; f.guard = kind === 'block'; f.hurt = kind; f.hurtT = 0; f.stun = stun; f.taken++; f.flung = false; f.vx = dir * push; f.dash = 0;
  if (kind === 'ko') f.shock = 0; else f.stun = Math.max(stun, f.shock); // (electrocutado: aunque le peguen, sigue hasta que se le pasa)
  if (kind === 'ko') { f.phase = 'air'; f.phaseT = 0; f.vy = Math.max(f.vy, 2.6); f.y = Math.max(f.y, 0.01); f.duck = false; }
  else if (lift) { f.phase = 'air'; f.phaseT = 0; f.vy = lift; f.y = Math.max(f.y, 0.01); f.duck = false; }
  else if (f.phase === 'crouch' || f.phase === 'land') { f.phase = 'ground'; f.phaseT = 0; }
}

// Cuánto tiene que avanzar para llegar justo al rival en `time` segundos.
function chase(f: Fighter, foe: Pick<Fighter, 'id' | 'x'> | undefined, time: number): number {
  if (!foe) return f.face * 1.2; const gap = (foe.x - f.x) * f.face, want = Math.max(1.12, (bodyOf(f.id) + bodyOf(foe.id)) * 1.03);
  return f.face * Math.max(0, Math.min(4.6, (gap - want) / time));
}
// `foe`: el rival. Sin rival mira siempre a la derecha; con `loose` (el entrenamiento), para donde camina.
export function stepFighter(f: Fighter, real: FighterInput, dt: number, foe?: Pick<Fighter, 'id' | 'x' | 'y'> & { hurt?: Hurt | null }, loose = false) {
  for (const k of ['punch', 'kick', 'jump'] as const) if (real[k] && !f.prev[k]) f.want = { kind: k, t: k !== 'jump' && f.move ? AGAIN_T : BUFFER_T };
  if (real.power && !f.prev.power && f.charge <= 0 && !isPower(f.move)) f.want = { kind: 'power', t: f.move ? AGAIN_T : BUFFER_T };
  f.charge = Math.max(0, f.charge - dt); f.buff = Math.max(0, f.buff - dt); f.shock = Math.max(0, f.shock - dt);
  const behind = f.face > 0 ? 'left' : 'right'; f.tapped += dt; f.dash = Math.max(0, f.dash - dt); f.dashWait = Math.max(0, f.dashWait - dt);
  if (real.dash || (real[behind] && !f.prev[behind])) {
    if ((real.dash || f.tapped < DOUBLE_T) && f.phase === 'ground' && !f.move && !f.hurt && !real.down && f.dashWait <= 0) { f.dash = DASH_T; f.dashWait = DASH_T + DASH_WAIT; f.guard = false; }
    f.tapped = 0;
  }
  f.prev = { ...real };
  if (f.hurt) { f.hurtT += dt; if (f.hurt !== 'ko' && f.hurtT >= f.stun) f.hurt = null; }
  const hurt = !!f.hurt, input = hurt ? noFighterInput() : real, down = hurt ? f.duck : input.down; // (golpeado no puede hacer nada)
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const fighter = characterOf(f.id), build = buildOf(fighter.body);
  const special = specialOf(f.id), pace = fighter.speed * build.pace, moveDt = dt * (isPower(f.move) ? 1 : build.tempo);
  f.phaseT += dt; f.combo = Math.max(0, f.combo - dt); f.again = Math.max(0, f.again - dt);

  if (f.move) {
    f.moveT += moveDt; const m = MOVES[f.move];
    if (f.moveT >= m.time) f.move = null;
  }
  // Mira al rival; si lo pasa por arriba se da vuelta. En medio de un golpe termina el golpe primero.
  const gap = foe ? foe.x - f.x : 1;
  if (loose) { if (!f.move && !hurt && dir) f.face = dir > 0 ? 1 : -1; } else if (!f.move && !hurt && Math.abs(gap) > 0.04) f.face = gap > 0 ? 1 : -1;
  const grounded = f.phase === 'ground' || f.phase === 'land';
  f.duck = f.move ? isLow(f.move) : grounded && down;
  f.guard = f.hurt === 'block' || (!hurt && !f.move && grounded && real.block && f.dash <= 0); // (con la guardia alta no camina; puede agacharse)
  const free = !hurt && f.dash <= 0 && (!f.move || f.moveT >= MOVES[f.move].chain);
  if (f.want && free) {
    const { kind } = f.want;
    if (grounded) {
      const low = input.down;
      if (kind === 'power') { begin(f, POWERS[f.id]); f.volley++; f.charge = POWER_WAIT; f.combo = 0; f.again = 0; f.phase = 'ground'; f.dash = 0; }
      else if (kind === 'punch') { const second = f.combo > 0; begin(f, low ? (second ? 'lowCross' : 'lowJab') : second ? 'upper' : 'jab'); f.combo = second ? 0 : COMBO_T; f.phase = 'ground'; }
      else if (kind === 'kick') {
        const second = !low && f.again > 0; begin(f, low ? 'lowKick' : second ? (special === 'flipKick' || special === 'dropKick' ? special : 'jumpKick') : 'kick'); f.combo = 0; f.again = second || low ? 0 : 1; f.phase = 'ground';
        if (second && f.move !== 'jumpKick') f.vx = chase(f, foe, MOVES[f.move!].hit / build.tempo);
        else if (second) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = RISE_V; f.vx = f.face * 1.5; }
      }
      else { f.move = null; f.want = null; f.phase = 'crouch'; f.phaseT = 0; f.count.jump++; }
      if (f.move || f.phase === 'crouch') f.guard = false;
      f.duck = f.move ? isLow(f.move) : f.phase !== 'crouch' && input.down;
    } else if (f.phase === 'air' && (kind === 'punch' || kind === 'kick') && !f.move) begin(f, kind === 'punch' ? 'airPunch' : 'airKick');
  }
  if (f.want && (f.want.t -= dt) <= 0) f.want = null;

  // El gancho despega cuando sube el puño.
  if (f.move === 'upper' && f.phase !== 'air' && f.moveT >= LEAP_AT && f.moveT - moveDt < LEAP_AT) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = UPPER_V * build.jump; f.vx = f.face * (slides(f.id) ? 2.4 : 1.3); }
  // Los especiales: la vuelta y la patada con las dos piernas también juntan impulso antes de despegar.
  for (const [move, at, v] of [['flipKick', 0.07, 6.2], ['dropKick', 0.06, 4.9]] as const) if (f.move === move && f.phase !== 'air' && f.moveT >= at && f.moveT - moveDt < at) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = v; }
  if ((f.move === 'flipKick' || f.move === 'dropKick') && f.moveT >= MOVES[f.move].hit + 0.06 && f.moveT - moveDt < MOVES[f.move].hit + 0.06) f.vx = -f.face * 1.1; // (cae un poco más atrás)
  // Los pesados, arriba del gancho, bajan el brazo.
  if (special === 'slam' && f.move === 'upper' && f.moveT >= SLAM_AT) { begin(f, 'slam'); f.vy = Math.min(f.vy, 1.2); }
  if (f.move === 'slam' && !f.landed && f.moveT < MOVES.slam.hit - 0.03) f.vx = chase(f, foe, (MOVES.slam.hit - f.moveT) / build.tempo); // (mientras carga el brazo sigue al rival, para caerle justo)
  // El tiburón se tira de cabeza: sale disparado casi al ras y no cae hasta que termina el envión.
  const dive = f.move === 'torpedo' && !f.landed && f.moveT >= 0.42 && f.moveT < 1.02;
  if (dive && f.phase !== 'air') { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vx = f.face * 9; }
  // Los pies: en el piso acelera y frena rápido; pegando no camina; en el aire conserva el envión.
  const lunge = f.move === 'flipKick' || f.move === 'dropKick' || (f.move === 'slam' && f.phase === 'air' && !f.landed) || f.move === 'torpedo' && f.phase === 'air';
  const goal = f.dash > 0 ? -f.face * DASH_V * Math.sqrt(build.pace) : lunge ? f.vx : f.phase === 'air' ? dir * AIR_SPEED * pace : f.phase === 'ground' && !f.move && !f.duck && !f.guard ? dir * (dir === f.face ? WALK_SPEED : BACK_SPEED) * pace : f.phase === 'crouch' ? f.vx : 0;
  const rate = f.dash > 0 ? 60 : hurt ? (f.phase === 'air' ? 1 : 9) : f.phase === 'air' ? 5 * pace : 14 * pace;
  f.vx += Math.max(-rate * dt, Math.min(rate * dt, goal - f.vx));
  const x0 = f.x; f.x = Math.max(-ARENA, Math.min(ARENA, f.x + f.vx * dt));
  // El rival ocupa su lugar: no se lo atraviesa caminando, y si se cae encima lo corre para el costado más cercano.
  if (foe && Math.abs(f.y - foe.y) < 0.6 && f.hurt !== 'ko' && foe.hurt !== 'ko') {
    const room = bodyOf(f.id) + bodyOf(foe.id), side = f.x === foe.x ? -f.face : Math.sign(f.x - foe.x), over = room - Math.abs(f.x - foe.x);
    if (over > 0) { f.x = Math.max(-ARENA, Math.min(ARENA, f.x + side * Math.min(over, 5 * dt))); if (f.vx * side < 0 && !(f.phase === 'air' && f.vy > 0)) f.vx = 0; } // (subiendo conserva el envión, así lo pasa por arriba)
  }
  if (Math.abs(f.x) >= ARENA) f.vx = 0;
  if (f.phase === 'ground' && !hurt) f.walked += (f.x - x0) * f.face / CHARACTERS.find(c => c.id === f.id)!.step;

  if (f.phase === 'crouch' && f.phaseT >= CROUCH_T) { f.phase = 'air'; f.phaseT = 0; f.vy = JUMP_V * build.jump; if (dir) f.vx = dir * AIR_SPEED * pace; }
  else if (f.phase === 'air') {
    if (dive) { f.vy = (0.1 - f.y) * 9; f.y += f.vy * dt; }
    else { const g = GRAVITY * (f.move === 'slam' && f.moveT < SLAM_HANG ? 0.45 : 1); f.y += f.vy * dt - g * dt * dt / 2; f.vy -= g * dt; }
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.phase = 'land'; f.phaseT = 0; if (f.move !== 'slam') f.move = null; } // (el que baja el brazo lo termina apoyado)
  } else if (f.phase === 'land' && f.phaseT >= LAND_T) { f.phase = 'ground'; f.phaseT = 0; }
}
