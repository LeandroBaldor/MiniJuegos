// Otros Mundos 1: La Mansión Embrujada — la arquitectura fija de la mansión. Nada es al azar: cada piso es una grilla de
// "celdas" de 6 × 6 casilleros; cada letra es un cuarto (las celdas con la misma letra forman un solo cuarto)
// y '#' es macizo (afuera, o el hueco del jardín en los pisos de arriba). Los pasillos son angostos: se cavan
// de 3 casilleros de ancho por el medio de sus celdas.

export type FloorId = 'pb' | 'p1' | 'p2' | 'sot' | 'cat' | 'rit';
export type RoomKind =
  | 'hall' | 'corridor' | 'guest' | 'bath' | 'music' | 'ballroom' | 'dining' | 'kitchen' | 'library' | 'archive' | 'games'
  | 'garden' | 'chapel' | 'greenhouse' | 'service' | 'storage' | 'gallery' | 'office' | 'master' | 'lab' | 'attic'
  | 'cellar' | 'boiler' | 'stair' | 'crypt' | 'catacomb' | 'ossuary' | 'riddle' | 'ritual' | 'portal' | 'landing';

export interface RoomDef { name: string; kind: RoomKind; n?: number }
export interface FloorDef { id: FloorId; name: string; short: string; grid: string[]; rooms: Record<string, RoomDef> }

const guest = (n: number): RoomDef => ({ name: `Habitación ${n}`, kind: 'guest', n });
const bath = (n: number): RoomDef => ({ name: `Baño de la habitación ${n}`, kind: 'bath', n });

