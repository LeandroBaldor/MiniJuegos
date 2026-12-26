import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA, MOVES, type Move, newFighter, noFighterInput, stepFighter, type Fighter, type FighterInput } from './landFighters';
import { LEN, SIDES, STRIDE, blend, mirror, newBlender, newSkeleton, poseFor, solve, step, type Skeleton } from './landFightersRig';
import { DRAWN, bend2, robotPose } from './landFightersRobot';

const DT = 1 / 60;
function play(script: (t: number) => Partial<FighterInput>, time: number, each: (f: Fighter, s: Skeleton, t: number, yaw: number) => void = () => {}) {
  const f = newFighter(), b = newBlender(), s = newSkeleton();
  for (let t = 0; t < time; t += DT) { stepFighter(f, { ...noFighterInput(), ...script(t) }, DT); solve(blend(b, f, t, DT), s); each(f, s, t, b.yaw); }
  return f;
}
const tap = (k: keyof FighterInput, at: number) => (t: number) => ({ [k]: t >= at && t < at + 0.05 });

describe('Land of Fighters: el luchador', () => {
  it('camina, gira para el otro lado y no se sale de la sala', () => {
    const f = play(() => ({ right: true }), 6); expect(f.x).toBeCloseTo(ARENA); expect(f.face).toBe(1);
    const g = play(t => (t < 1 ? { right: true } : { left: true }), 6); expect(g.x).toBeCloseTo(-ARENA); expect(g.face).toBe(-1);
  });
  it('salta y vuelve al piso', () => {
    let top = 0; const f = play(tap('jump', 0.1), 1.6, g => { top = Math.max(top, g.y); });
    expect(top).toBeGreaterThan(0.75); expect(f.y).toBe(0); expect(f.phase).toBe('ground'); expect(f.count.jump).toBe(1);
  });
  it('la piña estira el brazo, y la segunda sale con la otra mano', () => {
    const moves = new Set<string>(); let left = 0, right = 0;
    play(t => ({ punch: (t > 0.1 && t < 0.15) || (t > 0.42 && t < 0.47) }), 1.2, (f, s) => {
      if (f.move) moves.add(f.move); left = Math.max(left, s.handL.pos.z); right = Math.max(right, s.handR.pos.z);
    });
    expect([...moves]).toEqual(['jab', 'cross']); expect(left).toBeGreaterThan(0.7); expect(right).toBeGreaterThan(0.7);
  });
  it('la patada sube a la altura de la cabeza con el otro pie apoyado', () => {
    let high = 0, reach = 0, support = 0;
    play(tap('kick', 0.1), 1.2, (_, s) => { if (s.footL.pos.y > high) { high = s.footL.pos.y; reach = s.footL.pos.z; support = s.toesR.pos.y; } });
    expect(high).toBeGreaterThan(1.3); expect(reach).toBeGreaterThan(0.65); expect(support).toBeLessThan(0.05);
  });
  it('los huesos no se estiran y las rodillas y los codos se doblan siempre para su lado', () => {
    const script = (t: number) => ({ right: t < 1, left: t > 3 && t < 4, punch: Math.floor(t * 4) % 5 === 4, kick: Math.floor(t * 4) % 7 === 5, jump: Math.floor(t * 4) % 9 === 7 });
    play(script, 9, (_, s) => {
      for (const side of SIDES) {
        const p = (b: 'arm' | 'fore' | 'hand' | 'leg' | 'shin' | 'foot') => s[`${b}${side}`].pos;
        expect(p('arm').distanceTo(p('fore'))).toBeCloseTo(LEN.arm, 5); expect(p('fore').distanceTo(p('hand'))).toBeCloseTo(LEN.fore, 5);
        expect(p('leg').distanceTo(p('shin'))).toBeCloseTo(LEN.thigh, 5); expect(p('shin').distanceTo(p('foot'))).toBeCloseTo(LEN.shin, 5);
        // la rodilla queda del lado de adelante del muslo (hacia donde apunta la cadera de esa pierna)
        const knee = p('shin').clone().sub(p('leg').clone().add(p('foot')).multiplyScalar(0.5)), front = new Vector3(0, 0, 1).applyQuaternion(s[`leg${side}`].rot);
        if (knee.length() > 0.02) expect(knee.dot(front)).toBeGreaterThan(0);
        const elbow = p('fore').clone().sub(p('arm').clone().add(p('hand')).multiplyScalar(0.5)), back = new Vector3(0, 0, -1).applyQuaternion(s[`arm${side}`].rot);
        if (elbow.length() > 0.02) expect(elbow.dot(back)).toBeGreaterThan(0);
      }
      for (const b of Object.values(s)) expect(Number.isFinite(b.pos.x + b.pos.y + b.pos.z + b.rot.w)).toBe(true);
    });
  });
  it('nada se corta: ningún hueso pega un salto entre un cuadro y el siguiente', () => {
    let last: Skeleton | null = null, worst = 0;
    let face = 1; // (al cambiar de lado la imagen se da vuelta de una: ese cuadro no cuenta)
    play(t => ({ right: t < 1, left: t > 2 && t < 3, kick: t > 3.2 && t < 3.3, jump: t > 1.4 && t < 1.5, punch: t > 1.7 && t < 1.8 }), 5, (f, s) => {
      if (f.face !== face) { face = f.face; last = null; }
      if (last) for (const k of Object.keys(s) as (keyof Skeleton)[]) worst = Math.max(worst, s[k].pos.distanceTo(last[k].pos));
      last = structuredClone(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { pos: { ...v.pos } }]))) as unknown as Skeleton; for (const k of Object.keys(last) as (keyof Skeleton)[]) last[k].pos = new Vector3().copy(last[k].pos);
    });
    expect(worst).toBeLessThan(0.3); // (lo más rápido: el pie en plena patada, unos 16 m/s)
  });
  it('al caminar, el pie apoyado retrocede igual que avanza el cuerpo (no patina)', () => {
    for (let u = 0.05; u < 0.55; u += 0.05) expect(step(u).z - step(u + 0.01).z).toBeCloseTo(STRIDE * 0.01, 6);
    expect(step(0.6).z).toBeCloseTo(step(0.5999).z, 3); expect(step(0.99999).z).toBeCloseTo(step(0).z, 3);
  });
  it('al cambiar de lado se da vuelta de una, sin pasar de frente', () => {
    const seen = new Set<number>(); play(t => ({ right: t < 0.5, left: t >= 0.5 && t < 1, kick: t > 1.4 && t < 1.5 }), 2, (f, _s, _t, yaw) => { seen.add(yaw); expect(Math.sign(yaw)).toBe(f.face); });
    expect([...seen].sort()).toEqual([-Math.PI / 2, Math.PI / 2]);
  });
  it('mirando para el otro lado es la misma pose espejada', () => {
    const p = poseFor(newFighter(), 0.3); expect([...mirror(mirror(p))].map(v => v + 0)).toEqual([...p].map(v => v + 0));
  });
});

