// Números de siete segmentos gruesos para la hora gigante y los segundos. Cada segmento es una vaina orgánica, como un
// hueso, con el centro más encendido (versión biomecánica; las medidas son las mismas que en la versión anterior).
const W = 66, H = 100, T = 18, GAP = 11, COLON = 20;
// Una vaina de (x1, y1) a (x2, y2): puntas finas, el medio ancho y los bordes curvos.
function pod(x1: number, y1: number, x2: number, y2: number) {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, r = T / 2;
  const p = (along: number, side: number) => `${(x1 + ux * along - uy * side).toFixed(2)} ${(y1 + uy * along + ux * side).toFixed(2)}`;
  const k = r * 1.35;
  return { d: `M${p(0, 0)}Q${p(k * .4, r * .95)} ${p(k, r)}Q${p(len / 2, r * .86)} ${p(len - k, r)}Q${p(len - k * .4, r * .95)} ${p(len, 0)}Q${p(len - k * .4, -r * .95)} ${p(len - k, -r)}Q${p(len / 2, -r * .86)} ${p(k, -r)}Q${p(k * .4, -r * .95)} ${p(0, 0)}Z`,
    core: `M${p(k * .8, 0)}L${p(len - k * .8, 0)}` };
}
const r = T / 2, G = 3.4, M = H / 2;
const SEGMENTS: Record<string, ReturnType<typeof pod>> = {
  a: pod(r + G - 3, r, W - r - G + 3, r), g: pod(r + G, M, W - r - G, M), d: pod(r + G - 3, H - r, W - r - G + 3, H - r),
  f: pod(r, r + G - 1, r, M - G), b: pod(W - r, r + G - 1, W - r, M - G), e: pod(r, M + G, r, H - r - G + 1), c: pod(W - r, M + G, W - r, H - r - G + 1),
};
const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const DOT = COLON / 2;

export function Digits({ text }: { text: string }) {
  let x = 0;
  const parts = [...text].map((ch, i) => {
    const left = x;
    x += (ch === ':' ? COLON : W) + GAP;
    if (ch === ':') return <g key={i} transform={`translate(${left} 0)`}>{[30, 70].map(y => <ellipse key={y} cx={DOT} cy={y} rx={DOT} ry={DOT + 1.5} />)}</g>;
    const on = [...ON[Number(ch)]];
    return <g key={i} transform={`translate(${left} 0)`}>
      <path d={Object.keys(SEGMENTS).filter(s => !on.includes(s)).map(s => SEGMENTS[s].d).join('')} className="ck-seg-off" />
      <path d={on.map(s => SEGMENTS[s].d).join('')} /><path d={on.map(s => SEGMENTS[s].core).join('')} className="ck-seg-core" />
    </g>;
  });
  return <svg className="ck-digits" viewBox={`0 0 ${x - GAP} ${H}`} aria-hidden="true">{parts}</svg>;
}
