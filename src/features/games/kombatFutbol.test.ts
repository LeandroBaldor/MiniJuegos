import { describe, expect, it } from 'vitest';
import { seeded } from './kombat';
import {
  BAR, FIELD, HALF, attackDir, barPower, ctrlOf, makeGrid, newMatch, noFInput, preview, stepMatch, takeEvents,
  type FEvent, type FInput, type FMatch,
} from './kombatFutbol';

const DT = 1 / 60;
const toPlay = (m: FMatch) => { for (let t = 0; t < m.introLen + 0.05; t += DT) stepMatch(m, [noFInput(), noFInput()], DT); takeEvents(m); };
const run = (m: FMatch, secs: number, i0: Partial<FInput> = {}, dt = DT) => { const ev: FEvent[] = []; for (let t = 0; t < secs; t += dt) { stepMatch(m, [{ ...noFInput(), ...i0 }, noFInput()], dt); ev.push(...takeEvents(m)); } return ev; };
// Deja quietos a los rivales (para probar una jugada sin que nadie la corte).
const freeze = (m: FMatch, team: 0 | 1 = 1) => { for (const p of m.players) if (p.team === team && p.role !== 'gk') { p.stun = 99; p.x = -FIELD.hw + 1 + p.id * 0.5; p.z = 2; } };
const give = (m: FMatch, id: number) => { const p = m.players[id]; m.ball.owner = id; m.ball.state = 'held'; m.ball.x = p.x + p.hx * 0.6; m.ball.z = p.z + p.hz * 0.6; m.ball.y = 0.26; m.ball.vx = m.ball.vz = 0; if (m.teams[p.team].human) m.teams[p.team].ctrl = id; };

