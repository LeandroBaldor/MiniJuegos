import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA, newFighter, noFighterInput, stepFighter, type Fighter, type FighterInput } from './landFighters';
import { LEN, SIDES, STRIDE, blend, mirror, newBlender, newSkeleton, poseFor, solve, step, type Skeleton } from './landFightersRig';
import { bodyGeometry, weights } from './landFightersBody';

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
    play(t => ({ right: t < 1, left: t > 2 && t < 3, kick: t > 3.2 && t < 3.3, jump: t > 1.4 && t < 1.5, punch: t > 1.7 && t < 1.8 }), 5, (_, s) => {
      if (last) for (const k of Object.keys(s) as (keyof Skeleton)[]) worst = Math.max(worst, s[k].pos.distanceTo(last[k].pos));
      last = structuredClone(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { pos: { ...v.pos } }]))) as unknown as Skeleton; for (const k of Object.keys(last) as (keyof Skeleton)[]) last[k].pos = new Vector3().copy(last[k].pos);
    });
    expect(worst).toBeLessThan(0.3); // (lo más rápido: el pie en plena patada, unos 16 m/s)
  });
  it('al caminar, el pie apoyado retrocede igual que avanza el cuerpo (no patina)', () => {
    for (let u = 0.05; u < 0.55; u += 0.05) expect(step(u).z - step(u + 0.01).z).toBeCloseTo(STRIDE * 0.01, 6);
    expect(step(0.6).z).toBeCloseTo(step(0.5999).z, 3); expect(step(0.99999).z).toBeCloseTo(step(0).z, 3);
  });
  it('mirando para el otro lado es la misma pose espejada', () => {
    const p = poseFor(newFighter(), 0.3); expect([...mirror(mirror(p))].map(v => v + 0)).toEqual([...p].map(v => v + 0));
  });
});

describe('Land of Fighters: el cuerpo', () => {
  it('es una sola malla cerrada de tamaño humano, con cada punto agarrado a sus huesos', () => {
    const g = bodyGeometry(0.02); g.computeBoundingBox(); const b = g.boundingBox!;
    expect(b.max.y).toBeGreaterThan(1.76); expect(b.max.y).toBeLessThan(1.84); expect(b.min.y).toBeGreaterThan(-0.02); expect(b.max.x).toBeCloseTo(-b.min.x, 2);
    const edges = new Map<string, number>(), ix = g.index!.array;
    for (let i = 0; i < ix.length; i += 3) for (let e = 0; e < 3; e++) { const p = ix[i + e], q = ix[i + (e + 1) % 3], k = p < q ? `${p},${q}` : `${q},${p}`; edges.set(k, (edges.get(k) ?? 0) + (p < q ? 1 : -1)); }
    expect([...edges.values()].every(v => v === 0)).toBe(true);
    const w = g.getAttribute('skinWeight'); for (let i = 0; i < w.count; i++) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 4);
  }, 30000);
  it('cada parte la mueve el hueso que corresponde', () => {
    const main = (x: number, y: number, z: number) => weights(x, y, z).sort((a, b) => b[1] - a[1])[0];
    const head = main(0, 1.72, 0.05), kneeL = main(0.11, 0.3, 0), kneeR = main(-0.11, 0.3, 0);
    expect(head[1]).toBeGreaterThan(0.95); expect(main(0, 1.587, 0.08)).toEqual([head[0], 1]); // (el mentón también es de la cabeza)
    expect(kneeL[1]).toBeGreaterThan(0.95); expect(kneeR[0]).not.toBe(kneeL[0]);
  });
});
