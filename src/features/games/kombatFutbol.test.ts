import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, ballAt, gradeOf, planShot, segAt, type Points } from './kombatBasket';
import { CORNER_X } from './kombatBasket';
import { ARC_R, BIG, FOOT_AHEAD, FOOT_SIDE, GOAL, PEN_SPOT, POST_X, SMALL, ballAtFeet, buildFutbolShot, footRelease, futbolOutcome, insideMouth, keeperAt, KEEPER_REACH, F_SPOTS, START_SPOT, FIELD_LEN, FULL, MID0, pickDefense, passTarget, FIELD_HW, KICKOFF_MATES, CENTER_R, FORMATIONS, STYLES, mateRoles, wantRow, mateBest, isOpen, neighbors, rollSegs, laneCover, stepSpot, blockAt, blockAlong, jumpLift, JUMP_LEN, rowFor, pointsFor, spotAt, fwd, loc, loftPoint, loftHeight, mirrorShot, type Dir } from './kombatFutbol';
const spotXZ = (half: 0 | 1 | -1, lrow: number, x: number) => F_SPOTS.find(s => s.half === half && s.lrow === lrow && s.x === x && (half !== 0 || lrow !== 0 || s.z > 7))!.id;

// Recorre la trayectoria y anota cada vez que cruza la boca del arco (z = GOAL.z, de la cancha hacia la red).
function crossings(path: ReturnType<typeof buildFutbolShot>['path']) {
  const out: { x: number; y: number; inside: boolean }[] = []; let prev: number[] | null = null;
  for (const s of path.segs) for (let i = 0; i <= 60; i++) {
    const p = segAt(s, (s.T * i) / 60);
    if (prev && prev[2] > GOAL.z && p[2] <= GOAL.z) out.push({ x: p[0], y: p[1], inside: insideMouth(p[0], p[1]) });
    prev = p;
  }
  return out;
}
describe('Kombat Football: el arco en vez del aro', () => {
  it('el arco está en la línea de fondo, centrado, más alto que los luchadores agachados y con la red atrás', () => {
    expect(GOAL.w).toBeGreaterThan(4); expect(GOAL.h).toBeGreaterThan(2); expect(POST_X).toBeCloseTo(GOAL.w / 2);
    expect(GOAL.z - GOAL.depth).toBeLessThan(0);
  });
  it('las líneas de fútbol: el área chica abarca el arco, el área grande abarca el área chica y entra en la cancha; el penal adentro y la medialuna afuera', () => {
    expect(SMALL.hw).toBeGreaterThan(POST_X); expect(BIG.hw).toBeGreaterThan(SMALL.hw); expect(BIG.d).toBeGreaterThan(SMALL.d);
    expect(BIG.hw).toBeLessThan(CORNER_X); expect(GOAL.z + BIG.d).toBeLessThan(FIELD_LEN);
    expect(PEN_SPOT).toBeGreaterThan(SMALL.d); expect(PEN_SPOT).toBeLessThan(BIG.d); expect(PEN_SPOT + ARC_R).toBeGreaterThan(BIG.d);
  });
  it('la cancha entera: las dos mitades con exactamente los mismos círculos (espejados), 8 al costado de cada área grande y la línea del medio', () => {
    expect(F_SPOTS.map(s => s.id)).toEqual([...Array(F_SPOTS.length).keys()]);
    const top = F_SPOTS.filter(s => s.half === 0), bottom = F_SPOTS.filter(s => s.half === 1), mid = F_SPOTS.filter(s => s.half === -1);
    expect(top.length).toBe(bottom.length); expect(mid.length).toBe(7); expect(F_SPOTS.length).toBe(top.length * 2 + 7);
    for (const s of top) expect(bottom.some(o => o.x === s.x && Math.abs(o.z - (FULL - s.z)) < 1e-6 && o.lrow === s.lrow)).toBe(true); // (espejados)
    // al costado del área grande, por fuera: 4 de cada lado en cada mitad
    const wings = top.filter(s => Math.abs(s.x) > BIG.hw && s.z < GOAL.z + BIG.d + 0.5);
    expect(wings.length).toBe(8); expect(wings.filter(s => s.x < 0).length).toBe(4);
    for (const s of F_SPOTS) expect(Math.abs(s.x)).toBeLessThan(FIELD_HW);
    for (const s of mid) expect(s.z).toBe(FIELD_LEN);
    expect(F_SPOTS[START_SPOT]).toMatchObject({ x: 0, z: FIELD_LEN }); expect(START_SPOT).toBe(MID0 + 3);
    for (const m of KICKOFF_MATES) { expect(F_SPOTS[m].z).toBe(FIELD_LEN); expect(Math.abs(F_SPOTS[m].x)).toBeGreaterThan(CENTER_R); }
    // la fila y los puntos según hacia qué arco se ataca: cerca 2, lejos 3; en el propio campo, filas 6 a 10
    const near0 = spotXZ(0, 0, 0), near1 = spotXZ(1, 0, 0);
    expect(rowFor(F_SPOTS[near0], 0)).toBe(0); expect(rowFor(F_SPOTS[near0], 1)).toBe(10); expect(rowFor(F_SPOTS[near1], 1)).toBe(0);
    expect(pointsFor(F_SPOTS[near0], 0)).toBe(2); expect(pointsFor(F_SPOTS[spotXZ(0, 3, 0)], 0)).toBe(3); expect(rowFor(F_SPOTS[START_SPOT], 0)).toBe(5); expect(rowFor(F_SPOTS[START_SPOT], 1)).toBe(5);
    for (const s of wings) expect(pointsFor(s, 0)).toBe(2);
  });
  it('se mueve de a un círculo en la cancha: ← → al costado, ↑ hacia el arco de arriba, ↓ hacia el de abajo', () => {
    expect(stepSpot(START_SPOT, 'up')).toBe(spotXZ(0, 4, 0)); expect(stepSpot(START_SPOT, 'down')).toBe(spotXZ(1, 4, 0));
    expect(stepSpot(START_SPOT, 'left')).toBe(START_SPOT - 1); expect(stepSpot(MID0, 'left')).toBe(-1);
    expect(stepSpot(spotXZ(0, 1, 0), 'up')).toBe(spotXZ(0, 0, 0)); expect(stepSpot(spotXZ(0, 0, 0), 'up')).toBe(-1);
    expect(fwd(0)).toBe('up'); expect(fwd(1)).toBe('down');
    for (const s of F_SPOTS) for (const d of ['left', 'right', 'up', 'down'] as const) {
      const n = stepSpot(s.id, d); if (n < 0) continue;
      const o = F_SPOTS[n], dx = o.x - s.x, dz = o.z - s.z; expect(Math.hypot(dx, dz)).toBeLessThan(4.9);
      if (d === 'up') expect(dz).toBeLessThan(0); if (d === 'down') expect(dz).toBeGreaterThan(0); if (d === 'left') expect(dx).toBeLessThan(0); if (d === 'right') expect(dx).toBeGreaterThan(0);
    }
    for (const s of F_SPOTS) expect(neighbors(s.id).length).toBeGreaterThanOrEqual(2);
    expect(spotAt(1, 0)).toBe(near(1));
    function near(h: 0 | 1) { return spotXZ(h, 0, 0); }
  });
  it('formaciones y modos: 4-1, 3-2, 2-3 y 1-4; defensivo, tenencia y ofensivo; los compañeros van más adelante en ofensivo', () => {
    expect(FORMATIONS.map(f => f.id)).toEqual(['4-1', '3-2', '2-3', '1-4']); for (const f of FORMATIONS) expect(f.defs + f.fwds).toBe(5);
    expect(STYLES.map(s => s.name)).toEqual(['Defensivo', 'Tenencia', 'Ofensivo']);
    expect(mateRoles({ formation: '4-1', style: 'pos' })).toEqual(['back', 'back', 'back', 'back']); // (el delantero es el que tiene la pelota)
    expect(mateRoles({ formation: '1-4', style: 'pos' })).toEqual(['fwd', 'fwd', 'fwd', 'back']);
    expect(wantRow('fwd', 'off')).toBeLessThan(wantRow('fwd', 'def')); expect(wantRow('back', 'off')).toBeLessThan(wantRow('back', 'def')); expect(wantRow('fwd', 'pos')).toBeLessThan(wantRow('back', 'pos'));
  });
  it('5 contra 5: defensores según la formación (el primero marca adelante del que tiene la pelota), hacia los dos arcos, y compañeros que buscan espacio', () => {
    for (const dir of [0, 1] as Dir[]) {
      const sgn = dir === 0 ? 0 : 1, mates = [spotXZ(sgn, 2, -3), spotXZ(sgn, 2, 3), spotXZ(sgn, 4, -9), spotXZ(sgn, 4, 9)];
      for (const tac of FORMATIONS.flatMap(f => STYLES.map(st => ({ formation: f.id, style: st.id })))) {
        const defs = pickDefense(START_SPOT, mates, 0.3, 1, [], 5, tac, dir);
        expect(defs).toHaveLength(5); expect(new Set([START_SPOT, ...mates, ...defs]).size).toBe(10);
        expect(defs[0]).toBe(stepSpot(START_SPOT, fwd(dir)));
        expect(pickDefense(START_SPOT, mates, 0.3, 1, [], 5, tac, dir)).toEqual(defs); // (no titubean)
        if (tac.style === 'def') expect(defs.slice(1).every(id => rowFor(F_SPOTS[id], dir) <= 2)).toBe(true); // (defensivo: atrás, cerca del arco que defienden)
      }
    }
    // espejado: lo mismo hacia el arco de abajo que hacia el de arriba
    const m0 = [spotXZ(0, 2, -3), spotXZ(0, 2, 3)], m1 = [spotXZ(1, 2, -3), spotXZ(1, 2, 3)];
    const d0 = pickDefense(START_SPOT, m0, 0.3, 1, [], 5, { formation: '3-2', style: 'pos' }, 0), d1 = pickDefense(START_SPOT, m1, 0.3, 1, [], 5, { formation: '3-2', style: 'pos' }, 1);
    expect([F_SPOTS[d1[0]].x, +(FULL - F_SPOTS[d1[0]].z).toFixed(2)]).toEqual([F_SPOTS[d0[0]].x, F_SPOTS[d0[0]].z]); expect(d1.map(id => rowFor(F_SPOTS[id], 1)).sort()).toEqual(d0.map(id => rowFor(F_SPOTS[id], 0)).sort());
    const carrier = { x: 0, z: 21 }, m = spotXZ(0, 3, 0), dd = [{ x: F_SPOTS[m].x + 0.6, z: F_SPOTS[m].z }];
    const to = mateBest(m, carrier, new Set(), dd, 'fwd', 'off', () => 0.5); expect(to).not.toBe(m); expect(neighbors(m)).toContain(to);
    expect(isOpen(F_SPOTS[spotXZ(0, 2, -9)], carrier, dd)).toBe(true); expect(isOpen(F_SPOTS[m], carrier, dd)).toBe(false);
    const from = { x: 0, z: 7 }, mm = [{ x: -4, z: 7 }, { x: 4, z: 7.5 }, { x: 0, z: 3 }];
    expect(passTarget(from, mm, 'left')).toBe(0); expect(passTarget(from, mm, 'right')).toBe(1); expect(passTarget(from, mm, 'up')).toBe(2); expect(passTarget(from, mm, 'down')).toBe(-1);
    expect(laneCover({ x: 0, z: 8 }, { x: 0, z: 4 })).toBeCloseTo(1); expect(laneCover({ x: 0, z: 8 }, { x: 5, z: 4 })).toBe(0);
    expect(loc({ x: 2, z: 10 }, 1)).toEqual({ x: 2, z: FULL - 10 });
  });
  it('el pase por arriba sube y cae en los pies (más alto cuanto más largo); el de abajo va por el piso', () => {
    const a = { x: 0, z: 20 }, b = { x: 6, z: 12 }, d = Math.hypot(6, 8);
    expect(loftPoint(a, b, 0)[1]).toBeCloseTo(BALL_R); expect(loftPoint(a, b, 1)[1]).toBeCloseTo(BALL_R); expect(loftPoint(a, b, 0.5)[1]).toBeCloseTo(BALL_R + loftHeight(d));
    expect(loftHeight(14)).toBeGreaterThan(loftHeight(5)); expect(loftHeight(5)).toBeGreaterThan(1.2); expect(loftPoint(a, b, 0.5, false)[1]).toBeCloseTo(BALL_R);
  });
  it('la pelota rueda por el piso (no pica) y frena de a poco', () => {
    const r = rollSegs([0, BALL_R, 10], [1, 0], 6); expect(r.length).toBeGreaterThan(5);
    for (const sg of r) for (let i = 0; i <= 4; i++) expect(Math.abs(segAt(sg, (sg.T * i) / 4)[1] - BALL_R)).toBeLessThan(0.005);
    const d0 = r[0].v0[0], d1 = r[r.length - 1].v0[0]; expect(d1).toBeLessThan(d0);
  });
  it('los remates hacen curva natural: se abren de costado (más en los largos, sin pasarse de metro y medio) y vuelven', () => {
    const devOf = (id: number) => {
      const spot = F_SPOTS[id], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(pointsFor(spot, 0), 0, 1), 9);
      const s0 = shot.path.segs[0], last = shot.path.segs.find(x => x.end === 'net')!, end = [last.p0[0] + last.v0[0] * last.T, last.p0[2] + last.v0[2] * last.T];
      let dev = 0;
      for (const sg of shot.path.segs) { if (sg.end === 'floor') break; for (let i = 0; i <= 4; i++) { const p = segAt(sg, (sg.T * i) / 4), u = (p[2] - rel[2]) / (end[1] - rel[2]); dev = Math.max(dev, Math.abs(p[0] - (rel[0] + (end[0] - rel[0]) * u))); } }
      expect(s0.p0[0]).toBeCloseTo(rel[0]); return dev;
    };
    const near = devOf(spotXZ(0, 0, 0)), far = devOf(START_SPOT);
    expect(near).toBeGreaterThan(0.35); expect(far).toBeGreaterThan(near); expect(far).toBeLessThan(1.6);
  });
  it('la pelota va en los pies: en el piso, adelante del luchador, hacia el arco; el remate sale de ahí', () => {
    for (const spot of SPOTS) {
      const p = ballAtFeet(spot.x, spot.z), r = footRelease(spot);
      expect(p[1]).toBeCloseTo(BALL_R); expect(Math.hypot(p[0] - spot.x, p[2] - spot.z)).toBeLessThan(FOOT_AHEAD + FOOT_SIDE + 1e-6); expect(p[0] - spot.x).toBeGreaterThan(-FOOT_AHEAD); // (corrida hacia la cámara, que está al costado)
      expect(Math.hypot(p[0], p[2] - GOAL.z)).toBeLessThan(Math.hypot(spot.x, spot.z - GOAL.z)); // (adelante: más cerca del arco)
      expect(r[1]).toBeLessThan(BALL_R + 0.05);
    }
  });
  it('el resultado sale de la franja de la barra: negra afuera, naranja la tapa el arquero, amarilla 50 % y verde gol seguro', () => {
    expect(futbolOutcome('miss', 0.1)).toBe('out'); expect(futbolOutcome('miss', 0.9)).toBe('out');
    expect(futbolOutcome('hard', 0.1)).toBe('save'); expect(futbolOutcome('hard', 0.9)).toBe('save');
    expect(futbolOutcome('soft', 0.2)).toBe('goal'); expect(futbolOutcome('soft', 0.7)).toBe('save');
    expect(futbolOutcome('clean', 0.1)).toBe('goal'); expect(futbolOutcome('clean', 0.99)).toBe('goal');
    let goals = 0; for (let i = 0; i < 1000; i++) if (futbolOutcome('soft', (i + 0.5) / 1000) === 'goal') goals++;
    expect(goals).toBe(500);
    // desde muy lejos, la amarilla la ataja siempre (hay que clavarla en la verde)
    expect(futbolOutcome('soft', 0.01, true)).toBe('save'); expect(futbolOutcome('clean', 0.5, true)).toBe('goal');
  });
  it('desde todos los lugares del campo rival (con curva, también al costado del área): los goles entran por la boca del arco; las atajadas y los de afuera nunca entran; el arquero la saca afuera para su lado', () => {
    const kinds = new Set<string>();
    for (const spot of F_SPOTS.filter(q => rowFor(q, 0) <= 5)) for (let k = 0; k <= 40; k += 2) for (const roll of [0.2, 0.8]) {
      const signed = -1 + k / 20, points = pointsFor(spot, 0) as Points, grade = gradeOf(points, Math.abs(signed)), outcome = futbolOutcome(grade, roll);
      const shot = buildFutbolShot(footRelease(spot), spot, grade, outcome, planShot(points, signed, k + spot.id), k * 7 + spot.id), path = shot.path, cs = crossings(path);
      kinds.add(`${grade}-${outcome}-${shot.keeper.dive}`);
      expect(path.made).toBe(outcome === 'goal');
      if (outcome === 'goal') { expect(cs.length).toBeGreaterThan(0); expect(cs[0].inside).toBe(true); expect(path.enterNet).not.toBeNull(); expect(shot.keeper.save).toBe(false); }
      else expect(cs.some(c => c.inside)).toBe(false);
      if (outcome === 'save') { // la pelota llega a las manos del arquero justo cuando él llega ahí
        const hit = path.events.find(e => e.type === 'board')!; expect(hit).toBeTruthy();
        const b = ballAt(path, hit.t), kp = keeperAt(shot.keeper, hit.t);
        const hands = shot.keeper.x + (shot.keeper.dive === 'strong' ? shot.keeper.side * KEEPER_REACH : 0); expect(Math.abs(b[0] - hands)).toBeLessThan(0.05); expect(Math.abs(kp.x - shot.keeper.x)).toBeLessThan(0.25);
        expect(shot.keeper.dive).toBe('strong'); expect(shot.keeper.hold).toBe(false);
        // sale rebotada afuera de la cancha (por la línea de fondo), hacia el lado donde se tiró
        const end = ballAt(path, path.duration); expect(end[2]).toBeLessThan(0); expect(Math.sign(end[0])).toBe(shot.keeper.side); expect(Math.abs(end[0])).toBeGreaterThan(POST_X);
      }
      if (outcome === 'goal' && grade === 'soft') expect(shot.keeper.dive).toBe('strong'); // (en la amarilla se tira fuerte aunque sea gol)
      if (outcome === 'goal' && grade === 'clean') expect(path.segs[0].T).toBeLessThan(0.75); // (el verde es un remate fuerte)
      for (const sg of path.segs) for (let i = 0; i <= 20; i++) expect(segAt(sg, (sg.T * i) / 20)[1]).toBeGreaterThanOrEqual(BALL_R - 1e-6);
      expect(path.resolveAt).toBeGreaterThan(0); expect(path.resolveAt).toBeLessThanOrEqual(path.duration + 1e-9);
    }
    for (const k of ['clean-goal-late', 'soft-goal-strong', 'soft-save-strong', 'hard-save-strong', 'miss-out-step']) expect(kinds.has(k)).toBe(true);
  }, 90_000);
  it('los remates hacia el arco de abajo son los mismos, dados vuelta: entran por la boca de ese arco', () => {
    const spot = F_SPOTS[spotXZ(1, 1, -4)], local = { ...spot, ...loc(spot, 1) }, shot = mirrorShot(buildFutbolShot(footRelease(local), local, 'clean', 'goal', planShot(2, 0, 3), 5), 1);
    let crossed = false, prev: number[] | null = null;
    for (const sg of shot.path.segs) for (let i = 0; i <= 40; i++) { const p = segAt(sg, (sg.T * i) / 40); if (prev && prev[2] < FULL - GOAL.z && p[2] >= FULL - GOAL.z && insideMouth(p[0], p[1])) crossed = true; prev = p; }
    expect(crossed).toBe(true); expect(footRelease(spot, 1)[2]).toBeGreaterThan(spot.z); // (la pelota en los pies, hacia el arco de abajo)
  });
  it('el bloqueo: la pelota sigue su camino hasta el defensor (sin saltar) y sale rebotada afuera de la cancha', () => {
    const spot = F_SPOTS[START_SPOT], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(3, 0, 1), 9);
    const mid = ballAt(shot.path, 0.4), hit = blockAlong(shot.path, [{ x: mid[0], z: mid[2], h: 3 }])!;
    expect(hit).toBeTruthy();
    const b = blockAt(shot, hit.t, 5);
    expect(b.outcome).toBe('block'); expect(b.path.made).toBe(false); expect(b.path.enterNet).toBeNull();
    for (const t of [0.1, 0.2, hit.t - 0.01]) { const p = ballAt(b.path, t), q = ballAt(shot.path, t); expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeLessThan(1e-6); }
    const end = ballAt(b.path, b.path.duration); expect(Math.abs(end[0])).toBeGreaterThan(FIELD_HW); expect(crossings(b.path).some(c => c.inside)).toBe(false);
    expect(jumpLift({ jumpAt: 1 }, 1 + JUMP_LEN / 2)).toBeGreaterThan(0.6); expect(jumpLift({ jumpAt: 1 }, 1 + JUMP_LEN + 0.1)).toBe(0); expect(jumpLift({ jumpAt: null }, 5)).toBe(0);
  });
});
