// Land of Fighters: la escena en 3D (los personajes, la luz, el hangar y la cámara). Se carga recién al entrar al juego.
import {
  ACESFilmicToneMapping, BackSide, Bone, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  MirroredRepeatWrapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RingGeometry, Scene, ShadowMaterial, Skeleton as Bones3, SkinnedMesh, SphereGeometry, SRGBColorSpace,
  TextureLoader, Vector3, WebGLRenderer, type Texture,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import backdropUrl from './assets/land-machines/fondos/fondo-13.webp';
import { ARENA, newFighter, noFighterInput, stepFighter, type CharacterId, type Fighter } from './landFighters';
import { packCharacter, unpack, type Packed } from './landFightersPack';
import { BONES, HUMAN, REST, blend, newBlender, newSkeleton, restOf, solve, type BoneName, type Frame } from './landFightersRig';
import { F11_FRAME, RED_FRAME } from './landFightersRobots';

const glsl = (v: Vector3) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const rgb = (hex: string) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
// La piel y la ropa se pintan según el lugar del cuerpo en reposo, así los bordes salen nítidos aunque el cuerpo se doble.
function bodyMaterial() {
  const m = new MeshStandardMaterial({ roughness: 0.62, metalness: 0, envMapIntensity: 0.5 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; float gRough;
      float band(float a, float b, float x) { float w = fwidth(x) * .7 + .0004; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = vec3(abs(vRest.x), vRest.yz); gRough = .6;
      vec3 skin = ${rgb('#c98f6b')};
      skin = mix(skin, ${rgb('#b9745a')}, .5 * exp(-pow(length((p - ${glsl(REST.knee)}) * vec3(1.,1.,.6)) / .05, 2.)) + .45 * exp(-pow(length(p - ${glsl(REST.elbow)}) / .04, 2.)));
      float front = smoothstep(.055, .07, p.z);
      skin = mix(skin, ${rgb('#a9604f')}, .6 * front * (1. - smoothstep(.7, 1.05, length(vec2(p.x / .023, (p.y - 1.6215) / .0105)))));
      skin = mix(skin, ${rgb('#4a231d')}, .8 * front * (1. - smoothstep(.0008, .0022, abs(p.y - 1.622 + p.x * p.x * 3.))) * (1. - smoothstep(.018, .024, p.x)));
      vec3 c = skin;
      // el pelo, rapado a los costados
      float hair = max(p.y - (1.748 - smoothstep(.03, .078, p.x) * .02), 0.) > 0. && p.z < .09 ? 1. : 0.;
      float line = p.y - mix(1.635, 1.752, smoothstep(-.03, .055, p.z)); float w = fwidth(line) + .003;
      hair = smoothstep(-w, w, line) * step(1.6, p.y); float ear = smoothstep(.07, .074, p.x) * (1. - smoothstep(.92, 1.05, length(vec2((p.y - 1.67) / .034, (p.z + .01) / .0215))));
      hair *= 1. - ear;
      c = mix(c, ${rgb('#1a1310')}, hair * mix(.8, .97, smoothstep(1.72, 1.76, p.y)));
      float bx = clamp((p.x - .012) / .038, 0., 1.); float brow = (1. - smoothstep(.7, 1.1, abs(p.y - (1.6975 + .009 * bx - .007 * bx * bx)) / mix(.0036, .0014, bx))) * band(.012, .05, p.x) * step(.045, p.z); c = mix(c, ${rgb('#1a1310')}, brow * .9);
      // los ojos
      vec2 e = vec2(p.x - .031, p.y - 1.6815); float eye = (1. - smoothstep(.88, 1.04, length(e / vec2(.0125, e.y > 0. ? .0036 : .0046)))) * step(.066, p.z);
      c = mix(c, ${rgb('#2a1712')}, .75 * step(.066, p.z) * band(-.0005, .0028, e.y) * (1. - smoothstep(.95, 1.15, length(e / vec2(.0132, .0052)))));
      vec3 ey = mix(${rgb('#cfc8be')}, ${rgb('#2c1a10')}, 1. - smoothstep(.0052, .0062, length(e))); c = mix(c, ey, eye);
      // el short
      float torso = 1. - step(.3, p.x); float cuff = .655 + p.z * .12;
      float shorts = band(cuff, 1.028 - p.z * .05, p.y) * torso; vec3 cloth = ${rgb('#20242d')};
      cloth = mix(cloth, ${rgb('#e2541b')}, max(band(.992 - p.z * .05, 1.03, p.y), max(band(cuff, cuff + .012, p.y), band(-.012, .016, p.z) * step(.06, p.x) * step(p.y, .992))));
      c = mix(c, cloth, shorts); gRough = mix(gRough, .85, shorts);
      // las vendas de las manos
      vec3 a = normalize(${glsl(REST.wrist.clone().sub(REST.elbow))}); float t = dot(p - ${glsl(REST.wrist)}, a); float arm = step(.4, p.x);
      float wrap = band(-.085, .068, t) * arm; float f = fract((t + dot(p, vec3(.0, .2, .35))) / .017); float edge = smoothstep(.0, .14, f) * (1. - smoothstep(.9, 1., f));
      c = mix(c, ${rgb('#d9d4c8')} * mix(.62, 1., edge), wrap); gRough = mix(gRough, .92, wrap);
      gRough = mix(gRough, .5, hair); gRough = mix(gRough, .15, eye);
      diffuseColor.rgb = c * .66;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
  };
  return m;
}

// Las placas de los robots: pintura gastada, con el metal a la vista en los filos y mugre en los rincones.
function plateMaterial() {
  const m = new MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 finish; attribute vec3 edge; varying vec4 vFinish; varying vec3 vEdge, vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish; vEdge = edge; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFinish; varying vec3 vEdge, vAt; float gMetal, gRough;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
        return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y), mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gMetal = vFinish.x; gRough = vFinish.y; float worn = step(vFinish.z, .01) * step(vFinish.y, .79);
      float n = noise(vAt * 24.) * .6 + noise(vAt * 70.) * .4, d = min(vEdge.x, min(vEdge.y, vEdge.z));
      vec3 c = diffuseColor.rgb; float band = step(.5, fract((vAt.z + vAt.y * .8) * 11.)); c = mix(c, mix(c, vec3(.016), band), vFinish.w);
      c *= mix(1., .45 + .95 * n, worn);
      float chip = smoothstep(.71, .76, noise(vAt * 46.) * .7 + noise(vAt * 130.) * .3) * worn; c = mix(c, vec3(.045, .04, .042), chip * .8); // saltaduras de pintura
      c *= mix(1., mix(.4, 1., smoothstep(.0, .028, d)), worn); // mugre cerca de los bordes
      float w = max(fwidth(d), .0002), rim = (1. - smoothstep(.0012, .0022 + w, d + (n - .42) * .007)) * worn; // el filo pelado
      c = mix(c, c * 1.6 + vec3(.2, .19, .18), rim * .8); gMetal = mix(gMetal, .8, rim); gRough = mix(gRough + (n - .5) * .25, .3, rim); gRough = mix(gRough, .8, chip);
      diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vFinish.z;');
  };
  return m;
}
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!;
  x.fillStyle = '#3a414d'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * 0.045})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 5, 1 + Math.random() * 2); }
  x.strokeStyle = '#262b34'; x.lineWidth = 5; x.strokeRect(0, 0, 512, 512); x.strokeStyle = '#4b5463'; x.lineWidth = 1.5; x.strokeRect(5, 5, 502, 502);
  x.fillStyle = '#272c35'; for (const [a, b] of [[24, 24], [488, 24], [24, 488], [488, 488]]) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(24, 24); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// ------------------------------------------------------------------ Los personajes
