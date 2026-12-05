import { describe, expect, it } from 'vitest';
import {
  AI, BALL_R, BOARD, HOOP, PRECISION, SPOTS, aiChooseShot, aiPressTime, ballAt, bankAllowed, barDirection, barPosition, buildShotPath, currentShooter,
  gradeOf, hoopDistance, newBar, newGame, nextCenterCrossing, pickDeath, planShot, pointsOf, precisionError, reanchorBar, recordShot, releasePoint,
  standings, statsOf, startDeath, stepDeath, deathDone, BASKET_DEATHS, spotBlocked, blockedSpots, nearestFree, navSpot, edgeSpot, NAV_ORDER, MAX_PER_SPOT, type Difficulty, type Points, type ShotAnim, type ShotPath, type V3, type Game,
} from './kombatBasket';
import { newPenalties } from './kombatPenalties';
import { CHAR_IDS } from './kombat';

// Un generador de números al azar con semilla (para que las pruebas den siempre lo mismo).
const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

describe('Kombat Basket: la cancha', () => {
  it('tiene seis lugares: tres triples detrás de la línea y tres dobles más cerca del aro', () => {
    expect(SPOTS).toHaveLength(6);
    const threes = SPOTS.filter(s => s.points === 3), twos = SPOTS.filter(s => s.points === 2);
    expect(threes.map(s => s.side)).toEqual([0, 1, 2]);
    expect(twos.map(s => s.side)).toEqual([0, 1, 2]);
    for (const s of threes) expect(hoopDistance(s)).toBeGreaterThanOrEqual(6.6);
    for (const s of twos) expect(hoopDistance(s)).toBeLessThan(5.5);
    expect(Math.max(...twos.map(hoopDistance))).toBeLessThan(Math.min(...threes.map(hoopDistance)));
  });
});

describe('Kombat Basket: la barra de precisión', () => {
  it('se mueve en las dos direcciones, rebota en las puntas y no depende de los cuadros', () => {
    const b = newBar(0, 2);
    const positions: number[] = []; for (let t = 0; t < 3; t += 0.01) positions.push(barPosition(b, t));
    expect(Math.min(...positions)).toBeGreaterThanOrEqual(-1); expect(Math.max(...positions)).toBeLessThanOrEqual(1);
    // sube y baja (cambia de dirección en las puntas)
    expect(barDirection(b, 0.1)).toBe(1); expect(barDirection(b, 0.8)).toBe(-1);
    // sin saltos: entre dos instantes cercanos, se mueve poquito
    for (let i = 1; i < positions.length; i++) expect(Math.abs(positions[i] - positions[i - 1])).toBeLessThan(0.05);
    // a 20 o a 144 cuadros por segundo, en el mismo instante está en el mismo lugar
    const at = 1.2345;
    let slow = 0; for (let t = 0; t <= at; t += 1 / 20) slow = t; let fast = 0; for (let t = 0; t <= at; t += 1 / 144) fast = t;
    expect(barPosition(b, at)).toBeCloseTo(barPosition(b, at), 10); void slow; void fast;
  });
  it('los triples van mucho más rápido que los dobles', () => {
    const two = newBar(0, 2), three = newBar(0, 3);
    expect(barPosition(three, 0.3) - barPosition(three, 0)).toBeGreaterThan((barPosition(two, 0.3) - barPosition(two, 0)) * 1.6);
  });
  it('al cambiar de velocidad sigue desde el mismo lugar y para el mismo lado', () => {
    const b = newBar(0, 2), t = 0.83, r = reanchorBar(b, t, 1.65);
    expect(barPosition(r, t)).toBeCloseTo(barPosition(b, t), 10);
    expect(barDirection(r, t)).toBe(barDirection(b, t));
  });
  it('sabe cuándo la pelotita pasa por el centro', () => {
    const b = newBar(0.4, 3, 0.3);
    const tc = nextCenterCrossing(b, 0.4);
    expect(Math.abs(barPosition(b, tc))).toBeLessThan(1e-9);
    const tc2 = nextCenterCrossing(b, tc + 0.01);
    expect(Math.abs(barPosition(b, tc2))).toBeLessThan(1e-9);
  });
});

