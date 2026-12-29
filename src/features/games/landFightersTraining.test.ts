import { describe, expect, it } from 'vitest';
import { CHARACTERS, POWERS, newFighter, noFighterInput, stepFighter, type CharacterId, type FighterInput } from './landFighters';
import { INTRO_T, ROUNDS, ROUND_TIME } from './landFightersMatch';
import { COLS, CRATE, STACK, ZONE, addCrate, colX, newTraining, stepTraining, takeTraining, trainingDone, type Training, type TrainingEvent } from './landFightersTraining';

const DT = 1 / 120;
const seeded = (n = 7) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
function run(t: Training, seconds: number, input: Partial<FighterInput> | ((s: number) => Partial<FighterInput>) = {}) {
  const out: TrainingEvent[] = [];
  for (let s = 0; s < seconds - 1e-9; s += DT) { stepTraining(t, { ...noFighterInput(), ...(typeof input === 'function' ? input(s) : input) }, DT); out.push(...takeTraining(t)); }
  return out;
}
// Listo para pelear y sin cajas cayendo: cada prueba pone las suyas.
const ready = (id: CharacterId, quiet = true) => { const t = newTraining(id, seeded()); run(t, INTRO_T + 0.02); if (quiet) { t.next = 1e9; t.crates = []; } return t; };
const tap = (key: keyof FighterInput) => (s: number) => ({ [key]: s < 0.05 });
const pile = (t: Training, col: number, n: number) => { for (let i = 0; i < n; i++) { const c = addCrate(t, col, i * CRATE); c.rest = true; c.vy = 0; } };

describe('Land of Fighters: entrenamiento', () => {
  it('cuenta 3, 2, 1, FIGHT, suena la campana y son tres rounds de un minuto', () => {
    const t = newTraining('tony', seeded()); let rounds = 0;
    for (let r = 1; r <= ROUNDS; r++) {
      expect(t.round).toBe(r); const ev = run(t, INTRO_T - t.phaseT + 0.02); rounds++;
      expect(ev.filter(e => e.type === 'count').length).toBe(3); expect(ev.findIndex(e => e.type === 'start')).toBeGreaterThan(ev.findIndex(e => e.type === 'fight')); expect(t.phase).toBe('fight'); expect(t.clock).toBeGreaterThan(ROUND_TIME - 0.1);
      expect(run(t, ROUND_TIME + 0.05).some(e => e.type === 'bell')).toBe(true); expect(t.phase).toBe(r < ROUNDS ? 'break' : 'over');
      for (let i = 0; i < 600 && t.phase === 'break'; i++) run(t, DT);
    }
    expect(rounds).toBe(3); run(t, 3); expect(trainingDone(t)).toBe(true);
  });
  it('las cajas caen, se apilan rápido una arriba de la otra y no se enciman', () => {
    const t = ready('karate', false); run(t, 20);
    expect(t.crates.length).toBeGreaterThan(22); const rest = t.crates.filter(c => c.rest); expect(rest.some(c => c.y > 1.9)).toBe(true);
    for (let col = 0; col < COLS; col++) { const ys = rest.filter(c => c.col === col).map(c => c.y).sort((a, b) => a - b); expect(ys.length).toBeLessThanOrEqual(STACK); ys.forEach((y, i) => expect(y).toBeCloseTo(i * CRATE, 3)); }
  });
  it('al golpear una caja explota, suma un punto y las de arriba bajan', () => {
    for (const { id } of CHARACTERS) for (const key of ['punch', 'kick'] as const) {
      const t = ready(id); pile(t, 5, 3); const ev = run(t, 0.7, tap(key)); // (la columna de al lado)
      expect(ev.filter(e => e.type === 'crate').length, `${id} ${key}`).toBe(1); expect(t.score).toBe(1); expect(t.rounds).toEqual([1, 0, 0]);
      run(t, 1); expect(t.crates.map(c => c.y).sort()).toEqual([0, 1]);
    }
  });
  it('una caja sola en el piso también se rompe parado, y agachado', () => {
    for (const down of [false, true]) { const t = ready('champ'); pile(t, 5, 1); run(t, 0.6, s => ({ punch: s > 0.1 && s < 0.15, down })); expect(t.score).toBe(1); }
  });
  it('mira para donde camina, las cajas lo frenan y se les puede saltar encima', () => {
    const t = ready('tony'); run(t, 0.4, { left: true }); expect(t.f.face).toBe(-1); expect(t.f.x).toBeLessThan(-0.3);
    const u = ready('tony'); pile(u, 6, 1); run(u, 3, { right: true }); expect(u.f.x).toBeLessThan(colX(6) - CRATE / 2); expect(u.f.face).toBe(1);
    run(u, 1.3, s => ({ jump: s < 0.05, right: s < 0.62 })); expect(u.f.y).toBeCloseTo(CRATE, 2); expect(u.f.phase).not.toBe('air');
    u.crates = []; run(u, 1); expect(u.f.y).toBe(0);
  });
  it('aunque se quede parado en cualquier lugar, siempre le llegan cajas para romper', () => {
    for (const { id } of CHARACTERS) for (const x of [0, 0.24, 0.5, -0.31, 2.4, -4.4]) {
      const t = ready(id, false); t.f.x = x; run(t, 25, s => ({ punch: s % 1 < 0.05, kick: s % 1 > 0.6 && s % 1 < 0.65 })); expect(t.score, `${id} en ${x}`).toBeGreaterThan(2);
    }
  });
  it('si una caja le cae encima rebota para el costado y nunca queda adentro de él', () => {
    const t = ready('duro', false);
    for (let i = 0; i < 60 * 20; i++) { run(t, 0.05, { right: i % 60 < 25, left: i % 60 >= 25 && i % 60 < 52, jump: i % 13 === 0, punch: i % 9 === 0 }); if (t.phase !== 'fight') break; expect(Math.abs(t.f.x)).toBeLessThanOrEqual(ZONE); expect(t.f.y).toBeGreaterThanOrEqual(0); for (const c of t.crates) if (c.rest && Math.abs(c.x - t.f.x) < 0.45) expect(c.y + CRATE <= t.f.y + 0.12 || c.y >= t.f.y + 1.2).toBe(true); }
    expect(t.score).toBeGreaterThan(8);
  });
  it('los ataques especiales van siempre hacia adelante y rompen cajas, para los dos lados', () => {
    for (const { id } of CHARACTERS) for (const face of [1, -1] as const) {
      const t = ready(id); t.f.face = face; for (const col of [0, 1, 2, 6, 7, 8]) pile(t, col, 3);
      const buff = POWERS[id] === 'electric' || POWERS[id] === 'aura';
      run(t, 5, s => ({ power: s < 0.05, punch: buff && s > 1.3 && s < 1.35, left: buff && s > 1.4 && face < 0, right: buff && s > 1.4 && face > 0 }));
      if (buff) { expect(t.f.buff).toBeGreaterThan(3); run(t, 0.7, tap('punch')); }
      expect(t.score, id).toBeGreaterThanOrEqual(buff ? 2 : 3); expect(t.shots.length).toBe(0);
      expect(t.crates.filter(c => c.x * face < 0).length, `${id}: las de atrás`).toBe(9);
    }
  });
  it('la recarga del especial es la misma que en la pelea', () => { const t = ready('tony'); run(t, 0.2, tap('power')); expect(t.f.charge).toBeGreaterThan(19); });
  it('en la pelea sin rival sigue mirando a la derecha', () => { const f = newFighter('tony'); for (let i = 0; i < 60; i++) stepFighter(f, { ...noFighterInput(), left: true }, DT); expect(f.face).toBe(1); });
});
