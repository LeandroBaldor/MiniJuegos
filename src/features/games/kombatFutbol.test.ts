import { describe, expect, it } from 'vitest';
import { BALL_R, SPOTS, ballAt, gradeOf, planShot, segAt, type Points } from './kombatBasket';
import { CORNER_X } from './kombatBasket';
import { ARC_R, BIG, FOOT_AHEAD, FOOT_SIDE, GOAL, PEN_SPOT, POST_X, SMALL, ballAtFeet, buildFutbolShot, footRelease, futbolOutcome, insideMouth, keeperAt, KEEPER_REACH, F_SPOTS, CENTER_SIDE, SIDES, START_ROW, START_SPOT, FIELD_LEN, fSpotOf, pickDefense, passTarget, FIELD_HW, KICKOFF_MATES, CENTER_R, FORMATIONS, STYLES, mateRoles, wantRow, mateBest, isOpen, neighbors, rollSegs, laneCover, stepSpot, blockAt, blockAlong, jumpLift, JUMP_LEN } from './kombatFutbol';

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
  it('46 lugares en 6 filas, cancha ancha: los más cercanos bien lejos del arco y la última sobre la línea del medio (el saque)', () => {
    expect(F_SPOTS.map(s => s.id)).toEqual([...Array(46).keys()]);
    expect([0, 1, 2, 3, 4, 5].map(r => F_SPOTS.filter(s => s.row === r).length)).toEqual([9, 9, 7, 7, 7, 7]); expect(SIDES).toEqual([9, 9, 7, 7, 7, 7]);
    for (const s of F_SPOTS.filter(q => q.row === 0)) { expect(s.points).toBe(2); expect(s.z - GOAL.z).toBeGreaterThan(7); expect(s.z).toBeGreaterThan(GOAL.z + BIG.d + 2); }
    for (const s of F_SPOTS) expect(Math.abs(s.x)).toBeLessThan(FIELD_HW);
    expect(Math.max(...F_SPOTS.map(s => Math.abs(s.x)))).toBeGreaterThan(8); // (más ancha que antes)
    for (let r = 1; r < 6; r++) {
      const a = F_SPOTS.filter(s => s.row === r - 1), b = F_SPOTS.filter(s => s.row === r);
      expect(Math.min(...b.map(s => s.z))).toBeGreaterThan(Math.max(...a.map(s => s.z)) + 2.2);
      for (let i = 1; i < b.length; i++) expect(b[i].x).toBeGreaterThan(b[i - 1].x); expect(b[CENTER_SIDE[r]].x).toBe(0);
    }
    expect(F_SPOTS.filter(s => s.row >= 2).every(s => s.points === 3)).toBe(true);
    // el saque: en el punto del medio (sobre la línea), los compañeros sobre la línea, afuera del círculo
    expect(START_ROW).toBe(5); expect(F_SPOTS[START_SPOT]).toMatchObject({ x: 0, z: FIELD_LEN });
    for (const m of KICKOFF_MATES) { expect(F_SPOTS[m].z).toBe(FIELD_LEN); expect(Math.abs(F_SPOTS[m].x)).toBeGreaterThan(CENTER_R); }
    expect(new Set(KICKOFF_MATES).size).toBe(4);
  });
  it('se mueve de a un círculo: ← → en la fila, ↑ a la fila de adelante (el de enfrente), ↓ a la de atrás', () => {
    expect(stepSpot(START_SPOT, 'up')).toBe(fSpotOf(4, 3).id); expect(stepSpot(START_SPOT, 'down')).toBe(-1); expect(stepSpot(START_SPOT, 'left')).toBe(START_SPOT - 1);
    expect(stepSpot(fSpotOf(5, 0).id, 'left')).toBe(-1); expect(stepSpot(fSpotOf(5, 6).id, 'right')).toBe(-1); expect(stepSpot(fSpotOf(0, 4).id, 'up')).toBe(-1);
    expect(stepSpot(fSpotOf(1, 4).id, 'up')).toBe(fSpotOf(0, 4).id);
    for (const s of F_SPOTS) { for (const d of ['up', 'down'] as const) { const n = stepSpot(s.id, d); if (n >= 0) expect(Math.abs(F_SPOTS[n].row - s.row)).toBe(1); } expect(neighbors(s.id).length).toBeGreaterThanOrEqual(2); }
  });
  it('formaciones y modos: 4-1, 3-2, 2-3 y 1-4; defensivo, tenencia y ofensivo; los compañeros van más adelante en ofensivo', () => {
    expect(FORMATIONS.map(f => f.id)).toEqual(['4-1', '3-2', '2-3', '1-4']); for (const f of FORMATIONS) expect(f.defs + f.fwds).toBe(5);
    expect(STYLES.map(s => s.name)).toEqual(['Defensivo', 'Tenencia', 'Ofensivo']);
    expect(mateRoles({ formation: '4-1', style: 'pos' })).toEqual(['back', 'back', 'back', 'back']); // (el delantero es el que tiene la pelota)
    expect(mateRoles({ formation: '1-4', style: 'pos' })).toEqual(['fwd', 'fwd', 'fwd', 'back']);
    expect(wantRow('fwd', 'off')).toBeLessThan(wantRow('fwd', 'def')); expect(wantRow('back', 'off')).toBeLessThan(wantRow('back', 'def')); expect(wantRow('fwd', 'pos')).toBeLessThan(wantRow('back', 'pos'));
  });
  it('5 contra 5: defensores según la formación (el primero marca adelante del que tiene la pelota) y compañeros que buscan espacio', () => {
    const mates = [fSpotOf(2, 1).id, fSpotOf(2, 5).id, fSpotOf(4, 0).id, fSpotOf(4, 6).id];
    for (const tac of FORMATIONS.flatMap(f => STYLES.map(st => ({ formation: f.id, style: st.id })))) {
      const defs = pickDefense(START_SPOT, mates, 0.3, 1, [], 5, tac);
      expect(defs).toHaveLength(5); expect(new Set([START_SPOT, ...mates, ...defs]).size).toBe(10);
      expect(defs[0]).toBe(stepSpot(START_SPOT, 'up'));
      expect(pickDefense(START_SPOT, mates, 0.3, 1, [], 5, tac)).toEqual(defs); // (siempre igual: no titubean)
    }
    // defensivo: todos atrás (cerca del arco); ofensivo: dos presionan al de la pelota
    const back = pickDefense(START_SPOT, mates, 0.3, 1, [], 5, { formation: '4-1', style: 'def' }).slice(1), press = pickDefense(START_SPOT, mates, 0.3, 1, [], 5, { formation: '2-3', style: 'off' });
    expect(back.every(id => F_SPOTS[id].row <= 2)).toBe(true);
    expect(Math.hypot(F_SPOTS[press[1]].x, F_SPOTS[press[1]].z - FIELD_LEN)).toBeLessThan(7);
    expect(pickDefense(START_SPOT, mates, 0.3, 1, [stepSpot(START_SPOT, 'up')], 4)).not.toContain(stepSpot(START_SPOT, 'up')); // (no usa los círculos excluidos)
    // un compañero marcado se va a un círculo de al lado más solo; uno solo y con la línea libre pide la pelota
    const carrier = { x: 0, z: 21 }, m = fSpotOf(3, 3).id, d = [{ x: F_SPOTS[m].x + 0.6, z: F_SPOTS[m].z }];
    const to = mateBest(m, carrier, new Set(), d, 'fwd', 'off', () => 0.5); expect(to).not.toBe(m); expect(neighbors(m)).toContain(to);
    expect(isOpen(F_SPOTS[fSpotOf(2, 0).id], carrier, d)).toBe(true); expect(isOpen(F_SPOTS[m], carrier, d)).toBe(false);
    const from = { x: 0, z: 7 }, mm = [{ x: -4, z: 7 }, { x: 4, z: 7.5 }, { x: 0, z: 3 }];
    expect(passTarget(from, mm, 'left')).toBe(0); expect(passTarget(from, mm, 'right')).toBe(1); expect(passTarget(from, mm, 'up')).toBe(2); expect(passTarget(from, mm, 'down')).toBe(-1);
    expect(laneCover({ x: 0, z: 8 }, { x: 0, z: 4 })).toBeCloseTo(1); expect(laneCover({ x: 0, z: 8 }, { x: 5, z: 4 })).toBe(0);
  });
  it('la pelota rueda por el piso (no pica) y frena de a poco', () => {
    const r = rollSegs([0, BALL_R, 10], [1, 0], 6); expect(r.length).toBeGreaterThan(5);
    for (const sg of r) for (let i = 0; i <= 4; i++) expect(Math.abs(segAt(sg, (sg.T * i) / 4)[1] - BALL_R)).toBeLessThan(0.005);
    const d0 = r[0].v0[0], d1 = r[r.length - 1].v0[0]; expect(d1).toBeLessThan(d0);
  });
  it('los remates hacen curva natural: se abren de costado (más en los largos, sin pasarse de metro y medio) y vuelven', () => {
    const devOf = (id: number) => {
      const spot = F_SPOTS[id], rel = footRelease(spot), shot = buildFutbolShot(rel, spot, 'clean', 'goal', planShot(spot.points, 0, 1), 9);
      const s0 = shot.path.segs[0], last = shot.path.segs.find(x => x.end === 'net')!, end = [last.p0[0] + last.v0[0] * last.T, last.p0[2] + last.v0[2] * last.T];
      let dev = 0;
      for (const sg of shot.path.segs) { if (sg.end === 'floor') break; for (let i = 0; i <= 4; i++) { const p = segAt(sg, (sg.T * i) / 4), u = (p[2] - rel[2]) / (end[1] - rel[2]); dev = Math.max(dev, Math.abs(p[0] - (rel[0] + (end[0] - rel[0]) * u))); } }
      expect(s0.p0[0]).toBeCloseTo(rel[0]); return dev;
    };
    const near = devOf(fSpotOf(0, 4).id), far = devOf(START_SPOT);
    expect(near).toBeGreaterThan(0.35); expect(far).toBeGreaterThan(near); expect(far).toBeLessThan(1.6);
  });
  it('la pelota va en los pies: en el piso, adelante del luchador, hacia el arco; el remate sale de ahí', () => {
    for (const spot of SPOTS) {
      const p = ballAtFeet(spot.x, spot.z), r = footRelease(spot);
      expect(p[1]).toBeCloseTo(BALL_R); expect(Math.hypot(p[0] - spot.x, p[2] - spot.z)).toBeCloseTo(Math.hypot(FOOT_AHEAD, FOOT_SIDE));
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
  it('desde los 46 lugares (con curva): los goles entran por la boca del arco; las atajadas y los de afuera nunca entran; el arquero la saca afuera para su lado', () => {
    const kinds = new Set<string>();
    for (const spot of F_SPOTS) for (let k = 0; k <= 40; k += 2) for (const roll of [0.2, 0.8]) {
      const signed = -1 + k / 20, points = spot.points as Points, grade = gradeOf(points, Math.abs(signed)), outcome = futbolOutcome(grade, roll);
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
  }, 30_000);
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