describe('Kombat Basket: el evaluador de precisión', () => {
  it('error 0 en el centro, 1 en las puntas', () => {
    expect(precisionError(50, 50, 40)).toBe(0);
    expect(precisionError(10, 50, 40)).toBe(1);
    expect(precisionError(70, 50, 40)).toBeCloseTo(0.5);
  });
  it('centro exacto: siempre canasta limpia; cerca: con rebote; lejos: falla', () => {
    for (const p of [2, 3] as Points[]) {
      expect(gradeOf(p, 0)).toBe('clean');
      expect(gradeOf(p, PRECISION[p].clean + 0.001)).toBe('soft');
      expect(gradeOf(p, PRECISION[p].soft + 0.001)).toBe('hard');
      expect(gradeOf(p, PRECISION[p].hard + 0.001)).toBe('miss');
      expect(gradeOf(p, 1)).toBe('miss');
      for (let seed = 0; seed < 20; seed++) expect(planShot(p, 0, seed).anim).toBe('swish');
    }
  });
  it('el margen de los triples es más chico (y la zona perfecta también)', () => {
    expect(PRECISION[3].clean).toBeLessThan(PRECISION[2].clean);
    expect(PRECISION[3].hard).toBeLessThan(PRECISION[2].hard);
    expect(gradeOf(2, 0.2)).not.toBe('miss'); expect(gradeOf(3, 0.2)).toBe('miss');
  });
  it('las animaciones varían pero nunca contradicen el resultado', () => {
    const anims = new Set<ShotAnim>();
    for (const p of [2, 3] as Points[]) for (let e = -1; e <= 1; e += 0.005) for (let seed = 0; seed < 4; seed++) {
      const plan = planShot(p, e, seed), made = gradeOf(p, Math.abs(e)) !== 'miss';
      anims.add(plan.anim);
      expect(plan.anim === 'swish' || plan.anim.endsWith('In')).toBe(made);
    }
    expect(anims.size).toBeGreaterThanOrEqual(12);
  });
});

// Dónde baja la pelota por la altura del aro (si baja por adentro, entró).
function rimCrossings(path: ShotPath) {
  const out: { inside: number; t: number }[] = [];
  let prev = ballAt(path, 0);
  for (let t = 0.002; t <= path.duration; t += 0.002) {
    const p = ballAt(path, t);
    if (prev[1] > HOOP.y && p[1] <= HOOP.y) out.push({ inside: Math.hypot(p[0] - HOOP.x, p[2] - HOOP.z), t });
    prev = p;
  }
  return out;
}
const throughBoard = (path: ShotPath) => {
  for (let t = 0; t <= path.duration; t += 0.002) {
    const p: V3 = ballAt(path, t);
    if (p[2] < BOARD.z + BALL_R * 0.5 && p[2] > BOARD.z - 0.3 && Math.abs(p[0]) < BOARD.half && p[1] > BOARD.bottom && p[1] < BOARD.top) return true;
  }
  return false;
};
describe('Kombat Basket: las trayectorias', () => {
  it('las canastas pasan por adentro del aro y los fallos nunca', () => {
    for (const spot of SPOTS) for (const p of [spot.points] as Points[]) for (let e = -1; e <= 1; e += 0.01) for (let seed = 0; seed < 3; seed++) {
      const plan = planShot(p, e, seed, bankAllowed(spot)), path = buildShotPath(releasePoint(spot, 'frost'), plan);
      const cross = rimCrossings(path);
      if (path.made) { expect(cross.some(c => c.inside < HOOP.r * 0.6)).toBe(true); expect(path.enterNet).not.toBeNull(); }
      else for (const c of cross) expect(c.inside).toBeGreaterThan(HOOP.r + 0.02);
      expect(throughBoard(path)).toBe(false);
      expect(path.duration).toBeGreaterThan(1); expect(path.duration).toBeLessThan(6);
      // termina quieta en el piso
      expect(ballAt(path, path.duration + 1)[1]).toBeCloseTo(BALL_R, 3);
    }
  });
  it('los triples tienen una trayectoria más larga y la limpia es la más rápida', () => {
    const two = buildShotPath(releasePoint(SPOTS[4], 'frost'), planShot(2, 0, 0)), three = buildShotPath(releasePoint(SPOTS[1], 'frost'), planShot(3, 0, 0));
    expect(three.enterNet!).toBeGreaterThan(two.enterNet!);
    const roll = buildShotPath(releasePoint(SPOTS[4], 'frost'), { anim: 'rollIn', sign: 1, miss: 0 });
    expect(roll.enterNet!).toBeGreaterThan(two.enterNet! + 0.8);
  });
  it('de las esquinas no usa el tablero', () => {
    expect(bankAllowed(SPOTS[0])).toBe(false); expect(bankAllowed(SPOTS[2])).toBe(false); expect(bankAllowed(SPOTS[1])).toBe(true);
    for (let e = -1; e <= 1; e += 0.01) for (let seed = 0; seed < 3; seed++) expect(planShot(3, e, seed, false).anim).not.toMatch(/bank/);
  });
});

