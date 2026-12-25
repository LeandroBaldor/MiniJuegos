// Números de siete segmentos bien gruesos para la hora gigante y los segundos (la letra DSEG no viene más gruesa).
const W = 66, H = 100, T = 17, G = 1.7, M = H / 2, GAP = 11, COLON = 20;
const at = (points: number[][]) => `M${points.map(p => p.join(' ')).join('L')}Z`;
const flipX = (points: number[][]) => points.map(([x, y]) => [W - x, y]);
const flipY = (points: number[][]) => points.map(([x, y]) => [x, H - y]);
const TOP = [[G + 4, 0], [W - G - 4, 0], [W - G - 2, 2], [W - T - G, T], [T + G, T], [G + 2, 2]];
const LEFT = [[0, G + 4], [2, G + 2], [T, T + G], [T, M - T / 2 - G], [T / 2 - G / 2, M - G], [0, M - G]];
const MIDDLE = [[T / 2 + G, M], [T + G, M - T / 2], [W - T - G, M - T / 2], [W - T / 2 - G, M], [W - T - G, M + T / 2], [T + G, M + T / 2]];
const SEGMENTS: Record<string, string> = {
  a: at(TOP), b: at(flipX(LEFT)), c: at(flipX(flipY(LEFT))), d: at(flipY(TOP)), e: at(flipY(LEFT)), f: at(LEFT), g: at(MIDDLE),
};
const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

export function Digits({ text }: { text: string }) {
  let x = 0;
  const parts = [...text].map((ch, i) => {
    const left = x;
    x += (ch === ':' ? COLON : W) + GAP;
    return <path key={i} transform={`translate(${left} 0)`} d={ch === ':' ? `M0 ${M - 30}h${COLON}v${COLON}h-${COLON}ZM0 ${M + 10}h${COLON}v${COLON}h-${COLON}Z` : [...ON[Number(ch)]].map(s => SEGMENTS[s]).join('')} />;
  });
  return <svg className="ck-digits" viewBox={`0 0 ${x - GAP} ${H}`} aria-hidden="true">{parts}</svg>;
}
