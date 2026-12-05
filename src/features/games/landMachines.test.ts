import { describe, expect, it } from 'vitest';
import { MACHINES, MACHINE_IDS, bodyBox, machineStats, rel } from './landMachinesData';
import { B, COLS, M, MATS, ROWS, buildStage, damageCell, destroyCell, idx, laserState, stepFalling, supportCost, updateSupport } from './landMachinesWorld';
import { DAMAGE_SCALE, bestAngle, centerOf, explode, fireMain, fireSecond, muzzleOf, newGame, noInput, poseOf, stepGame, type Game } from './landMachinesSim';

const run = (g: Game, sec: number, inp = [noInput(), noInput()] as [ReturnType<typeof noInput>, ReturnType<typeof noInput>]) => { for (let k = 0; k < sec * 60; k++) stepGame(g, 1 / 60, inp); };
const toFight = (g: Game) => { while (g.phase !== 'fight') stepGame(g, 1 / 60, [noInput(), noInput()]); };

describe('Land of Machines: las 16 máquinas', () => {
  it('son 16, numeradas del 1 al 16, con dos imágenes y sus puntos de ataque dentro de la imagen', () => {
    expect(MACHINE_IDS).toHaveLength(16);
    expect(MACHINE_IDS.map(id => MACHINES[id].num)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    for (const id of MACHINE_IDS) {
      const d = MACHINES[id];
      expect(d.img).toHaveLength(2);
      for (const v of [0, 1] as const) {
        const [w, h] = d.size[v];
        for (const p of [d.muzzle[v], d.sec[v]]) { expect(p[0]).toBeGreaterThanOrEqual(-5); expect(p[0]).toBeLessThanOrEqual(w + 5); expect(p[1]).toBeGreaterThanOrEqual(-5); expect(p[1]).toBeLessThanOrEqual(h + 5); }
      }
      // el cañón de la imagen 2 está levantado: la boca queda más arriba que en la 1
      expect(rel(d, 1, d.muzzle[1])[1]).toBeLessThan(rel(d, 0, d.muzzle[0])[1]);
      const s = machineStats(d); for (const v of Object.values(s)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
    }
  });
  it('los tanques van con ruedas (sin propulsores); las demás tienen propulsores abajo y la mayoría atrás', () => {
    for (const id of ['tank', 'explorer', 'redtank', 'armored', 'bluetank'] as const) { expect(MACHINES[id].mobility).toBe('wheels'); expect(MACHINES[id].thrusters).toHaveLength(0); }
    for (const id of MACHINE_IDS.filter(i => MACHINES[i].mobility !== 'wheels')) expect(MACHINES[id].thrusters.length).toBeGreaterThan(0);
    expect(MACHINES.mechaspider.mobility).toBe('mid'); expect(MACHINES.mechascorpion.mobility).toBe('mid'); expect(MACHINES.killership.mobility).toBe('hover');
    expect(MACHINES.yellowbot.aura).toBe('yellow'); expect(MACHINES.killership.aura).toBe('cyan'); expect(MACHINES.mechawing.aura).toBe('green'); expect(MACHINES.mechascorpion.aura).toBe('violet');
  });
  it('misiles y especiales según el pedido', () => {
    expect(MACHINES.laserbot.main.n).toBe(3); expect(MACHINES.yellowbot.main.n).toBe(5); expect(MACHINES.mechagorilla.main.n).toBe(5);
    expect(MACHINES.mechascorpion.main.fx).toBe('cluster'); expect(MACHINES.mecharino.main.fx).toBe('volt-yellow'); expect(MACHINES.bluetank.main.fx).toBe('shock-green');
    expect(MACHINES.tank.second).toMatchObject({ kind: 'grenade', n: 6, fuse: 5 }); expect(MACHINES.redtank.second).toMatchObject({ kind: 'grenade', n: 6, fuse: 10, far: true });
    expect(MACHINES.mecharino.second).toMatchObject({ kind: 'back', n: 10 }); expect(MACHINES.explorer.second.kind).toBe('beam'); expect(MACHINES.mechascorpion.second).toMatchObject({ kind: 'beam', volt: true });
    expect(MACHINES.bluetank.launcher).toBe(true);
    for (const id of MACHINE_IDS) { const b = bodyBox(MACHINES[id]); expect(b.w).toBeGreaterThan(60); expect(b.h).toBeGreaterThan(40); }
  });
});

describe('Land of Machines: el escenario', () => {
  it('arranca firme: nada se cae solo', () => {
    const w = buildStage(Math.random); w.supportDirty = true; updateSupport(w);
    expect(w.falling).toHaveLength(0);
    expect(w.lasers.length).toBeGreaterThanOrEqual(4);
  });
  it('si se rompe el generador antigravedad, la plataforma flotante se cae entera y queda en ruinas', () => {
    const w = buildStage(Math.random);
    const anchor = Array.from(w.mat).findIndex(m => m === M.Anchor);
    const ax = anchor % COLS, ay = Math.floor(anchor / COLS);
    destroyCell(w, ax, ay); updateSupport(w);
    expect(w.falling.length).toBeGreaterThan(0);
    for (let k = 0; k < 400 && w.falling.length; k++) stepFalling(w, 1 / 60);
    expect(w.falling).toHaveLength(0);
    expect(w.fragments.length).toBeGreaterThan(0); // se rompió en pedazos
  });
  it('lo que cuelga de más se derrumba (cada material aguanta un tramo)', () => {
    const w = buildStage(Math.random), cost = supportCost(w);
    for (let i = 0; i < COLS * ROWS; i++) if (MATS[w.mat[i]].solid && w.mat[i] !== M.Bedrock) expect(cost[i]).toBeLessThanOrEqual(MATS[w.mat[i]].span);
    // sacar las paredes de abajo de la torre hace caer lo de arriba
    for (let y = 12; y <= 15; y++) for (let x = 19; x <= 24; x++) destroyCell(w, x, y);
    updateSupport(w);
    expect(w.falling.length).toBeGreaterThan(0);
  });
  it('los bloques pierden vida y se rompen; la roca firme no', () => {
    const w = buildStage(Math.random);
    damageCell(w, 0, ROWS - 1, 99); expect(w.mat[idx(0, ROWS - 1)]).toBe(M.Bedrock);
    damageCell(w, 20, 10, 0.3); expect(w.hp[idx(20, 10)]).toBeLessThan(MATS[M.Brick].hp);
    damageCell(w, 20, 10, 9); expect(w.mat[idx(20, 10)]).toBe(M.Empty);
  });
  it('los láseres avisan, disparan y se apagan', () => {
    const l = { cell: 0, dir: 0 as const, phase: 0 };
    expect(laserState(l, 0.2)).toBe(1); expect(laserState(l, 1.5)).toBe(2); expect(laserState(l, 4)).toBe(0);
    void B;
  });
});

describe('Land of Machines: la partida', () => {
  it('la vida arranca en 100%, primero ¡LISTOS! y después a pelear', () => {
    const g = newGame(['laserbot', 'tank'], [true, true], 1, 1);
    expect(g.ms.map(m => m.hp)).toEqual([100, 100]); expect(g.phase).toBe('intro');
    toFight(g); expect(g.phase).toBe('fight');
    expect(g.ms[0].x).toBeLessThan(g.ms[1].x); expect(g.ms[0].face).toBe(1); expect(g.ms[1].face).toBe(-1);
  });
  it('al disparar usa la imagen con el cañón levantado y retrocede por el impulso', () => {
    const g = newGame(['mechatiger', 'tank'], [true, true], 1, 2); toFight(g);
    const m = g.ms[0]; m.aim = 0; const x0 = m.x;
    expect(poseOf(m)).toBe(0);
    fireMain(g, m); run(g, 0.05);
    expect(poseOf(m)).toBe(1); expect(m.shots).toBe(1);
    run(g, 0.2); expect(m.x).toBeLessThan(x0);
    expect(g.projs.some(p => p.kind === 'missile')).toBe(true);
    expect(m.cdMain).toBeGreaterThan(0); expect(fireMain(g, m)).toBe(false);
  });
  it('el misil sale de la boca del cañón', () => {
    const g = newGame(['tank', 'laserbot'], [true, true], 1, 3); toFight(g);
    const m = g.ms[0], [mx, my] = muzzleOf(m); fireMain(g, m); run(g, 1 / 60);
    const p = g.projs[0]; expect(Math.hypot(p.x - mx, p.y - my)).toBeLessThan(25);
  });
  it('una explosión baja la vida (en porcentaje), pone la máquina en rojo un segundo y rompe bloques', () => {
    const g = newGame(['laserbot', 'tank'], [true, true], 1, 4); toFight(g);
    const foe = g.ms[1], [cx, cy] = centerOf(foe), before = g.world.version;
    explode(g, cx, cy, 50, 20, 2, 0, 'none');
    expect(foe.hp).toBeCloseTo(100 - 20 * DAMAGE_SCALE * foe.def.armor, 0);
    expect(foe.hitT).toBe(1);
    expect(g.world.version).toBeGreaterThan(before);
    run(g, 1.1); expect(foe.hitT).toBe(0);
  });
  it('cada especial sale y hace algo (granadas que esperan su mecha, rayos, bolas)', () => {
    for (const id of MACHINE_IDS) {
      const g = newGame([id, 'tank'], [true, true], 1, 5); toFight(g);
      expect(fireSecond(g, g.ms[0])).toBe(true);
      run(g, 0.3);
      expect(g.projs.length + g.beams.length).toBeGreaterThan(0);
    }
    const g = newGame(['tank', 'laserbot'], [true, true], 1, 6); toFight(g); fireSecond(g, g.ms[0]); run(g, 4);
    expect(g.projs.filter(p => p.kind === 'grenade')).toHaveLength(6); // a los 4 s las granadas siguen ahí
    run(g, 2.6); expect(g.projs.filter(p => p.kind === 'grenade')).toHaveLength(0);
  });
  it('los misiles violetas explotan en el aire y llueven disparos', () => {
    const g = newGame(['mechascorpion', 'tank'], [true, true], 1, 7); toFight(g);
    g.ms[0].aim = bestAngle(g, g.ms[0], g.ms[1]).deg; fireMain(g, g.ms[0]);
    let shards = 0; for (let k = 0; k < 300 && !shards; k++) { stepGame(g, 1 / 60, [noInput(), noInput()]); shards = g.projs.filter(p => p.kind === 'shard').length; }
    expect(shards).toBeGreaterThan(0);
  });
  it('dos máquinas de la computadora pelean hasta que una queda en 0% (K.O.)', () => {
    for (const [a, b] of [['laserbot', 'bluetank'], ['killership', 'mechagorilla']] as const) {
      const g = newGame([a, b], [false, false], 2, 9);
      while (g.phase !== 'done' && g.t < 200) stepGame(g, 1 / 60, [noInput(), noInput()]);
      expect(g.phase).toBe('done'); expect(g.winner).not.toBeNull();
      expect(g.ms[1 - g.winner!].hp).toBe(0); expect(g.ms[g.winner!].hp).toBeGreaterThan(0);
      expect(g.pieces.length).toBeGreaterThan(0); // la perdedora se partió en pedazos
    }
  });
  it('las teclas mueven, suben con el propulsor (o saltan si tiene ruedas) y apuntan', () => {
    const g = newGame(['laserbot', 'tank'], [true, true], 1, 8); toFight(g);
    const a = g.ms[0], t = g.ms[1], x0 = a.x, y0 = a.y, ty = t.y;
    run(g, 0.5, [{ ...noInput(), right: true, up: true, aimUp: true }, { ...noInput(), up: true }]);
    expect(a.x).toBeGreaterThan(x0); expect(a.y).toBeLessThan(y0 - 20); expect(a.aim).toBeGreaterThan(40); expect(a.fuel).toBeLessThan(1);
    expect(t.y).not.toBe(ty);
  });
});
