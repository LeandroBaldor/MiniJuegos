// Mansión: otro mundo — los dibujos en pixel art (16 × 16; el jefe 32 × 32), escritos como texto: cada letra es un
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

// ── Personas vivas (los otros "perdidos"). Plantilla de mujer y de hombre; los colores cambian por persona.
export const WOMAN = [
  '......kkkk......',
  '.....khhhhk.....',
  '....khHhhhhk....',
  '....khsssshk....',
  '....kskssksk....',
  '....khsSSshk....',
  '...khhkssk hk...'.replace(' ', 'h'),
  '...kccckkccck...',
  '..kcccCwwCccck..',
  '..ksccccccccsk..',
  '...kcccccccck...',
  '...kcCccccCck...',
  '..kcCccccccCck..',
  '..kCccccccccCk..',
  '..kkkkkkkkkkkk..',
  '.....kbk.kbk....',
];
export const MAN = BUTLER.map((r, i) => i === 4 ? '....kWkWWkWk....' : r);

// ── Fantasmas con forma humana: pálidos, ojos blancos sin pupilas, ropa clara. Se dibujan semitransparentes.
export const GHOST_PAL: Record<string, string> = { k: '#3a4a60', i: '#eef3f9', I: '#9eb0c6', e: '#ffffff', w: '#dfe7f1', W: '#a9b9cd', q: '#c7d4e4', d: '#5a6a80' };
export const GHOST_GIRL = [
  '................',
  '.....kkkkkk.....',
  '....kqqqqqqk....',
  '...kqqiiiiqqk...',
  '...kqIeiieIqk...',
  '...kqiiiiiiqk...',
  '...kqqiddiqqk...',
  '...kqkkiikkqk...',
  '..kqkwwwwwwkqk..',
  '..kqkwWwwWwkqk..',
  '...kkwwwwwwkk...',
  '...kiwwwwwwik...',
  '...kwwwwwwwwk...',
  '..kwwWwwwwWwwk..',
  '..kWwwWwwWwwWk..',
  '...kkkkkkkkkk...',
];
export const GHOST_LADY = [
  '.....kkkkkk.....',
  '....kqqqqqqk....',
  '....kqqqqqqk....',
  '....kqiiiiqk....',
  '....kiIeeIik....',
  '....kiiiiiik....',
  '.....kiddik.....',
  '....kkwiiwkk....',
  '...kwwwWWwwwk...',
  '..kiwwwwwwwwik..',
  '..kiwwWwwWwwik..',
  '...kwwwwwwwwk...',
  '..kwwwWwwWwwwk..',
  '.kwwwwwwwwwwwwk.',
  '.kWwwWwwwwWwwWk.',
  '..kkkkkkkkkkkk..',
];
export const GHOST_MAN = [
  '......kkkk......',
  '.....kqqqqk.....',
  '....kqqqqqqk....',
  '....kqiiiiqk....',
  '....kiIeeIik....',
  '....kiiiiiik....',
  '.....kiddik.....',
  '....kkwkkwkk....',
  '...kWWkwwkWWk...',
  '..kWWqWwwWqWWk..',
  '..kiWqWwwWqWik..',
  '..kiWWWwwWWWik..',
  '...kWWWwwWWWk...',
  '...kWWWWWWWWk...',
  '....kWWkkWWk....',
  '....kddk.kddk...',
];
export const GHOST_PRIEST = [
  '................',
  '......kkkk......',
  '.....kqqqqk.....',
  '....kqiiiiqk....',
  '....kiIeeIik....',
  '....kiiiiiik....',
  '.....kiiiik.....',
  '....kddwwddk....',
  '...kdddwwdddk...',
  '..kidddddddik...',
  '..kiddddddddik..',
  '...kdddWddddk...',
  '...kddWWWdddk...',
  '...kdddWddddk...',
  '...kddddddddk...',
  '....kkkkkkkk....',
];
export const GHOST_NURSE = [
  '....kkkkkkkk....',
  '....kwwwwwwk....',
  '....kwwRRwwk....',
  '....kqiiiiqk....',
  '....kiIeeIik....',
  '....kiiiiiik....',
  '.....kiddik.....',
  '....kkWiiWkk....',
  '...kWWwwwwWWk...',
  '..kiWwwwwwwWik..',
  '..kiWwwwwwwWik..',
  '...kWwwwwwwWk...',
  '...kWWwwwwWWk...',
  '..kWWWWWWWWWWk..',
  '..kWWWWWWWWWWk..',
  '...kkkkkkkkkk...',
];
export const GHOST_CULTIST = [
  '.....kkkkkk.....',
  '....kWWWWWWk....',
  '...kWWddddWWk...',
  '...kWdiiiidWk...',
  '...kWdeiiedWk...',
  '...kWdiiiidWk...',
  '...kWWdiidWWk...',
  '...kWWWddWWWk...',
  '..kWWWWWWWWWWk..',
  '..kiWWWWWWWWik..',
  '..kiWWWqqWWWik..',
  '...kWWWqqWWWk...',
  '..kWWWWqqWWWWk..',
  '..kWWWWWWWWWWk..',
  '.kWWWWWWWWWWWWk.',
  '..kkkkkkkkkkkk..',
];
export const GHOST_MUSICIAN = GHOST_MAN.map((r, i) => i >= 12 && i <= 13 ? r.replace('kWWWWWWWWk', 'kWWWkkWWWk') : r);