describe.each((Object.keys(DRAWN) as (keyof typeof DRAWN)[]).map(id => [id, DRAWN[id]] as const))('Land of Fighters: %s', (id, R) => {
  const free = { L: 0, R: 0 }, long = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  it('sus piezas no se estiran y se dobla siempre para el lado que corresponde', () => {
    play(t => ({ right: t < 1.5, left: t > 2 && t < 3, punch: t > 3.2 && t < 3.3, kick: t > 4 && t < 4.1, jump: t > 5.2 && t < 5.3 }), 7, (f, s) => {
      const m = robotPose(R, s, f.face, free, 1);
      for (const side of SIDES) {
        const far = side === (f.face > 0 ? 'L' : 'R');
        const thigh = !far && R.at.thighN ? R.at.thighN : R.at.thigh;
        const upper = far && R.at.upperF ? R.at.upperF : R.at.upper;
        expect(long(m.hip[side], m.knee[side])).toBeCloseTo(R.drawn ? long(...thigh) : R.thigh, 3); expect(long(m.knee[side], m.ankle[side])).toBeCloseTo(R.shin, 3);
        expect(long(m.shoulder[side], m.elbow[side])).toBeCloseTo(R.drawn ? long(...upper) : R.upper, 3); expect(long(m.elbow[side], m.fist[side])).toBeCloseTo(side === (f.face > 0 ? 'L' : 'R') ? R.foreF : R.foreN, 3);
        const [hx, hy] = m.hip[side], [ax, ay] = m.ankle[side], [kx, ky] = m.knee[side];
        expect((ax - hx) * (ky - hy) - (ay - hy) * (kx - hx)).toBeGreaterThan(-1); // la rodilla, para adelante
      }
      expect([m.waist, m.head, m.torso].flat().every(Number.isFinite)).toBe(true);
    });
  });
  it('parado apoya los dos pies en el piso y tiene el tamaño que corresponde', () => {
    const s = newSkeleton(); solve(poseFor(newFighter(id), 0), s); const m = robotPose(R, s, 1, free, 1.3);
    expect(m.ankle.L[1]).toBeGreaterThan(R.ankle - 20); expect(m.ankle.L[1]).toBeLessThan(R.ankle + 40); const tall = (m.waist[1] + R.at.waist[1] - R.at.neck[1]) / R.px; expect(tall).toBeGreaterThan(1.25); expect(tall).toBeLessThan(1.9);
  });
  it('mantiene los codos del mismo lado durante cada ataque en ambas direcciones', () => {
    for (const face of [-1, 1] as const) for (const move of Object.keys(MOVES) as Move[]) {
      const f = newFighter(id), sk = newSkeleton(), blender = newBlender();
      f.face = face;
      if (move.startsWith('air')) f.phase = 'air';
      for (let frame = -8; frame < MOVES[move].time / DT + 8; frame++) {
        f.moveT = Math.max(0, frame * DT);
        f.move = frame >= 0 && f.moveT < MOVES[move].time ? move : null;
        solve(blend(blender, f, frame * DT, DT), sk);
        const m = robotPose(R, sk, face, free, R.wide);
        for (const side of SIDES) {
          const [x, y] = m.shoulder[side], [ex, ey] = m.elbow[side], [fx, fy] = m.fist[side];
          expect((fx - x) * (ey - y) - (fy - y) * (ex - x)).toBeLessThan(0);
        }
      }
    }
  });
  it('tiene todas sus piezas dibujadas', () => {
    for (const p of ['head', 'torso', 'pelvis', 'shin', 'foot', 'upN', 'foreN', 'foreF', ...(R.drawn ? ['thighN', 'thighF', 'upF'] : ['thigh'])]) expect(R.atlas[p], p).toBeDefined();
    for (const t of R.texts ?? []) expect(R.atlas[t.piece]).toBeDefined();
  });
  it('un brazo o una pierna que no llega queda estirado, sin romperse', () => {
    const r = bend2([0, 0], [900, 0], 180, 245, 1); expect(r.end[0]).toBeLessThan(425); expect(long(r.mid, r.end)).toBeCloseTo(245, 4);
  });
});
