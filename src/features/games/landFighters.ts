// Land of Fighters: la lógica del luchador (caminar, saltar, agacharse, piñas y patadas), sin nada de dibujo.
// Las medidas son en metros y segundos. El esqueleto articulado está en landFightersRig.ts.

// Los personajes para elegir. `step`: el largo del paso comparado con el del esqueleto. `body`: medio cuerpo, en metros (lo que ocupa frente al rival).
// `blood`: el color de su sangre. `power`: cuánto lastima. `speed`: cuán rápido camina. `reach`: hasta dónde llega con el puño y con el pie, en metros (medido en el dibujo).
import { KICK, PULL, SHADOW, TIGER, nextHit, type CurseState } from './landFightersStrikes';

export type Blood = 'red' | 'yellow' | 'green' | 'black' | 'violet' | 'lava';
export type CharacterId = 'red' | 'f11' | 'tony' | 'champ' | 'mantis' | 'karate' | 'inferno' | 'duro' | 'ninja' | 'cyborg' | 'dracula' | 'verde' | 'shark' | 'mutante' | 'ranger' | 'spider' | 'destroyer' | 'dragon' | 'frank' | 'thor' | 'pupo'
  | 'anubis' | 'cazador' | 'armor' | 'redman' | 'reptile' | 'darkfight' | 'diabliator' | 'piranha' | 'tiger' | 'wolf' | 'imhotep' | 'orco' | 'lava' | 'leonidas' | 'minotauro' | 'ronin' | 'scott' | 'helsing' | 'xeno';