// ── Demonios: cada uno distinto.
export const ALTO = [ // altísimo y flaco (16 × 32)
  '......kkkk......', '.....kzzzzk.....', '.....kzezzk.....'.replace('zez', 'eze'), '.....kzzzzk.....', '......kzzk......', '......kzzk......',
  '.....kzzzzk.....', '....kzzzzzzk....', '...kzzkzzkzzk...', '...kzk.kk.kzk...', '..kzzk.kk.kzzk..', '..kzk..kk..kzk..',
  '..kzk..kk..kzk..', '.kzzk.kzzk.kzzk.', '.kzk..kzzk..kzk.', '.kzk..kzzk..kzk.', '.kzk..kzzk..kzk.', 'kzzk..kzzk..kzzk',
  'kzk...kzzk...kzk', 'kzk...kzzk...kzk', 'kzzk..kzzk..kzzk', '.kk...kzzk...kk.', '......kzzk......', '.....kzkkzk.....',
  '.....kzk.kzk....', '.....kzk.kzk....', '....kzk...kzk...', '....kzk...kzk...', '....kzk...kzk...', '...kzk.....kzk..',
  '...kzk.....kzk..', '..kkk.......kkk.',
];
export const REPTANTE = [ // se arrastra (24 × 12)
  '........................', '..........kkkk..........', '........kkdddddk........', '.......kddddddddk.......', '..kk..kdddiiiddddk..kk..',
  '.kiik.kddeiieddddkkkiik.', 'kiiiikkdddiiiddddkiiiik.', '.kiiiiiiiiiiiiiiiiiiik..', '..kiiIiiiiiiiiiiiIiik...',
  '..kiik.kiik..kiik.kiik..', '.kiik..kik....kik..kiik.', '.kkk...kk......kk...kkk.',
];
export const CORNUDO = [ // cuernos y brazos largos (16 × 20)
  '..k..........k..', '.kwk........kwk.', '.kwWk......kWwk.', '..kwWkkkkkkWwk..', '...kkMMMMMMkk...', '...kMyMMMMyMk...',
  '...kMMMMMMMMk...', '...kMkwkwkwMk...', '....kMMMMMMk....', '..kkkMMMMMMkkk..', '.kMMkMMMMMMkMMk.', '.kMk.kMMMMk.kMk.',
  '.kMk.kmmmmk.kMk.', '.kMk.kMMMMk.kMk.', 'kMMk.kMMMMk.kMMk', 'kwk..kMkkMk..kwk', 'kk...kMk.kMk..kk', '....kMMk.kMMk...',
  '....kMk...kMk...', '...kkk.....kkk..',
];
export const IMITADOR = WOMAN.map((r, i) => i === 4 ? '....kdkddkdk....' : i === 5 ? '....khdRRdhk....' : i === 6 ? '...khhkRRkhhk...' : r);
export const SINROSTRO = [ // una sombra sin cara (16 × 20)
  '................', '......dddd......', '.....dddddd.....', '....dddddddd....', '....dddddddd....', '....dddddddd....',
  '.....dddddd.....', '...dddddddddd...', '..dddddddddddd..', '..ddd.dddd.ddd..', '..dd..dddd..dd..', '.ddd..dddd..ddd.',
  '.dd...dddd...dd.', '.d....dddd....d.', '......dddd......', '.....dd..dd.....', '.....dd..dd.....', '....dd....dd....',
  '....d......d....', '...d........d...',
];
export const ESTATUA = [ // una mujer de piedra con velo, la cara tapada con las manos (16 × 24)
  '......kkkk......', '.....kTttTk.....', '....kTttttTk....', '....kttTTttk....', '...kTtkttktTk...', '...kTtkttktTk...',
  '...kTtkttktTk...', '...kTtttttTk....', '...kTTtttTTk....', '..kTTttttttTTk..', '..kTttttttttTk..', '..kTtTttttTtTk..',
  '..kTtTttttTtTk..', '..kTttttttttTk..', '..kTTtttttTTTk..', '...kTttttttTk...', '...kTtTttTtTk...', '...kTtTttTtTk...',
  '..kTTtTttTtTTk..', '..kTttttttttTk..', '.kkkkkkkkkkkkkk.', '.kZZZZZZZZZZZZk.', '.kZTTTTTTTTTTZk.', '.kkkkkkkkkkkkkk.',
];
export const CONSUMIDO = [ // un cuerpo consumido, de ojos negros (16 × 18)
  '......kkkk......', '.....kTTTTk.....', '....kTdTTdTk....', '....kTdTTdTk....', '....kTTTTTTk....', '.....kTddTk.....',
  '......kTTk......', '....kkTTTTkk....', '...kTkTkkTkTk...', '..kTk.TkkT.kTk..', '..kTk.kTTk.kTk..', '.kTk..kTTk..kTk.',
  '.kk...kTTk...kk.', '......kTTk......', '.....kTkkTk.....', '.....kTk.kTk....', '....kTk...kTk...', '....kk.....kk...',
];
export const VELADO = [ // el Velado: una figura enorme bajo un velo negro (32 × 32)
  '...........kkkkkkkkkk...........', '.........kkddddddddddkk.........', '........kdddddddddddddddk........', '.......kddddiiiiiiiiddddk.......',
  '.......kdddiiiiiiiiiiidddk......', '......kdddiiiiiiiiiiiiidddk.....', '......kddiiiiiiiiiiiiiiiddk.....', '......kddiiIIiiiiiiIIiiiddk.....',
  '......kddiiIdiiiiiidIiiiddk.....', '......kddiiiiiiiiiiiiiiiddk.....', '......kdddiiiiiiiiiiiiidddk.....', '.....kddddddiiiiiiiiidddddk.....',
  '....kddddddddiiiiiiddddddddk....', '...kddddddddddddddddddddddddk...', '..kdddkdddddddddddddddddkdddk...', '..kddk.kddddddddddddddk.kddk....',
  '.kddk..kddddddddddddddk..kddk...', '.kddk..kddddddddddddddk..kddk...', '.kdk...kddddddddddddddk...kdk...', 'kddk...kddddddddddddddk...kddk..',
  'kdk....kddddddddddddddk....kdk..', 'kiik...kddddddddddddddk...kiik..', 'kiiik..kddddddddddddddk..kiiik..', '.kkk..kddddddddddddddddk..kkk...',
  '......kddddddddddddddddk........', '.....kddddddddddddddddddk.......', '.....kddddddddddddddddddk.......', '....kddddddddddddddddddddk......',
  '....kdddddddddddddddddddddk.....', '...kddddddddddddddddddddddk.....', '...kdddddddddddddddddddddddk....', '..kkkkkkkkkkkkkkkkkkkkkkkkkk....',
];

