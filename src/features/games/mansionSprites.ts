// Mansión Umbral: los dibujos en pixel art (16 × 16; el jefe 32 × 32), escritos como texto: cada letra es un
// color de la paleta y el punto es transparente. Se arman una sola vez en lienzos chiquitos.

export const PAL: Record<string, string> = {
  k: '#120a16', h: '#5a3420', H: '#8a5630', s: '#e3ac84', S: '#b47a5c', c: '#2b4270', C: '#1a2a4c', L: '#4366a0',
  w: '#ece4d2', W: '#a89f94', p: '#2a2030', b: '#3a2418', r: '#a01818', R: '#ff3a2a', y: '#ffe27a', Y: '#ff9a2a',
  g: '#d8b048', G: '#8a6a20', o: '#ff6a1a', n: '#4a2a1a', N: '#2a160c', v: '#6a3a8a', V: '#3e2058', u: '#7ad0ff', U: '#2a7ab8',
  e: '#ffffff', z: '#1e1e28', Z: '#3a3a4a', m: '#5a1a28', M: '#8a2a3a', i: '#c8d8e8', I: '#8ea4c0', a: '#4a8a3a', A: '#2a5a24',
  t: '#c0c0cc', T: '#70707e', f: '#ff2a1a', d: '#0a0608', x: '#ff8ab0',
};

// ── Investigador (el jugador): abrigo azul, pelo castaño.
const HEAD_DOWN = [
  '......kkkk......',
  '....kkhhhhkk....',
  '...khHHhhhhhk...',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kskssssksk...',
  '....kssSSssk....',
  '.....kkssk......',
];
const BODY_DOWN = [
  '....kckwwkck....',
  '...kccLwwcCck...',
  '..kscLcwwccCsk..',
  '..ksCLccccccsk..',
  '...kCcccccccCk..',
  '...kCcckkccCk...',
];
const HEAD_UP = [
  '......kkkk......',
  '....kkhhhhkk....',
  '...khhhhhhHhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '....khhhhhhk....',
  '.....kSssSk.....',
];
const BODY_UP = [
  '....kcccccck....',
  '...kccccccCck...',
  '..ksccccccCCsk..',
  '..ksCcccccCCsk..',
  '...kCccccccCk...',
  '...kCccCcccCk...',
];
const HEAD_SIDE = [
  '......kkkk......',
  '....kkhhhhk.....',
  '...khHhhhhhk....',
  '...khhhhhhssk...',
  '...khhhhssssk...',
  '...khhhsssksk...',
  '....khhssssk....',
  '.....kkSssk.....',
];
const BODY_SIDE = [
  '.....kcwwkk.....',
  '....kcLwwcck....',
  '....kcLccsck....',
  '....kCcccssk....',
  '....kCccccck....',
  '....kCcCccck....',
];
const LEGS_FRONT = [
  ['....kpk..kpk....', '....kbk..kbk....'],
  ['....kpk...kpk...', '....kbk...kk....'],
  ['...kpk...kpk....', '....kk...kbk....'],
];
const LEGS_SIDE = [
  ['.....kpkpk......', '.....kbkbk......'],
  ['....kpk..kpk....', '...kbk....kbk...'],
  ['......kppk......', '......kbbk......'],
];
function body(head: string[], torso: string[], legs: string[]) { return [...head, ...torso, ...legs]; }
export const PLAYER = {
  down: LEGS_FRONT.map(l => body(HEAD_DOWN, BODY_DOWN, l)),
  up: LEGS_FRONT.map(l => body(HEAD_UP, BODY_UP, l)),
  side: LEGS_SIDE.map(l => body(HEAD_SIDE, BODY_SIDE, l)),
};

// ── Mayordomo fantasma: frac negro, camisa blanca, moño. La piel es gris azulada.
export const BUTLER = [
  '......kkkk......',
  '.....kHHHHk.....',
  '....kHhhhhHk....',
  '....khsssshk....',
  '....kskssksk....',
  '....kssSSssk....',
  '.....kssssk.....',
  '....kkwkkwkk....',
  '...kzzkwwkzzk...',
  '..kzzZzwwzZzzk..',
  '..kszZzwwzZzsk..',
  '..kszzzwwzzzsk..',
  '...kzzzwwzzzk...',
  '...kzzzzzzzzk...',
  '....kzzkkzzk....',
  '....kddk.kddk...',
];
// Teodoro, con la boca cosida.
export const BUTLER_SEWN = BUTLER.map((r, i) => i === 5 ? '....ksrkrkrsk...' : r);

