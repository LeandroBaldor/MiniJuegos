export const ROUND_MS = 180_000;
export const WAVE_MS = 3_000;
export const TARGET_RISE_MS = 220;
export const TARGET_VISIBLE_MS = 1_000;
export const RELOAD_MS = 1_120;
export const PRECISION_DISTANCES = 10;
export const PRECISION_STEP_MS = 520;
// Correcciones 22: Target dura 3 minutos, como las otras pruebas. El cartel va 10 distancias hacia el fondo, vuelve 10
// hacia adelante y así sin parar (pasadas sin límite) hasta que se termina el tiempo.
export const PRECISION_TOTAL_MS = ROUND_MS;
export const levelNames = ['Aliens', 'Platos', 'Target'] as const;
export const levelOrdinals = ['Primera prueba', 'Segunda prueba', 'Tercera prueba'] as const;
export type Level = 1 | 2 | 3;

export const primaries = [
  { name: 'Ametralladora', models: ['Minigun XM-9', 'LMG Titán', 'LMG Pulsar', 'LMG Cerberus'], catalogStart: 0, ammo: 142, magazine: 24, cooldown: 115, effect: 1, zoom: 2.2 },
  { name: 'Rifle de asalto', models: ['AR Vanguard', 'AR Inferno', 'AR Nexus', 'AR Orion'], catalogStart: 4, ammo: 120, magazine: 20, cooldown: 180, effect: 1, zoom: 2.8 },
  { name: 'Escopeta', models: ['Escopeta R-12', 'Escopeta Hércules', 'Escopeta de Plasma', 'Escopeta Legión'], catalogStart: 8, ammo: 65, magazine: 8, cooldown: 590, effect: 0, zoom: 1 },
  { name: 'Rifle de precisión', models: ['Sniper Specter', 'Sniper Polaris', 'Sniper Void', 'Sniper Mástil'], catalogStart: 12, ammo: 105, magazine: 15, cooldown: 750, effect: 2, zoom: 4 },
] as const;

export const secondaries = [
  { name: 'Pistola Ion', catalogStart: 16, ammo: 26, magazine: 10, cooldown: 260, effect: 3, zoom: 1 },
  { name: 'Pistola Omega', catalogStart: 17, ammo: 26, magazine: 10, cooldown: 260, effect: 3, zoom: 1 },
  { name: 'Pistola Alien', catalogStart: 18, ammo: 26, magazine: 10, cooldown: 260, effect: 3, zoom: 1 },
  { name: 'Revólver Electro', catalogStart: 19, ammo: 18, magazine: 6, cooldown: 410, effect: 4, zoom: 1 },
  { name: 'Pistola Fénix', catalogStart: 20, ammo: 26, magazine: 10, cooldown: 260, effect: 3, zoom: 1 },
];

// Center and floor contact in scene percent, followed by width and artwork.
const wavePositions = [
  [[20, 96, 22, 12], [44, 64, 7, 17], [78, 83, 15, 12], [34, 75, 10, 17], [58, 60, 6, 12], [90, 96, 16, 17]],
  [[19, 96, 19, 13], [46, 64, 7, 12], [78, 83, 13, 13], [34, 75, 10, 17], [58, 60, 6, 12], [91, 96, 15, 13]],
  [[20, 96, 19, 14], [46, 63, 7, 14], [77, 83, 13, 14], [33, 75, 12, 12], [58, 60, 6, 14], [91, 96, 14, 17]],
  [[21, 96, 19, 15], [46, 64, 7, 15], [78, 83, 13, 17], [35, 75, 11, 15], [57, 60, 6, 15], [91, 96, 14, 17]],
  [[20, 96, 18, 16], [46, 64, 7, 16], [77, 83, 13, 16], [34, 75, 11, 17], [58, 60, 6, 16], [91, 96, 14, 12]],
];

