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

// El misil (ataque principal). n misiles seguidos que caen uno adelante del otro (`step` agranda la velocidad de
// cada uno), con su estilo y su efecto al explotar.
export type MissileStyle = 'small' | 'red' | 'metal' | 'fire' | 'cyan-aura' | 'red-aura' | 'cyan-violet' | 'gold' | 'green-volt' | 'green-aura' | 'violet' | 'heavy';
export type MissileFx = 'none' | 'fire' | 'volt-yellow' | 'volt-green' | 'shock-green' | 'cluster';
export interface MainWeapon { n: number; speed: number; dmg: number; radius: number; blocks: number; style: MissileStyle; fx: MissileFx; interval: number; step: number; cooldown: number; recoil: number; text: string }
// El ataque secundario. `from` dice de qué parte de la máquina sale.
export type SecKind = 'back' | 'fireball' | 'grenade' | 'bouncer' | 'homing' | 'beam' | 'mini';
export interface SecWeapon { kind: SecKind; n: number; dmg: number; radius: number; color: string; glow: string; fuse?: number; far?: boolean; volt?: boolean; ignite?: boolean; aimed?: boolean; cooldown: number; text: string }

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
  main: MainWeapon; second: SecWeapon;
  launcher?: boolean; // le falta de dónde sale el secundario: se le agrega un lanzagranadas arriba
}

// Distancias de los misiles (velocidad de salida, con la gravedad del juego): mucha, normal y corta.
const FAR = 980, MID = 860, SHORT = 700;

