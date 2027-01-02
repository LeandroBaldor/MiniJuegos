import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GROW, growOf, kindOf, manSized, CHARACTERS, characterOf, specialOf, ARENA, MOVES, type Move, newFighter, noFighterInput, stepFighter, type Fighter, type FighterInput } from './landFighters';
import { unflat, LEN, SIDES, STRIDE, blend, mirror, newBlender, newSkeleton, poseFor, solve, spinOf, step, type Skeleton } from './landFightersRig';
import { DRAWN, stance, bend2, robotPose, settleLimbs } from './landFightersRobot';

vi.setConfig({ testTimeout: 60000 }); // (simulan peleas enteras; en GitHub tardan más)

const DT = 1 / 60;
function play(script: (t: number) => Partial<FighterInput>, time: number, each: (f: Fighter, s: Skeleton, t: number, yaw: number) => void = () => {}, foe?: { id: Fighter['id']; x: number; y: number }, id: Fighter['id'] = 'tony') {
  const f = newFighter(id), b = newBlender(), s = newSkeleton();
  for (let t = 0; t < time; t += DT) { stepFighter(f, { ...noFighterInput(), ...script(t) }, DT, foe); solve(blend(b, f, t, DT), s); each(f, s, t, b.yaw); }
  return f;
}
const tap = (k: keyof FighterInput, at: number) => (t: number) => ({ [k]: t >= at && t < at + 0.05 });