describe('Kombat Football 2.5D', () => {
  it('cada equipo: cuatro del mismo luchador (defensor, mediocampista, delantero y arquero)', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(1));
    for (const t of [0, 1] as const) {
      const team = m.players.filter(p => p.team === t);
      expect(team).toHaveLength(4);
      expect(new Set(team.map(p => p.char))).toEqual(new Set([t === 0 ? 'inferno' : 'frost']));
      expect(team.map(p => p.role).sort()).toEqual(['def', 'fwd', 'gk', 'mid']);
    }
  });
  it('la grilla de círculos: 5 × 5 por defecto y configurable', () => {
    expect(makeGrid()).toHaveLength(25);
    const g = makeGrid({ cols: 3, rows: 4, x: 0.6, z0: 0.2, z1: 0.8 });
    expect(g).toHaveLength(12);
    expect(g.every(n => Math.abs(n.x) <= FIELD.hw && n.z > 0 && n.z < FIELD.len)).toBe(true);
  });
  it('con las flechas va al círculo vecino corriendo (sin teletransportarse) y con la pelota la lleva adelante, suelta', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(2)); toPlay(m); freeze(m);
    const p = ctrlOf(m, 0); give(m, p.id);
    const z0 = p.z, gaps = new Set<string>(); let maxStep = 0, last = p.z, ballV = 0;
    for (let t = 0; t < 1.6; t += DT) {
      stepMatch(m, [{ ...noFInput(), up: true }, noFInput()], DT); takeEvents(m);
      maxStep = Math.max(maxStep, Math.abs(p.z - last)); last = p.z;
      gaps.add(Math.hypot(m.ball.x - p.x, m.ball.z - p.z).toFixed(1)); ballV = Math.max(ballV, Math.hypot(m.ball.vx, m.ball.vz));
    }
    expect(p.node).not.toBeNull();
    expect((p.z - z0) * attackDir(m, 0)).toBeGreaterThan(4); // avanzó hacia el arco rival
    expect(maxStep).toBeLessThan(0.2); // de a poco (nunca más de 12 m/s)
    expect(m.ball.owner).toBe(p.id); // la sigue teniendo
    expect(gaps.size).toBeGreaterThan(3); // la pelota no va pegada: se adelanta y él la alcanza
    expect(ballV).toBeGreaterThan(3); // (rueda sola después de cada toque)
  });
  it('la barra empieza vacía al apretar, se llena con el tiempo real (igual a 30 o 60 cuadros) y se cancela si pierde la pelota', () => {
    const charge = (dt: number) => {
      const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(3)); toPlay(m); freeze(m);
      const p = ctrlOf(m, 0); give(m, p.id);
      stepMatch(m, [{ ...noFInput(), kick: true }, noFInput()], dt);
      const start = barPower(m, p);
      for (let t = dt; t < 0.4 - 1e-9; t += dt) stepMatch(m, [{ ...noFInput(), kick: true }, noFInput()], dt);
      return { start, mid: barPower(m, p), m, p };
    };
    const a = charge(1 / 60), b = charge(1 / 30);
    expect(a.start).toBeLessThan(0.05);
    expect(a.mid).toBeGreaterThan(0.38); expect(a.mid).toBeLessThan(0.5); // 0,4 s de 0,9 s
    expect(Math.abs(a.mid - b.mid)).toBeLessThan(0.04);
    expect(BAR.half / BAR.full).toBeCloseTo(0.5);
    // pierde la pelota cargando: se cancela
    a.m.ball.owner = null; a.m.ball.state = 'free'; a.p.noBall = 1;
    stepMatch(a.m, [{ ...noFInput(), kick: true }, noFInput()], DT);
    expect(a.p.charge).toBeNull();
  });
  it('soltar hasta el 50 % es un pase; más del 50 %, un remate; la fuerza cambia la velocidad', () => {
    const release = (secs: number) => {
      const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(4)); toPlay(m); freeze(m);
      const p = ctrlOf(m, 0); give(m, p.id);
      const ev = run(m, secs, { kick: true });
      ev.push(...run(m, DT));
      const kick = ev.find(e => e.type === 'kick') as Extract<FEvent, { type: 'kick' }> | undefined;
      return { kick, speed: Math.hypot(m.ball.vx, m.ball.vz) };
    };
    const short = release(0.1), long = release(0.4), shot = release(0.6), max = release(0.86);
    expect(short.kick?.kind).toBe('pass'); expect(short.kick?.zone).toBe('short');
    expect(long.kick?.kind).toBe('pass'); expect(long.kick?.zone).toBe('long');
    expect(shot.kick?.kind).toBe('shot');
    expect(max.kick?.kind).toBe('shot'); expect(max.kick?.zone).toBe('max');
    expect(long.speed).toBeGreaterThan(short.speed);
    expect(max.speed).toBeGreaterThan(shot.speed);
  });
  it('al 100 % patea sola si sigue apretando', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(5)); toPlay(m); freeze(m);
    give(m, ctrlOf(m, 0).id);
    const ev = run(m, BAR.full + BAR.hold + 0.1, { kick: true });
    expect(ev.some(e => e.type === 'kick' && e.kind === 'shot' && e.power === 1)).toBe(true);
  });
  it('el compañero recibe el pase y la persona pasa a manejarlo (no antes)', () => {
    let ok = 0;
    for (const seed of [6, 7, 8, 9]) {
      const m = newMatch('industrial', ['inferno', 'frost'], [null, 0.5], seeded(seed)); toPlay(m); freeze(m);
      const p = ctrlOf(m, 0); give(m, p.id);
      const v = (() => { stepMatch(m, [{ ...noFInput(), kick: true }, noFInput()], DT); for (let t = 0; t < 0.18; t += DT) stepMatch(m, [{ ...noFInput(), kick: true }, noFInput()], DT); return preview(m, 0); })();
      expect(v?.kind).toBe('pass');
      const target = v!.target!;
      stepMatch(m, [noFInput(), noFInput()], DT); takeEvents(m);
      expect(ctrlOf(m, 0)).toBe(p); // todavía no recibió
      const ev = run(m, 3);
      if (ev.some(e => e.type === 'control' && e.side === 0) && ctrlOf(m, 0) === target) ok++;
    }
    expect(ok).toBeGreaterThanOrEqual(3);
  });
  it('los rivales pueden cortar pases y sacar la pelota; la persona también (X y barrida)', () => {
    let cut = 0, stolen = 0;
    for (let seed = 10; seed < 16; seed++) {
      const m = newMatch('industrial', ['inferno', 'frost'], [0.9, 0.9], seeded(seed)); toPlay(m);
      for (const e of run(m, 40)) { if (e.type === 'control' && e.intercept) cut++; if (e.type === 'steal' && e.ok) stolen++; }
    }
    expect(cut).toBeGreaterThan(3); expect(stolen).toBeGreaterThan(3);
    // la persona le saca la pelota al rival con la X
    let mine = 0;
    for (let seed = 20; seed < 30; seed++) {
      const m = newMatch('industrial', ['bruto', 'thunder'], [null, 0.5], seeded(seed)); toPlay(m);
      const foe = m.players.find(q => q.team === 1 && q.role === 'mid')!, me = ctrlOf(m, 0);
      foe.x = 0; foe.z = FIELD.len / 2; give(m, foe.id); foe.thinkT = 9; me.x = 0.9; me.z = foe.z; me.cool = 0;
      const ev = run(m, DT * 2, { steal: true });
      if (ev.some(e => e.type === 'steal' && e.ok && e.side === 0)) mine++;
    }
    expect(mine).toBeGreaterThan(2);
  });
  it('los arqueros atajan muchos remates al cuerpo y no todos los de las esquinas (reaccionan a la pelota, no a la zona)', () => {
    const res = { center: 0, corner: 0 };
    for (const [col, key] of [[0, 'center'], [1, 'corner']] as const) for (let seed = 1; seed <= 20; seed++) {
      const m = newMatch('industrial', ['frost', 'thunder'], [null, 0.5], seeded(seed)); toPlay(m); freeze(m);
      const p = m.players.find(q => q.team === 0 && q.role === 'fwd')!;
      p.x = 0; p.z = attackDir(m, 0) > 0 ? FIELD.len - 13 : 13; p.hx = 0; p.hz = attackDir(m, 0); give(m, p.id);
      p.charge = m.time - 0.6 * BAR.full; p.aim = { col, row: 0 };
      if (run(m, 2.5).some(e => e.type === 'goal')) res[key]++;
    }
    expect(res.center).toBeLessThan(10); // al cuerpo: la mayoría los ataja
    expect(res.corner).toBeGreaterThan(res.center);
    expect(res.corner).toBeLessThan(20); // tampoco son todos gol
  });
  it('la máquina no juega perfecto: erra pases y remates', () => {
    let shots = 0, goals = 0, passes = 0, lost = 0;
    for (let seed = 30; seed < 34; seed++) {
      const m = newMatch('industrial', ['cyber', 'magma'], [0.9, 0.9], seeded(seed)); toPlay(m);
      for (const e of run(m, 60)) { if (e.type === 'kick' && e.kind === 'shot') shots++; if (e.type === 'goal') goals++; if (e.type === 'kick' && e.kind === 'pass') passes++; if (e.type === 'control' && e.intercept) lost++; }
    }
    expect(shots).toBeGreaterThan(goals);
    expect(lost).toBeGreaterThan(0);
    expect(passes).toBeGreaterThan(20);
  });
  it('el partido: dos tiempos (cambian de lado) y al final un ganador o penales', () => {
    const m = newMatch('industrial', ['inferno', 'frost'], [0.5, 0.5], seeded(40));
    const ev = run(m, HALF * 2 + 12, {}, 1 / 30);
    expect(ev.some(e => e.type === 'halftime')).toBe(true);
    expect(m.half).toBe(2); expect(attackDir(m, 0)).toBe(-1);
    expect(m.phase).toBe('end');
    expect(m.winner !== null || m.penalties).toBe(true);
  });
});
