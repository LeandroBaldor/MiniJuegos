// Los escenarios de Land of Machines: nombre, género y cómo se ve el fondo (corrección 8). La distribución de los
// bloques de cada uno está en landMachinesWorld.ts (buildStage / LAYOUTS), con el mismo número.
export type Skyline = 'refinery' | 'factory' | 'temple' | 'pyramids' | 'space' | 'colony' | 'arctic' | 'city' | 'canyon' | 'toxic' | 'hangar' | 'sea';
export type Weather = 'embers' | 'rain' | 'snow' | 'ash' | 'spores' | 'stars' | 'none';
export type TopCap = 'none' | 'snow' | 'moss' | 'sand' | 'neon' | 'toxic' | 'wet';
// La piel de los bloques (corrección 10): tonos para teñir cada material y variantes del dibujo.
export interface StageSkin {
  stone?: string; brick?: string; metal?: string; crate?: string; barrel?: string; dirt?: string;
  blocks?: boolean; // el ladrillo se ve como bloques grandes de piedra tallada
  tech?: boolean; // las cajas son de metal con franjas
  plate?: boolean; // el metal es chapa antideslizante
}
export interface StageTheme {
  skin?: StageSkin;
  name: string;
  genre: 'Acción' | 'Ciencia ficción' | 'Terror' | 'Tecnología';
  sky: string[]; // degradé de arriba a abajo
  body?: { kind: 'sun' | 'moon' | 'planet' | 'ringed'; x: number; y: number; r: number; color: string; glow: string };
  stars: number;
  aurora?: [string, string];
  skyline: Skyline;
  far: string; near: string; lights: string[];
  fog: [string, string];
  weather: Weather;
  lightning?: boolean;
  top: TopCap;
  accent: string; // color de las luces del escenario (generadores, neón)
}
const SKINS: (StageSkin | undefined)[] = [
  undefined, // 0. Refinería en llamas: los colores de siempre
  { stone: '#7a8494', metal: '#4a6a8a', crate: '#5a6a3a', barrel: '#c2410c', plate: true }, // 1. Sector A-17: militar
  { stone: '#6a7058', brick: '#5f6e4c', crate: '#5a4030', barrel: '#3f8f3a', dirt: '#4a4a32', blocks: true }, // 2. Templo: piedra con musgo
  { stone: '#d8b880', brick: '#d0a560', metal: '#c09a30', crate: '#b08a50', dirt: '#c09050', blocks: true }, // 3. Pirámide: arenisca y oro
  { stone: '#c8ccd8', brick: '#6a5aa8', metal: '#7a6ac0', crate: '#3a9aaa', barrel: '#2a6ae0', tech: true, plate: true }, // 4. Kepler: blanco y violeta
  { stone: '#6a625a', brick: '#6a3a2a', metal: '#8a5a3a', crate: '#6a4a2a', barrel: '#d97706' }, // 5. Fundición: óxido
  { stone: '#a8604a', brick: '#9a4a3a', metal: '#7a4a4a', crate: '#c06a2a', dirt: '#9a3a2a', barrel: '#facc15' }, // 6. Planeta rojo
  { stone: '#c0dcf4', brick: '#7aa0c8', metal: '#8aa4bc', crate: '#7a8aa0', dirt: '#8a9aaa', barrel: '#eab308', blocks: true }, // 7. Ártica: hielo
  { stone: '#4a4a6a', brick: '#5a2a6a', metal: '#3a2a5a', crate: '#b03a9a', barrel: '#06b6d4', tech: true }, // 8. Neo-Tokio: neón
  { stone: '#c07a4a', brick: '#a04a2a', crate: '#9a6a3a', dirt: '#b0602a', barrel: '#16a34a' }, // 9. Cañón: tierra naranja
  { stone: '#5a7a6a', brick: '#4a5a4a', metal: '#4a6a5a', crate: '#4a5a3a', barrel: '#65d02a', dirt: '#2f3a2a' }, // 10. Ciudadela tóxica
  { stone: '#8a8a80', metal: '#a08a3a', crate: '#8a5a2a', barrel: '#2563eb', plate: true }, // 11. Fábrica A-3: amarillo industrial
  { stone: '#d0e0f4', brick: '#9ab8e8', metal: '#a0b0d8', crate: '#8090c0', dirt: '#7a88a8', barrel: '#7c3aed', blocks: true }, // 12. Fortaleza de hielo
  { stone: '#6a7080', metal: '#5a7090', crate: '#6a7a5a', barrel: '#ea7a20', tech: true, plate: true }, // 13. Hangar 9
  { stone: '#5a6070', brick: '#4a4a5a', metal: '#4a5a6a', crate: '#4a3a2a', barrel: '#2a5a8a', dirt: '#2a2a30' }, // 14. Puerto fantasma: madera mojada
  { stone: '#8a7a5a', brick: '#b8aa88', crate: '#5a3a2a', barrel: '#8a2aa0', dirt: '#3a3020', blocks: true }, // 15. Altar maldito: hueso
];
const BASE: StageTheme[] = [
  { name: 'Refinería en llamas', genre: 'Acción', sky: ['#0d0a1f', '#2a1033', '#7a1f24', '#d4542a', '#3a1608'], body: { kind: 'sun', x: 0.62, y: 60, r: 260, color: 'rgba(255,214,140,.95)', glow: 'rgba(255,90,40,0)' }, stars: 90, skyline: 'refinery', far: '#2c1530', near: '#150b12', lights: ['rgba(255,170,60,.8)', 'rgba(255,90,40,.6)'], fog: ['rgba(120,40,30,0)', 'rgba(40,14,10,.85)'], weather: 'embers', top: 'none', accent: '#38bdf8' },
  { name: 'Sector A-17', genre: 'Tecnología', sky: ['#05070f', '#0d1630', '#1b2a4d', '#24365c', '#0b1222'], body: { kind: 'moon', x: 0.78, y: 260, r: 60, color: '#e8eefc', glow: 'rgba(170,200,255,.35)' }, stars: 40, skyline: 'factory', far: '#16213b', near: '#0a0f1d', lights: ['rgba(80,200,255,.85)', 'rgba(255,140,60,.7)'], fog: ['rgba(40,70,120,0)', 'rgba(8,14,30,.8)'], weather: 'rain', lightning: true, top: 'wet', accent: '#38bdf8' },
  { name: 'Templo de los Condenados', genre: 'Terror', sky: ['#020604', '#0b1f14', '#183a24', '#2d4a2a', '#0b140c'], body: { kind: 'moon', x: 0.5, y: 220, r: 70, color: '#f2e6c9', glow: 'rgba(160,255,170,.22)' }, stars: 30, skyline: 'temple', far: '#13281a', near: '#07120b', lights: ['rgba(255,150,40,.8)', 'rgba(140,255,120,.5)'], fog: ['rgba(40,90,50,0)', 'rgba(6,18,10,.85)'], weather: 'spores', top: 'moss', accent: '#4ade80' },
  { name: 'Pirámide del Faraón Robot', genre: 'Ciencia ficción', sky: ['#1a0b2e', '#4a1d4f', '#a3405a', '#f08a4b', '#5a2a1a'], body: { kind: 'sun', x: 0.7, y: 40, r: 200, color: 'rgba(255,222,150,.95)', glow: 'rgba(255,120,60,0)' }, stars: 20, skyline: 'pyramids', far: '#6b3a3a', near: '#2e1712', lights: ['rgba(80,255,230,.8)', 'rgba(255,200,90,.7)'], fog: ['rgba(240,140,80,0)', 'rgba(70,30,18,.7)'], weather: 'ash', top: 'sand', accent: '#2dd4bf' },
  { name: 'Estación Orbital Kepler', genre: 'Ciencia ficción', sky: ['#04020c', '#120a2e', '#24124a', '#1a1040', '#0a0618'], body: { kind: 'ringed', x: 0.16, y: 420, r: 70, color: '#a99bd8', glow: 'rgba(150,120,255,.25)' }, stars: 260, skyline: 'space', far: '#1d1640', near: '#0e0a24', lights: ['rgba(90,220,255,.9)', 'rgba(255,90,90,.8)'], fog: ['rgba(80,50,160,0)', 'rgba(10,6,28,.75)'], weather: 'stars', top: 'neon', accent: '#22d3ee' },
  { name: 'Fundición de la Tormenta', genre: 'Acción', sky: ['#07040c', '#1d0f24', '#3d1a33', '#7a2a2a', '#1a0a0a'], stars: 0, skyline: 'factory', far: '#2a1828', near: '#110a12', lights: ['rgba(255,190,70,.85)', 'rgba(255,60,40,.7)'], fog: ['rgba(120,40,40,0)', 'rgba(25,10,12,.85)'], weather: 'rain', lightning: true, top: 'wet', accent: '#60a5fa' },
  { name: 'Colonia del Planeta Rojo', genre: 'Ciencia ficción', sky: ['#14051e', '#3a0d36', '#7a2047', '#c04a4a', '#2a0b14'], body: { kind: 'planet', x: 0.42, y: 360, r: 260, color: '#9a3b3b', glow: 'rgba(255,90,120,.25)' }, stars: 60, skyline: 'colony', far: '#3b1530', near: '#170814', lights: ['rgba(255,70,90,.9)', 'rgba(255,170,80,.7)'], fog: ['rgba(180,60,90,0)', 'rgba(30,8,18,.8)'], weather: 'ash', top: 'none', accent: '#f87171' },
  { name: 'Base Ártica X', genre: 'Tecnología', sky: ['#020a1e', '#08204a', '#1b4d86', '#4f8fc4', '#18324f'], body: { kind: 'moon', x: 0.2, y: 280, r: 90, color: '#e6f0ff', glow: 'rgba(190,220,255,.3)' }, stars: 120, aurora: ['rgba(80,255,180,.35)', 'rgba(60,180,255,.25)'], skyline: 'arctic', far: '#5f8fbf', near: '#2a4b74', lights: ['rgba(120,220,255,.8)', 'rgba(255,200,90,.6)'], fog: ['rgba(180,220,255,0)', 'rgba(20,40,70,.6)'], weather: 'snow', top: 'snow', accent: '#67e8f9' },
  { name: 'Neo-Tokio 2099', genre: 'Tecnología', sky: ['#05030d', '#140a2c', '#2d0f45', '#4a1650', '#0d0518'], body: { kind: 'sun', x: 0.72, y: 300, r: 90, color: '#ff3d8b', glow: 'rgba(255,60,150,.35)' }, stars: 30, skyline: 'city', far: '#1c1235', near: '#0b0718', lights: ['rgba(0,240,255,.9)', 'rgba(255,60,200,.85)', 'rgba(170,90,255,.8)'], fog: ['rgba(120,40,160,0)', 'rgba(12,4,24,.8)'], weather: 'rain', top: 'neon', accent: '#f0abfc' },
  { name: 'Cañón de los Mutantes', genre: 'Acción', sky: ['#2a124a', '#6a2a6a', '#c0506a', '#f5a05a', '#6a2a14'], body: { kind: 'sun', x: 0.45, y: 20, r: 180, color: 'rgba(255,230,140,.95)', glow: 'rgba(255,140,60,0)' }, stars: 10, skyline: 'canyon', far: '#a04a3a', near: '#5a2216', lights: ['rgba(255,220,120,.8)'], fog: ['rgba(255,150,80,0)', 'rgba(90,35,20,.6)'], weather: 'ash', top: 'sand', accent: '#38bdf8' },
  { name: 'Ciudadela Tóxica', genre: 'Terror', sky: ['#020608', '#071a1c', '#0d2e2a', '#123a30', '#03100c'], body: { kind: 'moon', x: 0.4, y: 300, r: 75, color: '#7dffb0', glow: 'rgba(80,255,140,.35)' }, stars: 50, skyline: 'toxic', far: '#0f2c2a', near: '#061514', lights: ['rgba(80,255,120,.9)', 'rgba(180,255,90,.6)'], fog: ['rgba(60,200,120,0)', 'rgba(4,20,14,.85)'], weather: 'spores', top: 'toxic', accent: '#4ade80' },
  { name: 'Fábrica A-3', genre: 'Acción', sky: ['#1a0606', '#4a0f0f', '#8a2414', '#d0561e', '#3a1006'], body: { kind: 'sun', x: 0.4, y: 120, r: 150, color: 'rgba(255,160,90,.9)', glow: 'rgba(255,80,30,0)' }, stars: 0, skyline: 'factory', far: '#5a1c14', near: '#24090a', lights: ['rgba(255,160,50,.9)', 'rgba(255,60,30,.7)'], fog: ['rgba(200,70,30,0)', 'rgba(40,10,6,.85)'], weather: 'embers', top: 'none', accent: '#38bdf8' },
  { name: 'Fortaleza de Hielo', genre: 'Acción', sky: ['#04061a', '#0f1a4a', '#2a3a7a', '#5a6ab0', '#1a2450'], body: { kind: 'moon', x: 0.72, y: 300, r: 70, color: '#f4f8ff', glow: 'rgba(200,220,255,.35)' }, stars: 150, aurora: ['rgba(90,255,170,.35)', 'rgba(170,90,255,.3)'], skyline: 'arctic', far: '#6a78b8', near: '#303a78', lights: ['rgba(255,210,120,.8)'], fog: ['rgba(200,210,255,0)', 'rgba(30,40,90,.55)'], weather: 'snow', top: 'snow', accent: '#a5b4fc' },
  { name: 'Hangar 9', genre: 'Tecnología', sky: ['#020610', '#06122a', '#0b1e3d', '#0a1830', '#03070f'], stars: 30, skyline: 'hangar', far: '#0c1a30', near: '#050b16', lights: ['rgba(60,180,255,.9)', 'rgba(255,180,60,.8)'], fog: ['rgba(30,80,160,0)', 'rgba(3,8,18,.85)'], weather: 'none', top: 'neon', accent: '#60a5fa' },
  { name: 'Puerto Fantasma', genre: 'Terror', sky: ['#01030a', '#06102a', '#0c1d40', '#10284a', '#040a18'], body: { kind: 'moon', x: 0.85, y: 280, r: 70, color: '#dde8ff', glow: 'rgba(170,200,255,.4)' }, stars: 40, skyline: 'sea', far: '#0d1d36', near: '#050c1a', lights: ['rgba(255,190,90,.85)'], fog: ['rgba(60,100,160,0)', 'rgba(4,10,24,.85)'], weather: 'rain', lightning: true, top: 'wet', accent: '#93c5fd' },
  { name: 'Altar Maldito', genre: 'Terror', sky: ['#120818', '#3a1638', '#7a2a3a', '#c45a3a', '#2a0e10'], body: { kind: 'sun', x: 0.68, y: 140, r: 120, color: 'rgba(255,170,90,.9)', glow: 'rgba(255,80,50,0)' }, stars: 10, skyline: 'temple', far: '#2c2a1c', near: '#10140a', lights: ['rgba(255,140,40,.85)', 'rgba(255,60,40,.6)'], fog: ['rgba(120,60,30,0)', 'rgba(16,14,8,.85)'], weather: 'embers', top: 'moss', accent: '#fbbf24' },
];
export const STAGES: StageTheme[] = BASE.map((s, i) => ({ ...s, skin: SKINS[i] }));