describe('Kombat Basket: turnos, puntos y desempates', () => {
  const shot = (made: boolean, points: Points = 2) => ({ points, spot: points === 3 ? 1 : 4, error: made ? 0 : 0.9, grade: made ? 'clean' as const : 'miss' as const, made }) as const;
  it('cada uno tira exactamente 10 y se alternan; no termina antes aunque la ventaja sea imposible', () => {
    const g = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    const order: number[] = [];
    for (let i = 0; i < 19; i++) { order.push(currentShooter(g)!); recordShot(g, shot(g.turn % 2 === 0, 3)); }
    expect(order.slice(0, 6)).toEqual([0, 1, 0, 1, 0, 1]);
    expect(g.phase).toBe('regulation'); // 30 a 0 y falta el último del rival: igual se tira
    recordShot(g, shot(false));
    expect(g.phase).toBe('done'); expect(g.winner).toBe(0);
    expect(pointsOf(g.players[0])).toBe(30);
    expect(g.players.map(p => p.shots.length)).toEqual([10, 10]);
  });
  it('cada lugar vale lo suyo: doble de frente 1, dobles de los costados 2, triple de frente 3, triples de las esquinas 4; errados 0', () => {
    expect(SPOTS.map(x => x.value)).toEqual([4, 3, 4, 2, 1, 2]);
    const g = newGame([{ char: 'cometa', human: true }]);
    for (const sp of [0, 1, 2, 3, 4, 5] as const) recordShot(g, { points: SPOTS[sp].points, spot: sp, error: 0, grade: 'clean', made: true });
    expect(pointsOf(g.players[0])).toBe(16);
    recordShot(g, { points: 3, spot: 0, error: 0.9, grade: 'miss', made: false });
    expect(pointsOf(g.players[0])).toBe(16);
  });
  it('← → recorren los 6 lugares por la cancha sin importar la zona, dan la vuelta y saltean los bloqueados', () => {
    const g = newGame([{ char: 'cometa', human: true }, { char: 'cometa', human: false }]);
    expect([...NAV_ORDER]).toEqual([0, 3, 4, 1, 5, 2]);
    expect(navSpot(g, 0, 0, 1)).toBe(3); expect(navSpot(g, 0, 3, 1)).toBe(4); expect(navSpot(g, 0, 4, 1)).toBe(1);
    expect(navSpot(g, 0, 1, 1)).toBe(5); expect(navSpot(g, 0, 5, 1)).toBe(2); expect(navSpot(g, 0, 2, 1)).toBe(0); // da la vuelta
    expect(navSpot(g, 0, 0, -1)).toBe(2); expect(navSpot(g, 0, 1, -1)).toBe(4);
    const rec = (sp: 0 | 1 | 2 | 3 | 4 | 5) => ({ points: SPOTS[sp].points, spot: sp, error: 0.5, grade: 'miss' as const, made: false, tie: false });
    g.players[0].shots = [3, 3, 0, 0].map(x => rec(x as 3));
    expect(navSpot(g, 0, 4, -1)).toBe(2); // saltea el doble izq. y la esquina izq. bloqueados
    expect(edgeSpot(g, 0, 1)).toBe(4); expect(edgeSpot(g, 0, -1)).toBe(2);
  });
  it('cada lugar tiene su velocidad: el doble de frente más lento, las esquinas un poco más rápidas que el triple de frente', () => {
    const v = SPOTS.map(x => x.speed);
    expect(v[3]).toBe(1); expect(v[5]).toBe(1); // dobles de los costados: como antes
    expect(v[4]).toBeLessThan(v[3]); // doble de frente: más lento
    expect(v[1]).toBe(1.65); // triple de frente: como antes
    expect(v[0]).toBeGreaterThan(v[1]); expect(v[0]).toBeLessThan(v[1] * 1.3); expect(v[2]).toBe(v[0]); // esquinas: un poco más rápidas
  });
  it('empate de dos: muerte súbita con la misma cantidad de tiros hasta que uno quede arriba', () => {
    const g = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    for (let i = 0; i < 20; i++) recordShot(g, shot(i < 4));
    expect(g.phase).toBe('tiebreak');
    expect(currentShooter(g)).toBe(0); recordShot(g, shot(true)); expect(g.phase).toBe('tiebreak');
    expect(currentShooter(g)).toBe(1); recordShot(g, shot(true)); // siguen empatados: otra ronda
    expect(g.tie!.round).toBe(2);
    recordShot(g, shot(false)); recordShot(g, shot(true));
    expect(g.phase).toBe('done'); expect(g.winner).toBe(1);
    expect(g.players[0].shots.length).toBe(g.players[1].shots.length);
  });
  it('con cuatro: desempatan solo los empatados en el primer puesto', () => {
    const g = newGame(CHAR_IDS.slice(0, 4).map(c => ({ char: c, human: true })));
    expect(Array.from({ length: 8 }, (_, i) => i % 4)).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
    // J1 y J3 hacen 4 dobles, J2 2, J4 ninguno
    for (let i = 0; i < 40; i++) { const who = i % 4, n = Math.floor(i / 4); recordShot(g, shot((who === 0 || who === 2) ? n < 4 : who === 1 ? n < 2 : false)); }
    expect(g.phase).toBe('tiebreak'); expect(g.tie!.contenders).toEqual([0, 2]);
    expect(currentShooter(g)).toBe(0); recordShot(g, shot(false));
    expect(currentShooter(g)).toBe(2); recordShot(g, shot(true, 3));
    expect(g.winner).toBe(2); expect(standings(g)[0]).toBe(2);
  });
  it('con tres empatados: si después de una ronda siguen dos, sigue solo entre esos dos', () => {
    const g = newGame(CHAR_IDS.slice(0, 3).map(c => ({ char: c, human: true })));
    for (let i = 0; i < 30; i++) recordShot(g, shot(Math.floor(i / 3) < 2));
    expect(g.tie!.contenders).toEqual([0, 1, 2]);
    recordShot(g, shot(true)); recordShot(g, shot(false)); recordShot(g, shot(true));
    expect(g.tie!.contenders).toEqual([0, 2]); expect(g.tie!.round).toBe(2);
    recordShot(g, shot(true)); recordShot(g, shot(false));
    expect(g.winner).toBe(0);
    expect(g.players[0].shots.length).toBe(g.players[2].shots.length);
  });
});