const firingPositions = [[0, 1, 2], [3, 4, 5], [0, 3, 4], [1, 2, 5], [0, 4, 5], [1, 3, 2]];

export function getWave(scene: number, wave: number) {
  const hostage = (wave * 7 + Math.floor(wave / 4) + scene) % 3;
  const civilian = wave % 4 === 0 ? (hostage + 1) % 3 : -1;
  const active = firingPositions[wave % firingPositions.length];
  return wavePositions[scene].map(([x, y, width, cover], slot) => {
    const i = active.indexOf(slot);
    return {
      id: wave * wavePositions[scene].length + slot,
      x: 50 + (x - 50) * .5,
      y: 50 + (y - 50) * .54,
      width: width * .72,
      cover,
      depth: y <= 64 ? 'far' : y >= 90 ? 'near' : 'mid',
      visible: i >= 0,
      kind: i === hostage ? 'rehén' : i === civilian ? 'civil' : 'alien',
      art: i === hostage ? 4 + (wave % 2) : i === civilian ? 2 + (Math.floor(wave / 4) % 2) : (wave * 2 + slot + scene) % 5,
    };
  });
}

export function scoreImpact(kind: string, zone: 'head' | 'chest') {
  if (kind !== 'alien') return -10;
  return zone === 'head' ? 10 : 5;
}

const plateStart = 450;
const plateInterval = 1_150;
const plateFlight = 1_720;
const plateImpactTime = 600;
export const plateLauncher = { x: 29, y: 55.5 };
export const plateWall = { x: 74.6, y: 61 };
const plateArcs = [[10, 2], [24, -2], [15, 4], [20, 0], [12, -3], [22, 3]];

export function launchedPlates(elapsed: number) {
  return Math.max(0, 1 + Math.floor((elapsed - plateStart) / plateInterval));
}

export function getPlates(elapsed: number) {
  const launched = launchedPlates(elapsed);
  const flying = [];
  for (let id = Math.max(0, launched - 3); id < launched; id++) {
    const age = elapsed - plateStart - id * plateInterval;
    if (age >= plateFlight + plateImpactTime) continue;
    const progress = Math.min(1, age / plateFlight);
    const [rise, wallOffset] = plateArcs[id % plateArcs.length];
    flying.push({ id, crashed: progress === 1,
      x: plateLauncher.x + (plateWall.x - plateLauncher.x) * progress,
      y: plateLauncher.y + (plateWall.y + wallOffset - plateLauncher.y) * progress - rise * 4 * progress * (1 - progress),
    });
  }
  return flying;
}

// Correcciones 20: tres carriles (izquierda, medio, derecha). El cartel va cambiando de carril en cada tiro;
// cada vuelta usa un orden distinto. La separación entre carriles se achica con la distancia (perspectiva).
const PRECISION_LANES = [
  [0, 1, -1, 0, 1, 1, -1, 0, -1, 1],
  [-1, 0, 1, 1, 0, -1, -1, 1, 0, -1],
  [1, -1, 0, -1, 1, 0, 0, -1, 1, 0],
  [0, -1, 1, 0, -1, -1, 1, 1, 0, -1],
  [1, 0, -1, -1, 1, 0, 1, -1, 0, 1],
];
export const precisionLane = (round: number, shot: number) => PRECISION_LANES[(round - 1) % PRECISION_LANES.length][shot % PRECISION_DISTANCES];
export function getPrecisionPosition(distance: number, lane = 0) {
  const depth = Math.pow(.84, distance);
  // Anchor the head directly so that shrinkage cannot cancel the movement towards the horizon.
  return { x: 50 + lane * 15 * depth, y: 60 - 3.6 * (1 - depth) / .16, width: 8.8 * depth };
}

// Coordinates are in the target's 100 × 150 viewBox.
export function scorePrecision(x: number, y: number) {
  if (Math.hypot((x - 50) / 17, (y - 25) / 21) <= 1) return 15;
  const ring = Math.hypot((x - 50) / 42, (y - 102) / 44);
  if (ring > 1) return 0;
  if (ring <= .22) return 10;
  if (ring <= .46) return 9;
  if (ring <= .72) return 8;
  return 7;
}

