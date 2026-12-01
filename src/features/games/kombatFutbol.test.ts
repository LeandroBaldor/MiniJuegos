import { describe, expect, it } from 'vitest';
import { seeded } from './kombat';
import {
  AIM_WAIT, BIG, adjacent, FIELD, HALF, POSSESSION, SMALL, SPOTS, ctrlOf, keeperOf, neighbor, newMatch, noFInput, occupant, startMatch, stepMatch, takeEvents,
  type FEvent, type FInput, type FMatch,
} from './kombatFutbol';

const DT = 1 / 60;
const play = (m: FMatch) => { for (let t = 0; t < 5 && m.phase !== 'play'; t += DT) stepMatch(m, [noFInput(), noFInput()], DT); takeEvents(m); };
const run = (m: FMatch, secs: number, i0: Partial<FInput> = {}, i1: Partial<FInput> = {}) => { const ev: FEvent[] = []; for (let t = 0; t < secs; t += DT) { stepMatch(m, [{ ...noFInput(), ...i0 }, { ...noFInput(), ...i1 }], DT); ev.push(...takeEvents(m)); } return ev; };
// Un toque de ESPACIO (o dos) del equipo 0.
const taps = (m: FMatch, held: Partial<FInput> = {}) => { const ev: FEvent[] = []; ev.push(...run(m, DT * 2, { ...held, act: true })); ev.push(...run(m, 0.3, held)); return ev; };
const human = (seed: number, level = 0.5) => { const m = newMatch('industrial', ['inferno', 'frost'], [null, level], seeded(seed)); startMatch(m, 0); play(m); return m; };
// (la máquina quieta: para probar una jugada sin que nadie la corte)
const freezeCpu = (m: FMatch) => { for (const p of m.players) if (p.team === 1) p.thinkT = 999; };