export const FLOORS: FloorDef[] = [
  {
    id: 'pb', name: 'Planta baja', short: 'PB',
    grid: [
      'CCCCCNNNNNNMMMMMJJJJ',
      'CCCCCNNNNNNMMMMMJJJJ',
      'CCCCCNNNNNNMMMMMJJJJ',
      'pppppppppppppppppppp',
      'LLLLwGGGGGGGGGGxZZZZ',
      'LLLLwGGGGGGGGGGxZZZZ',
      'LLLLwGGGGGGGGGGxZZZZ',
      'LLLLwGGGGGGGGGGxZZZZ',
      'LLLLwGGGGGGGGGGxZZZZ',
      'AAddwGGGGGGGGGGxeeee',
      'AAddwGGGGGGGGGGxeeee',
      'ssssssssssssssssssss',
      '1122333SVVVVVVDDDKKK',
      '1122333SVVVVVVDDDKKK',
      'ttttt##SVVVVVVDDDKKK',
    ],
    rooms: {
      C: { name: 'Capilla', kind: 'chapel' }, N: { name: 'Invernadero', kind: 'greenhouse' }, M: { name: 'Salón de música', kind: 'music' },
      J: { name: 'Salón de juegos', kind: 'games' }, p: { name: 'Pasillo norte', kind: 'corridor' }, L: { name: 'Biblioteca', kind: 'library' },
      w: { name: 'Pasillo oeste', kind: 'corridor' }, G: { name: 'Jardín interior', kind: 'garden' }, x: { name: 'Pasillo este', kind: 'corridor' },
      Z: { name: 'Salón de baile', kind: 'ballroom' }, A: { name: 'Archivo secreto', kind: 'archive' }, d: { name: 'Depósito oeste', kind: 'storage' },
      e: { name: 'Depósito este', kind: 'storage' }, s: { name: 'Pasillo sur', kind: 'corridor' }, 1: { name: 'Habitación de servicio I', kind: 'service' },
      2: { name: 'Habitación de servicio II', kind: 'service' }, 3: { name: 'Habitación de servicio III', kind: 'service' },
      S: { name: 'Escalera de servicio', kind: 'stair' }, V: { name: 'Vestíbulo principal', kind: 'hall' }, D: { name: 'Comedor principal', kind: 'dining' },
      K: { name: 'Cocina', kind: 'kitchen' }, t: { name: 'Depósito de servicio', kind: 'storage' },
    },
  },
  {
    id: 'p1', name: 'Primer piso', short: '1º',
    grid: [
      'OOOOOFFFFFFFFFFRRRRR',
      'OOOOOFFFFFFFFFFRRRRR',
      'OOOOOFFFFFFFFFFRRRRR',
      'nnnnnnnnnnnnnnnnnnnn',
      '1aaaw##########xfff6',
      '2bbbw##########xggg7',
      '3cccw##########xhhh8',
      '4dddw##########xiii9',
      '5eeew##########xjjj0',
      'kkkkw##########xllll',
      'kkkkw##########xllll',
      'ssssssssssssssssssss',
      '#######SVVVVVV######',
      '#######SVVVVVV######',
      '#######SVVVVVV######',
    ],
    rooms: {
      O: { name: 'Despacho del propietario', kind: 'office' }, F: { name: 'Galería de pinturas I', kind: 'gallery' },
      R: { name: 'Dormitorio principal', kind: 'master' }, n: { name: 'Pasillo norte del primer piso', kind: 'corridor' },
      w: { name: 'Ala oeste', kind: 'corridor' }, x: { name: 'Ala este', kind: 'corridor' }, s: { name: 'Pasillo sur del primer piso', kind: 'corridor' },
      a: guest(1), b: guest(2), c: guest(3), d: guest(4), e: guest(5), f: guest(6), g: guest(7), h: guest(8), i: guest(9), j: guest(10),
      1: bath(1), 2: bath(2), 3: bath(3), 4: bath(4), 5: bath(5), 6: bath(6), 7: bath(7), 8: bath(8), 9: bath(9), 0: bath(10),
      k: { name: 'Depósito del ala oeste', kind: 'storage' }, l: { name: 'Lencería', kind: 'storage' },
      S: { name: 'Escalera de servicio', kind: 'stair' }, V: { name: 'Rellano de la gran escalera', kind: 'landing' },
    },
  },
  {
    id: 'p2', name: 'Segundo piso', short: '2º',
    grid: [
      'XXXXXQQQQQQQQQQuuuuu',
      'XXXXXQQQQQQQQQQuuuuu',
      'XXXXXQQQQQQQQQQuuuuu',
      'nnnnnnnnnnnnnnnnnnnn',
      '1aaaw##########xeee5',
      '2bbbw##########xfff6',
      '3cccw##########xggg7',
      '4dddw##########xhhh8',
      'kkkkw##########x####',
      '####w##########x####',
      '####w##########x####',
      '####ssssssssssss####',
      '#######S############',
      '#######S############',
      '#######S############',
    ],
    rooms: {
      X: { name: 'Sala de experimentos', kind: 'lab' }, Q: { name: 'Galería de pinturas II', kind: 'gallery' }, u: { name: 'Desván', kind: 'attic' },
      n: { name: 'Pasillo norte del segundo piso', kind: 'corridor' }, w: { name: 'Pasillo oeste del segundo piso', kind: 'corridor' },
      x: { name: 'Pasillo este del segundo piso', kind: 'corridor' }, s: { name: 'Pasillo sur del segundo piso', kind: 'corridor' },
      a: guest(11), b: guest(12), c: guest(13), d: guest(14), e: guest(15), f: guest(16), g: guest(17), h: guest(18),
      1: bath(11), 2: bath(12), 3: bath(13), 4: bath(14), 5: bath(15), 6: bath(16), 7: bath(17), 8: bath(18),
      k: { name: 'Depósito del segundo piso', kind: 'storage' }, S: { name: 'Escalera de servicio', kind: 'stair' },
    },
  },
  {
    id: 'sot', name: 'Sótano', short: 'S',
    grid: [
      'BBBBBccccHHH',
      'BBBBBc##cHHH',
      'BBBBBc##cHHH',
      'ttttcc##ccYY',
      'ttttc####cYY',
      'SSccccccccYY',
    ],
    rooms: {
      B: { name: 'Bodega', kind: 'cellar' }, c: { name: 'Pasillo del sótano', kind: 'corridor' }, H: { name: 'Sala de calderas', kind: 'boiler' },
      t: { name: 'Depósito del sótano', kind: 'storage' }, S: { name: 'Pie de la escalera de servicio', kind: 'stair' }, Y: { name: 'Bajada a las catacumbas', kind: 'stair' },
    },
  },
  {
    id: 'cat', name: 'Catacumbas', short: 'C',
    grid: [
      'YYcccccc#ccccc',
      'YY#c###c#c###c',
      'ccccc#cccc#ooc',
      'c###c#c##c#ooc',
      'c#RRRRc#cccccc',
      'ccRRRRc#c####c',
      '#cRRRRccc#QQQc',
      '#c####c###QQQc',
      '#cccccc###QQQ#',
    ],
    rooms: {
      Y: { name: 'Escalera de las catacumbas', kind: 'stair' }, c: { name: 'Catacumbas', kind: 'catacomb' }, R: { name: 'Cripta familiar', kind: 'crypt' },
      o: { name: 'Osario', kind: 'ossuary' }, Q: { name: 'Cámara del acertijo', kind: 'riddle' },
    },
  },
  {
    id: 'rit', name: 'Nivel del ritual', short: 'R',
    grid: [
      '##PPPP##',
      '##PPPP##',
      'TTTTTTTT',
      'TTTTTTTT',
      'TTTTTTTT',
      '###EE###',
    ],
    rooms: { P: { name: 'Cámara del portal', kind: 'portal' }, T: { name: 'Cámara del ritual', kind: 'ritual' }, E: { name: 'Escalera del ritual', kind: 'stair' } },
  },
];