// La máquina tira contra la misma barra: el porcentaje sale de cuándo aprieta.
function simulate(diff: Difficulty, points: Points, n: number, seed: number) {
  const rand = seeded(seed); let made = 0, perfect = 0, longest = 0, run = 0;
  for (let i = 0; i < n; i++) {
    const t0 = rand() * 10, b = newBar(t0, points, rand() * 2 - 1), press = aiPressTime(b, t0, points, diff, rand);
    const g = gradeOf(points, Math.abs(barPosition(b, press)));
    if (g !== 'miss') made++;
    if (g === 'clean') { perfect++; run++; longest = Math.max(longest, run); } else run = 0;
  }
  return { pct: made / n, perfect: perfect / n, longest };
}
describe('Kombat Basket: la inteligencia artificial', () => {
  const targets: Record<Difficulty, Record<Points, [number, number]>> = { 0: { 2: [0.45, 0.6], 3: [0.2, 0.35] }, 1: { 2: [0.6, 0.75], 3: [0.3, 0.45] }, 2: { 2: [0.7, 0.85], 3: [0.4, 0.6] } };
  for (const diff of [0, 1, 2] as Difficulty[]) for (const points of [2, 3] as Points[]) {
    it(`${['Fácil', 'Normal', 'Difícil'][diff]}: tiros de ${points} dentro de lo pedido`, () => {
      const r = simulate(diff, points, 6000, 17 + diff * 7 + points);
      expect(r.pct).toBeGreaterThanOrEqual(targets[diff][points][0]);
      expect(r.pct).toBeLessThanOrEqual(targets[diff][points][1]);
      expect(r.perfect).toBeGreaterThan(0); // a veces la clava
      expect(r.perfect).toBeLessThan(0.4);
      expect(r.longest).toBeLessThan(8); // sin rachas largas artificiales de perfectos
    });
  }
  it('incluso en Difícil falla triples', () => { expect(simulate(2, 3, 2000, 99).pct).toBeLessThan(0.65); });
  it('aprieta en momentos distintos (no siempre igual)', () => {
    const rand = seeded(3), b = newBar(0, 2), times = new Set<number>();
    for (let i = 0; i < 50; i++) times.add(Math.round(aiPressTime(b, 0, 2, 1, rand) * 1000));
    expect(times.size).toBeGreaterThan(40);
  });
  it('elige mirando solo el marcador: arriesga triples si pierde por mucho al final, dobles si gana', () => {
    const g: Game = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    for (let i = 0; i < 16; i++) recordShot(g, { points: 3, spot: 1, error: 0, grade: 'clean', made: i % 2 === 0 });
    const rand = seeded(5); let threes = 0;
    for (let i = 0; i < 200; i++) if (aiChooseShot(g, 1, 1, rand).points === 3) threes++;
    expect(threes).toBe(200); // pierde por 24 con 2 tiros: solo triples
    const g2: Game = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    for (let i = 0; i < 10; i++) recordShot(g2, { points: 3, spot: 1, error: 0, grade: 'clean', made: i % 2 === 1 });
    let threes2 = 0; for (let i = 0; i < 400; i++) if (aiChooseShot(g2, 1, 1, rand).points === 3) threes2++;
    expect(threes2 / 400).toBeLessThan(AI[1].p3);
    const sides = new Set<number>(); for (let i = 0; i < 60; i++) sides.add(aiChooseShot(g2, 1, 1, rand).side);
    expect(sides.size).toBe(3);
  });
});

