// Land of Machines: las 16 máquinas. Cada una tiene dos imágenes (la 1 con el cañón derecho y la 2 con el cañón
// levantado, que se usa al disparar) y los puntos de donde salen sus ataques, medidos sobre las imágenes.
// Las imágenes están recortadas y alineadas: en las dos versiones las patas/ruedas miden lo mismo (400 px) y el
// apoyo en el piso es el mismo punto (footX, abajo de todo). Todas las coordenadas de acá son en píxeles de la
// imagen; el juego las pasa al mundo con `scale` y relativas a ese apoyo.
import laserbot1 from './assets/land-machines/laserbot-1.webp';
import laserbot2 from './assets/land-machines/laserbot-2.webp';
import mechatiger1 from './assets/land-machines/mechatiger-1.webp';
import mechatiger2 from './assets/land-machines/mechatiger-2.webp';
import tank1 from './assets/land-machines/tank-1.webp';
import tank2 from './assets/land-machines/tank-2.webp';
import mechaspider1 from './assets/land-machines/mechaspider-1.webp';
import mechaspider2 from './assets/land-machines/mechaspider-2.webp';
import yellowbot1 from './assets/land-machines/yellowbot-1.webp';
import yellowbot2 from './assets/land-machines/yellowbot-2.webp';
import explorer1 from './assets/land-machines/explorer-1.webp';
import explorer2 from './assets/land-machines/explorer-2.webp';
import redbot1 from './assets/land-machines/redbot-1.webp';
import redbot2 from './assets/land-machines/redbot-2.webp';
import killership1 from './assets/land-machines/killership-1.webp';
import killership2 from './assets/land-machines/killership-2.webp';
import redtank1 from './assets/land-machines/redtank-1.webp';
import redtank2 from './assets/land-machines/redtank-2.webp';
import tbot1 from './assets/land-machines/tbot-1.webp';
import tbot2 from './assets/land-machines/tbot-2.webp';
import mecharino1 from './assets/land-machines/mecharino-1.webp';
import mecharino2 from './assets/land-machines/mecharino-2.webp';
import armored1 from './assets/land-machines/armored-1.webp';
import armored2 from './assets/land-machines/armored-2.webp';
import mechawing1 from './assets/land-machines/mechawing-1.webp';
import mechawing2 from './assets/land-machines/mechawing-2.webp';
import bluetank1 from './assets/land-machines/bluetank-1.webp';
import bluetank2 from './assets/land-machines/bluetank-2.webp';
import mechascorpion1 from './assets/land-machines/mechascorpion-1.webp';
import mechascorpion2 from './assets/land-machines/mechascorpion-2.webp';
import mechagorilla1 from './assets/land-machines/mechagorilla-1.webp';
import mechagorilla2 from './assets/land-machines/mechagorilla-2.webp';

export type MachineId = 'laserbot' | 'mechatiger' | 'tank' | 'mechaspider' | 'yellowbot' | 'explorer' | 'redbot' | 'killership'
  | 'redtank' | 'tbot' | 'mecharino' | 'armored' | 'mechawing' | 'bluetank' | 'mechascorpion' | 'mechagorilla';
export type P = [number, number];
// Cómo se mueve: con propulsores en las patas (o en el medio) y atrás, flotando (la nave) o con ruedas y saltos cortos.
export type Mobility = 'legs' | 'mid' | 'hover' | 'wheels';
// El aura de los propulsores y de los efectos de cada máquina.
export type Aura = 'fire' | 'yellow' | 'cyan' | 'skyblue' | 'green' | 'violet' | 'none';