export const CHARACTERS: { id: CharacterId; name: string; text: string; step: number; body: number; blood: Blood; power: number; speed: number; reach: [number, number]; color: string }[] = [
  { id: 'red', name: 'Red Destroyer', text: 'Robot · pesado y fuerte', step: 1.09, body: 0.71, blood: 'yellow', power: 1.63, speed: 0.9, reach: [1.25, 1.22], color: '#ef4444' },
  { id: 'f11', name: 'F11-800', text: 'Robot · alado y filoso', step: 0.95, body: 0.58, blood: 'yellow', power: 1.23, speed: 0.98, reach: [1.09, 1.09], color: '#84e02c' },
  { id: 'tony', name: 'Tony', text: 'Muay thai · rápido', step: 1, body: 0.43, blood: 'red', power: 0.81, speed: 1.12, reach: [0.99, 1.14], color: '#f43f5e' },
  { id: 'champ', name: 'Champ', text: 'Boxeador · una mole', step: 1, body: 0.53, blood: 'red', power: 1.01, speed: 0.92, reach: [1.1, 1.14], color: '#eab308' },
  { id: 'mantis', name: 'Mantis', text: 'Insecto · guadañas', step: 1, body: 0.50, blood: 'green', power: 1.14, speed: 1.06, reach: [1.05, 1.19], color: '#4ade80' },
  { id: 'karate', name: 'Karate Man', text: 'Karateca · cinturón negro', step: 1, body: 0.44, blood: 'red', power: 1.11, speed: 1.1, reach: [0.98, 1.13], color: '#e2e8f0' },
  { id: 'inferno', name: 'Inferno', text: 'Esqueleto · infernal', step: 1, body: 0.47, blood: 'black', power: 1.05, speed: 1, reach: [1.1, 1.19], color: '#dc2626' },
  { id: 'duro', name: 'El Duro', text: 'MMA · tatuado y duro', step: 1, body: 0.44, blood: 'red', power: 1.06, speed: 1.06, reach: [1.01, 1.15], color: '#fb7185' },
  { id: 'ninja', name: 'Black Ninja', text: 'Ninja · dos katanas', step: 1, body: 0.44, blood: 'red', power: 0.96, speed: 1.12, reach: [1.09, 1.12], color: '#94a3b8' },
  { id: 'cyborg', name: 'Cyborg Heart', text: 'Cyborg · puro corazón', step: 1.15, body: 0.6, blood: 'yellow', power: 1.59, speed: 0.94, reach: [1.25, 1.3], color: '#a855f7' },
  { id: 'dracula', name: 'Drácula', text: 'Vampiro · con capa', step: 1, body: 0.5, blood: 'black', power: 1.13, speed: 1, reach: [1.08, 1.12], color: '#e11d48' },
  { id: 'verde', name: 'Green Ninja', text: 'Ninja · camuflado', step: 1, body: 0.44, blood: 'red', power: 0.9, speed: 1.12, reach: [1.08, 1.11], color: '#65a30d' },
  { id: 'shark', name: 'Evil Shark', text: 'Tiburón · con pinches', step: 1.15, body: 0.6, blood: 'red', power: 1.32, speed: 0.95, reach: [1.3, 1.33], color: '#60a5fa' },
  { id: 'mutante', name: 'Mutante X', text: 'Mutante · garras tóxicas', step: 1.2, body: 0.67, blood: 'violet', power: 1.05, speed: 0.9, reach: [1.43, 1.42], color: '#c084fc' },
  { id: 'ranger', name: 'Ranger', text: 'Cyborg · cresta roja', step: 1, body: 0.46, blood: 'yellow', power: 1.33, speed: 1.03, reach: [1.02, 1.13], color: '#22c55e' },
  { id: 'spider', name: 'Spider', text: 'Araña · seis garras', step: 1.15, body: 0.62, blood: 'green', power: 1.4, speed: 1.02, reach: [1.22, 1.32], color: '#f97316' },
  // Los del 29/12/2026: el mismo tamaño y las mismas habilidades que Red Destroyer, Black Ninja, Mutante X y Champ (pedido del usuario); después pidió más grandes a Black Destroyer (10%), Frankenstein (15%) y Thor (10%).
  { id: 'destroyer', name: 'Black Destroyer', text: 'Robot · cuatro ametralladoras', step: 1.2, body: 0.78, blood: 'yellow', power: 1.63, speed: 0.9, reach: [1.38, 1.34], color: '#b91c1c' },
  { id: 'dragon', name: 'Dragón Dorado', text: 'Samurái · fuego de dragón', step: 1, body: 0.44, blood: 'red', power: 0.96, speed: 1.12, reach: [1.09, 1.12], color: '#fbbf24' },
  { id: 'frank', name: 'Frankenstein', text: 'Monstruo · puro remiendo', step: 1.38, body: 0.77, blood: 'green', power: 1.05, speed: 0.9, reach: [1.64, 1.63], color: '#a3b84a' },
  { id: 'thor', name: 'Thor', text: 'Dios · del trueno', step: 1.1, body: 0.58, blood: 'red', power: 1.01, speed: 0.92, reach: [1.21, 1.25], color: '#38bdf8' },
  // Pupo Man (30/12/2026): medía hasta la rodilla de El Duro y el 31/12/2026 el usuario lo pidió el doble de grande; salta más alto y más rápido que nadie. Era por lejos el más fuerte; el 31/12/2026 el usuario lo pidió apenas un poco más fuerte que Black Ninja.
  { id: 'pupo', name: 'Pupo Man', text: 'Osito · chiquito y temible', step: 0.55, body: 0.3, blood: 'red', power: 1.15, speed: 1.2, reach: [0.76, 0.82], color: '#d08a3c' },
];
// Los 19 del 1/1/2027. Cada uno tiene la misma altura y las mismas habilidades de pelea que otro (`like`, pedido del usuario): de ahí
// salen el paso, el cuerpo, la fuerza, la velocidad, el alcance y los golpes. Van después: su sangre, qué es (para los sonidos) y su color.
const NEWER: { id: CharacterId; name: string; text: string; like: CharacterId; blood: Blood; kind: Kind; color: string }[] = [
  { id: 'anubis', name: 'Anubis', text: 'Dios · fuego dorado', like: 'thor', blood: 'black', kind: 'creature', color: '#eab308' },
  { id: 'cazador', name: 'Cazador', text: 'Mercenario · energía azul', like: 'duro', blood: 'red', kind: 'human', color: '#dc2626' },
  { id: 'armor', name: 'Cyber Armor', text: 'Cyborg · misil azul', like: 'cyborg', blood: 'yellow', kind: 'cyborg', color: '#0ea5e9' },
  { id: 'redman', name: 'Cyber RedMan', text: 'Cyborg · misil rojo', like: 'cyborg', blood: 'yellow', kind: 'cyborg', color: '#ef4444' },
  { id: 'reptile', name: 'Cyber Reptile', text: 'Cyborg · misil verde', like: 'cyborg', blood: 'green', kind: 'cyborg', color: '#84cc16' },
  { id: 'darkfight', name: 'Dark Fight', text: 'Doctor · de las sombras', like: 'ninja', blood: 'red', kind: 'human', color: '#4d7c0f' },
  { id: 'diabliator', name: 'Diabliator', text: 'Demonio · mil caras', like: 'destroyer', blood: 'black', kind: 'creature', color: '#f97316' },
  { id: 'piranha', name: 'Evil Piranha', text: 'Piraña · y su cardumen', like: 'shark', blood: 'red', kind: 'creature', color: '#f4511e' },
  { id: 'tiger', name: 'Evil Tiger', text: 'Tigre · ocho piñas', like: 'shark', blood: 'red', kind: 'creature', color: '#fb923c' },
  { id: 'wolf', name: 'Evil Wolf', text: 'Lobo · luna roja', like: 'shark', blood: 'red', kind: 'creature', color: '#b91c1c' },
  { id: 'imhotep', name: 'Imhotep', text: 'Momia · humo negro', like: 'mantis', blood: 'black', kind: 'creature', color: '#d4a72c' },
  { id: 'orco', name: 'King Orco', text: 'Orco · rey del martillazo', like: 'mutante', blood: 'green', kind: 'creature', color: '#7c9a3b' },
  { id: 'lava', name: 'Lava Titan', text: 'Titán · de piedra y lava', like: 'mutante', blood: 'lava', kind: 'creature', color: '#ff6a13' },
  { id: 'leonidas', name: 'Leonidas', text: 'Espartano · patada misil', like: 'ninja', blood: 'red', kind: 'human', color: '#c2410c' },
  { id: 'minotauro', name: 'Minotauro', text: 'Toro · sacude la tierra', like: 'shark', blood: 'red', kind: 'creature', color: '#92400e' },
  { id: 'ronin', name: 'Ronin', text: 'Samurái · cinco dragones', like: 'ninja', blood: 'red', kind: 'human', color: '#e11d48' },
  { id: 'scott', name: 'Scott', text: 'Soldado · lluvia de misiles', like: 'ninja', blood: 'red', kind: 'human', color: '#a98b5d' },
  { id: 'helsing', name: 'Van Helsing', text: 'Cazavampiros · cruz dorada', like: 'ninja', blood: 'red', kind: 'human', color: '#fcd34d' },
  { id: 'xeno', name: 'Xenomorph', text: 'Alien · escupe veneno', like: 'cyborg', blood: 'green', kind: 'creature', color: '#8b5cf6' },
];
const LIKE = Object.fromEntries(NEWER.map(n => [n.id, n.like])) as Partial<Record<CharacterId, CharacterId>>;
// A quién se parece para pelear (los demás, a sí mismos).
export const likeOf = (id: CharacterId): CharacterId => LIKE[id] ?? id;
const HELSING = 1.06; // (Van Helsing, un poco más alto que Black Ninja)
for (const { id, name, text, like, blood, color } of NEWER) {
  const b = CHARACTERS.find(c => c.id === like)!, k = id === 'helsing' ? HELSING : 1, r = (v: number) => Math.round(v * k * 100) / 100;
  CHARACTERS.push({ ...b, id, name, text, blood, color, step: r(b.step), reach: [r(b.reach[0]), r(b.reach[1])] });
}
// Los que el usuario pidió agrandar, comparados con su dibujo original (`step`, `body` y `reach` ya están con ese tamaño).
export const GROW: Partial<Record<CharacterId, number>> = { red: 1.15, cyborg: 1.15, shark: 1.15, spider: 1.15, mutante: 1.2, destroyer: 1.265, frank: 1.38, thor: 1.1, pupo: 0.6, helsing: HELSING };
for (const { id, like } of NEWER) if (GROW[like]) GROW[id] = GROW[like];
export const growOf = (id: CharacterId) => GROW[id] ?? 1;
export const isTiny = (id: CharacterId) => growOf(id) < 0.7, smallOf = (id: CharacterId) => Math.min(1, growOf(id)); // (smallOf: solo achica, no agranda)
// Cómo salta el que salta distinto: `v`, con qué velocidad despega; `g`, cuánto más rápido cae; `hop`, el impulso de los golpes que despegan.
const JUMPS: Partial<Record<CharacterId, { v: number; g: number; hop: number }>> = { pupo: { v: 14.2, g: 2, hop: 1.6 } };
const jumpOf = (id: CharacterId) => JUMPS[likeOf(id)] ?? { v: 0, g: 1, hop: 1 };
// Qué es cada uno, para los sonidos: los robots y los cyborgs son de metal; los humanos y los cyborgs gritan.
export type Kind = 'human' | 'cyborg' | 'robot' | 'creature';
const KINDS: Partial<Record<CharacterId, Kind>> = { red: 'robot', f11: 'robot', cyborg: 'cyborg', ranger: 'cyborg', tony: 'human', champ: 'human', karate: 'human', duro: 'human', ninja: 'human', verde: 'human', mantis: 'creature', inferno: 'creature', dracula: 'creature', shark: 'creature', mutante: 'creature', spider: 'creature', destroyer: 'robot', dragon: 'human', frank: 'creature', thor: 'human', pupo: 'human', ...Object.fromEntries(NEWER.map(n => [n.id, n.kind])) };
export const kindOf = (id: CharacterId): Kind => KINDS[id]!;
export type Move = 'jab' | 'upper' | 'kick' | 'jumpKick' | 'airPunch' | 'airKick' | 'lowJab' | 'lowCross' | 'lowKick' | 'flipKick' | 'slam' | 'dropKick' | Triple | Power;
// El ataque especial de cada uno, con la tecla C (la lógica está en landFightersPowers.ts).
export type Power = 'missiles' | 'barrage' | 'firePunches' | 'stomp' | 'mouthSpikes' | 'electric' | 'bigFire' | 'aura' | 'starPunches' | 'flame' | 'bats' | 'torpedo' | 'acid' | 'grenades' | 'chestSpikes' | 'laser' | 'fireDragon' | 'rocketArms' | 'thunder' | 'blackout'
  | 'goldFire' | 'energyPunches' | 'rocket' | 'shadowCombo' | 'mimic' | 'piranhas' | 'tigerRush' | 'redMoon' | 'blackSmoke' | 'tripleSmash' | 'lavaRain' | 'missileKick' | 'quakeLift' | 'dragonKicks' | 'airstrike' | 'goldCross' | 'spits';