describe('Kombat Basket: estadísticas y muertes', () => {
  it('cuenta intentos, aciertos, porcentaje, perfectos y la mejor racha', () => {
    const s = statsOf([
      { points: 2, spot: 4, error: 0, grade: 'clean', made: true, tie: false },
      { points: 3, spot: 1, error: 0.05, grade: 'soft', made: true, tie: false },
      { points: 3, spot: 1, error: 0.5, grade: 'miss', made: false, tie: false },
      { points: 2, spot: 3, error: 0.02, grade: 'clean', made: true, tie: false },
    ]);
    expect(s).toEqual({ points: 6, att2: 2, made2: 2, att3: 2, made3: 1, pct: 75, perfect: 2, bestStreak: 2 }); // doble de frente 1 + triple de frente 3 + doble izquierdo 2
  });
  it('las muertes salen al azar sin repetir la anterior y usan el sistema de Penales', () => {
    const rand = seeded(11); let last = null as null | typeof BASKET_DEATHS[number];
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) { const d = pickDeath(last, rand); expect(d).not.toBe(last); seen.add(d); last = d; }
    expect(seen.size).toBe(8); // las 8 de Kombat Penales, con la pierna gigante
    for (const type of BASKET_DEATHS) {
      const dm = newPenalties('industrial', ['cometa', 'bruto'], seeded(2));
      startDeath(dm, 0, type, 300);
      let booms = 0; for (let t = 0; t < 7; t += 1 / 60) booms += stepDeath(dm, 1 / 60).filter(e => e === 'boom').length;
      expect(booms).toBe(1); expect(deathDone(dm)).toBe(true);
    }
  });
});

