// Land of Fighters: dibuja en 2D las partes del Modelo, vistas desde varios ángulos, y las junta en una sola imagen.
// Se corre con `node scripts/land-fighters/dibujar.mjs` (abre esta página, guarda el .webp y el .json).
import { BufferGeometry, Matrix4, Mesh, OrthographicCamera, Scene, ShaderMaterial, Color, Vector3, WebGLRenderer } from 'three';
import { REST } from '../../src/features/games/landFightersRig';
import { partGeometry, straight } from './body';

const A1 = straight(1), L2 = straight(2);

const glsl = (v: Vector3) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const rgb = (hex: string) => { const c = new Color(hex).convertLinearToSRGB(); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const R = REST, V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const arm = R.elbow.clone().sub(R.shoulder).normalize(), fore = R.wrist.clone().sub(R.elbow).normalize(), leg = R.knee.clone().sub(R.hip).normalize(), down = V(0, -1, 0);
// Dónde se corta cada parte (positivo = se dibuja), según el lugar en reposo `r`; y cuánta tinta lleva el contorno ahí.
const T = `dot(r - ${glsl(R.wrist)}, ${glsl(fore)})`;
interface Part { bare?: boolean; geo: 0 | 1 | 2; at: Vector3; d: Vector3; f: Vector3; box: [w: number, up: number, down: number]; keep: string; ink: string; views: number; half?: boolean; light: Vector3 }
const top = V(-0.5, 0.68, 0.5).normalize(), side = V(0.3, 0.25, 0.9).normalize();
const PARTS: Record<string, Part> = {
  trunk: { geo: 0, at: R.neck, d: down, f: V(0, 0, 1), box: [0.24, 0.13, 0.54], keep: 'min(max(1.53 - r.y, .072 - length(r - vec3(0., 1.53, -.018))), r.y - .985)', ink: 'smoothstep(1.57, 1.53, r.y) * smoothstep(.985, 1.02, r.y) * (1. - smoothstep(.13, .165, abs(r.x)) * smoothstep(1.36, 1.4, r.y))', views: 24, half: true, light: top, bare: true },
  pelvis: { geo: 0, at: R.pelvis, d: down, f: V(0, 0, 1), box: [0.2, 0.08, 0.17], keep: '1.03 - r.z * .05 - r.y', ink: 'smoothstep(.87, .91, r.y)', views: 24, half: true, light: top },
  head: { geo: 0, at: R.head, d: down, f: V(0, 0, 1), box: [0.15, 0.24, 0.05], keep: 'r.y + r.z * .6 - 1.585', ink: '1.', views: 24, half: true, light: V(-0.55, 0.2, 0.8).normalize() },
  arm: { geo: 1, at: R.shoulder, d: arm, f: V(0, 0, -1), box: [0.09, 0.08, 0.58], keep: `.012 - ${T}`, ink: `smoothstep(-.05, .02, dot(r - ${glsl(R.shoulder)}, ${glsl(arm)})) * smoothstep(.0, -.02, ${T})`, views: 24, light: side },
  fist: { geo: 1, at: A1.point(R.wrist), d: arm, f: A1.dir(V(0, 0, 1)), box: [0.085, 0.04, 0.14], keep: `${T} + .01`, ink: `smoothstep(-.02, .012, ${T})`, views: 24, light: side },
  leg: { geo: 2, at: R.hip, d: leg, f: V(0, 0, 1), box: [0.13, 0.12, 0.9], keep: 'min(r.y - .068, .036 - r.z + max(0., r.y - .13) * 3.)', ink: 'smoothstep(.93, .86, r.y) * smoothstep(.085, .115, r.y)', views: 24, light: side },
  foot: { geo: 2, at: L2.point(R.ankle), d: L2.dir(down), f: L2.dir(V(0, 0, 1)), box: [0.26, 0.06, 0.1], keep: '.118 - r.y', ink: 'smoothstep(.1, .08, r.y)', views: 24, light: top },
};

const PAINT = `
float band(float a, float b, float x) { float w = fwidth(x) * .7 + .0004; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y), mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.), f.x), f.y), f.z); }
vec3 paint(vec3 q, out float gloss) {
  vec3 p = vec3(abs(q.x), q.yz); gloss = .5; vec3 c = ${rgb('#c98a62')};
  c = mix(c, ${rgb('#b46a4c')}, .5 * exp(-pow(length((p - ${glsl(R.knee)}) * vec3(1., 1., .6)) / .05, 2.)) + .45 * exp(-pow(length(p - ${glsl(R.elbow)}) / .04, 2.)));
  float front = smoothstep(.055, .07, p.z);
  c = mix(c, ${rgb('#a0523f')}, .6 * front * (1. - smoothstep(.7, 1.05, length(vec2(p.x / .023, (p.y - 1.6215) / .0105)))));
  c = mix(c, ${rgb('#3a1a14')}, .95 * front * (1. - smoothstep(.0012, .0026, abs(p.y - 1.622 + p.x * p.x * 3.))) * (1. - smoothstep(.018, .024, p.x)));
  float line = p.y - mix(1.635, 1.752, smoothstep(-.03, .055, p.z)), w = fwidth(line) + .0015, hair = smoothstep(-w, w, line) * step(1.6, p.y);
  hair *= 1. - smoothstep(.07, .074, p.x) * (1. - smoothstep(.92, 1.05, length(vec2((p.y - 1.67) / .034, (p.z + .01) / .0215))));
  c = mix(c, ${rgb('#1c1412')}, hair * mix(.82, .98, smoothstep(1.72, 1.76, p.y)));
  float bx = clamp((p.x - .012) / .038, 0., 1.);
  c = mix(c, ${rgb('#1a1010')}, (1. - smoothstep(.7, 1.1, abs(p.y - (1.6975 + .009 * bx - .007 * bx * bx)) / mix(.0046, .002, bx))) * band(.011, .051, p.x) * step(.045, p.z));
  vec2 e = vec2(p.x - .031, p.y - 1.6815); float eye = (1. - smoothstep(.88, 1.04, length(e / vec2(.0125, e.y > 0. ? .0036 : .0046)))) * step(.066, p.z);
  c = mix(c, ${rgb('#20100c')}, .9 * step(.066, p.z) * band(-.0005, .0032, e.y) * (1. - smoothstep(.95, 1.15, length(e / vec2(.0135, .0056)))));
  c = mix(c, mix(${rgb('#e6dfd2')}, ${rgb('#22130c')}, 1. - smoothstep(.0050, .0060, length(e))), eye);
  float torso = 1. - step(.3, p.x), cuff = .655 + p.z * .12, shorts = band(cuff, 1.05, p.y) * torso * step(p.y, 1.03 - p.z * .05);
  vec3 cloth = mix(${rgb('#262a34')}, ${rgb('#c8321e')}, max(band(.992 - p.z * .05, 1.05, p.y), max(band(cuff, cuff + .014, p.y), band(-.014, .018, p.z) * step(.06, p.x) * step(p.y, .992))));
  shorts *= CLOTH; c = mix(c, cloth, shorts); gloss = mix(gloss, .25, shorts);
  vec3 a = ${glsl(fore)}; float t = dot(p - ${glsl(R.wrist)}, a), wrap = band(-.085, .068, t) * step(.4, p.x), f = fract((t + dot(p, vec3(0., .2, .35))) / .02);
  c = mix(c, ${rgb('#d6cfbf')} * mix(.5, 1., smoothstep(0., .13, f) * (1. - smoothstep(.88, 1., f))), wrap); gloss = mix(gloss, .1, wrap);
  return c * (.95 + .1 * noise(p * 45.)) * (.96 + .08 * noise(p * 170.));
}`;
const material = (p: Part) => new ShaderMaterial({
  uniforms: { mode: { value: 0 }, light: { value: p.light } },
  vertexShader: 'attribute vec3 rest; varying vec3 r, n; void main() { r = rest; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform int mode; uniform vec3 light; varying vec3 r, n;
#define CLOTH ${p.bare ? '0.' : '1.'}
${PAINT}
  void main() {
    if (${p.keep} < 0.) discard; vec3 N = normalize(n);
    if (mode == 1) { gl_FragColor = vec4(N * .5 + .5, 1.); return; }
    if (mode == 2) { gl_FragColor = vec4(vec3(clamp(${p.ink}, 0., 1.)), 1.); return; }
    float gloss; vec3 c = paint(r, gloss); float l = dot(N, light) + (noise(r * 38.) - .5) * .16 + (noise(r * 120.) - .5) * .08;
    float a = smoothstep(.36, .46, l), b = smoothstep(-.06, .06, l), h = smoothstep(.93, .97, l) * gloss, rim = smoothstep(.72, .84, 1. - N.z) * smoothstep(.1, .4, N.x * sign(light.x) * -1. + N.y * .5);
    vec3 o = c * mix(mix(vec3(.34, .29, .38), vec3(.66, .58, .62), b), vec3(1.08, 1.04, 1.), a); o = mix(o, c + .22, h * .7); o = mix(o, c * 1.15 + vec3(.13, .15, .2), rim * .55);
    gl_FragColor = vec4(o, 1.);
  }`,
});

const PX = 560, SS = 2, INK = 3; // píxeles por metro del dibujo final
export function draw() {
  const canvas = document.createElement('canvas'), gl = new WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true }); gl.setClearColor(0, 0);
  gl.outputColorSpace = 'srgb-linear' as never; // (los colores ya están como se ven)
  const geos = new Map<number, BufferGeometry>(), sheet = document.createElement('canvas'); sheet.width = 2600; sheet.height = 3600; const out = sheet.getContext('2d')!;
  let X = 0, Y = 0, row = 0; const at: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(PARTS)) {
    const geo = geos.get(p.geo) ?? partGeometry(p.geo, 0.0042); geos.set(p.geo, geo);
    const [bw, up, dn] = p.box, w = Math.ceil(bw * 2 * PX), h = Math.ceil((up + dn) * PX), W = w * SS, H = h * SS; gl.setSize(W, H, false);
    const cam = new OrthographicCamera(-w / PX / 2, w / PX / 2, up, up - h / PX, -2, 2), mat = material(p), mesh = new Mesh(geo, mat), scene = new Scene(); scene.add(mesh); mesh.matrixAutoUpdate = false;
    const f0 = p.f.clone().addScaledVector(p.d, -p.f.dot(p.d)).normalize(), rest = new Matrix4().makeBasis(p.d, f0, new Vector3().crossVectors(p.d, f0)).transpose();
    const n = p.half ? p.views / 2 + 1 : p.views, list: number[][] = [];
    for (let i = 0; i < n; i++) {
      const phi = i / p.views * Math.PI * 2, F = V(Math.sin(phi), 0, Math.cos(phi));
      mesh.matrix.makeBasis(down, F, new Vector3().crossVectors(down, F)).multiply(rest).multiply(new Matrix4().makeTranslation(p.at.clone().negate())); mesh.matrixWorldNeedsUpdate = true;
      const shot = (mode: number) => { mat.uniforms.mode.value = mode; gl.render(scene, cam); const px = new Uint8Array(W * H * 4), c = gl.getContext(); c.readPixels(0, 0, W, H, c.RGBA, c.UNSIGNED_BYTE, px); return px; };
      const col = shot(0), nor = shot(1), ink = shot(2), img = new ImageData(W, H), o = img.data, r = INK * SS;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const s = (x + y * W) * 4, t = (x + (H - 1 - y) * W) * 4;
        if (col[s + 3]) {
          let e = 0; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const q = s + (dx + dy * W) * 4; if (x + dx < 0 || x + dx >= W || !nor[q + 3]) continue; e = Math.max(e, Math.abs(nor[q] - nor[s]) + Math.abs(nor[q + 1] - nor[s + 1]) + Math.abs(nor[q + 2] - nor[s + 2])); }
          const k = 1 - 0.85 * Math.max(0, Math.min(1, (e - 48) / 60)); // las líneas de adentro (dedos, orejas, músculos)
          o[t] = col[s] * k; o[t + 1] = col[s + 1] * k; o[t + 2] = col[s + 2] * k; o[t + 3] = 255;
        } else {
          let best = 1e9, v = 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = dx * dx + dy * dy; if (d > r * r || d >= best || x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) continue; const q = s + (dx + dy * W) * 4; if (ink[q + 3]) { best = d; v = ink[q]; } }
          if (v) { o[t] = 16; o[t + 1] = 11; o[t + 2] = 14; o[t + 3] = v * Math.min(1, r - Math.sqrt(best) + 0.5); }
        }
      }
      const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; tmp.getContext('2d')!.putImageData(img, 0, 0);
      if (X + w > sheet.width) { X = 0; Y += row + 2; row = 0; }
      out.imageSmoothingQuality = 'high'; out.drawImage(tmp, X, Y, w, h); list.push([X, Y]); X += w + 2; row = Math.max(row, h);
    }
    at[name] = { w, h, x: w / 2, y: up * PX, views: p.views, at: list };
  }
  return { url: sheet.toDataURL('image/png'), height: Y + row, at };
}
(window as unknown as { __draw: typeof draw }).__draw = draw;
