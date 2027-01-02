import { describe, expect, it, vi } from 'vitest';
import { ARENA, CHARACTERS, POWERS, MOVES, isBuff, isPower, newFighter, noFighterInput, stepFighter, type CharacterId, type FighterInput } from './landFighters';
import { INTRO_T, ROUNDS, ROUND_TIME } from './landFightersMatch';
import { CRATE, MOST, WALL, ZONE, addCrate, getUp, knockOut, newTraining, setFoe, setTimed, stepTraining, takeTraining, trainingDone, type Training, type TrainingEvent } from './landFightersTraining';

vi.setConfig({ testTimeout: 60000 }); // (simulan minutos enteros de entrenamiento)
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
const pile = (t: Training, x: number, n: number) => { for (let i = 0; i < n; i++) addCrate(t, x, CRATE * (i + 0.5)); };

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
  it('se camina y caen cajas en todo el largo del octágono', () => {
    for (const key of ['left', 'right'] as const) { const t = ready('tony'); run(t, 7, { [key]: true }); expect(Math.abs(t.f.x)).toBeCloseTo(ARENA, 2); addCrate(t, t.f.x - Math.sign(t.f.x) * 0.9, CRATE / 2); run(t, 0.3, { [key === 'left' ? 'right' : 'left']: true }); run(t, 1, tap('punch')); expect(t.score).toBe(1); }
    const t = ready('tony', false), xs: number[] = []; run(t, 25, () => { xs.push(...t.crates.map(c => c.x)); return {}; }); expect(Math.min(...xs)).toBeLessThan(-5.5); expect(Math.max(...xs)).toBeGreaterThan(5.5);
  });
  it('con tres veces la misma tecla también rompe cajas, y los brazos de Frankenstein rompen y vuelven', () => {
    for (const id of ['tony', 'red', 'champ'] as const) for (const key of ['punch', 'kick'] as const) { const t = ready(id); for (let i = 1; i < 6; i++) pile(t, 0.6 + i * 0.85, 3); run(t, 3, s => ({ [key]: [0, 0.13, 0.26].some(a => s >= a && s < a + 0.05) })); expect(t.score).toBeGreaterThan(1); }
    const t = ready('frank'); pile(t, 3, 3); const ev = run(t, 5, tap('power')); expect(t.score).toBeGreaterThan(1); expect(ev.filter(e => e.type === 'dock')).toHaveLength(2); expect(t.f.flown).toBe(0);
  });
  it('las cajas caen girando, se amontonan rápido unas sobre otras y no se atraviesan ni se escapan', () => {
    const t = ready('karate', false); let spun = 0; for (let i = 0; i < 200; i++) { run(t, 0.1); for (const c of t.crates) spun = Math.max(spun, Math.abs(c.w)); }
    expect(spun).toBeGreaterThan(2); expect(t.crates.length).toBeGreaterThan(24); expect(t.crates.some(c => c.y > 1.7)).toBe(true); expect(t.crates.length).toBeLessThanOrEqual(MOST);
    for (const c of t.crates) { expect(c.y).toBeGreaterThan(0.3); expect(Math.abs(c.x)).toBeLessThan(WALL); }
    const calm = t.crates.filter(c => c.y < 3); for (const a of calm) for (const b of calm) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.64);
  });
  it('sin tocarlas, el montón termina quieto', () => { const t = ready('karate', false); run(t, 14); t.next = 1e9; run(t, 8); for (const c of t.crates) { expect(Math.hypot(c.vx, c.vy)).toBeLessThan(0.12); expect(Math.abs(c.w)).toBeLessThan(0.15); } });
  it('al golpear una caja explota, suma un punto y la onda expansiva mueve a las otras', () => {
    for (const { id } of CHARACTERS) for (const key of ['punch', 'kick'] as const) {
      const t = ready(id); pile(t, 1.05, 3); pile(t, 2.1, 1); const ev = run(t, 0.7, tap(key));
      expect(ev.filter(e => e.type === 'crate').length, `${id} ${key}`).toBe(1); expect(t.score).toBe(1); expect(t.rounds).toEqual([1, 0, 0]); expect(t.crates.length).toBe(3);
      run(t, 2.5); expect(t.crates.some(c => Math.abs(c.a) > 0.1 || Math.abs(c.x - 1.05) > 0.15), `${id} ${key}`).toBe(true);
    }
  });
  it('una caja sola en el piso también se rompe parado, y agachado', () => {
    for (const down of [false, true]) { const t = ready('champ'); pile(t, 1, 1); run(t, 0.6, s => ({ punch: s > 0.1 && s < 0.15, down })); expect(t.score).toBe(1); }
  });
  it('mira para donde camina, empuja una caja suelta y se les puede subir encima', () => {
    const t = ready('tony'); run(t, 0.4, { left: true }); expect(t.f.face).toBe(-1); expect(t.f.x).toBeLessThan(-0.3);
    const u = ready('tony'); pile(u, 1.5, 1); run(u, 1.6, { right: true }); expect(u.crates[0].x).toBeGreaterThan(1.7); expect(u.f.x).toBeLessThan(u.crates[0].x - 0.5); // (la empuja, sin atravesarla)
    const v = ready('tony'); pile(v, 1.3, 1); run(v, 1.4, s => ({ jump: s < 0.05, right: s < 0.24 })); expect(v.f.y).toBeGreaterThan(0.6); expect(v.f.phase).not.toBe('air');
    v.crates = []; run(v, 1); expect(v.f.y).toBe(0);
  });
  it('una pila pesada lo frena más que una caja suelta', () => {
    const go = (n: number) => { const t = ready('tony'); for (let i = 0; i < n; i++) pile(t, 1.2 + i * 0.82, 3); run(t, 2.3, { right: true }); return t.f.x; };
    expect(go(1)).toBeLessThan(go(0) - 0.2); expect(go(4)).toBeLessThan(go(1) - 0.2);
  });
  it('entre las cajas nunca queda tapado: siempre puede moverse, pegar y sumar', () => {
    for (const id of ['duro', 'mutante', 'ninja'] as const) {
      const t = ready(id, false);
      for (let i = 0; i < 60 * 20; i++) { run(t, 0.05, { right: i % 60 < 25, left: i % 60 >= 25 && i % 60 < 52, jump: i % 13 === 0, punch: i % 9 === 0, kick: i % 9 === 5 }); if (t.phase !== 'fight') break; expect(Math.abs(t.f.x)).toBeLessThanOrEqual(ZONE); expect(t.f.y).toBeGreaterThanOrEqual(0); expect(t.f.y).toBeLessThan(8); expect(t.crates.every(c => Number.isFinite(c.x + c.y + c.a))).toBe(true); }
      expect(t.rounds[0], id).toBeGreaterThan(25);
    }
  });
  it('aunque se quede parado en cualquier lugar, siempre le llegan cajas para romper', () => {
    for (const id of ['tony', 'red', 'mutante'] as const) for (const x of [0.24, 2.4, -4.4]) {
      const t = ready(id, false); t.f.x = x; run(t, 20, s => ({ punch: s % 1 < 0.05, kick: s % 1 > 0.6 && s % 1 < 0.65 })); expect(t.score, `${id} en ${x}`).toBeGreaterThan(3);
    }
  });
  it('se puede apagar la caída de cajas y volver a prenderla', () => { const t = ready('tony', false); run(t, 2); const n = t.crates.length; expect(n).toBeGreaterThan(5); t.rain = false; run(t, 5); expect(t.crates.length).toBe(n); t.rain = true; run(t, 3); expect(t.crates.length).toBeGreaterThan(n); });
  it('sin límite de tiempo el reloj no corre y no vale para el récord', () => { const t = ready('tony'); const c = t.clock; setTimed(t, false); run(t, 70); expect(t.clock).toBe(c); expect(t.phase).toBe('fight'); expect(t.round).toBe(1); expect(t.eased).toBe(true); setTimed(t, true); run(t, 1); expect(t.clock).toBeLessThan(c); });
  it('el rival quieto recibe los golpes, no hace nada y nunca cae', () => {
    const t = ready('tony'); setFoe(t, 'champ'); t.f.x = 0; t.foe!.x = 1.05; let hits = 0;
    for (let i = 0; i < 20; i++) { hits += run(t, 0.6, s => ({ punch: s < 0.05, right: s > 0.3 })).filter(e => e.type === 'hit').length; expect(t.foe!.move).toBeNull(); expect(t.foe!.hurt).not.toBe('ko'); }
    expect(hits).toBeGreaterThan(4); const x = t.foe!.x; run(t, 3); const y = t.foe!.x; run(t, 3); expect(t.foe!.x).toBe(y); expect(Math.abs(y - x)).toBeLessThan(2); expect(Math.abs(y)).toBeLessThanOrEqual(ZONE);
    setFoe(t, null); run(t, 1); expect(t.foe).toBeNull();
  });
  it('todos los ataques especiales le pegan al rival quieto, para los dos lados', () => {
    for (const { id } of CHARACTERS) for (const face of [1, -1] as const) { if (isBuff(POWERS[id])) continue; const t = ready(id); t.f.face = face; setFoe(t, 'tony'); expect(t.foe!.x * face).toBeGreaterThan(1.5); const hits = run(t, 6.5, tap('power')).filter(e => e.type === 'hit'); expect(hits.length, `${id} ${face}`).toBeGreaterThan(0); expect(t.f.mask, id).toBeNull(); expect(t.foe!.curse, id).toBeNull(); expect(t.shots.length, id).toBe(0); }
  });
  it('el rival quieto y las cajas conviven', () => { const t = ready('red', false); setFoe(t, 'frank'); for (let i = 0; i < 300; i++) { run(t, 0.1, { right: i % 40 < 20, left: i % 40 >= 20, punch: i % 5 === 0, power: i % 30 === 0 }); if (t.phase !== 'fight') break; expect(Number.isFinite(t.foe!.x + t.foe!.y)).toBe(true); expect(Math.abs(t.foe!.x)).toBeLessThanOrEqual(ZONE); expect(t.foe!.y).toBeLessThan(8); } expect(t.score).toBeGreaterThan(8); });
  it('se puede noquear y levantar', () => { const t = ready('tony'); knockOut(t); run(t, 1.5, { right: true, punch: true }); expect(t.f.hurt).toBe('ko'); expect(t.f.count.punch).toBe(0); getUp(t); expect(t.f.hurt).toBeNull(); run(t, 0.4, { right: true }); expect(t.f.walked).toBeGreaterThan(0.2); });
  it('los ataques especiales van siempre hacia adelante y rompen cajas, para los dos lados', () => {
    for (const { id } of CHARACTERS) for (const face of [1, -1] as const) {
      const t = ready(id); t.f.face = face; for (const x of [-3.6, -2.7, -1.8, 1.8, 2.7, 3.6]) pile(t, x, 3);
      const buff = isBuff(POWERS[id]);
      run(t, 5, s => ({ power: s < 0.05, punch: buff && s > 1.3 && s < 1.35, left: buff && s > 1.4 && face < 0, right: buff && s > 1.4 && face > 0 }));
      if (buff) { expect(t.f.buff).toBeGreaterThan(3); run(t, 0.7, tap('punch')); }
      expect(t.score, id).toBeGreaterThanOrEqual(buff ? 2 : 3); expect(t.shots.length).toBe(0);
      expect(t.crates.filter(c => c.x * face < 0).length, `${id}: las de atrás`).toBeGreaterThanOrEqual(9);
    }
  });
  it('el especial está siempre libre: apenas termina uno se puede tirar otro', () => {
    for (const { id } of CHARACTERS) { const t = ready(id); let n = 0; for (let i = 0; i < 3; i++) { run(t, 0.1, tap('power')); if (isPower(t.f.move)) n++; expect(t.f.charge).toBe(0); run(t, MOVES[POWERS[id]].time + (id === 'diabliator' ? 2.2 : 0.8)); } expect(n, id).toBe(3); expect(t.f.volley, id).toBe(3); /* (Diabliator, además, tira el del otro) */ }
  });
  it('en la pelea sin rival sigue mirando a la derecha', () => { const f = newFighter('tony'); for (let i = 0; i < 60; i++) stepFighter(f, { ...noFighterInput(), left: true }, DT); expect(f.face).toBe(1); });
});