// ── Fantasma bueno (sábana) y malo (violeta, con ojos rojos y garras).
export const GHOST_GOOD = [
  [
    '................',
    '......kkkk......',
    '....kkiiiikk....',
    '...kiiiiiiiik...',
    '...kiikiikiik...',
    '..kiiikiikiiik..',
    '..kiiiiiiiiiik..',
    '..kiiiiikkiiik..',
    '..kiiiiiiiiiik..',
    '.kiiiiiiiiiiiik.',
    '.kiiIiiiiiiIiik.',
    '.kiiiiiiiiiiiik.',
    '.kIiiiiiiiiiiIk.',
    '.kIiIiiIiiIiIk..',
    '..kk.kk.kkk.kk..',
    '................',
  ],
  [
    '................',
    '......kkkk......',
    '....kkiiiikk....',
    '...kiiiiiiiik...',
    '...kiikiikiik...',
    '..kiiikiikiiik..',
    '..kiiiiiiiiiik..',
    '..kiiiiikkiiik..',
    '..kiiiiiiiiiik..',
    '.kiiiiiiiiiiiik.',
    '.kiiIiiiiiiIiik.',
    '.kiiiiiiiiiiiik.',
    '.kIiiiiiiiiiiIk.',
    '..kIiiIiiIiiIik.',
    '..kk.kkk.kk.kk..',
    '................',
  ],
];
export const GHOST_BAD = [
  [
    '......kkkk......',
    '....kkvvvvkk....',
    '...kvvvvvvvvk...',
    '...kvRRvvRRvk...',
    '..kvvRfvvfRvvk..',
    '..kvvvvvvvvvvk..',
    '..kvvkekekvvvk..',
    'kk.kvkdddkvvk.kk',
    'kvkkvvkekvvvkkvk',
    '.kvvvvvvvvvvvvk.',
    '..kkvVvvvvVvkk..',
    '...kvvvvvvvvk...',
    '...kVvvvvvvVk...',
    '...kvVvVvvVvk...',
    '....kk.kk.kk....',
    '................',
  ],
  [
    '......kkkk......',
    '....kkvvvvkk....',
    '...kvvvvvvvvk...',
    '...kvRRvvRRvk...',
    '..kvvRfvvfRvvk..',
    '..kvvvvvvvvvvk..',
    '..kvvkekekvvvk..',
    '.kk.kvdddkvvk.k.',
    'kvkkvvkekvvvkkvk',
    'k.kvvvvvvvvvvk.k',
    '..kkvVvvvvVvkk..',
    '...kvvvvvvvvk...',
    '...kVvvvvvvVk...',
    '....kVvvVvvVk...',
    '.....kk.kk.k....',
    '................',
  ],
];

// ── Diablillo: rojo, con cuernos, cola y ojos amarillos.
export const IMP = [
  [
    '................',
    '...k........k...',
    '...kwk....kwk...',
    '....kwkkkkwk....',
    '....kMMMMMMk....',
    '...kMyykkyyMk...',
    '...kMMMMMMMMk...',
    '...kMkwkwkwMk...',
    '....kkMMMMkk....',
    '..kMk.kMMk.kMk..',
    '..kMMkMMMMkMMk..',
    '...kkkMmmMkkk...',
    '.....kMMMMk..kk.',
    '.....kMkkMkkMk..',
    '....kMk..kMkk...',
    '....kk....kk....',
  ],
  [
    '................',
    '...k........k...',
    '...kwk....kwk...',
    '....kwkkkkwk....',
    '....kMMMMMMk....',
    '...kMyykkyyMk...',
    '...kMMMMMMMMk...',
    '...kMkwkwkwMk...',
    '....kkMMMMkk....',
    '...kMkkMMkkMk...',
    '..kMMkMMMMkMMk..',
    '..kk.kMmmMk.kk..',
    '.....kMMMMk.kk..',
    '.....kMkkMkkMk..',
    '.....kMkkMkk....',
    '.....kk..kk.....',
  ],
];