export const MACHINES: Record<MachineId, MachineDef> = {
  laserbot: {
    id: 'laserbot', num: 1, name: 'LaserBot', color: '#f5b52a', aura: 'fire', mobility: 'legs', img: [laserbot1, laserbot2],
    size: [[568, 358, 206], [586, 432, 205]], scale: 0.319, body: [10, 410, 20],
    muzzle: [[570, 95], [580, 40]], cannon: [0, 28], sec: [[120, 14], [150, 75]],
    thrusters: [[115, 350], [340, 352]], back: [8, 130], speed: 165, armor: 1,
    main: { n: 3, speed: MID, dmg: 6, radius: 34, blocks: 1.1, style: 'small', fx: 'none', interval: 0.12, step: 0.035, cooldown: 2.3, recoil: 90, text: 'Tres misiles chicos que caen uno adelante del otro' },
    second: { kind: 'back', n: 6, dmg: 3.2, radius: 24, color: '#9be7ff', glow: '#22d3ee', cooldown: 6, text: 'Seis disparos desde la espalda' },
  },
  mechatiger: {
    id: 'mechatiger', num: 2, name: 'MechaTiger', color: '#ef4444', aura: 'fire', mobility: 'legs', img: [mechatiger1, mechatiger2],
    size: [[432, 263, 203], [444, 315, 218]], scale: 0.397, body: [10, 420, 40],
    muzzle: [[428, 15], [436, 8]], cannon: [0, 23], sec: [[408, 128], [422, 172]],
    thrusters: [[80, 245], [340, 245]], back: [8, 130], speed: 185, armor: 1,
    main: { n: 1, speed: FAR, dmg: 16.5, radius: 46, blocks: 1.8, style: 'red', fx: 'none', interval: 0, step: 0, cooldown: 2.2, recoil: 120, text: 'Un misil rojo de mucha distancia' },
    second: { kind: 'fireball', n: 1, dmg: 20, radius: 52, color: '#ffb347', glow: '#ff4d00', cooldown: 6.5, text: 'Bola de fuego frontal, muy fuerte' },
  },
  tank: {
    id: 'tank', num: 3, name: 'Tank', color: '#84a24b', aura: 'none', mobility: 'wheels', img: [tank1, tank2],
    size: [[475, 242, 208], [451, 292, 206]], scale: 0.389, body: [10, 430, 60],
    muzzle: [[472, 45], [445, 8]], cannon: [0, 32], sec: [[212, 28], [175, 75]],
    thrusters: [], back: null, speed: 150, armor: 0.85,
    main: { n: 1, speed: FAR, dmg: 14, radius: 42, blocks: 1.9, style: 'metal', fx: 'none', interval: 0, step: 0, cooldown: 2.2, recoil: 110, text: 'Un misil de metal de mucha distancia' },
    second: { kind: 'grenade', n: 6, dmg: 6, radius: 44, color: '#4b5d2a', glow: '#ff3b30', fuse: 5, cooldown: 7, text: 'Seis granadas que explotan a los 5 segundos' },
  },
  mechaspider: {
    id: 'mechaspider', num: 4, name: 'MechaSpider', color: '#9ca3af', aura: 'fire', mobility: 'mid', img: [mechaspider1, mechaspider2],
    size: [[426, 266, 200], [401, 285, 200]], scale: 0.474, body: [20, 410, 40],
    muzzle: [[428, 45], [383, 12]], cannon: [0, 34], sec: [[228, 40], [195, 65]],
    thrusters: [[200, 232]], back: [75, 55], speed: 195, armor: 1,
    main: { n: 1, speed: 770, dmg: 20, radius: 64, blocks: 2.4, style: 'fire', fx: 'fire', interval: 0, step: 0, cooldown: 2.5, recoil: 110, text: 'Misil rodeado de fuego: menos distancia, gran explosión' },
    second: { kind: 'bouncer', n: 1, dmg: 15, radius: 46, color: '#ff2d2d', glow: '#ff0000', cooldown: 6.5, text: 'Bola de energía roja que sube y baja muy rápido hasta su objetivo' },
  },
  yellowbot: {
    id: 'yellowbot', num: 5, name: 'YellowBot', color: '#facc15', aura: 'yellow', mobility: 'legs', img: [yellowbot1, yellowbot2],
    size: [[564, 398, 211], [476, 397, 202]], scale: 0.294, body: [10, 420, 15],
    muzzle: [[562, 130], [468, 40]], cannon: [0, 36], sec: [[95, 18], [120, 45]],
    thrusters: [[110, 395], [335, 395]], back: [6, 120], speed: 165, armor: 0.95,
    main: { n: 5, speed: MID, dmg: 3.5, radius: 30, blocks: 0.9, style: 'small', fx: 'none', interval: 0.1, step: 0.03, cooldown: 2.5, recoil: 80, text: 'Cinco misiles chicos que caen uno adelante del otro' },
    second: { kind: 'homing', n: 5, dmg: 3.6, radius: 28, color: '#fff27a', glow: '#facc15', cooldown: 6.5, text: 'Cinco bolas de energía desde la espalda que van al objetivo' },
  },
  explorer: {
    id: 'explorer', num: 6, name: 'Explorer', color: '#94a3b8', aura: 'none', mobility: 'wheels', img: [explorer1, explorer2],
    size: [[450, 257, 203], [405, 249, 202]], scale: 0.387, body: [10, 415, 60],
    muzzle: [[452, 85], [403, 10]], cannon: [0, 28], sec: [[52, 14], [47, 14]],
    thrusters: [], back: null, speed: 165, armor: 0.95,
    main: { n: 1, speed: FAR, dmg: 15.5, radius: 44, blocks: 1.8, style: 'metal', fx: 'none', interval: 0, step: 0, cooldown: 2.2, recoil: 105, text: 'Un misil de metal de mucha distancia' },
    second: { kind: 'beam', n: 1, dmg: 31, radius: 0, color: '#c7f9ff', glow: '#38bdf8', cooldown: 6, text: 'Rayo de energía desde la antena' },
  },
  redbot: {
    id: 'redbot', num: 7, name: 'RedBot', color: '#dc2626', aura: 'fire', mobility: 'legs', img: [redbot1, redbot2],
    size: [[602, 409, 236], [553, 383, 224]], scale: 0.298, body: [10, 440, 10],
    muzzle: [[602, 105], [552, 25]], cannon: [0, 21], sec: [[235, 8], [180, 8]],
    thrusters: [[105, 405], [365, 400]], back: [55, 40], speed: 165, armor: 0.95,
    main: { n: 1, speed: FAR, dmg: 14, radius: 44, blocks: 1.8, style: 'red', fx: 'none', interval: 0, step: 0, cooldown: 2.2, recoil: 115, text: 'Un misil rojo de mucha distancia' },
    second: { kind: 'back', n: 6, dmg: 3.2, radius: 24, color: '#ffd166', glow: '#ff7b00', cooldown: 6, text: 'Seis disparos desde la espalda' },
  },
  killership: {
    id: 'killership', num: 8, name: 'KillerShip', color: '#65a30d', aura: 'cyan', mobility: 'hover', img: [killership1, killership2],
    size: [[712, 351, 288], [594, 379, 262]], scale: 0.281, body: [10, 590, 40],
    muzzle: [[710, 100], [592, 18]], cannon: [0, 29], sec: [[382, 32], [326, 85]],
    thrusters: [[150, 322], [302, 332], [455, 322]], back: [12, 205], speed: 200, armor: 1,
    main: { n: 1, speed: MID, dmg: 16.5, radius: 48, blocks: 1.8, style: 'cyan-aura', fx: 'none', interval: 0, step: 0, cooldown: 2.3, recoil: 100, text: 'Un misil con aura celeste' },
    second: { kind: 'fireball', n: 1, dmg: 13, radius: 46, color: '#ffcf70', glow: '#ff5a00', ignite: true, aimed: true, cooldown: 6.5, text: 'Bola de fuego de frente hasta su objetivo, que se incendia' },
  },
  redtank: {
    id: 'redtank', num: 9, name: 'RedTank', color: '#e11d2e', aura: 'none', mobility: 'wheels', img: [redtank1, redtank2],
    size: [[517, 250, 213], [459, 297, 209]], scale: 0.364, body: [10, 435, 30],
    muzzle: [[516, 100], [447, 8]], cannon: [0, 37], sec: [[305, 40], [240, 40]],
    thrusters: [], back: null, speed: 145, armor: 0.85,
    main: { n: 1, speed: FAR, dmg: 15, radius: 46, blocks: 2, style: 'red-aura', fx: 'none', interval: 0, step: 0, cooldown: 2.3, recoil: 120, text: 'Misil de metal rojo de mucha distancia con aura roja' },
    second: { kind: 'grenade', n: 6, dmg: 6.5, radius: 48, color: '#9f1d1d', glow: '#ffb000', fuse: 10, far: true, cooldown: 7.5, text: 'Seis granadas a mucha distancia que explotan a los 10 segundos' },
  },
  tbot: {
    id: 'tbot', num: 10, name: 'T-Bot', color: '#8b5cf6', aura: 'skyblue', mobility: 'legs', img: [tbot1, tbot2],
    size: [[565, 339, 200], [574, 435, 200]], scale: 0.363, body: [10, 410, 20],
    muzzle: [[566, 110], [572, 8]], cannon: [0, 28], sec: [[290, 40], [235, 50]],
    thrusters: [[70, 330], [330, 322]], back: [62, 105], speed: 175, armor: 1,
    main: { n: 1, speed: MID, dmg: 17, radius: 48, blocks: 1.8, style: 'cyan-violet', fx: 'none', interval: 0, step: 0, cooldown: 2.3, recoil: 105, text: 'Misil celeste rodeado de energía violeta' },
    second: { kind: 'back', n: 6, dmg: 3.2, radius: 24, color: '#a5f3fc', glow: '#22d3ee', cooldown: 6, text: 'Seis disparos desde la espalda' },
  },
  mecharino: {
    id: 'mecharino', num: 11, name: 'MechaRino', color: '#a8a29e', aura: 'fire', mobility: 'legs', img: [mecharino1, mecharino2],
    size: [[516, 289, 234], [487, 344, 214]], scale: 0.342, body: [10, 525, 40],
    muzzle: [[472, 35], [452, 10]], cannon: [0, 25], sec: [[140, 12], [150, 60]],
    thrusters: [[75, 282], [275, 282]], back: [22, 150], speed: 170, armor: 0.9,
    main: { n: 1, speed: SHORT, dmg: 12, radius: 56, blocks: 2.4, style: 'gold', fx: 'volt-yellow', interval: 0, step: 0, cooldown: 2.6, recoil: 120, text: 'Misil dorado de corta distancia: gran explosión de fuego y electricidad amarilla' },
    second: { kind: 'back', n: 10, dmg: 2.4, radius: 22, color: '#ffd29a', glow: '#ff8a00', cooldown: 6.5, text: 'Diez disparos desde la espalda con aura naranja' },
  },
  armored: {
    id: 'armored', num: 12, name: 'Armored', color: '#eab308', aura: 'none', mobility: 'wheels', img: [armored1, armored2],
    size: [[423, 227, 206], [406, 259, 200]], scale: 0.389, body: [10, 410, 20],
    muzzle: [[422, 40], [392, 10]], cannon: [0, 27], sec: [[118, 20], [100, 42]],
    thrusters: [], back: null, speed: 160, armor: 0.9,
    main: { n: 1, speed: FAR, dmg: 14.5, radius: 44, blocks: 1.8, style: 'metal', fx: 'none', interval: 0, step: 0, cooldown: 2.2, recoil: 105, text: 'Un misil de metal de mucha distancia' },
    second: { kind: 'mini', n: 5, dmg: 4.8, radius: 30, color: '#ff4040', glow: '#ff9f43', cooldown: 6.5, text: 'Cinco misiles chicos' },
  },
  mechawing: {
    id: 'mechawing', num: 13, name: 'MechaWing', color: '#4d7c0f', aura: 'green', mobility: 'legs', img: [mechawing1, mechawing2],
    size: [[670, 386, 306], [578, 387, 271]], scale: 0.32, body: [10, 520, 20],
    muzzle: [[670, 145], [572, 18]], cannon: [0, 33], sec: [[270, 25], [230, 25]],
    thrusters: [[165, 380], [405, 378]], back: [25, 190], speed: 180, armor: 1,
    main: { n: 1, speed: FAR, dmg: 13.5, radius: 44, blocks: 1.8, style: 'green-volt', fx: 'volt-green', interval: 0, step: 0, cooldown: 2.4, recoil: 110, text: 'Misil rodeado de electricidad verde, de mucha distancia' },
    second: { kind: 'back', n: 10, dmg: 2.4, radius: 22, color: '#ffc46b', glow: '#ff7a00', cooldown: 6.5, text: 'Diez disparos naranjas desde la espalda' },
  },
  bluetank: {
    id: 'bluetank', num: 14, name: 'BlueTank', color: '#2563eb', aura: 'none', mobility: 'wheels', img: [bluetank1, bluetank2],
    size: [[422, 241, 205], [417, 328, 205]], scale: 0.382, body: [10, 425, 10],
    muzzle: [[422, 60], [412, 14]], cannon: [0, 34], sec: [[118, 2], [118, 26]],
    thrusters: [], back: null, speed: 145, armor: 0.85, launcher: true,
    main: { n: 1, speed: MID, dmg: 18.5, radius: 52, blocks: 1.8, style: 'green-aura', fx: 'shock-green', interval: 0, step: 0, cooldown: 2.4, recoil: 115, text: 'Misil de metal con aura verde que explota con una onda expansiva verde' },
    second: { kind: 'grenade', n: 6, dmg: 6.8, radius: 46, color: '#1e3a8a', glow: '#4ade80', fuse: 5, cooldown: 7, text: 'Seis granadas que explotan a los 5 segundos' },
  },
  mechascorpion: {
    id: 'mechascorpion', num: 15, name: 'MechaScorpion', color: '#a855f7', aura: 'violet', mobility: 'mid', img: [mechascorpion1, mechascorpion2],
    size: [[440, 299, 202], [419, 291, 201]], scale: 0.426, body: [10, 410, 10],
    muzzle: [[442, 90], [412, 10]], cannon: [0, 34], sec: [[232, 58], [222, 58]],
    thrusters: [[210, 245]], back: [28, 150], speed: 185, armor: 1,
    main: { n: 3, speed: MID, dmg: 5, radius: 30, blocks: 1.1, style: 'violet', fx: 'cluster', interval: 0.16, step: 0.04, cooldown: 2.6, recoil: 100, text: 'Tres misiles violetas que explotan en el aire y hacen llover disparos' },
    second: { kind: 'beam', n: 1, dmg: 23, radius: 0, color: '#f0d9ff', glow: '#a855f7', volt: true, cooldown: 6, text: 'Rayo de electricidad violeta desde la punta de la cola' },
  },
  mechagorilla: {
    id: 'mechagorilla', num: 16, name: 'MechaGorilla', color: '#dc2626', aura: 'fire', mobility: 'legs', img: [mechagorilla1, mechagorilla2],
    size: [[573, 334, 200], [503, 372, 200]], scale: 0.332, body: [10, 440, 10],
    muzzle: [[576, 150], [492, 20]], cannon: [0, 37], sec: [[150, 10], [140, 15]],
    thrusters: [[95, 330], [335, 330]], back: [40, 150], speed: 160, armor: 0.85,
    main: { n: 5, speed: SHORT, dmg: 4.6, radius: 46, blocks: 1.6, style: 'heavy', fx: 'none', interval: 0.13, step: 0.04, cooldown: 2.8, recoil: 130, text: 'Cinco misiles de poca distancia y gran explosión, uno adelante del otro' },
    second: { kind: 'grenade', n: 6, dmg: 6, radius: 44, color: '#7f1d1d', glow: '#ff3b30', fuse: 5, cooldown: 7, text: 'Seis granadas desde la espalda que explotan a los 5 segundos' },
  },
};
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
  const m = d.main, power = m.n * m.dmg * (0.6 + m.radius / 110);
  return {
    potencia: Math.round(Math.min(100, power * 4.2)),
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
