// Land of Fighters: la escena 3D (el luchador, la luz, el piso y la cámara). Se carga recién al entrar al juego.
import {
  ACESFilmicToneMapping, Bone, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping, RingGeometry, Scene, ShadowMaterial, Skeleton as Bones3,
  SkinnedMesh, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { bodyGeometry } from './landFightersBody';
import { ARENA, type Fighter } from './landFighters';
import { BONES, REST, blend, newBlender, newSkeleton, restOf, solve, type BoneName } from './landFightersRig';

const glsl = (v: Vector3) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const rgb = (hex: string) => { const c = new Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
// La piel y la ropa se pintan según el lugar del cuerpo en reposo, así los bordes salen nítidos aunque el cuerpo se doble.
function bodyMaterial() {
  const m = new MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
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
      diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;');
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

export interface FighterView {
  render: (f: Fighter, time: number, dt: number) => void;
  resize: (w: number, h: number, ratio: number) => void;
  orbit: (dx: number, dy: number) => void; zoom: (dy: number) => void; resetCamera: () => void;
  setBones: (on: boolean) => void;
  bone: (name: BoneName) => Bone; // para enganchar piezas (las estructuras de robot) a un hueso
  dispose: () => void;
}
export function createFighterView(canvas: HTMLCanvasElement, detail = 0.0072): FighterView {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new Scene(); scene.background = new Color('#141922'); scene.fog = new Fog('#141922', 7, 19);
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);

  // La luz: una principal cálida, una de relleno y dos de contorno.
  scene.add(new HemisphereLight('#a9bde0', '#4a3a30', 1.15));
  const key = new DirectionalLight('#fff0dc', 3.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.8, bottom: -1.2, near: 0.5, far: 14 }); scene.add(key, key.target);
  const rimA = new DirectionalLight('#6fb6ff', 2.6), rimB = new DirectionalLight('#ff9a5c', 1.7); scene.add(rimA, rimA.target, rimB, rimB.target);

  const floor = new Mesh(new PlaneGeometry(48, 48), new MeshBasicMaterial({ map: floorTexture() })); floor.rotation.x = -Math.PI / 2; scene.add(floor); // (las luces de contorno son solo para el luchador)
  const shade = new Mesh(new PlaneGeometry(48, 48), new ShadowMaterial({ opacity: 0.55 })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.006; shade.receiveShadow = true; scene.add(shade);
  const flat = (g: BufferGeometry, color: string, opacity: number, y: number) => { const m = new Mesh(g, new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m; };
  flat(new RingGeometry(ARENA + 0.75, ARENA + 0.82, 96), '#facc15', 0.65, 0.004); flat(new CircleGeometry(ARENA + 0.75, 96), '#7c8aa5', 0.05, 0.003);

  // El luchador: una sola malla con todos sus huesos (sueltos: cada uno recibe su lugar en el mundo).
  const root = new Group(); scene.add(root);
  const bones = Object.fromEntries(BONES.map(n => { const b = new Bone(); b.name = n; b.position.copy(restOf(n)); return [n, b]; })) as Record<BoneName, Bone>;
  const list = BONES.map(n => bones[n]); list.forEach(b => b.updateMatrixWorld(true));
  const skin = bodyMaterial(), body = new SkinnedMesh(bodyGeometry(detail), skin); body.castShadow = body.receiveShadow = true; body.frustumCulled = false;
  body.add(...list); body.bind(new Bones3(list), new Matrix4()); root.add(body);

  // El esqueleto a la vista: una bolita en cada articulación y un hueso entre una y otra.
  const LINKS: [BoneName, BoneName | 'knuckle' | 'toe'][] = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head']];
  for (const s of ['L', 'R'] as const) LINKS.push([`chest`, `arm${s}`], [`arm${s}`, `fore${s}`], [`fore${s}`, `hand${s}`], ['pelvis', `leg${s}`], [`leg${s}`, `shin${s}`], [`shin${s}`, `foot${s}`], [`foot${s}`, `toes${s}`]);
  const JOINTS = [...new Set(LINKS.flat())] as BoneName[], over = (color: string) => new MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const dots = new InstancedMesh(new SphereGeometry(0.026, 16, 12), over('#facc15'), JOINTS.length), sticks = new InstancedMesh(new CylinderGeometry(0.009, 0.013, 1, 8), over('#7dd3fc'), LINKS.length);
  for (const o of [sticks, dots]) { o.frustumCulled = false; o.visible = false; root.add(o); } sticks.renderOrder = 2; dots.renderOrder = 3;

  const blender = newBlender(), sk = newSkeleton(), M = new Matrix4(), Q = new Quaternion(), S = new Vector3(), D = new Vector3(), UP = new Vector3(0, 1, 0), C = new Vector3();
  let camX = 0, camY = 0, near = 1, yaw = 0, pitch = 0, aspect = 1, showBones = false;
  const view: FighterView = {
    render(f, time, dt) {
      solve(blend(blender, f, time, dt), sk);
      for (const n of BONES) { bones[n].position.copy(sk[n].pos); bones[n].quaternion.copy(sk[n].rot); }
      root.position.set(f.x, f.y, 0); root.rotation.y = blender.yaw;
      if (showBones) {
        JOINTS.forEach((n, i) => dots.setMatrixAt(i, M.makeTranslation(sk[n].pos)));
        LINKS.forEach(([a, b], i) => { const A = sk[a].pos, B = sk[b as BoneName].pos; D.copy(B).sub(A); const l = D.length(); sticks.setMatrixAt(i, M.compose(C.copy(A).addScaledVector(D, 0.5), Q.setFromUnitVectors(UP, D.normalize()), S.set(1, l, 1))); });
        dots.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = true;
      }
      const follow = Math.min(1, dt * 5); camX += (f.x * 0.8 - camX) * follow; camY += (f.y * 0.62 - camY) * Math.min(1, dt * 10);
      const dist = (aspect > 1 ? 5.5 : Math.min(8, 3.6 / aspect)) * near, h = (aspect > 1 ? 1 : 0.74) + camY, cy = Math.cos(pitch + 0.07);
      camera.position.set(camX + Math.sin(yaw) * cy * dist, h + Math.sin(pitch + 0.07) * dist, Math.cos(yaw) * cy * dist); camera.lookAt(camX, h, 0);
      const cs = Math.cos(yaw), sn = Math.sin(yaw); // (las luces giran con la cámara: siempre se lo ve bien iluminado)
      for (const [l, x, y, z] of [[key, -1.9, 4.6, 3.8], [rimA, 2.8, 2.6, -3.4], [rimB, -3.2, 1.6, -2.6]] as const) { l.position.set(f.x + x * cs + z * sn, y, z * cs - x * sn); l.target.position.set(f.x, 0.9, 0); }
      renderer.render(scene, camera);
    },
    resize(w, h, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); aspect = w / Math.max(1, h); camera.aspect = aspect; camera.updateProjectionMatrix(); },
    orbit(dx, dy) { yaw -= dx * 0.008; pitch = Math.max(-0.12, Math.min(1.25, pitch + dy * 0.006)); },
    zoom(dy) { near = Math.max(0.4, Math.min(1.5, near * Math.exp(dy * 0.001))); },
    resetCamera() { yaw = 0; pitch = 0; near = 1; },
    setBones(on) { showBones = on; dots.visible = sticks.visible = on; skin.transparent = on; skin.opacity = on ? 0.42 : 1; skin.needsUpdate = true; },
    bone: n => bones[n],
    dispose() {
      scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose(); if (m.material) for (const x of [m.material].flat()) { (x as MeshStandardMaterial).map?.dispose(); x.dispose(); } });
      body.skeleton.dispose(); renderer.dispose();
    },
  };
  return view;
}