// ── Sabueso infernal (de costado, mirando a la derecha).
export const HOUND = [
  [
    '................',
    '................',
    '................',
    '...........k.k..',
    '..........kZkZk.',
    '.........kzzzzzk',
    '.k.......kzfzzzk',
    'kzk.....kzzzzzRk',
    '.kzkkkkkzzzzkRRk',
    '..kzzzzzzzzzkkk.',
    '..kzzZzzzzzzzk..',
    '..kzzzzzzzzzzk..',
    '...kzzkkkkzzk...',
    '...kzk....kzk...',
    '..kzk......kzk..',
    '..kk........kk..',
  ],
  [
    '................',
    '................',
    '................',
    '...........k.k..',
    '..........kZkZk.',
    '.........kzzzzzk',
    '..k......kzfzzzk',
    '.kzk....kzzzzzRk',
    '..kzkkkkzzzzzkRk',
    '..kzzzzzzzzzzkk.',
    '..kzzZzzzzzzzk..',
    '..kzzzzzzzzzzk..',
    '...kzzzkkzzzk...',
    '....kzzk.kzk....',
    '.....kzk.kzk....',
    '.....kk...kk....',
  ],
];

// ── Elena (nena fantasma: pelo largo, vestido) y el Padre Ignacio (sotana).
export const GIRL = [
  '................',
  '.....kkkkkk.....',
  '....kIIIIIIk....',
  '...kIIiiiiIIk...',
  '...kIikiikiIk...',
  '...kIiiiiiiIk...',
  '...kIIiiiiIIk...',
  '...kIkkiikkIk...',
  '..kIkuuuuuukIk..',
  '..kIkuUuuUukIk..',
  '...kkuuuuuukk...',
  '...kiuuuuuuik...',
  '...kuuuuuuuuk...',
  '..kuuUuuuuUuuk..',
  '..kkkkkkkkkkkk..',
  '.....kik.kik....',
];
export const PRIEST = [
  '................',
  '......kkkk......',
  '.....kIIIIk.....',
  '....kIiiiiIk....',
  '....kikiikik....',
  '....kiiiiiik....',
  '.....kiiiik.....',
  '....kzzeezzk....',
  '...kzzzeezzzk...',
  '..kizzzZZzzzik..',
  '..kizzzzzzzzik..',
  '...kzzzgzzzzk...',
  '...kzzggggzzk...',
  '...kzzzgzzzzk...',
  '...kzzzzzzzzk...',
  '....kkkkkkkk....',
];

// ── El jefe: Malaquías convertido en demonio (32 × 32).
export const BOSS = [
  '................................',
  '....kk....................kk....',
  '...kwwk..................kwwk...',
  '...kwWwk................kwWwk...',
  '....kwWwk......kk......kwWwk....',
  '.....kwWwkk..kkMMkk..kkwWwk.....',
  '......kkWwkkkMMMMMMkkkwWkk......',
  '........kkMMMMMMMMMMMMMMkk......',
  '.......kMMMMMMMMMMMMMMMMMMk.....',
  '......kMMMyyyMMMMMMMMyyyMMMk....',
  '......kMMMyRRkMMMMMMkRRyMMMk....',
  '......kMMMMyykMMMMMMkyyMMMMk....',
  '.......kMMMMMMMMkkMMMMMMMMk.....',
  '.......kMMMkwkwkwkwkwkwMMMk.....',
  '........kMMkkdddddddkkMMk.......',
  '...kk....kMMkwkwkwkwkMMk....kk..',
  '..kmmk....kkMMMMMMMMkk.....kmmk.',
  '.kmMMmk..kvvkkMMMMkkvvk...kmMMmk',
  '.kmMMMmkkvvvvvkkkkvvvvvk.kmMMMmk',
  'kmMkMMMmvvvvvvvvvvvvvvvvkmMMkMmk',
  'kmk.kMMvvvvVvvvggvvvVvvvvMMk.kmk',
  'kk..kMMvvvvVvvgyygvvVvvvvMMk..kk',
  '....kMMvvvvVvvvggvvvVvvvvMMk....',
  '....kMMkvvvVvvvvvvvvVvvvkMMk....',
  '....kmmkvvvVvvvvvvvvVvvvkmmk....',
  '.....kk.kvvVvvvvvvvvVvvk.kk.....',
  '........kvvVvvvvvvvvVvvk........',
  '.......kvvvVvvvvvvvvVvvvk.......',
  '.......kvvVvvvvvvvvvvVvvk.......',
  '......kvvvVvvvvvvvvvvVvvvk......',
  '......kMMkkMMk.....kMMkkMMk.....',
  '......kkk..kkk.....kkk..kkk.....',
];