// ── Objetos (16 × 16).
export const ICONS: Record<string, string[]> = {
  lampara: [
    '................', '.......kk.......', '......kggk......', '.....kkkkkk.....', '....kwyYYywk....', '....kwYooYwk....', '....kwyYYywk....',
    '.....kkkkkk.....', '......kggk......', '....kkggggkk....', '...kgGggggGgk...', '...kgGggggGgk...', '....kkkkkkkk....', '................', '................', '................',
  ],
  aceite: [
    '................', '.......kk.......', '......kWWk......', '......kkkk......', '.....kWWWWk.....', '....kWyyyyWk....', '....kyYYYYyk....',
    '....kyYYYYyk....', '....kyYYYYyk....', '....kyyyyyyk....', '....kkkkkkkk....', '................', '................', '................', '................', '................',
  ],
  linterna: [
    '................', '................', '................', '..kkkkkkkk......', '.kTTTTTTTTkk....', '.kTtttttttTkkk..', '.kTtttttttTkyk..',
    '.kTtttttttTkyk..', '.kTTTTTTTTkkk...', '..kkkkkkkk......', '................', '................', '................', '................', '................', '................',
  ],
  pilas: [
    '................', '....k......k....', '...kTk....kTk...', '..kgggk..kgggk..', '..kGGGk..kGGGk..', '..kGGGk..kGGGk..', '..kgggk..kgggk..',
    '..kgggk..kgggk..', '..kGGGk..kGGGk..', '..kkkkk..kkkkk..', '................', '................', '................', '................', '................', '................',
  ],
  foto: [
    '................', '..kkkkkkkkk.....', '..kwwwwwwwwk....', '..kwZZZZZZwwk...', '..kwZWZWZZWwk...', '..kwZZWZZZwk....', '..kwZZZZZZwwk...',
    '..kwwwwwwwwwk...', '..kkkkkkkkkk....', '................', '................', '................', '................', '................', '................', '................',
  ],
  fotografia: [
    '................', '.kkkkkkkkkkkkkk.', '.kwwwwwwwwwwwwk.', '.kwZZZZZZZZZZwk.', '.kwZWZWZsZWZZwk.', '.kwZZWZZsZZWZwk.', '.kwZWWWZZWWWZwk.',
    '.kwZZZZZZZZZZwk.', '.kwwwwwwwwwwwwk.', '.kkkkkkkkkkkkkk.', '................', '................', '................', '................', '................', '................',
  ],
  sello: [
    '................', '.....kkkkk......', '....kZZZZZkk....', '...kZTtTTZZk....', '..kZTtZZtTZk....', '..kZtZeeZtZk....', '..kZtZeeZtZk....',
    '..kZTtZZtTZk....', '...kZTttTZk.....', '....kZZZZk......', '.....kkkk.......', '................', '................', '................', '................', '................',
  ],
  anillo: [
    '................', '................', '.......k........', '......kRk.......', '.....kRfRk......', '......kRk.......', '.....kgkgk......',
    '....kg...gk.....', '....kg...gk.....', '....kg...gk.....', '.....kgggk......', '......kkk.......', '................', '................', '................', '................',
  ],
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
  hierro: '#8a8a98', plata: '#e4e8f0', servicio: '#a07a4a', biblioteca: '#7a4a2a', jardin: '#5aa84a', sotano: '#6a6a74', capilla: '#e0d8c0',
  cripta: '#4a4a56', ceremonial: '#c02020', despacho: '#d8b048', lab: '#7ab0c0', huesped: '#c08a40',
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
// El ícono de un objeto (las llaves: la misma forma con distinto color).
export function iconFor(icon: string): HTMLCanvasElement {
  if (icon.startsWith('llave_')) return sprite(ICONS.llave, { X: KEY_COLORS[icon.slice(6)] ?? '#8a8a98' }, icon);
  return sprite(ICONS[icon] ?? ICONS.doc, {}, `icon-${icon}`);
}
// Un dibujo como imagen (para el menú de la derecha), agrandado sin suavizar.
const urls = new Map<string, string>();
export function iconUrl(icon: string, scale = 3) {
  const k = `${icon}@${scale}`;
  if (urls.has(k)) return urls.get(k)!;
  const src = iconFor(icon), c = document.createElement('canvas');
  c.width = src.width * scale; c.height = src.height * scale;
  const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = false; ctx.drawImage(src, 0, 0, c.width, c.height);
  const url = c.toDataURL(); urls.set(k, url); return url;
}