// Las armas (4 por máquina). Todas se apuntan con la mira: las de trayectoria con gravedad (misiles, granadas,
// disparos de espalda, bolas que rebotan) salen con su velocidad en el ángulo de la mira; las rectas (rayos, ráfagas,
// perforador, bola de fuego) van derecho; las que persiguen (homing, cohetes) buscan al rival más cercano; el
// bombardeo cae del cielo donde termina la mira; las bombas de la nave caen derecho hacia abajo; el golpe sísmico
// sacude alrededor de la máquina.
export type MissileStyle = 'small' | 'red' | 'metal' | 'fire' | 'cyan-aura' | 'red-aura' | 'cyan-violet' | 'gold' | 'green-volt' | 'green-aura' | 'violet' | 'heavy';
export type MissileFx = 'none' | 'fire' | 'napalm' | 'volt-yellow' | 'volt-green' | 'shock-green' | 'shock-violet' | 'cluster';
export type WeaponKind = 'missile' | 'back' | 'grenade' | 'homing' | 'mini' | 'fireball' | 'bouncer' | 'beam' | 'drill' | 'spread' | 'airstrike' | 'drop' | 'quake';
export interface Weapon {
  name: string; text: string; kind: WeaponKind; from: 'muzzle' | 'sec' | 'body';
  n: number; dmg: number; radius: number; blocks: number; speed: number; color: string; glow: string;
  style?: MissileStyle; fx?: MissileFx; interval?: number; step?: number; recoil?: number; fuse?: number; spread?: number;
  pierce?: number; dur?: number; volt?: boolean; ignite?: boolean; aimed?: boolean; size?: number;
}
// Cómo se apunta cada tipo (para la línea de la mira y la máquina que juega sola).
export const BALLISTIC: WeaponKind[] = ['missile', 'back', 'grenade', 'bouncer'];
export const STRAIGHT: WeaponKind[] = ['beam', 'drill', 'spread', 'fireball'];
export const weaponTotal = (w: Weapon) => (w.kind === 'beam' ? w.dmg * (w.dur ?? 0.95) : w.dmg * w.n);

export interface MachineDef {
  id: MachineId; num: number; name: string; color: string; aura: Aura; mobility: Mobility;
  img: [string, string];
  size: [[number, number, number], [number, number, number]]; // [ancho, alto, footX] de cada imagen
  scale: number; // píxeles de imagen → mundo (todas quedan de un tamaño parecido)
  body: [number, number, number]; // caja del cuerpo en la imagen 1: x desde, x hasta, arriba (abajo es el piso)
  muzzle: [P, P]; // boca del cañón en cada imagen
  cannon: [number, number]; // ángulo del cañón en cada imagen (grados hacia arriba)
  sec: [P, P]; // de dónde sale el ataque secundario en cada imagen
  thrusters: P[]; // propulsores de abajo (patas, medio o la nave), en la imagen 1
  back: P | null; // propulsor de atrás, en la imagen 1
  speed: number; // velocidad al moverse (mundo por segundo)
  armor: number; // multiplica el daño que recibe (1 = normal)
  weapons: [Weapon, Weapon, Weapon, Weapon];
  launcher?: boolean; // le falta de dónde sale el secundario: se le agrega un lanzagranadas arriba
}

// Distancias de los misiles (velocidad de salida, con la gravedad del juego): mucha, normal y corta.
const FAR = 1000, MID = 880, SHORT = 720;

