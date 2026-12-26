// Land of Fighters: los dibujos quietos de cada luchador para los menús (la cara y el cuerpo entero en guardia).
import type { CharacterId } from './landFighters';
const byId = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url])) as Record<CharacterId, string>;
export const FACES = byId(import.meta.glob('./assets/fighters/cara/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>);
export const BODIES = byId(import.meta.glob('./assets/fighters/pose/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>);