// Cerraduras: una llave (que se gasta solo en esa puerta), una marca de la historia, un pasaje secreto o una
// puerta trabada que solo se abre desde un lado.
export type Lock =
  | { key: string }
  | { flag: string; text: string }
  | { secret: string; text: string } // se ve como pared o estante hasta que se descubre (flag)
  | { oneway: string; text: string }; // solo se abre estando en ese cuarto

export interface DoorDef { a: string; b: string; lock?: Lock; pick?: number }
const k = (key: string): Lock => ({ key });
export const DOORS: DoorDef[] = [
  // Planta baja.
  { a: 'pb:V', b: 'pb:s' }, { a: 'pb:s', b: 'pb:1' }, { a: 'pb:s', b: 'pb:2' }, { a: 'pb:s', b: 'pb:3', lock: k('llave_servicio') },
  { a: 'pb:s', b: 'pb:S', lock: k('llave_servicio') }, { a: 'pb:2', b: 'pb:t' }, { a: 'pb:s', b: 'pb:D' }, { a: 'pb:D', b: 'pb:K' }, { a: 'pb:s', b: 'pb:K' },
  { a: 'pb:s', b: 'pb:w' }, { a: 'pb:w', b: 'pb:p' }, { a: 'pb:w', b: 'pb:L', lock: k('llave_biblioteca') },
  { a: 'pb:L', b: 'pb:A', lock: { secret: 'pasaje_biblioteca', text: 'Un estante lleno de libros.' } }, { a: 'pb:w', b: 'pb:d' },
  { a: 'pb:s', b: 'pb:x', lock: k('llave_ala_este') }, { a: 'pb:p', b: 'pb:x', lock: k('llave_ala_este') }, { a: 'pb:x', b: 'pb:Z' }, { a: 'pb:x', b: 'pb:e' },
  { a: 'pb:p', b: 'pb:C', lock: k('llave_capilla') }, { a: 'pb:p', b: 'pb:N' }, { a: 'pb:p', b: 'pb:M' }, { a: 'pb:p', b: 'pb:J', lock: k('llave_ala_este') },
  { a: 'pb:M', b: 'pb:N' }, { a: 'pb:p', b: 'pb:G', lock: k('llave_jardin') },
  { a: 'pb:G', b: 'pb:w', lock: { oneway: 'pb:G', text: 'Está trabada desde el otro lado.' } },
  // Primer piso.
  { a: 'p1:V', b: 'p1:s' }, { a: 'p1:S', b: 'p1:s', lock: k('llave_servicio') }, { a: 'p1:s', b: 'p1:w', lock: k('llave_ala_oeste') }, { a: 'p1:n', b: 'p1:w', lock: k('llave_ala_oeste') },
  { a: 'p1:s', b: 'p1:x' }, { a: 'p1:n', b: 'p1:x' },
  { a: 'p1:w', b: 'p1:a', lock: k('llave_1') }, { a: 'p1:w', b: 'p1:b', lock: k('llave_2') },
  { a: 'p1:w', b: 'p1:c', lock: { oneway: 'p1:c', text: 'Está cerrada por dentro. Alguien respira del otro lado.' } },
  { a: 'p1:w', b: 'p1:d', lock: k('llave_4') }, { a: 'p1:w', b: 'p1:e', lock: k('llave_5') },
  { a: 'p1:x', b: 'p1:f', lock: k('llave_6') }, { a: 'p1:x', b: 'p1:g', lock: k('llave_7') }, { a: 'p1:x', b: 'p1:h', lock: k('llave_8') },
  { a: 'p1:x', b: 'p1:i', lock: k('llave_9') }, { a: 'p1:x', b: 'p1:j', lock: k('llave_10') },
  { a: 'p1:a', b: 'p1:1' }, { a: 'p1:b', b: 'p1:2' }, { a: 'p1:c', b: 'p1:3' }, { a: 'p1:d', b: 'p1:4' }, { a: 'p1:e', b: 'p1:5' },
  { a: 'p1:f', b: 'p1:6' }, { a: 'p1:g', b: 'p1:7' }, { a: 'p1:h', b: 'p1:8' }, { a: 'p1:i', b: 'p1:9' }, { a: 'p1:j', b: 'p1:0' },
  { a: 'p1:w', b: 'p1:k' }, { a: 'p1:x', b: 'p1:l' }, { a: 'p1:n', b: 'p1:O', lock: k('llave_despacho') }, { a: 'p1:n', b: 'p1:F' },
  { a: 'p1:n', b: 'p1:R', lock: k('llave_ala_este') },
  // Segundo piso.
  { a: 'p2:S', b: 'p2:s' }, { a: 'p2:s', b: 'p2:w' }, { a: 'p2:s', b: 'p2:x' }, { a: 'p2:n', b: 'p2:w' }, { a: 'p2:n', b: 'p2:x' },
  { a: 'p2:w', b: 'p2:a', lock: k('llave_11') }, { a: 'p2:w', b: 'p2:b', lock: k('llave_12') }, { a: 'p2:w', b: 'p2:c', lock: k('llave_13') }, { a: 'p2:w', b: 'p2:d', lock: k('llave_14') },
  { a: 'p2:x', b: 'p2:e', lock: k('llave_15') }, { a: 'p2:x', b: 'p2:f', lock: k('llave_16') }, { a: 'p2:x', b: 'p2:g', lock: k('llave_17') }, { a: 'p2:x', b: 'p2:h', lock: k('llave_18') },
  { a: 'p2:a', b: 'p2:1' }, { a: 'p2:b', b: 'p2:2' }, { a: 'p2:c', b: 'p2:3' }, { a: 'p2:d', b: 'p2:4' }, { a: 'p2:e', b: 'p2:5' }, { a: 'p2:f', b: 'p2:6' }, { a: 'p2:g', b: 'p2:7' }, { a: 'p2:h', b: 'p2:8' },
  { a: 'p2:w', b: 'p2:k' }, { a: 'p2:n', b: 'p2:X', lock: k('llave_laboratorio') }, { a: 'p2:n', b: 'p2:Q' }, { a: 'p2:n', b: 'p2:u' },
  // Sótano, catacumbas y ritual.
  { a: 'sot:S', b: 'sot:c' }, { a: 'sot:c', b: 'sot:B' }, { a: 'sot:c', b: 'sot:H' }, { a: 'sot:c', b: 'sot:t' }, { a: 'sot:c', b: 'sot:Y' },
  { a: 'cat:Y', b: 'cat:c' }, { a: 'cat:c', b: 'cat:R', lock: k('llave_cripta') }, { a: 'cat:c', b: 'cat:o' }, { a: 'cat:c', b: 'cat:Q' },
  { a: 'rit:E', b: 'rit:T' }, { a: 'rit:T', b: 'rit:P', lock: k('llave_ceremonial') },
];

