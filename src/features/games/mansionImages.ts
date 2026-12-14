// Mansión: Otro Mundo — los fantasmas y los demonios dibujados a partir de las referencias (PNG chicos en
// assets/mansion). Se cargan una vez; mientras no llegan se usa el dibujo en texto de siempre.
import type { ThreatKind } from './mansionThreats';

const URLS = import.meta.glob('./assets/mansion/*.png', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const cache = new Map<string, HTMLCanvasElement | null>();

export function artImg(name: string): HTMLCanvasElement | null {
  if (cache.has(name)) return cache.get(name)!;
  cache.set(name, null);
  const url = URLS[`./assets/mansion/${name}.png`];
  if (!url || typeof Image === 'undefined' || typeof document === 'undefined') return null;
  const im = new Image();
  im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d')?.drawImage(im, 0, 0); cache.set(name, c); };
  im.src = url;
  return null;
}

// Qué dibujo usa cada fantasma (por su aspecto) y cada amenaza. eye = fila de los ojos (para el brillo en la oscuridad).
export const GHOST_ART: Record<string, string> = {
  ghost_girl: 'fantasma-nina', ghost_lady: 'fantasma-mujer', ghost_nurse: 'fantasma-enfermera', ghost_cultist: 'fantasma-acolita',
  ghost_musician: 'fantasma-hombre', ghost_priest: 'fantasma-cura', ghost_guest: 'fantasma-huesped', ghost_man: 'fantasma-hombre',
};
export const FEMALE_LOOKS = new Set(['ghost_girl', 'ghost_lady', 'ghost_nurse', 'ghost_cultist']);
export const THREAT_ART: Partial<Record<ThreatKind, { name: string; eye: number }>> = {
  cornudo: { name: 'demonio-bruto', eye: 9 }, imitador: { name: 'demonio-brujo', eye: 9 }, alto: { name: 'demonio-caballero', eye: 9 },
  reptante: { name: 'demonio-sabueso', eye: 8 }, presencia: { name: 'demonio-espectro', eye: 7 }, espectro: { name: 'demonio-alada', eye: 8 },
  consumido: { name: 'demonio-carne', eye: 5 }, sinrostro: { name: 'demonio-tentaculos', eye: 7 }, gargola: { name: 'demonio-gargola', eye: 10 },
  ojo: { name: 'demonio-ojo', eye: 12 },
};
export function preloadArt() { for (const n of Object.values(GHOST_ART)) artImg(n); for (const v of Object.values(THREAT_ART)) if (v) artImg(v.name); }