describe('Land of Fighters: el luchador', () => {
  it('camina para los dos lados sin salirse, y para atrás retrocede sin darse vuelta', () => {
    const f = play(() => ({ right: true }), 6); expect(f.x).toBeCloseTo(ARENA); expect(f.face).toBe(1);
    const faces = new Set<number>(), g = play(() => ({ left: true }), 6, a => faces.add(a.face), { id: 'champ', x: 1, y: 0 });
    expect(g.x).toBeCloseTo(-ARENA); expect([...faces]).toEqual([1]); expect(g.walked).toBeLessThan(-3); // (los pasos, al revés)
  });
  it('no atraviesa al rival caminando; si lo salta, queda del otro lado mirándolo', () => {
    const foe = { id: 'tony' as const, x: 1.2, y: 0 };
    const f = play(() => ({ right: true }), 4, () => {}, foe); expect(f.x).toBeLessThan(0.45); expect(f.x).toBeGreaterThan(0.2); expect(f.face).toBe(1);
    const g = play(t => ({ right: t < 1.9, jump: t > 0.9 && t < 0.95 }), 3, () => {}, foe); expect(g.x).toBeGreaterThan(1.7); expect(g.face).toBe(-1);
  });
  it('se agacha mientras se mantiene la flecha, sin caminar, y se vuelve a parar', () => {
    let low = 9, high = 0; const f = play(t => ({ down: t > 0.3 && t < 1.2, right: t > 0.3 && t < 1.2 }), 2, (a, k, t) => { if (t > 0.8 && t < 1.2) { low = Math.min(low, k.head.pos.y); expect(a.duck).toBe(true); } if (t > 1.8) high = k.head.pos.y; });
    expect(low).toBeLessThan(1.25); expect(high).toBeGreaterThan(1.45); expect(f.duck).toBe(false); expect(f.x).toBeCloseTo(0, 1);
  });
  it('agachado tira piñas bajas con las dos manos y una patada al ras del piso', () => {
    const moves = new Set<string>(); let punch = 0, foot = 0, height = 9;
    play(t => ({ down: true, punch: (t > 0.6 && t < 0.65) || (t > 0.92 && t < 0.97), kick: t > 1.9 && t < 1.95 }), 3, (f, k) => {
      if (f.move) moves.add(f.move); if (f.move === 'lowJab' || f.move === 'lowCross') { const z = Math.max(k.handL.pos.z, k.handR.pos.z); if (z > punch) punch = z; expect(Math.max(k.handL.pos.y, k.handR.pos.y)).toBeLessThan(1.2); }
      if (f.move === 'lowKick' && k.footL.pos.z > foot) { foot = k.footL.pos.z; height = k.footL.pos.y; }
    });
    expect([...moves]).toEqual(['lowJab', 'lowCross', 'lowKick']); expect(punch).toBeGreaterThan(0.7); expect(foot).toBeGreaterThan(0.6); expect(height).toBeLessThan(0.3);
  });
  it('salta y vuelve al piso', () => {
    let top = 0; const f = play(tap('jump', 0.1), 1.6, g => { top = Math.max(top, g.y); });
    expect(top).toBeGreaterThan(1.6); expect(f.y).toBe(0); expect(f.phase).toBe('ground'); expect(f.count.jump).toBe(1);
  });
  it('dos veces piña: una directa estirada y un gancho para arriba con el brazo de adelante', () => {
    const moves = new Set<string>(); let left = 0, high = 0, top = 0, kneeLift = 0;
    play(t => ({ punch: (t > 0.1 && t < 0.15) || (t > 0.2 && t < 0.25) }), 1.4, (f, s) => {
      if (f.move) moves.add(f.move); left = Math.max(left, s.handL.pos.z); if (f.move === 'upper') { kneeLift = Math.max(kneeLift, s.footL.pos.y - s.footR.pos.y); high = Math.max(high, s.handL.pos.y); top = Math.max(top, f.y); }
    });
    expect([...moves]).toEqual(['jab', 'upper']); expect(left).toBeGreaterThan(0.7); expect(high).toBeGreaterThan(1.6); expect(top).toBeGreaterThan(1.2); expect(kneeLift).toBeGreaterThan(0.38);
  });
  it('dos veces patada: una normal y otra con la otra pierna, saltando', () => {
    const moves = new Set<string>(); let first = 0, second = 0, top = 0;
    const f = play(t => ({ kick: (t > 0.1 && t < 0.15) || (t > 0.24 && t < 0.29) }), 2, (g, s) => {
      if (g.move) moves.add(g.move); if (g.move === 'kick') first = Math.max(first, s.footL.pos.y - s.footR.pos.y); if (g.move === 'jumpKick') { second = Math.max(second, s.footR.pos.y - s.footL.pos.y); top = Math.max(top, g.y); }
    }, undefined, 'inferno');
    expect([...moves]).toEqual(['kick', 'jumpKick']); expect(first).toBeGreaterThan(1); expect(second).toBeGreaterThan(0.7); expect(top).toBeGreaterThan(0.6); expect(f.y).toBe(0); expect(f.phase).toBe('ground');
  });
  it('la patada con vuelta: salta, gira 360° hacia atrás y cae parado', () => {
    for (const id of ['tony', 'karate', 'duro', 'ninja', 'verde', 'dragon'] as const) {
      const moves = new Set<string>(); let spin = 0, top = 0, back = true;
      const f = play(t => ({ kick: (t > 0.1 && t < 0.15) || (t > 0.24 && t < 0.29) }), 2, g => { if (g.move) moves.add(g.move); if (g.move === 'flipKick') { const s = spinOf(g.move, g.moveT); back &&= s >= spin - 1e-9; spin = s; top = Math.max(top, g.y); } }, undefined, id);
      expect([...moves]).toEqual(['kick', 'flipKick']); expect(back).toBe(true); expect(spin).toBeGreaterThan(Math.PI * 1.97); expect(top).toBeGreaterThan(1); expect(f.phase).toBe('ground'); expect(f.y).toBe(0);
    }
  });
  it('la patada voladora de Mantis y Spider es con las dos piernas juntas', () => {
    for (const id of ['mantis', 'spider'] as const) {
      const moves = new Set<string>(); let apart = 9;
      play(t => ({ kick: (t > 0.1 && t < 0.15) || (t > 0.24 && t < 0.29) }), 2, (g, s) => { if (g.move) moves.add(g.move); if (g.move === 'dropKick' && g.moveT > 0.24 && g.moveT < 0.36) { apart = Math.abs(s.footL.pos.z - s.footR.pos.z); expect(g.phase).toBe('air'); } }, undefined, id);
      expect([...moves]).toEqual(['kick', 'dropKick']); expect(apart).toBeLessThan(0.2);
    }
  });
  it('los pesados, después del gancho, bajan el brazo', () => {
    for (const id of ['red', 'f11', 'champ', 'cyborg', 'shark', 'mutante', 'destroyer', 'frank', 'thor'] as const) {
      const moves = new Set<string>(); let high = 0, low = 9;
      play(t => ({ punch: (t > 0.1 && t < 0.15) || (t > 0.2 && t < 0.25) }), 2, (g, s) => { if (g.move) moves.add(g.move); if (g.move === 'upper') high = Math.max(high, s.handL.pos.y); if (g.move === 'slam') low = Math.min(low, s.handL.pos.y); }, undefined, id);
      expect([...moves]).toEqual(['jab', 'upper', 'slam']); expect(high - low).toBeGreaterThan(0.6);
    }
  });
  it('los cuatro nuevos tienen las habilidades de los que pidió el usuario, y tres son más grandes', () => {
    for (const [a, b, k] of [['destroyer', 'red', 1.1], ['dragon', 'ninja', 1], ['frank', 'mutante', 1.15], ['thor', 'champ', 1.1]] as const) { const p = characterOf(a), q = characterOf(b); for (const n of ['power', 'speed'] as const) expect(p[n]).toBe(q[n]); expect(specialOf(a)).toBe(specialOf(b)); expect(growOf(a)).toBeCloseTo(growOf(b) * k, 5); expect(p.step).toBeCloseTo(q.step * k, 1); expect(p.body).toBeCloseTo(q.body * k, 1); for (const i of [0, 1] as const) expect(p.reach[i]).toBeCloseTo(q.reach[i] * k, 1); }
  });
  it('dos veces la flecha de atrás: un paso rápido para atrás, sin darse vuelta', () => {
    const f = play(t => ({ left: (t > 0.1 && t < 0.15) || (t > 0.22 && t < 0.27) }), 0.7, g => expect(g.face).toBe(1)); expect(f.x).toBeLessThan(-0.7); expect(f.x).toBeGreaterThan(-1.6);
    const slow = play(t => ({ left: (t > 0.1 && t < 0.15) || (t > 0.8 && t < 0.85) }), 1.2); expect(slow.x).toBeGreaterThan(-0.4);
  });
  it('bloquea con la guardia alta mientras se mantiene, sin caminar', () => {
    let hands = 9; const f = play(t => ({ block: t > 0.2 && t < 1.2, right: t > 0.4 && t < 1.2 }), 1.6, (g, s, t) => { if (t > 0.7 && t < 1.1) { expect(g.guard).toBe(true); hands = Math.min(hands, s.handL.pos.y - s.neck.pos.y, s.handR.pos.y - s.neck.pos.y); } });
    expect(hands).toBeGreaterThan(0.03); expect(f.guard).toBe(false); expect(f.x).toBeLessThan(0.05);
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
    expect(worst).toBeLessThan(0.36); // (lo más rápido: el puño, unos 20 m/s)
  });
  it('al caminar, el pie apoyado retrocede igual que avanza el cuerpo (no patina)', () => {
    for (let u = 0.05; u < 0.55; u += 0.05) expect(step(u).z - step(u + 0.01).z).toBeCloseTo(STRIDE * 0.01, 6);
    expect(step(0.6).z).toBeCloseTo(step(0.5999).z, 3); expect(step(0.99999).z).toBeCloseTo(step(0).z, 3);
  });
  it('al cambiar de lado se da vuelta de una, sin pasar de frente', () => {
    const seen = new Set<number>(), foe = { id: 'tony' as const, x: 2, y: 9 }; play(t => { foe.x = t > 0.5 && t < 1 ? -2 : 2; return { kick: t > 1.4 && t < 1.5 }; }, 2, (f, _s, _t, yaw) => { seen.add(yaw); expect(Math.sign(yaw)).toBe(f.face); }, foe);
    expect([...seen].sort()).toEqual([-Math.PI / 2, Math.PI / 2]);
  });
  it('mirando para el otro lado es la misma pose espejada', () => {
    const p = poseFor(newFighter(), 0.3); expect([...mirror(mirror(p))].map(v => v + 0)).toEqual([...p].map(v => v + 0));
  });
});