// Escaleras (y una escalerilla secreta). at = lugar dentro del cuarto (0..1 de su ancho y alto).
export interface StairDef { id: string; a: { room: string; at: [number, number] }; b: { room: string; at: [number, number] }; kind: 'grand' | 'service' | 'stone' | 'ladder'; lockA?: Lock; lockB?: Lock; label: [string, string] }
export const STAIRS: StairDef[] = [
  { id: 'gran', a: { room: 'pb:V', at: [0.5, 0.12] }, b: { room: 'p1:V', at: [0.5, 0.86] }, kind: 'grand', label: ['Subir al primer piso', 'Bajar a la planta baja'] },
  { id: 'serv1', a: { room: 'pb:S', at: [0.5, 0.1] }, b: { room: 'p1:S', at: [0.5, 0.88] }, kind: 'service', label: ['Subir al primer piso', 'Bajar a la planta baja'] },
  { id: 'serv2', a: { room: 'p1:S', at: [0.5, 0.1] }, b: { room: 'p2:S', at: [0.5, 0.88] }, kind: 'service', label: ['Subir al segundo piso', 'Bajar al primer piso'] },
  { id: 'sotano', a: { room: 'pb:S', at: [0.5, 0.9] }, b: { room: 'sot:S', at: [0.2, 0.5] }, kind: 'stone', lockA: { key: 'llave_sotano' }, label: ['Bajar al sótano', 'Subir a la planta baja'] },
  { id: 'catacumbas', a: { room: 'sot:Y', at: [0.5, 0.5] }, b: { room: 'cat:Y', at: [0.5, 0.4] }, kind: 'stone', label: ['Bajar a las catacumbas', 'Subir al sótano'] },
  { id: 'ritual', a: { room: 'cat:Q', at: [0.5, 0.75] }, b: { room: 'rit:E', at: [0.5, 0.5] }, kind: 'stone', lockA: { flag: 'acertijo_resuelto', text: 'Una losa de piedra tapa la escalera. Hay un acertijo grabado en la pared.' }, label: ['Bajar al nivel del ritual', 'Subir a las catacumbas'] },
  { id: 'escalerilla', a: { room: 'pb:A', at: [0.25, 0.2] }, b: { room: 'p1:k', at: [0.12, 0.8] }, kind: 'ladder', lockB: { flag: 'archivo_encontrado', text: 'Una trampilla en el piso, trabada desde abajo.' }, label: ['Subir por la escalerilla', 'Bajar por la trampilla'] },
];

