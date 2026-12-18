// Otros Mundos 1: La Mansión Embrujada — los cuatro retratos de la familia Valdemar (galería I), cada uno con su fecha en una
// placa, para el acertijo de ordenarlos del más viejo al más nuevo.
import { sprite } from './mansionSprites';

const FRAME_TOP = 'GggggggggggggG';
const wrap = (rows: string[]) => [FRAME_TOP, ...rows.map(r => `g${r}g`), FRAME_TOP];
// 12 × 14 adentro del marco. n/N = fondo oscuro, s/S = piel, h/H = pelo, z/Z = traje, w/e = blanco, m/M = bordó.
const PICS: Record<string, string[]> = {
  // Edmundo a los veinte años: un muchacho de traje negro, peinado con raya.
  edmundo: wrap([
    'NNNNNNNNNNNN', 'NNNNkkkkNNNN', 'NNNkhhHhkNNN', 'NNNkhssshkNN', 'NNNkskssk NN'.replace(' ', 'N'), 'NNNksssskNNN',
    'NNNNkSSkNNNN', 'NNNkzwwzkNNN', 'NNkzzwwzzkNN', 'NkzzzwmzzzkN', 'NkzZzwwzZzkN', 'NkzzzwwzzzkN', 'NkzzzzzzzzkN', 'NkzzzzzzzzkN',
  ]),
  // Leonor el día de la boda: velo y vestido blancos, un ramo.
  boda: wrap([
    'NNNNNNNNNNNN', 'NNNNweewNNNN', 'NNNweHHewNNN', 'NNweHssHewNN', 'NNwekskseWNN', 'NNwessssewNN',
    'NNweSSSSewNN', 'NNwwewwewwNN', 'NwwwewwewwwN', 'NwweMaaMewwN', 'NwwwaMMawwwN', 'NwwweeeewwwN', 'NweeeeeeeewN', 'NweeeeeeeewN',
  ]),
  // Elena recién nacida: una beba envuelta en una manta blanca, en una cuna.
  elena: wrap([
    'NNNNNNNNNNNN', 'NNNNNNNNNNNN', 'NNNNNNNNNNNN', 'NNNNkkkkNNNN', 'NNNkwwwwkNNN', 'NNkwssssweNN',
    'NNkwskskwkNN', 'NNkwsSSswkNN', 'NNkwwwwwwkNN', 'NkweewweewkN', 'NkbbbbbbbbkN', 'NknnnnnnnnkN', 'NkbNNNNNNbkN', 'NNNNNNNNNNNN',
  ]),
  // La familia en el último invierno: Edmundo, Leonor y Elena (ya grande), con abrigos oscuros.
  familia: wrap([
    'NNNNNNNNNNNN', 'NkkNNNNNkkNN', 'khhkNNNkhhkN', 'kssk.NNksskN'.replace('.', 'N'), 'kSSkNkkkSSkN', 'kzzkkhhkmmkN',
    'zzzzkssMmmmm', 'zzzzkSSkmmmm', 'zzzzwwwwmmmm', 'zzzzwmmwmmmm', 'zzzzwwwwmmmm', 'zzzzwwwwmmmm', 'zzzzkbbkmmmm', 'zzzzNNNNmmmm',
  ]),
};
export const PORTRAIT_YEAR: Record<string, number> = { edmundo: 1861, boda: 1872, elena: 1880, familia: 1889 };
export const PORTRAIT_NAME: Record<string, string> = { edmundo: 'Edmundo a los veinte años', boda: 'Leonor el día de su boda', elena: 'Elena recién nacida', familia: 'La familia en el último invierno' };
// En la pared están desordenados.
export const PORTRAIT_WALL = ['familia', 'elena', 'edmundo', 'boda'];
export function portraitCanvas(id: string) { return sprite(PICS[id] ?? PICS.edmundo, {}, `retrato-${id}`); }
const urls = new Map<string, string>();
export function portraitUrl(id: string) {
  if (typeof document === 'undefined') return '';
  const hit = urls.get(id); if (hit) return hit;
  const src = portraitCanvas(id), c = document.createElement('canvas'); c.width = src.width * 6; c.height = src.height * 6;
  const x = c.getContext('2d'); if (!x) return '';
  x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height);
  const u = c.toDataURL(); urls.set(id, u); return u;
}
