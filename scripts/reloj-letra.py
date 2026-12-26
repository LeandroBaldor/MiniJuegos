# Genera la letra de puntos del reloj (src/features/clock/assets/RelojPuntos*.woff2): cuadraditos en una grilla de 7 de
# alto, como la referencia del usuario. Uso: pip install fonttools brotli && python3 scripts/reloj-letra.py
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
P = 100  # paso de la grilla
G = {
'A':'.xx. x..x x..x x..x xxxx x..x x..x','B':'xxx. x..x x..x xxx. x..x x..x xxx.','C':'.xx. x..x x... x... x... x..x .xx.','D':'xxx. x..x x..x x..x x..x x..x xxx.',
'E':'xxxx x... x... xxx. x... x... xxxx','F':'xxxx x... x... xxx. x... x... x...','G':'.xx. x..x x... x... x.xx x..x .xx.','H':'x..x x..x x..x xxxx x..x x..x x..x',
'I':'xxx .x. .x. .x. .x. .x. xxx','J':'...x ...x ...x ...x x..x x..x .xx.','K':'x..x x..x x.x. xx.. x.x. x..x x..x','L':'x... x... x... x... x... x... xxxx',
'M':'x...x xx.xx x.x.x x...x x...x x...x x...x','N':'x..x x..x xx.x x.xx x..x x..x x..x','O':'.xx. x..x x..x x..x x..x x..x .xx.','P':'xxx. x..x x..x xxx. x... x... x...',
'Q':'.xx. x..x x..x x..x x..x x.x. .x.x','R':'xxx. x..x x..x xxx. x..x x..x x..x','S':'.xx. x..x x... .xx. ...x x..x .xx.','T':'xxxxx ..x.. ..x.. ..x.. ..x.. ..x.. ..x..',
'U':'x..x x..x x..x x..x x..x x..x .xx.','V':'x...x x...x x...x x...x x...x .x.x. ..x..','W':'x...x x...x x...x x...x x.x.x x.x.x .x.x.','X':'x..x x..x x..x .xx. x..x x..x x..x',
'Y':'x..x x..x x..x .xxx ...x x..x .xx.','Z':'xxxx ...x ...x .xx. x... x... xxxx',
'0':'.xx. x..x x..x x..x x..x x..x .xx.','1':'.x. xx. .x. .x. .x. .x. xxx','2':'.xx. x..x ...x ..x. .x.. x... xxxx','3':'.xx. x..x ...x .xx. ...x x..x .xx.','4':'x..x x..x x..x xxxx ...x ...x ...x',
'5':'xxxx x... xxx. ...x ...x x..x .xx.','6':'.xx. x... x... xxx. x..x x..x .xx.','7':'xxxx ...x ...x ..x. .x.. .x.. .x..','8':'.xx. x..x x..x .xx. x..x x..x .xx.','9':'.xx. x..x x..x .xxx ...x ...x .xx.',
'.':'. . . . . . x','/':'....x ....x ...x. ..x.. .x... x.... x....',':':'. . x . . x .','-':'... ... ... xxx ... ... ...','%':'xx..x xx..x ...x. ..x.. .x... x..xx x..xx',
'¡':'x . x x x x x','!':'x x x x x . x','¿':'..x. .... ..x. .x.. x... x..x .xx.','?':'.xx. x..x ...x ..x. .x.. .... .x..','’':'x x . . . . .','‹':'... ..x .x. x.. .x. ..x ...','×':'..... x...x .x.x. ..x.. .x.x. x...x .....',
'(':'.x x. x. x. x. x. .x',')':'x. .x .x .x .x .x x.','+':'..... ..x.. ..x.. xxxxx ..x.. ..x.. .....',
}
cells = {k: [(x, 6 - y) for y, r in enumerate(v.split()) for x, c in enumerate(r) if c == 'x'] for k, v in G.items()}
width = {k: len(v.split()[0]) for k, v in G.items()}
cells[','] = [(1, 0), (0, -1)]; width[','] = 2
for base, acc in zip('AEIOU', 'ÁÉÍÓÚ'): cells[acc] = cells[base] + [(1, 8), (2, 9)]; width[acc] = width[base]
cells['Ü'] = cells['U'] + [(0, 8), (3, 8)]; width['Ü'] = 4
cells['Ñ'] = cells['N'] + [(0, 8), (1, 9), (2, 8), (3, 9)]; width['Ñ'] = 4
cells[' '] = []; width[' '] = 2
# Dos versiones: con los puntos separados (títulos y fecha) y con los puntos pegados, más llena, para la letra chica
# (a 20 px cada punto mide 2 px: la separación no se ve y solo apagaría el color).
def build(S, family, file):
  order, cmap, glyphs, adv = ['.notdef'], {}, {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (500, 0)}
  for ch, dots in cells.items():
      name = f'u{ord(ch):04X}'; pen = TTGlyphPen(None); m = (P - S) / 2
      for x, y in dots:
          a, b = x * P + m, y * P + m
          pen.moveTo((a, b)); pen.lineTo((a, b + S)); pen.lineTo((a + S, b + S)); pen.lineTo((a + S, b)); pen.closePath()
      order.append(name); glyphs[name] = pen.glyph(); adv[name] = ((width[ch] + 1) * P, 0); cmap[ord(ch)] = name
      if ch.lower() != ch: cmap[ord(ch.lower())] = name  # no hay minúsculas: se ven como mayúsculas
  cmap[0xA0] = cmap[32]; cmap[ord("'")] = cmap[ord('’')]
  fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
  g = fb.font['glyf']; fb.setupHorizontalMetrics({n: (w, getattr(g[n], 'xMin', 0) or 0) for n, (w, _) in adv.items()})
  fb.setupHorizontalHeader(ascent=950, descent=-150); fb.setupNameTable({'familyName': family, 'styleName': 'Regular'})
  fb.setupOS2(sTypoAscender=950, sTypoDescender=-150, sTypoLineGap=0, usWinAscent=1000, usWinDescent=150, sCapHeight=700); fb.setupPost()
  fb.font.flavor = 'woff2'; fb.save(f'src/features/clock/assets/{file}.woff2')

build(86, 'Reloj Puntos', 'RelojPuntos')
build(100, 'Reloj Puntos Chica', 'RelojPuntosChica')