// Lo que hay en cada cuarto. at = lugar aproximado (se busca el casillero libre más cercano).
export interface Spot { room: string; at: [number, number] }
export interface ItemPlace extends Spot { item: string; n?: number; doc?: never }
export interface DocPlace extends Spot { doc: string; item?: never; n?: never }
export type Place = ItemPlace | DocPlace;
const at = (room: string, x = 0.5, y = 0.5): Spot => ({ room, at: [x, y] });
export const PLACES: Place[] = [
  // Capítulo I: la habitación 7 y el ala este del primer piso.
  { ...at('p1:g', 0.3, 0.6), item: 'vela_peq' }, { ...at('p1:g', 0.55, 0.3), item: 'llave_7' }, { ...at('p1:g', 0.75, 0.65), doc: 'nota_inicial' },
  { ...at('p1:g', 0.2, 0.3), item: 'fosforo', n: 3 }, { ...at('p1:7', 0.5, 0.5), item: 'te' },
  { ...at('p1:l', 0.3, 0.5), item: 'llave_6' }, { ...at('p1:l', 0.8, 0.5), item: 'fosforo', n: 4 },
  { ...at('p1:f', 0.3, 0.5), item: 'llave_8' }, { ...at('p1:f', 0.8, 0.4), item: 'vela_peq' }, { ...at('p1:6', 0.5, 0.5), doc: 'carta_huesped6' },
  { ...at('p1:h', 0.7, 0.5), item: 'llave_9' }, { ...at('p1:8', 0.5, 0.5), item: 'fosforo', n: 3 },
  { ...at('p1:i', 0.3, 0.6), item: 'llave_10' }, { ...at('p1:9', 0.5, 0.5), item: 'te' },
  { ...at('p1:j', 0.6, 0.5), item: 'llave_1' }, { ...at('p1:0', 0.5, 0.5), item: 'vela_peq' },
  { ...at('p1:n', 0.92, 0.5), item: 'fosforo', n: 2 }, { ...at('p1:V', 0.2, 0.5), doc: 'placa_retrato' },
  // Ala oeste del primer piso.
  { ...at('p1:k', 0.6, 0.4), item: 'llave_2' }, { ...at('p1:k', 0.8, 0.7), item: 'vela_grande' }, { ...at('p1:k', 0.4, 0.75), item: 'fosforo', n: 4 },
  { ...at('p1:a', 0.7, 0.5), item: 'llave_4' }, { ...at('p1:1', 0.5, 0.5), item: 'te' },
  { ...at('p1:b', 0.6, 0.5), item: 'llave_5' }, { ...at('p1:b', 0.3, 0.4), item: 'lampara' }, { ...at('p1:2', 0.5, 0.5), item: 'aceite' },
  { ...at('p1:d', 0.7, 0.5), item: 'aceite' }, { ...at('p1:4', 0.5, 0.5), item: 'fosforo', n: 3 },
  { ...at('p1:e', 0.6, 0.5), doc: 'carta_sin_enviar' }, { ...at('p1:e', 0.3, 0.5), item: 'vela_peq' }, { ...at('p1:5', 0.5, 0.5), item: 'te' },
  { ...at('p1:3', 0.5, 0.5), item: 'agua', n: 2 },
  // Dormitorio principal y despacho.
  { ...at('p1:R', 0.2, 0.7), item: 'llave_despacho' }, { ...at('p1:R', 0.85, 0.3), item: 'llave_capilla' }, { ...at('p1:R', 0.5, 0.8), doc: 'diario_leonor' },
  { ...at('p1:O', 0.3, 0.7), doc: 'arbol_genealogico' }, { ...at('p1:O', 0.8, 0.3), item: 'llave_cripta' }, { ...at('p1:O', 0.6, 0.75), doc: 'carta_edmundo' },
  { ...at('p1:F', 0.1, 0.8), item: 'vela_grande' },
  // Planta baja.
  { ...at('pb:K', 0.5, 0.3), item: 'llave_biblioteca' }, { ...at('pb:K', 0.3, 0.7), item: 'te', n: 2 }, { ...at('pb:K', 0.8, 0.7), item: 'fosforo', n: 5 },
  { ...at('pb:D', 0.2, 0.8), doc: 'menu_ultima_cena' }, { ...at('pb:V', 0.15, 0.7), doc: 'placa_entrada' }, { ...at('pb:V', 0.85, 0.7), item: 'fosforo', n: 3 },
  { ...at('pb:1', 0.5, 0.5), item: 'vela_peq' }, { ...at('pb:2', 0.5, 0.5), doc: 'diario_criada' }, { ...at('pb:t', 0.5, 0.5), item: 'aceite' },
  { ...at('pb:3', 0.3, 0.5), item: 'linterna' }, { ...at('pb:3', 0.7, 0.5), item: 'pilas' }, { ...at('pb:3', 0.5, 0.8), item: 'llave_11' },
  { ...at('pb:L', 0.15, 0.85), doc: 'tratado_ajedrez' }, { ...at('pb:L', 0.5, 0.85), doc: 'bestiario' }, { ...at('pb:L', 0.85, 0.2), item: 'vela_grande' },
  { ...at('pb:A', 0.7, 0.4), doc: 'registro_orden' }, { ...at('pb:A', 0.5, 0.8), doc: 'manuscrito_copia' },
  { ...at('pb:d', 0.5, 0.5), item: 'fosforo', n: 4 }, { ...at('pb:e', 0.5, 0.5), item: 'agua', n: 2 }, { ...at('pb:Z', 0.9, 0.85), doc: 'carnet_baile' },
  { ...at('pb:N', 0.8, 0.7), item: 'aceite' }, { ...at('pb:N', 0.2, 0.3), item: 'te' }, { ...at('pb:M', 0.85, 0.8), item: 'vela_peq' },
  { ...at('pb:J', 0.15, 0.8), doc: 'apuntes_ajedrez' }, { ...at('pb:C', 0.15, 0.2), doc: 'confesion_ignacio' }, { ...at('pb:C', 0.85, 0.2), item: 'llave_sotano' },
  { ...at('pb:C', 0.5, 0.85), item: 'agua', n: 3 }, { ...at('pb:G', 0.8, 0.85), item: 'anillo' },
  // Segundo piso.
  { ...at('p2:u', 0.3, 0.4), doc: 'partitura' }, { ...at('p2:u', 0.7, 0.6), doc: 'dibujo_elena' }, { ...at('p2:u', 0.5, 0.85), item: 'vela_grande' },
  { ...at('p2:a', 0.6, 0.5), item: 'llave_12' }, { ...at('p2:b', 0.6, 0.5), item: 'llave_13' }, { ...at('p2:b', 0.3, 0.5), item: 'llave_14' },
  { ...at('p2:c', 0.7, 0.5), item: 'foto_2' }, { ...at('p2:c', 0.3, 0.5), doc: 'diario_rawson' },
  { ...at('p2:d', 0.6, 0.5), item: 'llave_15' }, { ...at('p2:e', 0.6, 0.5), item: 'llave_16' }, { ...at('p2:f', 0.6, 0.5), item: 'llave_17' },
  { ...at('p2:g', 0.6, 0.5), item: 'llave_18' }, { ...at('p2:h', 0.5, 0.5), doc: 'carta_huesped18' }, { ...at('p2:h', 0.8, 0.5), item: 'pilas' },
  { ...at('p2:k', 0.5, 0.5), item: 'aceite' }, { ...at('p2:k', 0.8, 0.5), item: 'fosforo', n: 4 }, { ...at('p2:2', 0.5, 0.5), item: 'te' }, { ...at('p2:6', 0.5, 0.5), item: 'agua', n: 2 },
  { ...at('p2:X', 0.8, 0.3), item: 'foto_3' }, { ...at('p2:X', 0.2, 0.8), doc: 'informe_experimentos' }, { ...at('p2:Q', 0.92, 0.8), item: 'vela_peq' },
  // Sótano, catacumbas y ritual.
  { ...at('sot:H', 0.5, 0.7), item: 'pilas' }, { ...at('sot:H', 0.2, 0.3), item: 'aceite' }, { ...at('sot:t', 0.5, 0.5), item: 'vela_grande' }, { ...at('sot:t', 0.8, 0.3), item: 'fosforo', n: 5 },
  { ...at('sot:B', 0.85, 0.2), item: 'te', n: 2 },
  { ...at('cat:o', 0.5, 0.5), doc: 'inscripcion_osario' }, { ...at('cat:o', 0.3, 0.8), item: 'agua', n: 2 }, { ...at('cat:R', 0.5, 0.25), item: 'llave_ceremonial' },
  { ...at('cat:Y', 0.7, 0.7), item: 'vela_grande' }, { ...at('cat:Q', 0.2, 0.3), item: 'te' },
  { ...at('rit:T', 0.15, 0.5), item: 'agua', n: 3 }, { ...at('rit:T', 0.85, 0.5), item: 'vela_grande' },
];