export const POWERS: Record<CharacterId, Power> = { red: 'missiles', f11: 'barrage', tony: 'firePunches', champ: 'stomp', mantis: 'mouthSpikes', karate: 'electric', inferno: 'bigFire', duro: 'aura', ninja: 'starPunches', cyborg: 'flame', dracula: 'bats', verde: 'starPunches', shark: 'torpedo', mutante: 'acid', ranger: 'grenades', spider: 'chestSpikes', destroyer: 'laser', dragon: 'fireDragon', frank: 'rocketArms', thor: 'thunder', pupo: 'blackout',
  anubis: 'goldFire', cazador: 'energyPunches', armor: 'rocket', redman: 'rocket', reptile: 'rocket', darkfight: 'shadowCombo', diabliator: 'mimic', piranha: 'piranhas', tiger: 'tigerRush', wolf: 'redMoon', imhotep: 'blackSmoke', orco: 'tripleSmash', lava: 'lavaRain', leonidas: 'missileKick', minotauro: 'quakeLift', ronin: 'dragonKicks', scott: 'airstrike', helsing: 'goldCross', xeno: 'spits' };
// Los que no pegan: por diez segundos sus golpes sacan el doble.
export const isBuff = (m: Move | null) => m === 'electric' || m === 'aura';
const POWER_SET = new Set<string>(Object.values(POWERS));
export const isPower = (m: Move | null): m is Power => m !== null && POWER_SET.has(m);
export const POWER_WAIT = 15; // cuánto tarda en recargarse, en segundos (lo pidió el usuario)
// El golpe especial de cada uno. flipKick: la segunda patada es con la pierna de adelante del plano y una vuelta entera hacia atrás.
// slam: después del gancho baja el brazo sobre el rival. dropKick: la segunda patada es saltando y con las dos piernas.
export type Special = 'flipKick' | 'slam' | 'dropKick';
const SPECIALS: Partial<Record<CharacterId, Special>> = { tony: 'flipKick', karate: 'flipKick', duro: 'flipKick', ninja: 'flipKick', verde: 'flipKick', red: 'slam', f11: 'slam', champ: 'slam', cyborg: 'slam', shark: 'slam', mutante: 'slam', mantis: 'dropKick', spider: 'dropKick', destroyer: 'slam', dragon: 'flipKick', frank: 'slam', thor: 'slam', pupo: 'flipKick' };
export const specialOf = (id: CharacterId): Special | null => SPECIALS[likeOf(id)] ?? null;
// Los golpes de apretar tres veces seguidas la piña o la patada (pedido del usuario), según el tipo de luchador.
// Humanos chicos: frontKick (una vuelta de 360° hacia adelante en el aire: la pierna estirada pasa por arriba y le cae encima al rival) y rush (corre hasta el rival y tira cinco piñas; la última, un gancho).
// Robots, cyborgs, Mantis y Spider: tripleKick (tres patadas con la pierna de adelante) y launcher (brazos atrás, toma impulso y los sube: el rival sale volando).
// Los demás: diagKick (salta y patea en diagonal para arriba) y smash (salta con los dos brazos arriba y los baja sobre el rival).
export type Triple = 'frontKick' | 'rush' | 'tripleKick' | 'launcher' | 'diagKick' | 'smash';
export type Style = 'small' | 'machine' | 'big';
const SMALL: CharacterId[] = ['tony', 'karate', 'duro', 'ninja', 'verde', 'dragon', 'pupo'];
export const styleOf = (own: CharacterId, id = likeOf(own)): Style => (SMALL.includes(id) ? 'small' : KINDS[id] === 'robot' || KINDS[id] === 'cyborg' || id === 'mantis' || id === 'spider' ? 'machine' : 'big');
const TRIPLES: Record<Style, { punch: Triple; kick: Triple }> = { small: { punch: 'rush', kick: 'frontKick' }, machine: { punch: 'launcher', kick: 'tripleKick' }, big: { punch: 'smash', kick: 'diagKick' } };
export const tripleOf = (id: CharacterId, kind: 'punch' | 'kick'): Triple => TRIPLES[styleOf(id)][kind];
export const isTriple = (m: Move | null): m is Triple => m === 'frontKick' || m === 'rush' || m === 'tripleKick' || m === 'launcher' || m === 'diagKick' || m === 'smash';
// Los que pegan más de una vez en el mismo movimiento: en qué momento va cada golpe y qué le hace al rival.
export interface Beat { at: number; damage: number; push: number; stun: number; y: number; lift?: number }
export const BEATS: Partial<Record<Move, Beat[]>> = {
  rush: [{ at: 0.3, damage: 1.5, push: 0.7, stun: 0.34, y: 1.42 }, { at: 0.43, damage: 1.5, push: 0.7, stun: 0.34, y: 1.38 }, { at: 0.56, damage: 1.5, push: 0.7, stun: 0.34, y: 1.42 }, { at: 0.69, damage: 1.5, push: 0.7, stun: 0.42, y: 1.38 }, { at: 0.92, damage: 4.2, push: 4.4, stun: 0.95, y: 1.45, lift: 4.8 }],
  tripleKick: [{ at: 0.24, damage: 2.6, push: 0.7, stun: 0.5, y: 0.95 }, { at: 0.5, damage: 2.8, push: 0.8, stun: 0.52, y: 1.2 }, { at: 0.8, damage: 4.6, push: 6, stun: 0.95, y: 1.5, lift: 3 }],
};
// En cuál va: el último que ya empezó (-1 si todavía ninguno).
export const beatAt = (m: Move, t: number) => { let n = -1; for (const b of BEATS[m] ?? []) if (t >= b.at) n++; return n; };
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
  // Los de tres veces la misma tecla.
  frontKick: { time: 0.9, hit: 0.45, chain: 0.9 }, rush: { time: 1.42, hit: 0.3, chain: 1.42 }, tripleKick: { time: 1.18, hit: 0.24, chain: 1.18 }, launcher: { time: 1.2, hit: 0.5, chain: 1.2 }, diagKick: { time: 0.86, hit: 0.26, chain: 0.86 }, smash: { time: 1.2, hit: 0.56, chain: 1.2 },
  // Los ataques de la tecla C: primero junta impulso; `hit` es cuando sale el primero.
  missiles: { time: 1.6, hit: 0.56, chain: 1.6 }, barrage: { time: 3.85, hit: 0.5, chain: 3.85 }, firePunches: { time: 1.8, hit: 0.3, chain: 1.8 }, stomp: { time: 1.25, hit: 0.62, chain: 1.25 }, mouthSpikes: { time: 1.5, hit: 0.6, chain: 1.5 },
  electric: { time: 1.1, hit: 0.62, chain: 1.1 }, bigFire: { time: 1.4, hit: 0.76, chain: 1.4 }, aura: { time: 1.1, hit: 0.62, chain: 1.1 }, starPunches: { time: 1.35, hit: 0.24, chain: 1.35 }, flame: { time: 2.45, hit: 0.5, chain: 2.45 },
  bats: { time: 1.55, hit: 0.64, chain: 1.55 }, torpedo: { time: 1.5, hit: 0.42, chain: 1.5 }, acid: { time: 1.5, hit: 0.7, chain: 1.5 }, grenades: { time: 1.4, hit: 0.52, chain: 1.4 }, chestSpikes: { time: 1.5, hit: 0.6, chain: 1.5 },
  laser: { time: 2, hit: 0.62, chain: 2 }, fireDragon: { time: 1.6, hit: 0.66, chain: 1.6 }, rocketArms: { time: 1.95, hit: 0.66, chain: 1.95 }, thunder: { time: 1.7, hit: 0.62, chain: 1.7 }, blackout: { time: 7.8, hit: 0.4, chain: 7.8 },
  // Los de los 19 nuevos (en qué momento pasa cada cosa: landFightersStrikes.ts y VOLLEYS).
  goldFire: { time: 1.5, hit: 0.56, chain: 1.5 }, energyPunches: { time: 1.8, hit: 0.3, chain: 1.8 }, rocket: { time: 1.6, hit: 0.62, chain: 1.6 }, shadowCombo: { time: 2.55, hit: 0.42, chain: 2.55 }, mimic: { time: 1, hit: 0.55, chain: 1 }, piranhas: { time: 1.9, hit: 0.62, chain: 1.9 },
  tigerRush: { time: 2.3, hit: 0.3, chain: 2.3 }, redMoon: { time: 1.6, hit: 0.66, chain: 1.6 }, blackSmoke: { time: 1.6, hit: 0.62, chain: 1.6 }, tripleSmash: { time: 2.35, hit: 0.66, chain: 2.35 }, lavaRain: { time: 1.6, hit: 0.62, chain: 1.6 }, missileKick: { time: 1.5, hit: 0.42, chain: 1.5 },
  quakeLift: { time: 2.55, hit: 1.04, chain: 2.55 }, dragonKicks: { time: 2.05, hit: 0.3, chain: 2.05 }, airstrike: { time: 1.6, hit: 0.5, chain: 1.6 }, goldCross: { time: 1.6, hit: 0.66, chain: 1.6 }, spits: { time: 1.9, hit: 0.6, chain: 1.9 },
};
export const WALK_SPEED = 2, BACK_SPEED = 1.65, JUMP_V = 7.5, GRAVITY = 15.5, CROUCH_T = 0.11, LAND_T = 0.26, ARENA = 6.8;
const AIR_SPEED = 2.6, COMBO_T = 0.55, BUFFER_T = 0.22, AGAIN_T = 0.6, TAPS_T = 0.62, RISE_V = 5.6, UPPER_V = 6.1, LEAP_AT = 0.12, SLAM_AT = 0.31, SLAM_HANG = 0.3; // (LEAP_AT: cuándo despega en el gancho; SLAM_HANG: hasta cuándo queda suspendido cargando el brazo)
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
  frontKick: { damage: 9.8, push: 4.6, stun: 1, y: 1.3, lift: 3.6 }, rush: { damage: 2, push: 2, stun: 0.5, y: 1.4 }, tripleKick: { damage: 3.3, push: 3, stun: 0.6, y: 1.2 }, // (cada golpe, en BEATS)
  launcher: { damage: 9.4, push: 9.5, stun: 1.25, y: 1.2, lift: 6.6 }, diagKick: { damage: 9, push: 6, stun: 1, y: 1.3, lift: 4.6 }, smash: { damage: 9.6, push: 4.6, stun: 1.1, y: 1.1, lift: 3.4 },
  // Los de la tecla C: el daño es de cada proyectil (no depende de la fuerza del personaje); `lift`, solo con el último.
  missiles: { damage: 2.6, push: 1.4, stun: 0.34, y: 1.2, lift: 3.4 }, barrage: { damage: 0.72, push: 0.7, stun: 0.16, y: 1.3 }, firePunches: { damage: 2.7, push: 1.8, stun: 0.42, y: 1.3, lift: 3 }, stomp: { damage: 14, push: 2.4, stun: 1.1, y: 0.4, lift: 6.4 }, mouthSpikes: { damage: 3.3, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 },
  electric: { damage: 0, push: 0, stun: 0, y: 1 }, bigFire: { damage: 15, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, aura: { damage: 0, push: 0, stun: 0, y: 1 }, starPunches: { damage: 2.4, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 }, flame: { damage: 2.1, push: 0.8, stun: 0.3, y: 1.2, lift: 2.6 },
  bats: { damage: 3.3, push: 1, stun: 0.3, y: 1.3, lift: 2.4 }, torpedo: { damage: 12.5, push: 7.5, stun: 1.1, y: 1.1, lift: 3.6 }, acid: { damage: 1.8, push: 0.9, stun: 0.3, y: 1.3, lift: 2.2 }, grenades: { damage: 3.9, push: 1.6, stun: 0.4, y: 1.1, lift: 4 }, chestSpikes: { damage: 3.3, push: 1.1, stun: 0.3, y: 1.3, lift: 2.4 },
  laser: { damage: 2.8, push: 0.5, stun: 0.3, y: 1.3, lift: 2.8 }, fireDragon: { damage: 18, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, rocketArms: { damage: 7.4, push: 3.2, stun: 0.6, y: 1.35, lift: 4 }, thunder: { damage: 3.2, push: 0.2, stun: 0.4, y: 1.4 }, blackout: { damage: 2.3, push: 1.5, stun: 0.42, y: 1.2, lift: 4.4 },
  // (goldFire, blackSmoke y lavaRain: lo que saca cada medio segundo)
  goldFire: { damage: 2.1, push: 0, stun: 0.12, y: 1.2 }, blackSmoke: { damage: 2.2, push: 0, stun: 0.12, y: 1.2 }, lavaRain: { damage: 2.5, push: 0, stun: 0.12, y: 1.2 }, mimic: { damage: 0, push: 0, stun: 0, y: 1 }, energyPunches: { damage: 2.2, push: 1.8, stun: 0.42, y: 1.3, lift: 3 }, rocket: { damage: 12.5, push: 6.5, stun: 1.1, y: 1.2, lift: 4 },
  shadowCombo: { damage: 1.6, push: 0.5, stun: 0.5, y: 1.3, lift: 4 }, piranhas: { damage: 3.2, push: 1, stun: 0.3, y: 1.3, lift: 2.4 }, tigerRush: { damage: 1.9, push: 0.4, stun: 0.36, y: 1.35, lift: 4 }, redMoon: { damage: 15.5, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, tripleSmash: { damage: 5, push: 0.5, stun: 0.78, y: 1.4, lift: 3.6 },
  missileKick: { damage: 18, push: 8, stun: 1.1, y: 1.1, lift: 3.6 }, quakeLift: { damage: 24, push: 5, stun: 1.1, y: 1.35, lift: 5.4 }, dragonKicks: { damage: 2.5, push: 1.2, stun: 0.36, y: 1.2, lift: 3 }, airstrike: { damage: 2.4, push: 0.5, stun: 0.3, y: 1.3, lift: 3.4 }, goldCross: { damage: 18, push: 6.5, stun: 1.1, y: 1.2, lift: 4 }, spits: { damage: 1.4, push: 0.6, stun: 0.26, y: 1.3, lift: 2.4 },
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
  want: { kind: 'punch' | 'kick' | 'jump' | 'power' | 'triPunch' | 'triKick'; t: number } | null; // el último botón, por si se apretó un poco antes
  prev: FighterInput;
  count: { punch: number; kick: number; jump: number };
  hurt: Hurt | null; hurtT: number; stun: number; // qué le pasa, desde cuándo y cuánto dura
  flung: boolean; // salió volando por un golpe especial
  taps: { kind: 'punch' | 'kick'; n: number; t: number }; // cuántas veces seguidas apretó la misma tecla y hace cuánto
  beat: number; // en los que pegan varias veces: cuál fue el último que acertó
  flown: number; // los brazos de Frankenstein que andan volando (1 = el de adelante, 2 = el de atrás)
  hidden: boolean; // Pupo Man, desaparecido durante su ataque especial
  low: number; // cuánto tiene que apuntar para abajo, porque el rival es muy chiquito (0 a 1)
  landed: boolean; // el golpe que está tirando ya pegó
  taken: number; // golpes recibidos
  charge: number; volley: number; buff: number; // la tecla C: cuánto falta para que se recargue, cuántas veces la usó y cuánto le queda del doble de daño
  shock: number; // electrocutado por Thor: cuánto le queda sin poder moverse
  curse: CurseState | null; // el fuego dorado, el humo negro o la lluvia de lava que tiene encima
  mask: CharacterId | null; // Diabliator, mientras está convertido en su rival: quién es de verdad (`id` pasa a ser el del rival)
  grab: number | null; // Minotauro: desde dónde levantó al rival
  dash: number; dashWait: number; tapped: number; // el paso rápido para atrás: cuánto le queda, cuánto falta para otro y hace cuánto tocó la flecha
}
export const newFighter = (id: CharacterId = 'tony'): Fighter => ({
  id, x: 0, y: 0, vx: 0, vy: 0, face: 1, duck: false, guard: false, again: 0, phase: 'ground', phaseT: 0, move: null, moveT: 0, walked: 0, combo: 0, want: null, prev: noFighterInput(), count: { punch: 0, kick: 0, jump: 0 }, hurt: null, hurtT: 0, stun: 0, flung: false, taps: { kind: 'punch', n: 0, t: 9 }, beat: -1, flown: 0, hidden: false, low: 0, landed: false, taken: 0, charge: 0, volley: 0, buff: 0, shock: 0, curse: null, mask: null, grab: null, dash: 0, dashWait: 0, tapped: 9,
});


const light = { pace: 1.22, jump: 1.115, power: 0.94, push: 0.92, tempo: 1.015 };
const medium = { pace: 1, jump: 1, power: 1, push: 1, tempo: 1 };
const heavy = { pace: 0.82, jump: 0.93, power: 1.24, push: 1.38, tempo: 0.9 };
export const buildOf = (body: number) => body <= 0.46 ? light : body >= 0.52 ? heavy : medium;
export const characterOf = (id: CharacterId) => CHARACTERS.find(c => c.id === id)!;
const bodyOf = (id: CharacterId) => characterOf(id).body;
export const isKick = (m: Move) => m === 'kick' || m === 'jumpKick' || m === 'airKick' || m === 'lowKick' || m === 'flipKick' || m === 'dropKick' || m === 'frontKick' || m === 'tripleKick' || m === 'diagKick';
export const isSpecial = (m: Move): m is Special => m === 'flipKick' || m === 'slam' || m === 'dropKick';
export const isLow = (m: Move) => m === 'lowJab' || m === 'lowCross' || m === 'lowKick';

// Los humanos y los de baja estatura se deslizan enteros hacia adelante en cada piña del piso, para llegar más lejos (pedido del
// usuario). SLIDE_V: con qué velocidad salen; SLIDE: cuánto avanzan antes de pegar, en metros.
const SLIDE_V = 5.2; export const SLIDE = 0.5;
// Los humanos y los que miden como ellos caminan más lento y sus pasos suenan más bajo (pedido del usuario, 2/1/2027; antes 0,9 y solo algunos).
export const MAN_WALK = 0.6; // (los pesados, que ya eran lentos, 0,85)
export const manSized = (id: CharacterId) => kindOf(id) === 'human' || growOf(id) < 1.1;
export const slides = (own: CharacterId, id = likeOf(own)) => kindOf(id) === 'human' || growOf(id) === 1;
export const isPunch = (m: Move | null) => m === 'jab' || m === 'upper' || m === 'lowJab' || m === 'lowCross';
function begin(f: Fighter, move: Move) { f.move = move; f.moveT = 0; f.want = null; f.landed = false; f.beat = -1; if (isTriple(move)) { f.taps.n = 0; f.combo = 0; f.again = 0; } if (isPunch(move) && slides(f.id)) f.vx = f.face * SLIDE_V; else if (move === 'upper' || move === 'lowCross') f.vx = f.face * 2.2; f.count[isKick(move) ? 'kick' : 'punch']++; }

// Recibe un golpe: se corta lo que estaba haciendo y sale para atrás. `dir`: para dónde lo empujan.
export function hurtFighter(f: Fighter, kind: Hurt, dir: number, push: number, stun: number, lift = 0) {
  f.move = null; f.want = null; f.combo = 0; f.again = 0; f.taps.n = 0; f.hidden = false; f.guard = kind === 'block'; f.hurt = kind; f.hurtT = 0; f.stun = stun; f.taken++; f.flung = false; f.vx = dir * push; f.dash = 0;
  if (kind === 'ko') f.shock = 0; else f.stun = Math.max(stun, f.shock); // (electrocutado: aunque le peguen, sigue hasta que se le pasa)
  if (kind === 'ko') { f.phase = 'air'; f.phaseT = 0; f.vy = Math.max(f.vy, 2.6); f.y = Math.max(f.y, 0.01); f.duck = false; }
  else if (lift) { f.phase = 'air'; f.phaseT = 0; f.vy = lift; f.y = Math.max(f.y, 0.01); f.duck = false; }
  else if (f.phase === 'crouch' || f.phase === 'land') { f.phase = 'ground'; f.phaseT = 0; }
}

// Cuánto tiene que avanzar para llegar justo al rival en `time` segundos.
function chase(f: Fighter, foe: Pick<Fighter, 'id' | 'x'> | undefined, time: number, most = 4.6): number {
  if (!foe) return f.face * 1.2; const gap = (foe.x - f.x) * f.face, want = isTiny(f.id) ? bodyOf(f.id) + bodyOf(foe.id) + 0.04 : Math.max(1.12, (bodyOf(f.id) + bodyOf(foe.id)) * 1.03);
  return f.face * Math.max(0, Math.min(most, (gap - want) / time));
}
// `foe`: el rival. Sin rival mira siempre a la derecha; con `loose` (el entrenamiento), para donde camina.
export function stepFighter(f: Fighter, real: FighterInput, dt: number, foe?: Pick<Fighter, 'id' | 'x' | 'y'> & { hurt?: Hurt | null; hidden?: boolean; move?: Move | null }, loose = false) {
  for (const k of ['punch', 'kick', 'jump'] as const) if (real[k] && !f.prev[k]) f.want = { kind: k, t: k !== 'jump' && f.move ? AGAIN_T : BUFFER_T };
  // La tercera vez seguida que aprieta la misma tecla (parado, no agachado) sale el golpe triple: espera a que termine el que está haciendo.
  f.taps.t += dt; for (const k of ['punch', 'kick'] as const) if (real[k] && !f.prev[k]) {
    f.taps = { kind: k, n: !real.down && f.taps.kind === k && f.taps.t < TAPS_T ? f.taps.n + 1 : 1, t: 0 }; if (f.phase === 'air' && !f.move) f.taps.n = 0;
    if (f.taps.n >= 3 && !isTriple(f.move) && !isPower(f.move)) f.want = { kind: k === 'punch' ? 'triPunch' : 'triKick', t: 1.6 };
  }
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
  const leap = jumpOf(f.id), { hop } = leap, special = specialOf(f.id), pace = fighter.speed * build.pace, moveDt = dt * (isPower(f.move) ? 1 : build.tempo);
  f.phaseT += dt; f.combo = Math.max(0, f.combo - dt); f.again = Math.max(0, f.again - dt);

  if (f.move) {
    f.moveT += moveDt; const m = MOVES[f.move];
    if (f.moveT >= m.time) f.move = null;
  }
  if (f.hidden && f.move !== 'blackout' && f.move !== 'shadowCombo') f.hidden = false; if (f.grab !== null && f.move !== 'quakeLift') f.grab = null;
  f.low = foe && isTiny(foe.id) && !isTiny(f.id) && !foe.hidden ? Math.max(0, Math.min(1, (1.15 - foe.y - f.y * 0.5) / 0.7)) * (1 - growOf(foe.id)) / 0.7 : 0; // (cuanto más chico, más para abajo)
  // Mira al rival; si lo pasa por arriba se da vuelta. En medio de un golpe termina el golpe primero.
  const gap = foe ? foe.x - f.x : 1;
  if (loose) { if (!f.move && !hurt && dir) f.face = dir > 0 ? 1 : -1; } else if (!foe?.hidden && foe?.move !== 'shadowCombo' && !f.move && !hurt && Math.abs(gap) > 0.04) f.face = gap > 0 ? 1 : -1;
  const grounded = f.phase === 'ground' || f.phase === 'land';
  f.duck = f.move ? isLow(f.move) : grounded && down;
  f.guard = f.hurt === 'block' || (!hurt && !f.move && grounded && real.block && f.dash <= 0); // (con la guardia alta no camina; puede agacharse)
  const third = f.want?.kind === 'triPunch' ? 'punch' : f.want?.kind === 'triKick' ? 'kick' : null;
  // (si el segundo golpe recién arrancaba y no despegó, el triple lo reemplaza; y el martillazo ya apoyado no lo hace esperar)
  const swap = !!third && grounded && ((f.move === 'upper' || f.move === 'jumpKick' || f.move === 'flipKick' || f.move === 'dropKick') || (f.move === 'slam' && f.moveT > 0.6));
  const free = !hurt && f.dash <= 0 && (!f.move || swap || f.moveT >= MOVES[f.move].chain);
  if (f.want && free) {
    const { kind } = f.want;
    if (grounded) {
      const low = input.down;
      if (third) { begin(f, tripleOf(f.id, third)); f.phase = 'ground'; }
      else if (kind === 'power') { begin(f, POWERS[f.id]); f.volley++; f.charge = POWER_WAIT; f.combo = 0; f.again = 0; f.phase = 'ground'; f.dash = 0; }
      else if (kind === 'punch') { const second = f.combo > 0; begin(f, low ? (second ? 'lowCross' : 'lowJab') : second ? 'upper' : 'jab'); f.combo = second ? 0 : COMBO_T; f.phase = 'ground'; }
      else if (kind === 'kick') {
        const second = !low && f.again > 0; begin(f, low ? 'lowKick' : second ? (special === 'flipKick' || special === 'dropKick' ? special : 'jumpKick') : 'kick'); f.combo = 0; f.again = second || low ? 0 : 1; f.phase = 'ground';
        if (second && f.move !== 'jumpKick') f.vx = chase(f, foe, MOVES[f.move!].hit / build.tempo);
        else if (second) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = RISE_V * hop; f.vx = f.face * 1.5; }
      }
      else if (kind === 'jump') { f.move = null; f.want = null; f.phase = 'crouch'; f.phaseT = 0; f.count.jump++; }
      if (f.move || f.phase === 'crouch') f.guard = false;
      f.duck = f.move ? isLow(f.move) : f.phase !== 'crouch' && input.down;
    } else if (f.phase === 'air' && (kind === 'punch' || kind === 'kick') && !f.move) begin(f, kind === 'punch' ? 'airPunch' : 'airKick');
  }
  if (f.want && (f.want.t -= dt) <= 0) f.want = null;

  // El gancho despega cuando sube el puño.
  if (f.move === 'upper' && f.phase !== 'air' && f.moveT >= LEAP_AT && f.moveT - moveDt < LEAP_AT) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = UPPER_V * build.jump * hop; f.vx = f.face * (slides(f.id) ? 2.4 : 1.3); }
  // Los especiales: la vuelta y la patada con las dos piernas también juntan impulso antes de despegar.
  for (const [move, at, v] of [['flipKick', 0.07, 6.2], ['dropKick', 0.06, 4.9]] as const) if (f.move === move && f.phase !== 'air' && f.moveT >= at && f.moveT - moveDt < at) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = v * hop; }
  if ((f.move === 'flipKick' || f.move === 'dropKick') && f.moveT >= MOVES[f.move].hit + 0.06 && f.moveT - moveDt < MOVES[f.move].hit + 0.06) f.vx = -f.face * 1.1; // (cae un poco más atrás)
  // Los pesados, arriba del gancho, bajan el brazo.
  if (special === 'slam' && f.move === 'upper' && f.moveT >= SLAM_AT && !third) { begin(f, 'slam'); f.vy = Math.min(f.vy, 1.2); }
  if (f.move === 'slam' && !f.landed && f.moveT < MOVES.slam.hit - 0.03) f.vx = chase(f, foe, (MOVES.slam.hit - f.moveT) / build.tempo); // (mientras carga el brazo sigue al rival, para caerle justo)
  // Los de tres veces la misma tecla: cada uno sigue al rival para que le entren todos los golpes.
  if (isTriple(f.move)) {
    const mv = f.move, t = f.moveT, up = (at: number) => f.phase !== 'air' && t >= at && t - moveDt < at, jump = (v: number) => { f.phase = 'air'; f.phaseT = 0; f.y = Math.max(f.y, 0.01); f.vy = v * hop; }, near = (at: number, most?: number) => { f.vx = foe ? chase(f, foe, Math.max(0.05, (at - t) / build.tempo), most) : f.face * Math.min(3, most ?? 1.2); };
    if (mv === 'rush') { if (t < 0.28) near(0.28, 13); else if (t < 0.9) { if (foe) near(t + 0.08, 5); else f.vx = f.face * 0.8; } else f.vx *= 1 - 4 * dt; if (up(0.86)) jump(3.6); }
    else if (mv === 'frontKick') { if (up(0.08)) jump(GRAVITY * leap.g * 0.31 / hop); if (t < 0.44) near(0.45, 6); else if (f.landed) f.vx = -f.face * 0.6; else f.vx *= 1 - 3 * dt; }
    else if (mv === 'tripleKick') { if (t < 0.78) near((BEATS.tripleKick!.find(b => b.at > t) ?? { at: 0.8 }).at, 3.4); else f.vx = 0; }
    else if (mv === 'launcher') f.vx = t < 0.28 ? -f.face * 0.5 : t < 0.5 ? (near(0.5), f.vx) : 0;
    else if (mv === 'diagKick') { if (up(0.1)) jump(5); if (t < 0.26) near(0.26, 5); else if (f.landed) f.vx = -f.face * 0.8; }
    else if (mv === 'smash') { if (up(0.12)) jump(5.1); if (t < 0.12) f.vx = 0; else if (t < 0.54) near(0.56); else f.vx = 0; }
  }
  // Los especiales que saltan o persiguen al rival (en qué momento va cada cosa: landFightersStrikes.ts).
  if (f.move === 'tigerRush' || f.move === 'tripleSmash' || f.move === 'shadowCombo' || f.move === 'quakeLift') {
    const mv = f.move, t = f.moveT, jump = (at: number, v: number) => { if (f.phase !== 'air' && t >= at && t - moveDt < at) { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vy = v; } };
    if (mv === 'tigerRush') jump(TIGER.leap, GRAVITY * (TIGER.land - TIGER.leap) / 2); else if (mv === 'tripleSmash') jump(0.2, 5.1); else if (mv === 'quakeLift') jump(PULL.leap, PULL.v);
    const next = nextHit(mv, t), wait = mv === 'tigerRush' ? TIGER.leap : mv === 'tripleSmash' ? 0.2 : SHADOW.back; f.vx = next === null || t < wait ? 0 : foe ? chase(f, foe, Math.max(0.05, next - t), mv === 'shadowCombo' ? 4 : 13) : f.face * (f.phase === 'air' ? 2.4 : 0.6);
  }
  // El tiburón se tira de cabeza: sale disparado casi al ras y no cae hasta que termina el envión.
  const dive = (f.move === 'torpedo' || f.move === 'missileKick') && !f.landed && f.moveT >= 0.42 && f.moveT < 1.02; // (Leonidas, igual pero con la pierna adelante y más arriba)
  if (dive && f.phase !== 'air') { f.phase = 'air'; f.phaseT = 0; f.y = 0.01; f.vx = f.face * (f.move === 'missileKick' ? KICK.speed : 9); }
  // Los pies: en el piso acelera y frena rápido; pegando no camina; en el aire conserva el envión.
  const lunge = isTriple(f.move) || f.move === 'flipKick' || f.move === 'dropKick' || (f.move === 'slam' && f.phase === 'air' && !f.landed) || f.move === 'tigerRush' || f.move === 'tripleSmash' || f.move === 'shadowCombo' || f.move === 'quakeLift' || (f.move === 'torpedo' || f.move === 'missileKick') && f.phase === 'air';
  const walkPace = pace * (manSized(f.id) ? build === heavy ? 0.85 : MAN_WALK : 1);
  const goal = f.dash > 0 ? -f.face * DASH_V * Math.sqrt(build.pace) : lunge ? f.vx : f.phase === 'air' ? dir * AIR_SPEED * pace : f.phase === 'ground' && !f.move && !f.duck && !f.guard ? dir * (dir === f.face ? WALK_SPEED : BACK_SPEED) * walkPace : f.phase === 'crouch' ? f.vx : 0;
  const rate = f.dash > 0 ? 60 : hurt ? (f.phase === 'air' ? 1 : 9) : f.phase === 'air' ? 5 * pace : 14 * pace;
  f.vx += Math.max(-rate * dt, Math.min(rate * dt, goal - f.vx));
  const x0 = f.x; f.x = Math.max(-ARENA, Math.min(ARENA, f.x + f.vx * dt));
  // El rival ocupa su lugar: no se lo atraviesa caminando, y si se cae encima lo corre para el costado más cercano.
  if (foe && !f.hidden && !foe.hidden && Math.abs(f.y - foe.y) < 0.6 * smallOf(foe.id) ** 0.5 && f.hurt !== 'ko' && foe.hurt !== 'ko') {
    const room = bodyOf(f.id) + bodyOf(foe.id), side = f.x === foe.x ? -f.face : Math.sign(f.x - foe.x), over = room - Math.abs(f.x - foe.x);
    if (over > 0) { f.x = Math.max(-ARENA, Math.min(ARENA, f.x + side * Math.min(over, 5 * dt))); if (f.vx * side < 0 && !(f.phase === 'air' && f.vy > 0)) f.vx = 0; } // (subiendo conserva el envión, así lo pasa por arriba)
  }
  if (Math.abs(f.x) >= ARENA) f.vx = 0;
  if (f.phase === 'ground' && !hurt) f.walked += (f.x - x0) * f.face / CHARACTERS.find(c => c.id === f.id)!.step;

  if (f.phase === 'crouch' && f.phaseT >= CROUCH_T) { f.phase = 'air'; f.phaseT = 0; f.vy = leap.v || JUMP_V * build.jump; if (dir) f.vx = dir * AIR_SPEED * pace; }
  else if (f.phase === 'air') {
    if (dive) { f.vy = ((f.move === 'missileKick' ? KICK.y : 0.1) - f.y) * 9; f.y += f.vy * dt; }
    else { const g = GRAVITY * leap.g * (f.move === 'slam' && f.moveT < SLAM_HANG ? 0.45 : third && f.moveT > 0.3 ? 1.7 : 1); // (con el triple esperando, cae más rápido)
      f.y += f.vy * dt - g * dt * dt / 2; f.vy -= g * dt; }
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.phase = 'land'; f.phaseT = 0; if (f.move !== 'slam' && f.move !== 'smash' && f.move !== 'rush' && f.move !== 'tigerRush' && f.move !== 'tripleSmash' && f.move !== 'quakeLift') f.move = null; } // (el que baja el brazo lo termina apoyado)
  } else if (f.phase === 'land' && f.phaseT >= LAND_T) { f.phase = 'ground'; f.phaseT = 0; }
}