// ── Objetos (16 × 16).
export const ICONS: Record<string, string[]> = {
  vela: [
    '................', '.......y........', '......yYy.......', '......yYy.......', '.......o........', '......kwk.......',
    '.....kwwWk......', '.....kwwWk......', '.....kwwWk......', '.....kwwWk......', '.....kwwWk......', '...kkkwwWkkk....',
    '..kGggggggGGk...', '..kGgggggggGk...', '...kkkkkkkkk....', '................',
  ],
  fosforos: [
    '................', '................', '.......Y.Y......', '......kRkRk.....', '......kWkWk.....', '...kkkkWkWkkkk..',
    '..krrrrrrrrrrrk.', '..krwwwwwwwwrrk.', '..krwRRwRRwwrrk.', '..krwwwwwwwwrrk.', '..krrrrrrrrrrrk.', '..kTTTTTTTTTTTk.',
    '..krrrrrrrrrrrk.', '...kkkkkkkkkkk..', '................', '................',
  ],
  cabo: [
    '................', '................', '................', '................', '................', '.......k........',
    '......kwk.......', '.....kwwWk......', '.....kwwWk......', '.....kwwWk......', '....kwwwwWk.....', '...kwwwwwwWk....',
    '...kWwwwwWWk....', '....kkkkkkk.....', '................', '................',
  ],
  te: [
    '................', '.......W...W....', '......W...W.....', '.......W...W....', '................', '...kkkkkkkkk....',
    '..kwwwwwwwwwkkk.', '..kwnnnnnnnwk.k.', '..kwnnnnnnnwk.k.', '..kwwnnnnnwwkkk.', '...kwwwwwwwk....', '....kwwwwwk.....',
    '.kkkkkkkkkkkkk..', '.kWwwwwwwwwwWk..', '..kkkkkkkkkkk...', '................',
  ],
  crucifijo: [
    '................', '.......kk.......', '......kgGk......', '......kgGk......', '...kkkkgGkkkk...', '..kggggggggGGk..',
    '..kGGGGggGGGGk..', '...kkkkgGkkkk...', '......kgGk......', '......kgGk......', '......kgGk......', '......kgGk......',
    '......kgGk......', '......kGGk......', '.......kk.......', '................',
  ],
  agua: [
    '................', '......kkkk......', '......kWWk......', '......kkkk......', '.....kiiiik.....', '....kiiiiiik....',
    '...kuuuuuuuuk...', '...kuueuuuuuk...', '...kuueuugguk...', '...kuuuugyguk...', '...kUuuuugguk...', '...kUUuuuuuUk...',
    '....kUUUUUUk....', '.....kkkkkk.....', '................', '................',
  ],
  llave: [
    '................', '................', '...kkkk.........', '..kXXXXk........', '.kXXkkXXk.......', '.kXk..kXkkkkkkk.',
    '.kXk..kXXXXXXXXk', '.kXXkkXXkkkXkXk.', '..kXXXXk...kXkXk', '...kkkk.....k.k.', '................', '................',
    '................', '................', '................', '................',
  ],
  pendulo: [
    '................', '.......kk.......', '.......kGk......', '.......kGk......', '.......kGk......', '.......kGk......',
    '.......kGk......', '.......kGk......', '.....kkkgkk.....', '....kgggyggk....', '...kgggyyyggk...', '...kgggyyyGgk...',
    '...kGgggyggGk...', '....kGGgggGk....', '.....kkkkkk.....', '................',
  ],
  muneca: [
    '................', '.....kkkkk......', '....kYYYYYk.....', '...kYwwwwwYk....', '...kYwkwwkYk....', '...kYwwwwwYk....',
    '....kwwRwwk.....', '..kk.kkkkk.kk...', '.kwwkRRRRRkwwk..', '..kkkRwRwRkkk...', '....kRRRRRk.....', '....kRwRwRRk....',
    '...kRRRRRRRk....', '....kwk.kwk.....', '....kkk.kkk.....', '................',
  ],
  relicario: [
    '.......k........', '......kTk.......', '.....kT.Tk......', '....kT...Tk.....', '.....kTkTk......', '.....kkTkk......',
    '....kttttTk.....', '...kttTTttTk....', '..kttTxxTttTk...', '..ktTxsSxTtTk...', '..ktTxSSxTtTk...', '..kttTxxTttTk...',
    '...kttTTttTk....', '....kttttTk.....', '.....kkkkk......', '................',
  ],
  codice: [
    '................', '..kkkkkkkkkkk...', '.kzzzzzzzzzzzk..', '.kzMzzzzzzzMzkw.', '.kzzzzRRRzzzzkw.', '.kzzzRzRzRzzzkw.',
    '.kzzRRRRRRRzzkw.', '.kzzzRzRzRzzzkw.', '.kzzzzRRRzzzzkw.', '.kzzzzzRzzzzzkw.', '.kzMzzzzzzzMzkw.', '.kzzzzzzzzzzzkw.',
    '..kkkkkkkkkkkkw.', '...wwwwwwwwwww..', '................', '................',
  ],
  lagrima: [
    '................', '.......k........', '.......k........', '......kuk.......', '......kuk.......', '.....kuuuk......',
    '.....kuuuk......', '....kueuuuk.....', '...kuueuuuuk....', '...kueuuuuuk....', '...kuuuuuuUk....', '...kuuuuuUUk....',
    '....kuuuUUk.....', '.....kkkkk......', '................', '................',
  ],
  doc: [
    '................', '...kkkkkkkkk....', '...kwwwwwwwWk...', '...kwkkkkkwWk...', '...kwwwwwwwWk...', '...kwkkkkwwWk...',
    '...kwwwwwwwWk...', '...kwkkkkkwWk...', '...kwwwwwwwWk...', '...kwkkkwwwWk...', '...kwwwwwwwWk...', '...kwwwwkkkWk...',
    '...kWwwwwwrrWk..', '...kkkkkkkrrk...', '................', '................',
  ],
};
export const KEY_COLORS: Record<string, string> = {
  llave_hierro: '#8a8a98', llave_plata: '#e4e8f0', llave_invernadero: '#5aa84a', llave_dorada: '#f0c040', llave_sotano: '#c02020',
};