// Personajes: mayordomos, otros "perdidos" y fantasmas que hablan.
export const NPC_PLACES: Record<string, Spot> = {
  ambrosio: at('p1:V', 0.3, 0.35), bartolome: at('pb:L', 0.6, 0.6), cornelio: at('pb:D', 0.8, 0.3), teodoro: at('p2:n', 0.3, 0.5),
  ines: at('p1:c', 0.4, 0.5), funes: at('p1:F', 0.3, 0.6), matilde: at('p1:n', 0.55, 0.5),
  elena: at('p2:Q', 0.5, 0.5), leonor: at('p1:R', 0.6, 0.45), lieder: at('pb:M', 0.35, 0.4), ignacio: at('pb:C', 0.5, 0.5),
  ofelia: at('p2:X', 0.5, 0.55), aurora: at('pb:A', 0.3, 0.6), rawson: at('sot:B', 0.3, 0.5),
};

// Cosas que se usan con E (acertijos, pistas grabadas, el portal...). dialog = el diálogo que abren.
export interface ThingDef { id: string; kind: string; room: string; at: [number, number]; dialog: string; wall?: boolean }
const t = (id: string, kind: string, room: string, x: number, y: number, dialog = id, wall = false): ThingDef => ({ id, kind, room, at: [x, y], dialog, wall });
export const THINGS: ThingDef[] = [
  t('simbolo_1', 'carving', 'p1:i', 0.15, 0.25, 'simbolo'), t('simbolo_2', 'carving', 'p1:a', 0.85, 0.25, 'simbolo'), t('simbolo_3', 'carving', 'p1:d', 0.85, 0.25, 'simbolo'),
  t('retratos', 'portraits', 'p1:F', 0.5, 0.15), t('fonografo', 'phonograph', 'p1:O', 0.15, 0.25), t('estante', 'shelf', 'pb:L', 0.5, 0.15),
  t('piano', 'piano', 'pb:M', 0.5, 0.4), t('ajedrez', 'chess', 'pb:J', 0.65, 0.55), t('estatuas', 'statues', 'pb:G', 0.5, 0.45),
  t('cuerpo', 'body', 'sot:B', 0.6, 0.7), t('acertijo', 'riddle', 'cat:Q', 0.5, 0.15), t('tumba', 'tomb', 'cat:R', 0.5, 0.55),
  t('portal', 'portal', 'rit:P', 0.5, 0.4), t('retrato_cubierto', 'covered', 'p2:Q', 0.85, 0.15), t('vision_ritual', 'circle', 'rit:T', 0.5, 0.45),
  t('puerta_principal', 'exitdoor', 'pb:V', 0.5, 0.98),
];

export const START: Spot = at('p1:g', 0.45, 0.55);
// Candelabros fijos que se pueden prender con un fósforo (luz de emergencia).
export const CANDELABRAS: Spot[] = [
  at('p1:V', 0.8, 0.3), at('p1:n', 0.1, 0.5), at('p1:F', 0.9, 0.3), at('pb:V', 0.2, 0.3), at('pb:V', 0.8, 0.3), at('pb:s', 0.5, 0.5), at('pb:p', 0.5, 0.5),
  at('pb:L', 0.2, 0.3), at('pb:D', 0.5, 0.2), at('pb:C', 0.3, 0.25), at('p2:n', 0.7, 0.5), at('p2:Q', 0.1, 0.3), at('sot:c', 0.5, 0.95), at('cat:c', 0.45, 0.3), at('rit:T', 0.5, 0.9),
];