describe('Kombat Football por turnos', () => {
  it('13 lugares: 3 en el área chica, 5 en el área grande y 5 afuera, cada uno en su zona', () => {
    expect(SPOTS).toHaveLength(13);
    const inSmall = (s: { x: number; z: number }) => Math.abs(s.x) < SMALL.hw && s.z < SMALL.d, inBig = (s: { x: number; z: number }) => Math.abs(s.x) < BIG.hw && s.z < BIG.d;
    expect(SPOTS.filter(s => s.ring === 0).every(inSmall)).toBe(true);
    expect(SPOTS.filter(s => s.ring === 1).every(s => inBig(s) && !inSmall(s))).toBe(true);
    expect(SPOTS.filter(s => s.ring === 2).every(s => !inBig(s) && Math.abs(s.x) < FIELD.hw)).toBe(true);
    expect([0, 1, 2].map(r => SPOTS.filter(s => s.ring === r).length)).toEqual([3, 5, 5]);
    // las flechas: ↑ más cerca del arco, ↓ más lejos, ← → por el mismo anillo
    expect(neighbor(10, 'up')).toBe(5); expect(neighbor(5, 'up')).toBe(1); expect(neighbor(1, 'up')).toBeNull();
    expect(neighbor(5, 'left')).toBe(4); expect(neighbor(5, 'right')).toBe(6); expect(neighbor(3, 'left')).toBeNull();
  });
  it('empieza con piedra, papel o tijera; uno contra uno más el arquero (el arquero del que ataca no juega)', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(1));
    expect(m.phase).toBe('rps'); expect(m.players).toHaveLength(4);
    startMatch(m, 1); play(m);
    expect(m.attack).toBe(1);
    for (const t of [0, 1] as const) expect(new Set(m.players.filter(p => p.team === t).map(p => p.char)).size).toBe(1);
    expect(m.players.filter(p => p.team === 1).map(p => p.role)).toEqual(['fwd', 'off']);
    expect(m.players.filter(p => p.team === 0).map(p => p.role)).toEqual(['def', 'gk']);
    expect(m.ball.owner).toBe(m.players[2].id);
    expect(m.poss).toBeCloseTo(POSSESSION, 0);
  });
  it('con las flechas camina al círculo vecino (sin teletransportarse) y un círculo de un rival está bloqueado', () => {
    const m = human(2); freezeCpu(m);
    const p = ctrlOf(m, 0), from = p.spot!, z0 = p.z;
    // ← (libre) camina hasta el vecino
    const to = neighbor(from, 'left')!; expect(occupant(m, to)).toBeNull();
    run(m, DT * 2, { left: true }); run(m, AIM_WAIT + 0.05);
    expect(p.spot).toBe(to);
    let maxStep = 0, x = p.x, t = 0; for (; t < 0.8 && p.hop; t += DT) { stepMatch(m, [noFInput(), noFInput()], DT); maxStep = Math.max(maxStep, Math.abs(p.x - x)); x = p.x; }
    expect(p.hop).toBeNull(); // (un salto, como en Kombat Basket: en poco más de medio segundo ya está)
    expect(Math.hypot(p.x - SPOTS[to].x, p.z - SPOTS[to].z)).toBeLessThan(0.01);
    expect(maxStep).toBeLessThan(0.6); expect(maxStep).toBeGreaterThan(0);
    // ↑ hacia un círculo ocupado por un defensor: no se mueve
    const up = neighbor(p.spot!, 'up')!, d = m.players.find(q => q.team === 1 && q.role === 'def')!;
    for (const q of m.players) if (q.spot === up) q.spot = null;
    d.spot = up; run(m, DT * 2, { up: true }); run(m, AIM_WAIT + 0.05);
    expect(p.spot).toBe(to); expect(z0).toBeGreaterThan(0);
  });
  it('ESPACIO atacando = remate al arco (las flechas apuntan)', () => {
    const m = human(3); freezeCpu(m);
    const ev = taps(m, { left: true });
    expect(ev.some(e => e.type === 'shoot')).toBe(true);
    expect(m.teams[0].stats.shots).toBe(1);
  });
  it('si se acaban los 30 segundos, ataca el otro equipo (con 30 segundos)', () => {
    const m = human(4); freezeCpu(m);
    const ev = run(m, POSSESSION + 3);
    expect(ev.some(e => e.type === 'timeout')).toBe(true);
    expect(m.attack).toBe(1);
    expect(m.poss).toBeGreaterThan(POSSESSION - 3);
  });
  it('después de un gol ataca el otro; los arqueros atajan algunos y otros entran', () => {
    let goals = 0, saves = 0;
    for (let seed = 10; seed < 40; seed++) {
      const m = human(seed); freezeCpu(m);
      for (const q of m.players) if (q.team === 1 && q.role === 'def') { q.x = 30; q.spot = null; }
      const p = ctrlOf(m, 0); p.spot = 5; p.x = SPOTS[5].x; p.z = SPOTS[5].z; p.tx = p.x; p.tz = p.z; m.ball.x = p.x; m.ball.z = p.z - 0.4;
      const ev = [...taps(m, { right: true }), ...run(m, 4)];
      if (ev.some(e => e.type === 'goal')) { goals++; expect(m.attack).toBe(1); expect(m.poss).toBeGreaterThan(POSSESSION - 2); }
      if (ev.some(e => e.type === 'save')) saves++;
    }
    expect(goals).toBeGreaterThan(5); expect(saves).toBeGreaterThan(2);
  });
  it('defendiendo: ESPACIO al lado del que la tiene, a veces la saca afuera del estadio (lejos, no llega)', () => {
    let cleared = 0;
    for (let seed = 50; seed < 70; seed++) {
      const m = newMatch('industrial', ['bruto', 'thunder'], [null, 0.5], seeded(seed * 7919 + 13)); startMatch(m, 1); play(m); freezeCpu(m);
      const c = m.players[m.ball.owner!], d = ctrlOf(m, 0);
      expect(d.role).toBe('def');
      if (seed === 50) { d.spot = 1; d.x = SPOTS[1].x; d.z = SPOTS[1].z; d.tx = d.x; d.tz = d.z; const ev = taps(m); expect(ev.some(e => e.type === 'clear' && !e.ok)).toBe(true); expect(m.phase).toBe('play'); run(m, 1); }
      const up = neighbor(c.spot!, 'up')!; d.spot = up; d.x = SPOTS[up].x; d.z = SPOTS[up].z; d.tx = d.x; d.tz = d.z; d.stun = 0;
      const ev = [...taps(m), ...run(m, 3)];
      if (ev.some(e => e.type === 'clear' && e.ok)) { cleared++; expect(m.attack === 0 || m.phase === 'after').toBe(true); }
    }
    expect(cleared).toBeGreaterThan(4); expect(cleared).toBeLessThan(20);
  });
  it('la máquina ataca, patea y también intenta sacarla cuando defiende; no es perfecta', () => {
    let shots = 0, goals = 0, clears = 0;
    for (let seed = 80; seed < 84; seed++) {
      const m = newMatch('industrial', ['cyber', 'magma'], [0.6, 0.6], seeded(seed)); startMatch(m, 0);
      for (const e of run(m, 150)) { if (e.type === 'shoot') shots++; if (e.type === 'goal') goals++; if (e.type === 'clear') clears++; }
    }
    expect(shots).toBeGreaterThan(goals); expect(goals).toBeGreaterThan(0); expect(clears).toBeGreaterThan(0);
  });
  it('dos tiempos de 3 minutos: en el segundo empieza el otro, y al final un ganador o penales', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [0.5, 0.5], seeded(90)); startMatch(m, 1);
    expect(HALF).toBe(180);
    let second: 0 | 1 | null = null;
    for (let t = 0; t < HALF * 2 + 30 && m.phase !== 'end'; t += DT) { stepMatch(m, [noFInput(), noFInput()], DT); for (const e of takeEvents(m)) if (e.type === 'possession' && m.half === 2 && second === null) second = e.side; }
    expect(second).toBe(0);
    expect(m.phase).toBe('end');
    expect(m.winner !== null || m.penalties).toBe(true);
    expect(keeperOf(m).role).toBe('gk');
  });
  it('todos se mueven solo de círculo en círculo (de a un salto, al vecino) y quedan parados encima del círculo', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [0.8, 0.8], seeded(7)); startMatch(m, 0);
    const last = m.players.map(p => p.spot);
    for (let t = 0; t < 40; t += DT) {
      stepMatch(m, [noFInput(), noFInput()], DT);
      if (m.phase !== 'play' && m.phase !== 'shot') { m.players.forEach((p, i) => { last[i] = p.spot; }); continue; }
      m.players.forEach((p, i) => {
        if (p.spot !== null && last[i] !== null && p.spot !== last[i]) expect(adjacent(last[i]!, p.spot)).toBe(true);
        if (!p.hop && p.spot !== null) expect(Math.hypot(p.x - SPOTS[p.spot].x, p.z - SPOTS[p.spot].z)).toBeLessThan(0.01);
        last[i] = p.spot;
      });
    }
  });
});