const cameraBaseScale = 2.1;

// leftBand: ancho (en % del campo) de la franja izquierda donde también se ve el mapa. En el extremo izquierdo,
// el borde del mapa queda en el borde de esa franja, sin mostrar negro.
export function getCameraView(camera: { x: number; y: number }, zoom: number, leftBand = 0) {
  const scale = cameraBaseScale * zoom;
  const reachX = Math.max(0, Math.min(.51, (50 - (100 + leftBand) / (2 * cameraBaseScale) - .7) / 50));
  const focusX = 50 + (camera.x - 50) * reachX;
  const focusY = 50 + (camera.y - 50) * .51;
  return { scale, x: (100 - leftBand) / 2 - focusX * scale, y: 50 - focusY * scale };
}

// Calificación final (correcciones 13): el rendimiento es el promedio de las tres pruebas, de 0 a 100.
// Aliens: aciertos menos 2 por cada rehén o civil herido, sobre los disparos. Platos: platos rotos sobre los lanzados.
// Target: puntos sobre el máximo posible (15 por tiro, 3 rondas de 10 distancias).
export const ratings = ['Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'] as const;
type Stats = { score: number; shots: number; hits: number; errors: number };
export function levelPerformance(level: Level, stats: Stats) {
  if (level === 1) return stats.shots ? Math.max(0, stats.hits - 2 * stats.errors) / stats.shots : 0;
  if (level === 2) return Math.min(1, stats.hits / launchedPlates(ROUND_MS));
  // Puntos por tiro sobre el máximo (15), contando al menos 50 tiros (5 pasadas) para que no alcance con tirar poco.
  return Math.min(1, stats.score / (15 * Math.max(5 * PRECISION_DISTANCES, stats.shots)));
}
export function campaignRating(levels: (Stats & { level: Level })[]) {
  const percent = Math.round(([1, 2, 3] as Level[]).reduce((sum, level) => {
    const entry = levels.find(item => item.level === level);
    return sum + (entry ? levelPerformance(level, entry) : 0);
  }, 0) / 3 * 100);
  return { percent, label: ratings[Math.min(4, Math.floor(percent / 20))] };
}

// Correcciones 22: historial de entrenamientos (cada partida terminada, por jugador) y nombres de los jugadores.
export type TrainingEntry = { id: string; at: string; name: string; operator: string; score: number; rating: string; percent: number };
export const TRAININGS_KEY = 'escritorio-personal-juegos:tiro2050-entrenamientos';
export const PLAYER_NAMES_KEY = 'escritorio-personal-juegos:tiro2050-nombres';
const MAX_TRAININGS = 200;
export const rankTrainings = (list: TrainingEntry[]) => [...list].sort((a, b) => b.score - a.score || a.at.localeCompare(b.at));
export function readTrainings(): TrainingEntry[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(TRAININGS_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is TrainingEntry => !!item && typeof item.id === 'string' && typeof item.at === 'string'
      && typeof item.name === 'string' && typeof item.score === 'number');
  } catch { return []; }
}
export function addTraining(entry: TrainingEntry): TrainingEntry[] {
  const list = rankTrainings([...readTrainings(), entry]).slice(0, MAX_TRAININGS);
  try { localStorage.setItem(TRAININGS_KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
  return list;
}
export function readPlayerNames(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PLAYER_NAMES_KEY) ?? '[]');
    return Array.isArray(value) ? value.map(item => typeof item === 'string' ? item.slice(0, 18) : '') : [];
  } catch { return []; }
}
export function savePlayerNames(names: string[]) {
  try { localStorage.setItem(PLAYER_NAMES_KEY, JSON.stringify(names)); } catch { /* sin almacenamiento */ }
}