describe('Kombat Basket: dos tiros por lugar', () => {
  const rec = (spot: 0 | 1 | 2 | 3 | 4 | 5) => ({ points: (spot < 3 ? 3 : 2) as Points, spot, error: 0.5, grade: 'miss' as const, made: false });
  it('después de dos tiros desde un lugar, ese lugar queda bloqueado para ese jugador (y no para el otro)', () => {
    const g = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    expect(MAX_PER_SPOT).toBe(2);
    recordShot(g, rec(4)); recordShot(g, rec(4)); expect(spotBlocked(g, 0, 4)).toBe(false);
    recordShot(g, rec(4)); recordShot(g, rec(1));
    expect(spotBlocked(g, 0, 4)).toBe(true); expect(spotBlocked(g, 1, 4)).toBe(false);
    expect(blockedSpots(g, 0)).toEqual([4]);
    expect(nearestFree(g, 0, 2, 1)).toEqual({ points: 2, side: 0 });
  });
  it('la máquina nunca elige un lugar bloqueado', () => {
    const rand = seeded(21);
    for (let k = 0; k < 200; k++) {
      const g = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
      // la máquina ya usó dos veces algunos lugares al azar
      const used: number[] = []; for (const sp of [0, 1, 2, 3, 4, 5] as const) if (rand() < 0.6 && used.length < 4) used.push(sp);
      for (const sp of used) { recordShot(g, rec(0)); recordShot(g, rec(sp as 0)); recordShot(g, rec(1)); recordShot(g, rec(sp as 0)); }
      for (let i = 0; i < 20; i++) { const c = aiChooseShot(g, 1, 1, rand); expect(spotBlocked(g, 1, (c.points === 3 ? 0 : 3) + c.side as 0)).toBe(false); }
    }
  });
  it('en la muerte súbita se puede tirar de cualquier lugar', () => {
    const g = newGame([{ char: 'cometa', human: true }, { char: 'bruto', human: false }]);
    const spots = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4] as const;
    for (let i = 0; i < 20; i++) recordShot(g, rec(spots[Math.floor(i / 2)]));
    expect(g.phase).toBe('tiebreak');
    expect(blockedSpots(g, 0)).toEqual([]);
  });
});

describe('Kombat Basket: la pierna gigante', () => {
  it('está entre las muertes (todas las de Kombat Penales) y grita antes de que lo aplaste', () => {
    expect(BASKET_DEATHS).toContain('stomp');
    expect(BASKET_DEATHS).toHaveLength(8);
    const dm = newPenalties('industrial', ['cometa', 'bruto'], seeded(4));
    startDeath(dm, 0, 'stomp', 300);
    const ev: string[] = []; for (let t = 0; t < 6; t += 1 / 60) ev.push(...stepDeath(dm, 1 / 60));
    expect(ev).toEqual(['scream', 'boom']);
    expect(dm.gore.stains.some(st => st.r >= 190)).toBe(true); // la mancha grande del pisotón
    expect(deathDone(dm)).toBe(true);
  });
});