describe.each((Object.keys(DRAWN) as (keyof typeof DRAWN)[]).map(id => [id, DRAWN[id]] as const))('Land of Fighters: %s', (id, R) => {
  it('flexiona las rodillas al apoyar y recoger el pie en ambos sentidos', () => {
    const sk = newSkeleton(), f = newFighter(id);
    const distance = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const face of [1, -1] as const) {
      const scale = characterOf(id).step;
      let longest = 0, shortest = 1;
      for (let i = 0; i < 60; i++) {
        f.walked = face * STRIDE * i / 60;
        const pose = poseFor(f, 0, 1);
        solve(face === 1 ? pose : mirror(pose), sk);
        const m = robotPose(R, sk, face, { L: 0, R: 0 }, 0.95, 0, { weight: 1, distance: f.walked, scale });
        const front = face === 1 ? 'L' : 'R', rear = face === 1 ? 'R' : 'L';
        expect(m.ankle[front][0]).toBeGreaterThan(m.ankle[rear][0]);
        expect(distance(m.hip.L, m.hip.R)).toBeCloseTo(distance(R.at.hipN, R.at.hipF), 4);
        const phase = (1 + face * i / 60) % 1;
        if (phase > 0.14 && phase < 0.34) {
          const foot = m.ankle[face === 1 ? 'L' : 'R'];
          expect(foot[0] / R.px).toBeCloseTo(stance(R) + step(phase).z * scale, 3);
        }
        for (const side of ['L', 'R'] as const) {
          const hip = m.hip[side], knee = m.knee[side], ankle = m.ankle[side];
          const reach = distance(hip, ankle) / (distance(hip, knee) + distance(knee, ankle));
          longest = Math.max(longest, reach);
          shortest = Math.min(shortest, reach);
        }
      }
      expect(longest).toBeLessThan(0.97);
      expect(shortest).toBeLessThan(0.86);
    }
  });
  const free = { L: 0, R: 0 }, long = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  it('termina con los dos brazos horizontales por arriba de la cabeza y las piernas extendidas, sin alargar las piezas', () => {
    for (const face of [1, -1] as const) {
      const sk = newSkeleton(), f = newFighter(id);
      f.face = face; f.hurt = 'ko'; f.hurtT = 2;
      solve(poseFor(f, 0), sk);
      const p = robotPose(R, sk, face, free, R.wide);
      const limbs = SIDES.flatMap(side => [
        [p.shoulder[side], p.elbow[side], p.fist[side]],
        [p.hip[side], p.knee[side], p.ankle[side]],
      ]);
      const lengths = limbs.map(([a, b, c]) => long(a, b) + long(b, c));
      settleLimbs(p, R, face, f.hurtT);
      limbs.forEach(([a, , c], i) => {
        expect(long(a, c)).toBeCloseTo(lengths[i], 5);
        expect(Math.abs(a[0] - c[0])).toBeLessThan(0.12 * lengths[i]); // (acostado, el cuerpo va a lo largo del eje Y)
        if (i % 2) expect(c[1]).toBeLessThan(a[1]); else expect(c[1] - a[1]).toBeGreaterThan(0.95 * lengths[i]);
      });
    }
  });
  it('sus piezas no se estiran y se dobla siempre para el lado que corresponde', () => {
    play(t => ({ right: t < 1.5, left: t > 2 && t < 3, punch: t > 3.2 && t < 3.3, kick: t > 4 && t < 4.1, jump: t > 5.2 && t < 5.3 }), 7, (f, s) => {
      const m = robotPose(R, s, f.face, free, 1);
      for (const side of SIDES) {
        const far = side === (f.face > 0 ? 'L' : 'R');
        const thigh = !far && R.at.thighN ? R.at.thighN : R.at.thigh;
        const upper = far && R.at.upperF ? R.at.upperF : R.at.upper;
        expect(long(m.hip[side], m.knee[side])).toBeCloseTo(R.drawn ? long(...thigh) : R.thigh, 3); expect(long(m.knee[side], m.ankle[side])).toBeCloseTo(R.shin, 3);
        const arm = [long(m.shoulder[side], m.elbow[side]) / (R.drawn ? long(...upper) : R.upper), long(m.elbow[side], m.fist[side]) / (far ? R.foreF : R.foreN)];
        for (const k of arm) { expect(k).toBeGreaterThan(0.999); expect(k).toBeLessThan(R.drawn ? 1.001 : 1.201); } // (los robots sacan un poco el brazo al pegar)
        const [hx, hy] = m.hip[side], [ax, ay] = m.ankle[side], [kx, ky] = m.knee[side];
        expect((ax - hx) * (ky - hy) - (ay - hy) * (kx - hx)).toBeGreaterThan(-1); // la rodilla, para adelante
      }
      expect([m.waist, m.head, m.torso].flat().every(Number.isFinite)).toBe(true);
    });
  });
  it('parado apoya los dos pies en el piso y tiene el tamaño que corresponde', () => {
    const s = newSkeleton(); solve(poseFor(newFighter(id), 0), s); const m = robotPose(R, s, 1, free, 1.3);
    expect(m.ankle.L[1]).toBeGreaterThan(R.ankle - 20); expect(m.ankle.L[1]).toBeLessThan(R.ankle + 40); const tall = (m.waist[1] + R.at.waist[1] - R.at.neck[1]) / R.px; expect(tall).toBeGreaterThan(id === 'pupo' ? 0.56 : 1.25); expect(tall).toBeLessThan(1.9 * (GROW[id] ?? 1));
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
  it.each(['jab', 'airPunch', 'lowJab', 'lowCross'] as const)('la piña (%s) estira el brazo por completo, mirando a los dos lados', move => {
    for (const face of [-1, 1] as const) {
      const f = newFighter(id), sk = newSkeleton(), b = newBlender(); f.face = face; if (move === 'airPunch') f.phase = 'air'; let best = 0;
      for (let k = -8; k * DT < MOVES[move].time; k++) {
        f.moveT = Math.max(0, k * DT); f.move = k >= 0 ? move : null; solve(blend(b, f, k * DT, DT), sk); const m = robotPose(R, sk, face, free, R.wide);
        for (const side of SIDES) best = Math.max(best, long(m.shoulder[side], m.fist[side]) / (long(m.shoulder[side], m.elbow[side]) + long(m.elbow[side], m.fist[side])));
      }
      expect(best).toBeGreaterThan(0.998);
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

describe('Land of Fighters: la caminata', () => {
  it('todos caminan con apoyo flexible y los pies en el piso', () => {
    for (const { id } of CHARACTERS) {
      const R = DRAWN[id], sk = newSkeleton(), f = newFighter(id); let straight = 0, lowest = Infinity, n = 0;
      for (let i = 0; i < 48; i++) {
        f.walked = i * 0.03; f.vx = 1.5; const pose = poseFor(f, 0, 1), p = unflat(pose); solve(pose, sk);
        const m = robotPose(R, sk, 1, { L: 1 - p.freeL[0], R: 1 - p.freeR[0] }, 0.95, 0, { weight: 1, distance: f.walked, scale: characterOf(id).step });
        const use = (['L', 'R'] as const).map(s => { const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]); return d(m.hip[s], m.ankle[s]) / (d(m.hip[s], m.knee[s]) + d(m.knee[s], m.ankle[s])); });
        straight += Math.max(...use); n++; lowest = Math.min(lowest, Math.min(m.ankle.L[1], m.ankle.R[1]) / R.ankle);
      }
      expect(straight / n, id).toBeGreaterThan(0.80); expect(straight / n, id).toBeLessThan(0.97); expect(lowest, id).toBeLessThan(1.12);
    }
  });
  it('los humanos y los de su altura caminan a paso tranquilo', () => {
    const speed = (id: Fighter['id']) => { const f = newFighter(id); for (let i = 0; i < 90; i++) stepFighter(f, { ...noFighterInput(), right: true }, 1 / 60); return f.vx; };
    for (const id of ['tony', 'duro', 'ninja', 'scott', 'dracula', 'pupo'] as const) { expect(manSized(id), id).toBe(true); expect(speed(id), id).toBeLessThan(1.8); expect(speed(id), id).toBeGreaterThan(1); }
    for (const id of ['red', 'shark', 'lava', 'orco'] as const) expect(manSized(id), id).toBe(false);
    for (const c of CHARACTERS) if (kindOf(c.id) === 'human') expect(manSized(c.id), c.id).toBe(true);
  });
});