// Las mallas se arman una sola vez, aparte (en un "worker"), y quedan guardadas.
const made = new Map<string, Promise<BufferGeometry[]>>(), bonesOf = new Map<string, Packed['bone'][]>();
let worker: Worker | null = null; const waiting = new Map<string, (p: Packed[]) => void>();
function meshes(id: CharacterId, detail: number): Promise<BufferGeometry[]> {
  const key = `${id}:${detail}`, old = made.get(key); if (old) return old;
  const p = new Promise<Packed[]>(ok => {
    const here = () => ok(packCharacter(id, detail)); if (typeof Worker === 'undefined') { here(); return; }
    if (!worker) { worker = new Worker(new URL('./landFightersWorker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ key: string; packed: Packed[] }>) => { waiting.get(e.data.key)?.(e.data.packed); waiting.delete(e.data.key); }; }
    waiting.set(key, ok); worker.onerror = () => { for (const [k, done] of waiting) { const [i, d] = k.split(':'); done(packCharacter(i as CharacterId, Number(d))); } waiting.clear(); };
    worker.postMessage({ key, id, detail });
  }).then(list => { bonesOf.set(key, list.map(x => x.bone)); return list.map(unpack); });
  made.set(key, p); return p;
}
const FRAMES: Record<CharacterId, Frame> = { modelo: HUMAN, red: RED_FRAME, f11: F11_FRAME };
interface Model { root: Group; bones: Record<BoneName, Bone>; update: (f: Fighter, time: number, dt: number) => void; ghost: (on: boolean) => void; joints: (b: BoneName) => Vector3; dispose: () => void }
async function createModel(id: CharacterId, detail: number): Promise<Model> {
  const list = await meshes(id, detail), which = bonesOf.get(`${id}:${detail}`)!, frame = FRAMES[id], root = new Group(), material = id === 'modelo' ? bodyMaterial() : plateMaterial();
  const bones = Object.fromEntries(BONES.map(n => { const b = new Bone(); b.name = n; b.position.copy(restOf(n, frame.rest)); return [n, b]; })) as Record<BoneName, Bone>, all = BONES.map(n => bones[n]);
  let skin: SkinnedMesh | null = null;
  if (id === 'modelo') { // una sola malla que se dobla con los huesos
    all.forEach(b => b.updateMatrixWorld(true)); skin = new SkinnedMesh(list[0], material); skin.castShadow = skin.receiveShadow = true; skin.frustumCulled = false; skin.add(...all); skin.bind(new Bones3(all), new Matrix4()); root.add(skin);
  } else { // cada placa va pegada a su hueso
    root.add(...all); list.forEach((g, i) => { const m = new Mesh(g, material); m.castShadow = m.receiveShadow = true; bones[which[i]!].add(m); });
  }
  const blender = newBlender(), sk = newSkeleton();
  return {
    root, bones, joints: b => sk[b].pos,
    update(f, time, dt) {
      solve(blend(blender, f, time, dt), sk, frame); for (const n of BONES) { bones[n].position.copy(sk[n].pos); bones[n].quaternion.copy(sk[n].rot); }
      root.position.set(f.x, f.y, 0); root.rotation.y = blender.yaw;
    },
    ghost(on) { material.transparent = on; material.opacity = on ? 0.4 : 1; material.needsUpdate = true; },
    dispose() { material.dispose(); skin?.skeleton.dispose(); }, // (las mallas quedan guardadas para la próxima)
  };
}
// La luz de estudio: una principal cálida y dos de contorno que giran con la cámara, y reflejos para el metal.
function lights(scene: Scene, renderer: WebGLRenderer, shadow: number) {
  const room = new RoomEnvironment(), gen = new PMREMGenerator(renderer), env = gen.fromScene(room, 0.04); scene.environment = env.texture; scene.environmentIntensity = 0.5; gen.dispose(); room.dispose();
  scene.add(new HemisphereLight('#a9bde0', '#4a3a30', 0.45));
  const key = new DirectionalLight('#fff0dc', 3.1), rimA = new DirectionalLight('#6fb6ff', 3), rimB = new DirectionalLight('#ff9a5c', 1.9);
  if (shadow) { key.castShadow = true; key.shadow.mapSize.set(shadow, shadow); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.014; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 3.4, bottom: -1.4, near: 0.5, far: 15 }); }
  for (const l of [key, rimA, rimB]) scene.add(l, l.target);
  return { env, aim(x: number, yaw: number) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const [l, a, b, d] of [[key, -1.9, 4.8, 3.9], [rimA, 2.8, 2.6, -3.4], [rimB, -3.2, 1.6, -2.6]] as const) { l.position.set(x + a * c + d * s, b, d * c - a * s); l.target.position.set(x, 1, 0); } } };
}
const makeRenderer = (canvas: HTMLCanvasElement, alpha: boolean) => { const r = new WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' }); r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; return r; };

// ------------------------------------------------------------------ Las tarjetas para elegir: un solo dibujante para todas
export interface Showroom { add: (id: CharacterId, canvas: HTMLCanvasElement, detail: number) => Promise<void>; frame: (now: number, active: number, ratio: number) => void; dispose: () => void }
export function createShowroom(): Showroom {
  const own = document.createElement('canvas'), renderer = makeRenderer(own, true), scene = new Scene(), light = lights(scene, renderer, 1024), camera = new PerspectiveCamera(26, 1, 0.1, 40); light.aim(0, 0.55);
  const ground = new Mesh(new PlaneGeometry(12, 12), new ShadowMaterial({ opacity: 0.5 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  interface Slot { model: Model; f: Fighter; canvas: HTMLCanvasElement; time: number; last: number; next: number; n: number }
  const slots: Slot[] = []; let turn = 0, gone = false;
  return {
    async add(id, canvas, detail) { const i = slots.length; slots.length++; const model = await createModel(id, detail); if (gone) { model.dispose(); return; } model.root.visible = false; scene.add(model.root); slots[i] = { model, f: newFighter(id), canvas, time: 0, last: 0, next: 0.8, n: 0 }; canvas.dataset.ready = 'true'; },
    frame(now, active, ratio) {
      // El marcado se mueve siempre; los demás, de a uno por cuadro (así también anda en teléfonos modestos).
      turn = (turn + 1) % Math.max(1, slots.length);
      slots.forEach((s, i) => {
        if (!s || (i !== active && i !== turn && s.last)) return;
        const c = s.canvas, w = Math.round(c.clientWidth * ratio), h = Math.round(c.clientHeight * ratio); if (!w || !h) return;
        const dt = s.last ? Math.min(0.06, (now - s.last) / 1000) : 1 / 60; s.last = now; s.time += dt;
        const input = noFighterInput(); if (i === active && (s.next -= dt) <= 0) { s.next = 1.9; input[(['punch', 'kick', 'jump'] as const)[s.n++ % 3]] = true; }
        for (let t = 0; t < dt - 1e-6; t += 1 / 120) { stepFighter(s.f, input, Math.min(1 / 120, dt - t)); input.punch = input.kick = input.jump = false; }
        s.model.update(s.f, s.time, dt); for (const o of slots) if (o) o.model.root.visible = o === s;
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (own.width < w || own.height < h) renderer.setSize(Math.max(own.width, w), Math.max(own.height, h), false);
        const aspect = w / h, dist = Math.max(5.9, 5.6 / aspect), yaw = 0.55, high = 2 * dist * Math.tan(13 * Math.PI / 180), mid = high * 0.4; camera.aspect = aspect; camera.updateProjectionMatrix(); camera.position.set(Math.sin(yaw) * dist, mid + 0.35, Math.cos(yaw) * dist); camera.lookAt(0, mid, 0);
        renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
        const x = c.getContext('2d'); if (x) { x.clearRect(0, 0, w, h); x.drawImage(own, 0, own.height - h, w, h, 0, 0, w, h); }
      });
    },
    dispose() { gone = true; for (const s of slots) s?.model.dispose(); light.env.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

// ------------------------------------------------------------------ El juego
export interface FighterView {
  render: (f: Fighter, time: number, dt: number) => void; resize: (w: number, h: number, ratio: number) => void;
  orbit: (dx: number, dy: number) => void; zoom: (dy: number) => void; resetCamera: () => void; setBones: (on: boolean) => void; dispose: () => void;
}
const LINKS: [BoneName, BoneName][] = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head']];
for (const s of ['L', 'R'] as const) LINKS.push(['neck', `arm${s}`], [`arm${s}`, `fore${s}`], [`fore${s}`, `hand${s}`], ['pelvis', `leg${s}`], [`leg${s}`, `shin${s}`], [`shin${s}`, `foot${s}`], [`foot${s}`, `toes${s}`]);
export async function createFighterView(canvas: HTMLCanvasElement, id: CharacterId, detail: number): Promise<FighterView> {
  const model = await createModel(id, detail), renderer = makeRenderer(canvas, false), scene = new Scene(), light = lights(scene, renderer, 2048), camera = new PerspectiveCamera(30, 1, 0.1, 80);
  scene.background = new Color('#04060c'); scene.fog = new Fog('#0b1424', 8, 21);
  // El hangar: la pintura del fondo alrededor, espejada, y el piso de chapa.
  const R = 17, tile = 2 * Math.PI * R / 4, cut = 0.35, wallH = tile * 907 / 2400 * (1 - cut), paintings: Texture[] = [];
  const wall = new Mesh(new CylinderGeometry(R, R, wallH, 96, 1, true), new MeshBasicMaterial({ color: '#0a1220', side: BackSide, fog: false, toneMapped: false })); wall.position.y = wallH / 2; wall.rotation.y = Math.PI / 4; scene.add(wall);
  new TextureLoader().load(backdropUrl, t => { t.wrapS = MirroredRepeatWrapping; t.repeat.set(4, 1 - cut); t.offset.set(0, cut); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; paintings.push(t); const m = wall.material; m.map = t; m.color.set('#a8b0c4'); m.needsUpdate = true; });
  const floor = new Mesh(new PlaneGeometry(48, 48), new MeshBasicMaterial({ map: floorTexture(), color: '#d5def2' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const shade = new Mesh(new PlaneGeometry(48, 48), new ShadowMaterial({ opacity: 0.62 })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.006; shade.receiveShadow = true; scene.add(shade);
  const ring = new Mesh(new RingGeometry(ARENA + 0.95, ARENA + 1.03, 96), new MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.6, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; scene.add(ring);
  scene.add(model.root);

  // El esqueleto a la vista: una bolita en cada articulación y un hueso entre una y otra.
  const JOINTS = [...new Set(LINKS.flat())], over = (color: string) => new MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const dots = new InstancedMesh(new SphereGeometry(0.03, 16, 12), over('#facc15'), JOINTS.length), sticks = new InstancedMesh(new CylinderGeometry(0.01, 0.014, 1, 8), over('#7dd3fc'), LINKS.length);
  for (const o of [sticks, dots]) { o.frustumCulled = false; o.visible = false; model.root.add(o); } sticks.renderOrder = 2; dots.renderOrder = 3;
  const M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), D = new Vector3(), UP = new Vector3(0, 1, 0), C = new Vector3(), big = id === 'modelo' ? 1 : 1.13;
  let camX = 0, camY = 0, near = 1, yaw = 0, pitch = 0, aspect = 1;
  return {
    render(f, time, dt) {
      model.update(f, time, dt);
      if (dots.visible) {
        JOINTS.forEach((n, i) => dots.setMatrixAt(i, M.makeTranslation(model.joints(n))));
        LINKS.forEach(([a, b], i) => { const A = model.joints(a); D.copy(model.joints(b)).sub(A); const l = D.length(); sticks.setMatrixAt(i, M.compose(C.copy(A).addScaledVector(D, 0.5), Q.setFromUnitVectors(UP, D.normalize()), S.set(1, l, 1))); });
        dots.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = true;
      }
      const follow = Math.min(1, dt * 5); camX += (f.x * 0.8 - camX) * follow; camY += (f.y * (big > 1 ? 0.82 : 0.62) - camY) * Math.min(1, dt * 10);
      const dist = (aspect > 1 ? 5.6 : Math.min(8.5, 3.8 / aspect)) * near * big, h = (aspect > 1 ? 1.02 : 0.74) * big + camY, cy = Math.cos(pitch + 0.07);
      camera.position.set(camX + Math.sin(yaw) * cy * dist, h + Math.sin(pitch + 0.07) * dist, Math.cos(yaw) * cy * dist); camera.lookAt(camX, h, 0); light.aim(f.x, yaw);
      renderer.render(scene, camera);
    },
    resize(w, h, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); aspect = w / Math.max(1, h); camera.aspect = aspect; camera.updateProjectionMatrix(); },
    orbit(dx, dy) { yaw -= dx * 0.008; pitch = Math.max(-0.12, Math.min(1.25, pitch + dy * 0.006)); },
    zoom(dy) { near = Math.max(0.4, Math.min(1.5, near * Math.exp(dy * 0.001))); },
    resetCamera() { yaw = 0; pitch = 0; near = 1; },
    setBones(on) { dots.visible = sticks.visible = on; model.ghost(on); },
    dispose() {
      model.dispose(); for (const t of paintings) t.dispose(); light.env.dispose();
      for (const o of [wall, floor, shade, ring, dots, sticks]) { o.geometry.dispose(); const m = o.material as MeshBasicMaterial; m.map?.dispose(); m.dispose(); } renderer.dispose();
    },
  };
}