export const MACHINES: Record<MachineId, MachineDef> = {
  laserbot: {
    id: 'laserbot', num: 1, name: 'LaserBot', color: '#f5b52a', aura: 'fire', mobility: 'legs', img: [laserbot1, laserbot2],
    size: [[568, 358, 206], [586, 432, 205]], scale: 0.1595, body: [10, 410, 20],
    muzzle: [[570, 95], [580, 40]], cannon: [0, 28], sec: [[120, 14], [150, 75]],
    thrusters: [[115, 350], [340, 352]], back: [8, 130], speed: 165, armor: 1,
    weapons: [
      { name: 'Tres misiles', text: '3 misiles chicos en fila', kind: 'missile', from: 'muzzle', n: 3, dmg: 6, radius: 34, blocks: 1.1, speed: MID, style: 'small', fx: 'none', interval: 0.12, step: 0.035, recoil: 90, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Disparos de espalda', text: '6 disparos en arco desde la espalda', kind: 'back', from: 'sec', n: 6, dmg: 3.2, radius: 24, blocks: 0.55, speed: 720, color: '#9be7ff', glow: '#22d3ee' },
      { name: 'Misil perforador', text: 'Atraviesa 4 bloques y explota', kind: 'drill', from: 'muzzle', n: 1, dmg: 16, radius: 42, blocks: 1.6, speed: 780, pierce: 4, color: '#bfe9ff', glow: '#f5b52a', size: 6, recoil: 100 },
      { name: 'Ráfaga láser', text: '5 rayos láser en abanico', kind: 'spread', from: 'muzzle', n: 5, dmg: 3.6, radius: 18, blocks: 0.6, speed: 1100, spread: 10, interval: 0.05, color: '#fff3b0', glow: '#f5b52a', recoil: 70 },
    ],
  },
  mechatiger: {
    id: 'mechatiger', num: 2, name: 'MechaTiger', color: '#ef4444', aura: 'fire', mobility: 'legs', img: [mechatiger1, mechatiger2],
    size: [[432, 263, 203], [444, 315, 218]], scale: 0.1985, body: [10, 420, 40],
    muzzle: [[428, 15], [436, 8]], cannon: [0, 23], sec: [[408, 128], [422, 172]],
    thrusters: [[80, 245], [340, 245]], back: [8, 130], speed: 185, armor: 1,
    weapons: [
      { name: 'Misil rojo', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 16.5, radius: 46, blocks: 1.8, speed: FAR, style: 'red', fx: 'none', interval: 0, step: 0, recoil: 120, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Bola de fuego', text: 'Bola de fuego derecha y muy fuerte', kind: 'fireball', from: 'sec', n: 1, dmg: 20, radius: 52, blocks: 2.6, speed: 640, color: '#ffb347', glow: '#ff4d00', size: 16 },
      { name: 'Misiles gemelos', text: '2 misiles rojos seguidos', kind: 'missile', from: 'muzzle', n: 2, dmg: 8.5, radius: 38, blocks: 1.3, speed: FAR, style: 'red', interval: 0.16, step: 0.025, color: '#ff8a8a', glow: '#ef4444', recoil: 110 },
      { name: 'Llamarada', text: 'Abanico de fuego de cerca', kind: 'spread', from: 'sec', n: 7, dmg: 2.4, radius: 24, blocks: 0.7, speed: 560, spread: 14, interval: 0.04, fx: 'fire', ignite: true, color: '#ffb347', glow: '#ef4444', recoil: 60 },
    ],
  },
  tank: {
    id: 'tank', num: 3, name: 'Tank', color: '#84a24b', aura: 'none', mobility: 'wheels', img: [tank1, tank2],
    size: [[475, 242, 208], [451, 292, 206]], scale: 0.1945, body: [10, 430, 60],
    muzzle: [[472, 45], [445, 8]], cannon: [0, 32], sec: [[212, 28], [175, 75]],
    thrusters: [], back: null, speed: 150, armor: 0.85,
    weapons: [
      { name: 'Misil de metal', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 14, radius: 42, blocks: 1.9, speed: FAR, style: 'metal', fx: 'none', interval: 0, step: 0, recoil: 110, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Seis granadas', text: '6 granadas: explotan a los 5 s', kind: 'grenade', from: 'sec', n: 6, dmg: 6, radius: 44, blocks: 1.3, speed: 560, color: '#4b5d2a', glow: '#ff3b30', fuse: 5 },
      { name: 'Cohetera', text: '6 cohetes que buscan al rival', kind: 'mini', from: 'sec', n: 6, dmg: 3, radius: 26, blocks: 0.8, speed: 460, color: '#d9f99d', glow: '#84a24b' },
      { name: 'Granada pesada', text: '1 granada enorme: explota a los 3 s', kind: 'grenade', from: 'sec', n: 1, dmg: 20, radius: 72, blocks: 3, speed: 560, fuse: 3, color: '#3f5a1f', glow: '#a3e635', size: 9 },
    ],
  },
  mechaspider: {
    id: 'mechaspider', num: 4, name: 'MechaSpider', color: '#9ca3af', aura: 'fire', mobility: 'mid', img: [mechaspider1, mechaspider2],
    size: [[426, 266, 200], [401, 285, 200]], scale: 0.237, body: [20, 410, 40],
    muzzle: [[428, 45], [383, 12]], cannon: [0, 34], sec: [[228, 40], [195, 65]],
    thrusters: [[200, 232]], back: [75, 55], speed: 195, armor: 1,
    weapons: [
      { name: 'Misil de fuego', text: 'Corto alcance, gran explosión', kind: 'missile', from: 'muzzle', n: 1, dmg: 20, radius: 64, blocks: 2.4, speed: 770, style: 'fire', fx: 'fire', interval: 0, step: 0, recoil: 110, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Bola saltarina', text: 'Bola roja que salta hasta el rival', kind: 'bouncer', from: 'sec', n: 1, dmg: 15, radius: 46, blocks: 1.4, speed: 520, color: '#ff2d2d', glow: '#ff0000', size: 11 },
      { name: 'Tres saltarinas', text: '3 bolas rojas que saltan', kind: 'bouncer', from: 'sec', n: 3, dmg: 6, radius: 34, blocks: 1, speed: 520, color: '#ffb4b4', glow: '#9ca3af', size: 8 },
      { name: 'Lluvia de fuego', text: '5 bombas de fuego caen del cielo', kind: 'airstrike', from: 'sec', n: 5, dmg: 3.6, radius: 36, blocks: 1.2, speed: 820, fx: 'fire', color: '#ff9f6b', glow: '#ff4d00' },
    ],
  },
  yellowbot: {
    id: 'yellowbot', num: 5, name: 'YellowBot', color: '#facc15', aura: 'yellow', mobility: 'legs', img: [yellowbot1, yellowbot2],
    size: [[564, 398, 211], [476, 397, 202]], scale: 0.147, body: [10, 420, 15],
    muzzle: [[562, 130], [468, 40]], cannon: [0, 36], sec: [[95, 18], [120, 45]],
    thrusters: [[110, 395], [335, 395]], back: [6, 120], speed: 165, armor: 0.95,
    weapons: [
      { name: 'Cinco misiles', text: '5 misiles chicos en fila', kind: 'missile', from: 'muzzle', n: 5, dmg: 3.5, radius: 30, blocks: 0.9, speed: MID, style: 'small', fx: 'none', interval: 0.1, step: 0.03, recoil: 80, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Bolas de energía', text: '5 bolas que persiguen', kind: 'homing', from: 'sec', n: 5, dmg: 3.6, radius: 28, blocks: 0.8, speed: 380, color: '#fff27a', glow: '#facc15', size: 6 },
      { name: 'Ametralladora', text: '10 balas seguidas', kind: 'spread', from: 'muzzle', n: 10, dmg: 1.7, radius: 14, blocks: 0.45, speed: 1150, spread: 5, interval: 0.05, color: '#fef08a', glow: '#facc15', recoil: 50 },
      { name: 'Esfera gigante', text: '1 esfera grande que persigue', kind: 'homing', from: 'sec', n: 1, dmg: 16, radius: 58, blocks: 2.2, speed: 380, color: '#fffbd1', glow: '#facc15', size: 14 },
    ],
  },
  explorer: {
    id: 'explorer', num: 6, name: 'Explorer', color: '#94a3b8', aura: 'none', mobility: 'wheels', img: [explorer1, explorer2],
    size: [[450, 257, 203], [405, 249, 202]], scale: 0.1935, body: [10, 415, 60],
    muzzle: [[452, 85], [403, 10]], cannon: [0, 28], sec: [[52, 14], [47, 14]],
    thrusters: [], back: null, speed: 165, armor: 0.95,
    weapons: [
      { name: 'Misil de metal', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 15.5, radius: 44, blocks: 1.8, speed: FAR, style: 'metal', fx: 'none', interval: 0, step: 0, recoil: 105, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Rayo de antena', text: 'Rayo celeste desde la antena', kind: 'beam', from: 'sec', n: 1, dmg: 31, radius: 0, blocks: 2.4, speed: 0, color: '#c7f9ff', glow: '#38bdf8', dur: 0.95 },
      { name: 'Alto voltaje', text: 'Rayo largo que atraviesa bloques', kind: 'beam', from: 'sec', n: 1, dmg: 12, radius: 0, blocks: 3, speed: 0, dur: 1.5, pierce: 99, volt: true, color: '#e0f2fe', glow: '#0ea5e9' },
      { name: 'Bombardeo satelital', text: '4 bombas caen donde apuntás', kind: 'airstrike', from: 'sec', n: 4, dmg: 4.5, radius: 42, blocks: 1.4, speed: 820, color: '#e2e8f0', glow: '#38bdf8' },
    ],
  },
  redbot: {
    id: 'redbot', num: 7, name: 'RedBot', color: '#dc2626', aura: 'fire', mobility: 'legs', img: [redbot1, redbot2],
    size: [[602, 409, 236], [553, 383, 224]], scale: 0.149, body: [10, 440, 10],
    muzzle: [[602, 105], [552, 25]], cannon: [0, 21], sec: [[235, 8], [180, 8]],
    thrusters: [[105, 405], [365, 400]], back: [55, 40], speed: 165, armor: 0.95,
    weapons: [
      { name: 'Misil rojo', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 14, radius: 44, blocks: 1.8, speed: FAR, style: 'red', fx: 'none', interval: 0, step: 0, recoil: 115, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Disparos de espalda', text: '6 disparos en arco desde la espalda', kind: 'back', from: 'sec', n: 6, dmg: 3.2, radius: 24, blocks: 0.55, speed: 720, color: '#ffd166', glow: '#ff7b00' },
      { name: 'Lanzacohetes', text: '4 cohetes que buscan al rival', kind: 'mini', from: 'sec', n: 4, dmg: 4.2, radius: 30, blocks: 1, speed: 480, color: '#fecaca', glow: '#dc2626' },
      { name: 'Misil incendiario', text: 'Explota y deja todo en llamas', kind: 'missile', from: 'muzzle', n: 1, dmg: 12, radius: 48, blocks: 1.6, speed: FAR, style: 'fire', fx: 'napalm', color: '#ff9b9b', glow: '#dc2626', recoil: 115 },
    ],
  },
  killership: {
    id: 'killership', num: 8, name: 'KillerShip', color: '#65a30d', aura: 'cyan', mobility: 'hover', img: [killership1, killership2],
    size: [[712, 351, 288], [594, 379, 262]], scale: 0.1405, body: [10, 590, 40],
    muzzle: [[710, 100], [592, 18]], cannon: [0, 29], sec: [[382, 32], [326, 85]],
    thrusters: [[150, 322], [302, 332], [455, 322]], back: [12, 205], speed: 200, armor: 1,
    weapons: [
      { name: 'Misil celeste', text: '1 misil con aura celeste', kind: 'missile', from: 'muzzle', n: 1, dmg: 16.5, radius: 48, blocks: 1.8, speed: MID, style: 'cyan-aura', fx: 'none', interval: 0, step: 0, recoil: 100, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Bola de fuego', text: 'Va derecho al rival y lo prende fuego', kind: 'fireball', from: 'sec', n: 1, dmg: 13, radius: 46, blocks: 2.6, speed: 640, color: '#ffcf70', glow: '#ff5a00', ignite: true, aimed: true, size: 16 },
      { name: 'Bombas de la nave', text: 'Suelta 6 bombas hacia abajo', kind: 'drop', from: 'body', n: 6, dmg: 3.2, radius: 36, blocks: 1.2, speed: 0, interval: 0.18, color: '#d9f99d', glow: '#65a30d', size: 6 },
      { name: 'Cañón de plasma', text: 'Rayo celeste desde el cañón', kind: 'beam', from: 'muzzle', n: 1, dmg: 18, radius: 0, blocks: 2.2, speed: 0, dur: 1, color: '#cffafe', glow: '#22d3ee' },
    ],
  },
  redtank: {
    id: 'redtank', num: 9, name: 'RedTank', color: '#e11d2e', aura: 'none', mobility: 'wheels', img: [redtank1, redtank2],
    size: [[517, 250, 213], [459, 297, 209]], scale: 0.182, body: [10, 435, 30],
    muzzle: [[516, 100], [447, 8]], cannon: [0, 37], sec: [[305, 40], [240, 40]],
    thrusters: [], back: null, speed: 145, armor: 0.85,
    weapons: [
      { name: 'Misil de aura roja', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 15, radius: 46, blocks: 2, speed: FAR, style: 'red-aura', fx: 'none', interval: 0, step: 0, recoil: 120, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Granadas lejanas', text: '6 granadas lejos: explotan a los 10 s', kind: 'grenade', from: 'sec', n: 6, dmg: 6.5, radius: 48, blocks: 1.3, speed: 700, color: '#9f1d1d', glow: '#ffb000', fuse: 10 },
      { name: 'Seis cohetes', text: '6 cohetes rojos en fila', kind: 'missile', from: 'sec', n: 6, dmg: 3, radius: 30, blocks: 1, speed: MID, style: 'red-aura', interval: 0.1, step: 0.03, color: '#fecaca', glow: '#e11d2e', recoil: 70 },
      { name: 'Obús pesado', text: 'Corto alcance, explosión enorme', kind: 'missile', from: 'muzzle', n: 1, dmg: 20, radius: 82, blocks: 3.2, speed: SHORT, style: 'heavy', color: '#fdba74', glow: '#e11d2e', recoil: 150 },
    ],
  },
  tbot: {
    id: 'tbot', num: 10, name: 'T-Bot', color: '#8b5cf6', aura: 'skyblue', mobility: 'legs', img: [tbot1, tbot2],
    size: [[565, 339, 200], [574, 435, 200]], scale: 0.1815, body: [10, 410, 20],
    muzzle: [[566, 110], [572, 8]], cannon: [0, 28], sec: [[290, 40], [235, 50]],
    thrusters: [[70, 330], [330, 322]], back: [62, 105], speed: 175, armor: 1,
    weapons: [
      { name: 'Misil de energía', text: 'Misil celeste con energía violeta', kind: 'missile', from: 'muzzle', n: 1, dmg: 17, radius: 48, blocks: 1.8, speed: MID, style: 'cyan-violet', fx: 'none', interval: 0, step: 0, recoil: 105, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Disparos de espalda', text: '6 disparos en arco desde la espalda', kind: 'back', from: 'sec', n: 6, dmg: 3.2, radius: 24, blocks: 0.55, speed: 720, color: '#a5f3fc', glow: '#22d3ee' },
      { name: 'Misiles de espalda', text: '6 misiles violetas que persiguen', kind: 'mini', from: 'sec', n: 6, dmg: 3, radius: 28, blocks: 0.8, speed: 460, color: '#ddd6fe', glow: '#8b5cf6' },
      { name: 'Pulso violeta', text: 'Misil con onda expansiva violeta', kind: 'missile', from: 'muzzle', n: 1, dmg: 13, radius: 46, blocks: 1.6, speed: MID, style: 'cyan-violet', fx: 'shock-violet', color: '#ddd6fe', glow: '#8b5cf6', recoil: 105 },
    ],
  },
  mecharino: {
    id: 'mecharino', num: 11, name: 'MechaRino', color: '#a8a29e', aura: 'fire', mobility: 'legs', img: [mecharino1, mecharino2],
    size: [[516, 289, 234], [487, 344, 214]], scale: 0.171, body: [10, 525, 40],
    muzzle: [[472, 35], [452, 10]], cannon: [0, 25], sec: [[140, 12], [150, 60]],
    thrusters: [[75, 282], [275, 282]], back: [22, 150], speed: 170, armor: 0.9,
    weapons: [
      { name: 'Misil dorado', text: 'Corto alcance: fuego y electricidad', kind: 'missile', from: 'muzzle', n: 1, dmg: 12, radius: 56, blocks: 2.4, speed: SHORT, style: 'gold', fx: 'volt-yellow', interval: 0, step: 0, recoil: 120, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Diez disparos', text: '10 disparos naranjas de espalda', kind: 'back', from: 'sec', n: 10, dmg: 2.4, radius: 22, blocks: 0.55, speed: 720, color: '#ffd29a', glow: '#ff8a00' },
      { name: 'Granadas doradas', text: '4 granadas eléctricas: 4 s', kind: 'grenade', from: 'sec', n: 4, dmg: 4.2, radius: 44, blocks: 1.3, speed: 560, fuse: 4, fx: 'volt-yellow', color: '#a16207', glow: '#facc15' },
      { name: 'Rayo dorado', text: 'Rayo eléctrico desde el cañón', kind: 'beam', from: 'muzzle', n: 1, dmg: 17, radius: 0, blocks: 2, speed: 0, dur: 0.95, volt: true, color: '#ffedd5', glow: '#f97316' },
    ],
  },
  armored: {
    id: 'armored', num: 12, name: 'Armored', color: '#eab308', aura: 'none', mobility: 'wheels', img: [armored1, armored2],
    size: [[423, 227, 206], [406, 259, 200]], scale: 0.1945, body: [10, 410, 20],
    muzzle: [[422, 40], [392, 10]], cannon: [0, 27], sec: [[118, 20], [100, 42]],
    thrusters: [], back: null, speed: 160, armor: 0.9,
    weapons: [
      { name: 'Misil de metal', text: '1 misil de mucho alcance', kind: 'missile', from: 'muzzle', n: 1, dmg: 14.5, radius: 44, blocks: 1.8, speed: FAR, style: 'metal', fx: 'none', interval: 0, step: 0, recoil: 105, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Cinco misiles chicos', text: '5 misiles que buscan al rival', kind: 'mini', from: 'sec', n: 5, dmg: 4.8, radius: 30, blocks: 0.9, speed: 460, color: '#ff4040', glow: '#ff9f43' },
      { name: 'Misiles pesados', text: '2 misiles grandes que persiguen', kind: 'mini', from: 'sec', n: 2, dmg: 9, radius: 46, blocks: 1.6, speed: 430, color: '#fef08a', glow: '#eab308', size: 6 },
      { name: 'Bombardeo', text: '6 bombas caen donde apuntás', kind: 'airstrike', from: 'sec', n: 6, dmg: 3, radius: 34, blocks: 1.1, speed: 820, color: '#fef9c3', glow: '#eab308' },
    ],
  },
  mechawing: {
    id: 'mechawing', num: 13, name: 'MechaWing', color: '#4d7c0f', aura: 'green', mobility: 'legs', img: [mechawing1, mechawing2],
    size: [[670, 386, 306], [578, 387, 271]], scale: 0.16, body: [10, 520, 20],
    muzzle: [[670, 145], [572, 18]], cannon: [0, 33], sec: [[270, 25], [230, 25]],
    thrusters: [[165, 380], [405, 378]], back: [25, 190], speed: 180, armor: 1,
    weapons: [
      { name: 'Misil verde', text: 'Misil con electricidad verde', kind: 'missile', from: 'muzzle', n: 1, dmg: 13.5, radius: 44, blocks: 1.8, speed: FAR, style: 'green-volt', fx: 'volt-green', interval: 0, step: 0, recoil: 110, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Diez disparos', text: '10 disparos naranjas de espalda', kind: 'back', from: 'sec', n: 10, dmg: 2.4, radius: 22, blocks: 0.55, speed: 720, color: '#ffc46b', glow: '#ff7a00' },
      { name: 'Plumas de acero', text: '6 plumas filosas en abanico', kind: 'spread', from: 'sec', n: 6, dmg: 3, radius: 20, blocks: 0.7, speed: 900, spread: 12, interval: 0.04, color: '#d9f99d', glow: '#4d7c0f', recoil: 60 },
      { name: 'Tormenta verde', text: 'Se abre en el aire: lluvia eléctrica', kind: 'missile', from: 'muzzle', n: 1, dmg: 6, radius: 32, blocks: 1, speed: FAR, style: 'green-volt', fx: 'cluster', color: '#bbf7d0', glow: '#4ade80', recoil: 100 },
    ],
  },
  bluetank: {
    id: 'bluetank', num: 14, name: 'BlueTank', color: '#2563eb', aura: 'none', mobility: 'wheels', img: [bluetank1, bluetank2],
    size: [[422, 241, 205], [417, 328, 205]], scale: 0.191, body: [10, 425, 10],
    muzzle: [[422, 60], [412, 14]], cannon: [0, 34], sec: [[118, 2], [118, 26]],
    thrusters: [], back: null, speed: 145, armor: 0.85, launcher: true,
    weapons: [
      { name: 'Misil de onda', text: 'Explota con onda expansiva verde', kind: 'missile', from: 'muzzle', n: 1, dmg: 18.5, radius: 52, blocks: 1.8, speed: MID, style: 'green-aura', fx: 'shock-green', interval: 0, step: 0, recoil: 115, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Seis granadas', text: '6 granadas: explotan a los 5 s', kind: 'grenade', from: 'sec', n: 6, dmg: 6.8, radius: 46, blocks: 1.3, speed: 560, color: '#1e3a8a', glow: '#4ade80', fuse: 5 },
      { name: 'Plasma verde', text: 'Rayo verde desde el cañón', kind: 'beam', from: 'muzzle', n: 1, dmg: 17, radius: 0, blocks: 2, speed: 0, dur: 0.95, color: '#dcfce7', glow: '#22c55e' },
      { name: 'Granadas de pulso', text: '3 granadas con onda verde: 3 s', kind: 'grenade', from: 'sec', n: 3, dmg: 6, radius: 46, blocks: 1.4, speed: 560, fuse: 3, fx: 'shock-green', color: '#1e3a8a', glow: '#4ade80' },
    ],
  },
  mechascorpion: {
    id: 'mechascorpion', num: 15, name: 'MechaScorpion', color: '#a855f7', aura: 'violet', mobility: 'mid', img: [mechascorpion1, mechascorpion2],
    size: [[440, 299, 202], [419, 291, 201]], scale: 0.213, body: [10, 410, 10],
    muzzle: [[442, 90], [412, 10]], cannon: [0, 34], sec: [[232, 58], [222, 58]],
    thrusters: [[210, 245]], back: [28, 150], speed: 185, armor: 1,
    weapons: [
      { name: 'Racimo violeta', text: '3 misiles que llueven disparos', kind: 'missile', from: 'muzzle', n: 3, dmg: 5, radius: 30, blocks: 1.1, speed: MID, style: 'violet', fx: 'cluster', interval: 0.16, step: 0.04, recoil: 100, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Rayo de la cola', text: 'Rayo eléctrico desde la cola', kind: 'beam', from: 'sec', n: 1, dmg: 23, radius: 0, blocks: 2.4, speed: 0, color: '#f0d9ff', glow: '#a855f7', volt: true, dur: 0.95 },
      { name: 'Aguijón ácido', text: 'Bola de ácido violeta derecha', kind: 'fireball', from: 'sec', n: 1, dmg: 13, radius: 44, blocks: 2, speed: 640, color: '#f3e8ff', glow: '#a855f7', size: 13 },
      { name: 'Abanico violeta', text: '5 disparos violetas en abanico', kind: 'spread', from: 'muzzle', n: 5, dmg: 3.4, radius: 22, blocks: 0.7, speed: 1000, spread: 12, interval: 0.05, color: '#f5d0fe', glow: '#a855f7', recoil: 70 },
    ],
  },
  mechagorilla: {
    id: 'mechagorilla', num: 16, name: 'MechaGorilla', color: '#dc2626', aura: 'fire', mobility: 'legs', img: [mechagorilla1, mechagorilla2],
    size: [[573, 334, 200], [503, 372, 200]], scale: 0.166, body: [10, 440, 10],
    muzzle: [[576, 150], [492, 20]], cannon: [0, 37], sec: [[150, 10], [140, 15]],
    thrusters: [[95, 330], [335, 330]], back: [40, 150], speed: 160, armor: 0.85,
    weapons: [
      { name: 'Cinco misiles', text: '5 misiles cortos de gran explosión', kind: 'missile', from: 'muzzle', n: 5, dmg: 4.6, radius: 46, blocks: 1.6, speed: SHORT, style: 'heavy', fx: 'none', interval: 0.13, step: 0.04, recoil: 130, color: '#ffe2b0', glow: '#ff8a00' },
      { name: 'Granadas de espalda', text: '6 granadas: explotan a los 5 s', kind: 'grenade', from: 'sec', n: 6, dmg: 6, radius: 44, blocks: 1.3, speed: 560, color: '#7f1d1d', glow: '#ff3b30', fuse: 5 },
      { name: 'Minigun', text: '14 balas muy seguidas', kind: 'spread', from: 'muzzle', n: 14, dmg: 1.3, radius: 12, blocks: 0.4, speed: 1200, spread: 6, interval: 0.035, color: '#cffafe', glow: '#22d3ee', recoil: 40 },
      { name: 'Golpe sísmico', text: 'Sacude el piso alrededor', kind: 'quake', from: 'body', n: 1, dmg: 14, radius: 150, blocks: 1.6, speed: 0, color: '#fecaca', glow: '#dc2626' },
    ],
  },
};
// Todas un 30% más grandes que en la versión 2 (pedido del usuario, corrección 2).
export const MACHINE_SIZE = 1.3;
for (const d of Object.values(MACHINES)) d.scale *= MACHINE_SIZE;
// Las explosiones de los misiles principales (el arma 1, si es de misiles), el doble de grandes (corrección 4).
export const MAIN_MISSILE_BOOM = 2;
for (const d of Object.values(MACHINES)) if (d.weapons[0].kind === 'missile') d.weapons[0].radius *= MAIN_MISSILE_BOOM;
export const MACHINE_IDS = Object.keys(MACHINES) as MachineId[];

// ------------------------------------------------------------- Medidas en el mundo
// Un punto de la imagen v (0 o 1) pasado al mundo, relativo al apoyo (x al frente, y hacia abajo; el piso es 0).
export function rel(d: MachineDef, v: 0 | 1, p: P): P {
  const [, h, fx] = d.size[v];
  return [(p[0] - fx) * d.scale, (p[1] - h) * d.scale];
}
// La caja del cuerpo (ancho y alto en el mundo) y cuánto se corre hacia adelante su centro.
export function bodyBox(d: MachineDef) {
  const [x0, x1, top] = d.body, [, h, fx] = d.size[0];
  return { w: (x1 - x0) * d.scale * 0.86, h: (h - top) * d.scale * 0.92, cx: ((x0 + x1) / 2 - fx) * d.scale };
}
// Las barras de la pantalla de selección (de 0 a 100), sacadas de los números reales.
export function machineStats(d: MachineDef) {
  const m = d.weapons[0], power = d.weapons.reduce((t, w) => t + weaponTotal(w) * (0.6 + w.radius / 110), 0) / 4;
  return {
    potencia: Math.round(Math.min(100, power * 4.4)),
    alcance: Math.round(Math.min(100, (m.speed / FAR) ** 2 * 100)),
    velocidad: Math.round(Math.min(100, d.speed / 2.05)),
    blindaje: Math.round(Math.min(100, (1.15 - d.armor) * 260)),
    vuelo: d.mobility === 'wheels' ? 25 : d.mobility === 'hover' ? 90 : 75,
  };
}
export const MOBILITY_TEXT: Record<Mobility, string> = {
  legs: 'Propulsores en las patas para subir y atrás para avanzar',
  mid: 'Propulsor en el medio para subir y atrás para avanzar',
  hover: 'Propulsores abajo y atrás: vuela',
  wheels: 'Ruedas hacia adelante y atrás, sube con saltos cortos',
};