// Arma un lienzo con un dibujo (con colores cambiados si hace falta).
const cache = new Map<string, HTMLCanvasElement>();
export function sprite(rows: string[], swap: Record<string, string> = {}, cacheKey?: string): HTMLCanvasElement {
  const k = cacheKey ?? rows.join('') + JSON.stringify(swap);
  const hit = cache.get(k);
  if (hit) return hit;
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = swap[ch] ?? PAL[ch];
      if (!color) continue;
      ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1);
    }
  });
  cache.set(k, c);
  return c;
}
export function iconFor(item: string): HTMLCanvasElement {
  if (item.startsWith('llave_')) return sprite(ICONS.llave, { X: KEY_COLORS[item] ?? '#8a8a98' }, item);
  return sprite(ICONS[item] ?? ICONS.doc, {}, `icon-${item}`);
}
// Un dibujo como imagen (para el menú de la derecha), agrandado sin suavizar.
const urls = new Map<string, string>();
export function iconUrl(item: string, scale = 3) {
  const k = `${item}@${scale}`;
  if (urls.has(k)) return urls.get(k)!;
  const src = iconFor(item), c = document.createElement('canvas');
  c.width = src.width * scale; c.height = src.height * scale;
  const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, c.width, c.height);
  const url = c.toDataURL(); urls.set(k, url); return url;
}
