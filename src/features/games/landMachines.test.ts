import { describe, expect, it } from 'vitest';
import { MACHINES, MACHINE_IDS, MACHINE_SIZE, MAIN_MISSILE_BOOM, bodyBox, machineStats, rel } from './landMachinesData';
import { STAGES } from './landMachinesStages';
import { TURN_TIMES } from './landMachinesSim';
import { VOICE_KEYS, newVoiceState, voiceCues } from './landMachinesVoice';
import { advanceCup, cupDifficulty, humanMatch, isHuman, newLomCup, setWinner } from './landMachinesCup';
import { B, COLS, M, MATS, ROWS, STAGE_COUNT, blastCells, buildStage, damageCell, destroyCell, idx, canEscape, laserState, spawnPoints, stepFalling, supportCost, updateSupport } from './landMachinesWorld';
import { DAMAGE_SCALE, MAX_TEAM, chooseStrat, planMove, roleOf, collapseValue, POWER_MIN, selectMachine, ACTIONS, MOVE_END, MOVE_MAX, TURN_T, activeMachine, bestShot, boxOf, centerOf, explode, fireWeapon, muzzleOf, newGame, noInput, poseOf, stepGame, teamHp, type Game } from './landMachinesSim';

const run = (g: Game, sec: number, inp: [ReturnType<typeof noInput>, ReturnType<typeof noInput>] = [noInput(), noInput()]) => { for (let k = 0; k < sec * 60; k++) stepGame(g, 1 / 60, inp); };
const toTurn = (g: Game) => { while (g.phase !== 'turn') stepGame(g, 1 / 60, [noInput(), noInput()]); };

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
      expect(rel(d, 1, d.muzzle[1])[1]).toBeLessThan(rel(d, 0, d.muzzle[0])[1]);
      const s = machineStats(d); for (const v of Object.values(s)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
    }
  });
  it('cada máquina tiene 4 armas distintas con nombre y una explicación muy breve', () => {
    for (const id of MACHINE_IDS) {
      const ws = MACHINES[id].weapons;
      expect(ws).toHaveLength(4);
      expect(new Set(ws.map(w => w.name)).size).toBe(4);
      for (const w of ws) { expect(w.text.length).toBeGreaterThan(5); expect(w.text.length).toBeLessThanOrEqual(48); expect(w.n).toBeGreaterThan(0); }
    }
    expect(MACHINES.laserbot.weapons[0].n).toBe(3); expect(MACHINES.mechagorilla.weapons[0].n).toBe(5);
    expect(MACHINES.tank.weapons[1]).toMatchObject({ kind: 'grenade', n: 6, fuse: 5 });
  });
  it('las máquinas son un 30% más grandes que en la versión 2', () => {
    expect(MACHINE_SIZE).toBe(1.3);
    for (const id of MACHINE_IDS) { const b = bodyBox(MACHINES[id]); expect(b.w).toBeGreaterThan(32); expect(b.w).toBeLessThan(145); expect(b.h).toBeGreaterThan(23); }
  });
});

// Deja libre un pedazo de cielo (el relleno de arriba ocupa casi todo) y espera a que se caiga lo que quedó suelto.
function clearSky(w: ReturnType<typeof buildStage>, cx: number) {
  for (let y = 0; y <= 10; y++) for (let x = cx - 3; x <= cx + 4; x++) { const i = idx(x, y); w.mat[i] = M.Empty; w.hp[i] = 0; w.burn[i] = 0; }
  w.supportDirty = true; updateSupport(w);
  for (let k = 0; k < 900 && w.falling.length; k++) { stepFalling(w, 1 / 60); updateSupport(w); }
  w.falling = []; w.supportDirty = true; updateSupport(w); w.falling = [];
}
describe('Land of Machines: el escenario', () => {
  it('hay 16 escenarios del mismo tamaño, todos arrancan firmes, sin pinches ni láseres', () => {
    expect(COLS).toBeGreaterThanOrEqual(80); expect(STAGE_COUNT).toBe(16); expect(STAGES).toHaveLength(16);
    const layouts = new Set<string>();
    for (let st = 0; st < STAGE_COUNT; st++) {
      const w = buildStage(Math.random, st); w.supportDirty = true; updateSupport(w);
      expect(w.mat.length, `${st}`).toBe(COLS * ROWS); expect(w.stage).toBe(st);
      expect(w.falling, `escenario ${st}`).toHaveLength(0);
      const count = (m: number) => Array.from(w.mat).filter(x => x === m).length;
      expect(count(M.Laser) + count(M.Spikes) + count(M.SpikesDown), `${st}`).toBe(0); expect(w.lasers).toHaveLength(0);
      expect(count(M.Crate), `${st}`).toBeGreaterThan(20); expect(count(M.Barrel), `${st}`).toBeGreaterThan(6); expect(count(M.Anchor), `${st}`).toBeGreaterThanOrEqual(2); // pocas plataformas flotantes (corrección 11)
      const cost = supportCost(w);
      for (let i = 0; i < COLS * ROWS; i++) if (MATS[w.mat[i]].solid && w.mat[i] !== M.Bedrock) expect(cost[i], `${st} ${i}`).toBeLessThan(Infinity);
      // cada máquina arranca parada sobre algo firme, con lugar arriba, y del lado de su equipo
      for (const team of [0, 1] as const) {
        const sp = spawnPoints(w, team, MAX_TEAM);
        expect(sp, `${st}`).toHaveLength(MAX_TEAM);
        for (const [x, y] of sp) {
          const cx = Math.floor(x / B), cy = y / B;
          expect([-1, 0, 1].some(d => MATS[w.mat[idx(cx + d, cy)]].solid), `${st} ${cx},${cy}`).toBe(true);
          // pegadas a su límite (corrección 13): las 5 dentro de las primeras 22 columnas de su lado
          expect(team === 0 ? cx <= 22 : cx >= COLS - 23, `escenario ${st}: máquina lejos de la punta en ${cx}`).toBe(true);
          for (let up = 1; up <= 3; up++) expect(MATS[w.mat[idx(cx, cy - up)]].solid, `${st} ${cx},${cy - up}`).toBe(false);
          expect(canEscape(w, cx, cy), `escenario ${st}: máquina encerrada en ${cx},${cy}`).toBe(true);
          expect(team === 0 ? cx < COLS / 2 : cx >= COLS / 2).toBe(true);
        }
        const xs = sp.map(p => p[0]).sort((a, b) => a - b);
        for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1], `${st}`).toBeGreaterThanOrEqual(4 * B);
      }
      layouts.add(Array.from(w.mat).join(''));
    }
    expect(layouts.size).toBe(STAGE_COUNT); // todos distintos
  });
  it('si se rompe el generador antigravedad, la plataforma flotante (con sus pinchos) se cae', () => {
    const w = buildStage(Math.random);
    const anchor = Array.from(w.mat).findIndex(m => m === M.Anchor);
    destroyCell(w, anchor % COLS, Math.floor(anchor / COLS)); updateSupport(w);
    expect(w.falling.length).toBeGreaterThan(0);
    for (let k = 0; k < 600 && w.falling.length; k++) stepFalling(w, 1 / 60);
    expect(w.falling).toHaveLength(0);
  });
  it('una base media rota sostiene menos: lo de arriba se cae con gravedad', () => {
    const w = buildStage(Math.random); w.supportDirty = true; updateSupport(w);
    // una columna de ladrillo de 3 con un bloque colgando de costado: si se daña la base, se viene abajo
    const cx = 30, top = 1; clearSky(w, cx);
    for (let cy = top; cy < top + 4; cy++) { w.mat[idx(cx, cy)] = M.Brick; w.hp[idx(cx, cy)] = MATS[M.Brick].hp; }
    w.mat[idx(cx + 1, top)] = M.Brick; w.hp[idx(cx + 1, top)] = MATS[M.Brick].hp;
    w.mat[idx(cx, top + 4)] = M.Anchor; w.supportDirty = true; updateSupport(w);
    expect(w.falling).toHaveLength(0);
    damageCell(w, cx, top + 2, MATS[M.Brick].hp * 0.75); updateSupport(w);
    expect(w.falling.length).toBeGreaterThan(0);
    for (let k = 0; k < 600 && w.falling.length; k++) stepFalling(w, 1 / 60);
    expect(w.falling).toHaveLength(0);
  });
  it('las explosiones tiran volando las cajas, los barriles y los bloques rotos (y giran)', () => {
    let seed = 5; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const w = buildStage(rand); w.supportDirty = true; updateSupport(w);
    const c = Array.from(w.mat).findIndex(m => m === M.Crate), cx = c % COLS, cy = Math.floor(c / COLS);
    blastCells(w, cx * B + B / 2 - 25, cy * B + B / 2, 90, 0.2);
    const fly = w.falling.filter(f => f.flying);
    expect(fly.length).toBeGreaterThan(0);
    expect(fly.some(f => Math.abs(f.vx) > 50 && f.vy < 0 && f.vr !== 0)).toBe(true);
    for (let k = 0; k < 60 * 12 && w.falling.length; k++) stepFalling(w, 1 / 60);
    expect(w.falling).toHaveLength(0);
  });
  // Derrumbes realistas (corrección 14): un escenario vacío (solo el piso) para armar estructuras de prueba.
  const emptyWorld = () => {
    const w = buildStage(Math.random, 1);
    for (let y = 0; y < 27; y++) for (let x = 0; x < COLS; x++) { const i = idx(x, y); w.mat[i] = M.Empty; w.hp[i] = 0; w.burn[i] = 0; }
    w.falling = []; w.supportDirty = true; updateSupport(w); return w;
  };
  const putB = (w: ReturnType<typeof buildStage>, x: number, y: number, m: M) => { w.mat[idx(x, y)] = m; w.hp[idx(x, y)] = MATS[m].hp; };
  const settle = (w: ReturnType<typeof buildStage>) => { for (let k = 0; k < 60 * 20 && (w.falling.length || w.supportDirty); k++) { updateSupport(w); stepFalling(w, 1 / 60); } };
  const count = (w: ReturnType<typeof buildStage>, m: M, x0 = 0, x1 = COLS - 1) => { let n = 0; for (let y = 0; y < 27; y++) for (let x = x0; x <= x1; x++) if (w.mat[idx(x, y)] === m) n++; return n; };
  it('lo que se suelta cae por su peso, sin empujones al azar (corrección 14)', () => {
    const w = emptyWorld();
    for (let y = 10; y < 15; y++) putB(w, 30, y, M.Concrete);
    putB(w, 30, 15, M.Anchor); w.supportDirty = true; updateSupport(w);
    expect(w.falling).toHaveLength(0);
    w.mat[idx(30, 15)] = M.Empty; w.supportDirty = true; updateSupport(w);
    const f = w.falling.find(o => o.cells.length === 5)!;
    expect(f.vx).toBe(0); expect(f.vr).toBe(0); expect(f.piv).toBeUndefined();
    settle(w);
    // cae derecha y queda parada en el piso, casi entera, en la misma columna
    expect(count(w, M.Concrete, 30, 30) + count(w, M.Rubble, 30, 30)).toBeGreaterThanOrEqual(4);
    expect(count(w, M.Concrete, 0, 29) + count(w, M.Concrete, 31, COLS - 1)).toBe(0);
  });
  it('una viga que cae con el peso afuera del apoyo se vuelca hacia ese lado y queda entera (corrección 14)', () => {
    const w = emptyWorld();
    for (let y = 21; y <= 26; y++) putB(w, 30, y, M.Concrete); // el pilar
    // la viga flotando arriba del pilar, con casi todo el peso a la derecha
    for (let x = 30; x <= 34; x++) putB(w, x, 12, M.Brick);
    putB(w, 32, 13, M.Anchor); w.supportDirty = true; updateSupport(w); expect(w.falling).toHaveLength(0);
    w.mat[idx(32, 13)] = M.Empty; w.supportDirty = true; updateSupport(w);
    let toppled = false;
    for (let k = 0; k < 60 * 20 && (w.falling.length || w.supportDirty); k++) { updateSupport(w); stepFalling(w, 1 / 60); if (w.falling.some(f => f.piv && f.piv.dir === 1)) toppled = true; }
    expect(toppled).toBe(true);
    // quedó del lado derecho del pilar, parada (girada 90°) y sin romperse en pedazos
    expect(count(w, M.Brick, 31, 33) + count(w, M.Rubble, 31, 33)).toBeGreaterThanOrEqual(4);
    expect(count(w, M.Brick, 0, 29)).toBe(0);
  });
  it('un voladizo que se corta gira hacia abajo sobre el borde donde estaba pegado (corrección 14)', () => {
    const w = emptyWorld();
    for (let y = 14; y <= 26; y++) putB(w, 20, y, M.Concrete);
    for (let x = 21; x <= 24; x++) putB(w, x, 14, M.Metal); // el voladizo de metal (aguanta 4 de costado)
    w.supportDirty = true; updateSupport(w); expect(w.falling).toHaveLength(0);
    destroyCell(w, 21, 14); updateSupport(w); // se corta al lado del pilar: lo demás queda pegado... a nada
    // con un pedazo pegado de un solo lado: bisagra
    const w2 = emptyWorld();
    for (let y = 14; y <= 26; y++) putB(w2, 20, y, M.Concrete);
    for (let x = 21; x <= 26; x++) putB(w2, x, 14, M.Brick); // ladrillo: aguanta 2 de costado, lo demás se suelta pegado al resto
    w2.supportDirty = true; updateSupport(w2);
    const f = w2.falling.find(o => o.cells.length >= 2)!;
    expect(f.piv?.hinge).toBe(true); expect(f.piv?.dir).toBe(1);
    settle(w2);
    expect(count(w2, M.Brick, 21, 30) + count(w2, M.Rubble, 21, 30)).toBeGreaterThanOrEqual(5); // casi todo entero (2 pegados + al menos 3 de los 4 que cayeron)
  }, 60_000);
  it('los bloques pierden vida y se rompen; la roca firme no', () => {
    const w = buildStage(Math.random);
    damageCell(w, 0, ROWS - 1, 99); expect(w.mat[idx(0, ROWS - 1)]).toBe(M.Bedrock);
    const c = Array.from(w.mat).findIndex(m => m === M.Crate), cx = c % COLS, cy = Math.floor(c / COLS);
    damageCell(w, cx, cy, 0.2); expect(w.hp[c]).toBeLessThan(MATS[M.Crate].hp);
    damageCell(w, cx, cy, 9); expect(w.mat[c]).not.toBe(M.Crate);
  });
  it('los láseres avisan, disparan y se apagan; hay lugar para 5 por equipo', () => {
    const l = { cell: 0, dir: 0 as const, phase: 0 };
    expect(laserState(l, 0.2)).toBe(1); expect(laserState(l, 1.5)).toBe(2); expect(laserState(l, 4)).toBe(0);
    const w = buildStage(Math.random);
    expect(spawnPoints(w, 0, MAX_TEAM)).toHaveLength(MAX_TEAM);
    expect(spawnPoints(w, 1, MAX_TEAM).every(([x]) => x > COLS * 20)).toBe(true);
  });
});

describe('Land of Machines: la partida por turnos', () => {
  it('equipos con varias máquinas; empieza el que ganó el piedra, papel o tijera', () => {
    const g = newGame([['laserbot', 'tank', 'yellowbot'], ['mechagorilla', 'explorer']], [true, false], 1, 1, 1);
    expect(g.ms).toHaveLength(5); expect(g.phase).toBe('intro');
    toTurn(g);
    expect(activeMachine(g)!.team).toBe(1);
    expect(TURN_T).toBe(30);
    expect(g.turnLeft).toBeCloseTo(TURN_T, 0);
    expect(teamHp(g, 0)).toBe(100);
  });
  it('al empezar, en ningún escenario una máquina se lastima (fuego, pozo o algo que se cae)', () => {
    for (let st = 0; st < STAGE_COUNT; st++) for (const id of ['mechagorilla', 'tank'] as const) {
      const g = newGame([Array(MAX_TEAM).fill(id), Array(MAX_TEAM).fill(id)], [true, true], 1, 0, 3, st);
      run(g, 6);
      expect(g.ms.map(m => m.hp).join(), `escenario ${st} ${id}`).toBe(Array(MAX_TEAM * 2).fill(100).join());
      expect(g.world.falling, `${st}`).toHaveLength(0);
    }
  });
  it('el porcentaje del equipo es el promedio de sus máquinas (las destruidas cuentan 0)', () => {
    const g = newGame([['laserbot', 'tank'], ['explorer']], [true, true], 1, 0, 2);
    g.ms[0].hp = 40; expect(teamHp(g, 0)).toBe(70);
    g.ms[1].hp = 0; expect(teamHp(g, 0)).toBe(20);
  });
  it('solo se mueve la máquina del turno; con las 3 acciones usadas pasa el turno', () => {
    const g = newGame([['laserbot'], ['tank']], [true, true], 1, 0, 3); toTurn(g); run(g, 0.5);
    const a = g.ms[0], b = g.ms[1], xa = a.x, xb = b.x;
    run(g, 0.5, [{ ...noInput(), right: true }, { ...noInput(), right: true }]);
    expect(a.x).toBeGreaterThan(xa); expect(Math.abs(b.x - xb)).toBeLessThan(1);
    run(g, 0.2, [{ ...noInput(), weapon: 2 }, noInput()]); expect(a.weapon).toBe(2);
    run(g, 1 / 60, [{ ...noInput(), fire: true }, noInput()]);
    expect(g.phase).toBe('shot'); expect(a.shots).toBe(1); expect(g.actions).toBe(2); // (se movió y disparó)
    for (let k = 0; k < 60 * 20 && g.phase !== 'turn'; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
    expect(activeMachine(g)!.team).toBe(0); // le queda una acción
    run(g, 1 / 60, [{ ...noInput(), fire: true }, noInput()]); expect(g.actions).toBe(3); expect(a.shots).toBe(2);
    for (let k = 0; k < 60 * 20 && g.phase !== 'turn'; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
    expect(activeMachine(g)!.team).toBe(1);
  });
  it('en cada turno hay 3 acciones: cada una es un movimiento o un disparo (por ejemplo, tres disparos)', () => {
    expect(ACTIONS).toBe(3);
    // tres disparos
    const g = newGame([['bluetank'], ['tank']], [true, true], 1, 0, 3); toTurn(g); run(g, 0.5);
    const a = g.ms[0], F = { ...noInput(), fire: true };
    for (let n = 1; n <= 3; n++) {
      run(g, 1 / 60, [F, noInput()]); expect(g.phase).toBe('shot'); expect(g.actions).toBe(n); expect(a.shots).toBe(n);
      for (let k = 0; k < 60 * 20 && g.phase === 'shot'; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
      if (n < 3) { expect(g.phase).toBe('turn'); expect(activeMachine(g)).toBe(a); }
    }
    expect(g.acts).toEqual(['shot', 'shot', 'shot']); expect(g.phase).not.toBe('turn');
    // movimientos y disparos mezclados; un toque para darse vuelta no cuenta
    const h = newGame([['laserbot'], ['tank']], [true, true], 1, 0, 3); toTurn(h); run(h, 0.5);
    const R = { ...noInput(), right: true }, L = { ...noInput(), left: true };
    run(h, 1 / 60, [L, noInput()]); run(h, 0.4); expect(h.move).toBe('ready'); expect(h.actions).toBe(0);
    run(h, 0.5, [R, noInput()]); expect(h.move).toBe('moving'); expect(h.moveLeft).toBeLessThan(MOVE_MAX);
    run(h, MOVE_END + 0.1); expect(h.move).toBe('ready'); expect(h.actions).toBe(1); expect(h.moveLeft).toBe(MOVE_MAX);
    run(h, 1 / 60, [F, noInput()]); expect(h.actions).toBe(2);
    for (let k = 0; k < 60 * 20 && h.phase === 'shot'; k++) stepGame(h, 1 / 60, [noInput(), noInput()]);
    expect(h.phase).toBe('turn');
    run(h, 0.4, [L, noInput()]); expect(h.move).toBe('moving');
    run(h, MOVE_END + 0.1); expect(h.actions).toBe(3); expect(h.acts).toEqual(['move', 'shot', 'move']); expect(h.phase).not.toBe('turn');
    const x = h.ms[0].x; run(h, 0.5, [R, noInput()]); expect(Math.abs(h.ms[0].x - x)).toBeLessThan(2); // ya no se mueve
  });
  it('cada movimiento tiene un largo máximo', () => {
    const h = newGame([['bluetank'], ['tank']], [true, true], 1, 0, 3); toTurn(h); run(h, 0.5);
    h.moveLeft = 30; h.move = 'moving'; run(h, 0.35, [{ ...noInput(), right: true }, noInput()]); expect(h.actions).toBe(1); expect(h.acts).toEqual(['move']);
  });
  it('la persona elige con qué máquina juega haciendo clic en el panel, antes de cualquiera de las 3 acciones (corrección 24)', () => {
    const g = newGame([['laserbot', 'tank', 'yellowbot'], ['explorer', 'redbot']], [true, false], 1, 0, 11); toTurn(g);
    expect(g.active).toBe(0);
    expect(selectMachine(g, 1)).toBe(true); expect(g.active).toBe(1);
    const x = g.ms[1].x; run(g, 0.3, [{ ...noInput(), right: true }, noInput()]); expect(g.ms[1].x).toBeGreaterThan(x); // las flechas mueven enseguida
    run(g, MOVE_END + 0.1); expect(g.actions).toBe(1);
    // corrección 24: después de mover una, la siguiente acción puede ser con otra (mover o disparar)
    expect(selectMachine(g, 0)).toBe(true); expect(g.active).toBe(0);
    const x0 = g.ms[0].x; run(g, 0.3, [{ ...noInput(), right: true }, noInput()]); expect(g.ms[0].x).toBeGreaterThan(x0);
    run(g, MOVE_END + 0.1); expect(g.actions).toBe(2); expect(g.acts).toEqual(['move', 'move']);
    expect(selectMachine(g, 1)).toBe(true); expect(g.active).toBe(1);
    expect(selectMachine(g, 3)).toBe(false); // una del rival, no
    g.ms[2].hp = 0; g.ms[2].dead = true; expect(selectMachine(g, 2)).toBe(false);
    expect(selectMachine(g, 0)).toBe(true);
    run(g, 0.5, [{ ...noInput(), right: true }, noInput()]); expect(g.move).toBe('moving');
    expect(selectMachine(g, 1)).toBe(false); // mientras se está moviendo, no
  });
  it('la fuerza del disparo (el mouse) cambia lo lejos que va el misil', () => {
    const far = (power: number) => { const g = newGame([['tank'], ['laserbot']], [true, true], 1, 0, 4); toTurn(g); const m = g.ms[0]; m.aim = 40; m.weapon = 0;
      run(g, 1 / 60, [{ ...noInput(), aimPower: power }, noInput()]); expect(m.power).toBeCloseTo(Math.max(POWER_MIN, power));
      fireWeapon(g, m); run(g, 2 / 60); const p = g.projs.find(q => q.kind === 'missile')!; return Math.hypot(p.vx, p.vy); };
    expect(far(1)).toBeGreaterThan(far(0.5) * 1.8);
    expect(far(0.1)).toBeCloseTo(far(POWER_MIN), 0);
  });
  it('las explosiones de los misiles principales son el doble de grandes', () => {
    expect(MAIN_MISSILE_BOOM).toBe(2);
    for (const id of MACHINE_IDS) expect(MACHINES[id].weapons[0].kind).toBe('missile');
    expect(MACHINES.bluetank.weapons[0].radius).toBe(104); expect(MACHINES.mechagorilla.weapons[0].radius).toBe(92);
  });
  it('al disparar usa la imagen con el cañón levantado y el misil sale de la boca', () => {
    const g = newGame([['tank'], ['laserbot']], [true, true], 1, 0, 4); toTurn(g);
    const m = g.ms[0]; m.aim = 0; m.weapon = 0; const [mx, my] = muzzleOf(m);
    expect(poseOf(m)).toBe(0);
    expect(fireWeapon(g, m)).toBe(true); run(g, 1 / 60);
    expect(poseOf(m)).toBe(1);
    expect(g.projs.some(p => Math.hypot(p.x - mx, p.y - my) < 25)).toBe(true);
  });
  it('una explosión baja la vida, pone la máquina en rojo un segundo y rompe bloques', () => {
    const g = newGame([['laserbot'], ['tank']], [true, true], 1, 0, 5); toTurn(g);
    const foe = g.ms[1], [cx, cy] = centerOf(foe);
    explode(g, cx, cy, 50, 20, 2, 0, 'none');
    expect(foe.hp).toBeCloseTo(100 - 20 * DAMAGE_SCALE * foe.def.armor, 0);
    expect(foe.hitT).toBe(1);
  });
  it('solo le bajan la vida los ataques del rival (corrección 12)', () => {
    const g = newGame([['laserbot', 'tank'], ['tank']], [true, true], 1, 0, 5); toTurn(g);
    const me = g.ms[0], mate = g.ms[1], foe = g.ms[2];
    g.attacker = me.team;
    explode(g, ...centerOf(me), 80, 30, 2, me.i, 'fire', true); // su propio disparo
    explode(g, ...centerOf(mate), 50, 20, 2, me.i, 'none'); // el de un compañero
    run(g, 0.5);
    expect(me.hp).toBe(100); expect(me.hitT).toBe(0); expect(mate.hp).toBe(100);
    explode(g, ...centerOf(foe), 50, 20, 2, me.i, 'none'); // al rival sí
    expect(foe.hp).toBeLessThan(100);
    // lo que no es un disparo (caídas, fuego, derrumbes) solo lastima si lo provocó el rival
    const g2 = newGame([['tank'], ['tank']], [true, true], 1, 0, 5); toTurn(g2);
    const a = g2.ms[0], b = g2.ms[1];
    g2.attacker = null; explode(g2, ...centerOf(a), 50, 20, 2, -1, 'none'); expect(a.hp).toBe(100);
    g2.attacker = b.team; explode(g2, ...centerOf(a), 50, 20, 2, -1, 'none'); expect(a.hp).toBeLessThan(100);
  });
  it('la computadora elige entre varias estrategias y juega su turno con ellas (corrección 12)', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) for (const st of [2, 6, 9, 13]) {
      const g = newGame([['tank', 'redbot', 'mechawing'], ['mechagorilla', 'killership', 'tbot']], [false, false], 2, 0, seed, st); toTurn(g);
      if (seed % 3 === 0) g.ms[3 + (seed % 3)].hp = 30;
      if (seed % 4 === 0) g.ms[g.active].hp = 40;
      g.active = seed % 3; // que pruebe con distintas máquinas (también la que vuela)
      seen.add(chooseStrat(g, activeMachine(g)!).name);
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);
    // una partida entre dos computadoras avanza y alguien pierde vida
    // (arrancan en las puntas: primero se acercan, después pelean)
    const g = newGame([['tank', 'redbot'], ['mechagorilla', 'tbot']], [false, false], 2, 0, 11, 12);
    for (let k = 0; k < 60 * 240 && g.phase !== 'done' && teamHp(g, 0) + teamHp(g, 1) >= 200; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
    expect(g.turns).toBeGreaterThan(1);
    expect(teamHp(g, 0) + teamHp(g, 1)).toBeLessThan(200);
  }, 60_000);
  it('la computadora juega según el tipo de máquina: las de asalto se acercan, la artillería se queda lejos (corrección 15)', () => {
    expect(roleOf(newGame([['mechagorilla'], ['tank']], [false, false], 2, 0, 3, 4).ms[0])).toBe('asalto');
    const g = newGame([['mechagorilla', 'tank'], ['redbot']], [false, false], 2, 0, 3, 4); toTurn(g);
    const [gor, tank, foe] = g.ms;
    // las dos en el mismo lugar, a media distancia del rival (parada arriba de lo que haya en esa columna)
    const x = foe.x - 1000, col = Math.floor(x / B); let row = 0; while (row < ROWS - 1 && !MATS[g.world.mat[idx(col, row)]].solid) row++;
    gor.x = tank.x = x; gor.y = tank.y = row * B;
    const dGor = Math.abs(planMove(g, gor, foe, 'attack')!.x - foe.x), dTank = Math.abs(planMove(g, tank, foe, 'attack')!.x - foe.x);
    expect(dGor).toBeLessThan(dTank);
    // para cubrirse se aleja del rival
    const back = planMove(g, tank, foe, 'retreat')!;
    expect(Math.abs(back.x - foe.x)).toBeGreaterThanOrEqual(Math.abs(tank.x - foe.x) - 40);
  }, 60_000);
  it('los tanques saltan muy alto y en el aire se mueven para adelante y para atrás (corrección 15)', () => {
    const g = newGame([['tank'], ['tank']], [true, true], 1, 0, 5, 4); toTurn(g);
    const m = activeMachine(g)!; expect(m.def.mobility).toBe('wheels');
    // un lugar abierto en el medio del escenario
    for (let y = 3; y < 27; y++) for (let x = 15; x < 75; x++) { const i = idx(x, y); g.world.mat[i] = M.Empty; g.world.hp[i] = 0; g.world.burn[i] = 0; }
    g.world.falling = []; g.world.supportDirty = true; m.x = 40 * B; m.y = 27 * B; m.vx = 0; m.vy = 0;
    for (let k = 0; k < 30; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
    const y0 = m.y, jump = { ...noInput(), up: true };
    let top = y0, k = 0;
    stepGame(g, 1 / 60, [jump, noInput()]);
    for (; k < 120 && !m.ground; k++) { stepGame(g, 1 / 60, [{ ...noInput(), right: k < 40, left: k >= 40 }, noInput()]); top = Math.min(top, m.y); if (k === 38) expect(m.vx).toBeGreaterThan(80); }
    expect(y0 - top).toBeGreaterThan(B * 5); // más de 5 bloques de alto
    expect(m.vx).toBeLessThan(0); // en el aire cambió para atrás
  });
  it('las 64 armas salen y hacen algo', () => {
    for (const id of MACHINE_IDS) for (let wi = 0; wi < 4; wi++) {
      const g = newGame([[id], ['tank']], [true, true], 1, 0, 6 + wi); toTurn(g);
      const m = g.ms[0]; m.weapon = wi; m.aim = 40;
      expect(fireWeapon(g, m)).toBe(true);
      let seen = false;
      for (let k = 0; k < 90 && !seen; k++) { stepGame(g, 1 / 60, [noInput(), noInput()]); seen = g.projs.length + g.beams.length + g.booms.length > 0; }
      expect(seen, `${id} arma ${wi + 1}`).toBe(true);
    }
  });
  it('la computadora busca derrumbes: le conviene voltear lo que tiene el rival encima', () => {
    const g = newGame([['tank'], ['laserbot']], [false, false], 2, 0, 7); toTurn(g);
    const foe = g.ms.find(m => m.team !== g.ms[g.active].team)!, b = boxOf(foe), w = g.world;
    const col = Math.floor((b.x0 + b.x1) / 2 / B), row = Math.floor(b.y0 / B) - 4;
    // un techo de cajas colgando sobre el rival, sostenido de un solo bloque
    for (let k = -1; k <= 0; k++) { w.mat[idx(col + k, row)] = M.Crate; w.hp[idx(col + k, row)] = MATS[M.Crate].hp; }
    w.mat[idx(col - 2, row)] = M.Metal; w.hp[idx(col - 2, row)] = MATS[M.Metal].hp; w.mat[idx(col - 3, row)] = M.Anchor;
    w.supportDirty = true; updateSupport(w); expect(w.falling).toHaveLength(0);
    const me = g.ms[g.active], small = { ...me.def.weapons[0], radius: 20, blocks: 1.2 };
    expect(collapseValue(g, me, (col - 3) * B + B / 2, row * B + B / 2, small)).toBeGreaterThan(2);
    expect(collapseValue(g, me, me.x, me.y - 400, me.def.weapons[0])).toBe(0);
  }, 60_000);
  it('la computadora elige arma y ángulo', () => {
    const g = newGame([['laserbot'], ['tank']], [false, false], 2, 0, 7); toTurn(g);
    const s = bestShot(g, g.ms[0]);
    expect(s.weapon).toBeGreaterThanOrEqual(0); expect(s.weapon).toBeLessThan(4); expect(s.power).toBeGreaterThanOrEqual(POWER_MIN); expect(s.power).toBeLessThanOrEqual(1);
  }, 60_000);
  it('dos equipos de la computadora juegan hasta que uno se queda sin máquinas', () => {
    for (const [a, b] of [[['laserbot', 'tank'], ['bluetank', 'killership']], [['mechagorilla'], ['mechaspider']]] as const) {
      const g = newGame([[...a], [...b]], [false, false], 2, 0, 9);
      for (let k = 0; k < 60 * 60 * 40 && g.phase !== 'done'; k++) stepGame(g, 1 / 60, [noInput(), noInput()]);
      expect(g.phase).toBe('done'); expect(g.winner).not.toBeNull();
      expect(g.ms.filter(m => m.team !== g.winner).every(m => m.dead)).toBe(true);
      expect(g.ms.some(m => !m.dead) ? teamHp(g, g.winner!) : 1).toBeGreaterThan(0); // (si se destruyen las dos a la vez, gana el que no jugaba)
    }
  }, 60_000);
});

describe('Land of Machines: el Mundial (corrección 16)', () => {
  it('16 equipos (las 16 máquinas), las personas no se cruzan en octavos, 4 escenarios al azar distintos', () => {
    const cup = newLomCup(['tank', 'mechagorilla', 'laserbot', 'killership'], Math.random);
    const all = cup.rounds[0].flatMap(m => [m.a, m.b]);
    expect(new Set(all).size).toBe(16);
    expect(cup.rounds[0].every(m => !(isHuman(cup, m.a) && isHuman(cup, m.b)))).toBe(true);
    expect(new Set(cup.stages).size).toBe(4);
    expect(cup.stages.every(s => s >= 1 && s <= 15)).toBe(true);
  });
  it('se juega de octavos a la final; el que pierde queda afuera y se ve quién sale campeón', () => {
    let cup = newLomCup(['tank']), round = 0;
    for (; round < 4; ) {
      const hm = humanMatch(cup, round)!;
      cup = setWinner(cup, round, hm.index, 'tank');
      const a = advanceCup(cup, round); cup = a.cup;
      if (a.done) { expect(a.done).toBe('champion'); expect(cup.champion).toBe('tank'); break; }
      round = a.round;
    }
    expect(cup.rounds.map(r => r.length)).toEqual([8, 4, 2, 1]);
    // perder en octavos: queda afuera y se juega todo igual hasta el campeón
    const c2 = newLomCup(['tank']), hm = humanMatch(c2, 0)!, rival = hm.match.a === 'tank' ? hm.match.b : hm.match.a;
    const out = advanceCup(setWinner(c2, 0, hm.index, rival), 0);
    expect(out.done).toBe('out'); expect(out.cup.champion).not.toBe('tank'); expect(out.cup.rounds).toHaveLength(4);
  });
  it('la dificultad sube en cada fase: difícil en semis y final', () => {
    expect([0, 1, 2, 3].map(r => cupDifficulty(0, r))).toEqual([0, 1, 2, 2]);
    expect([0, 1, 2, 3].map(r => cupDifficulty(1, r))).toEqual([1, 2, 2, 2]);
  });
});

describe('Land of Machines: las voces (corrección 18)', () => {
  it('avisa daño, máquinas perdidas o destruidas, la última en pie, el 50% y cada movimiento de la persona', () => {
    const g = newGame([['laserbot', 'tank', 'yellowbot'], ['mechagorilla', 'explorer']], [true, false], 1, 0, 7);
    const st = newVoiceState();
    expect(voiceCues(g, st, [])).toEqual([]);
    // la computadora le pega a la persona: "daño sufrido" (una vez por disparo)
    g.ms[0].hp = 80;
    expect(voiceCues(g, st, [{ type: 'hit', i: 0, dmg: 20 }])).toEqual(['dano']);
    expect(voiceCues(g, st, [{ type: 'hit', i: 0, dmg: 5 }])).toEqual([]);
    // pierde una máquina (y el equipo queda debajo del 50%)
    g.ms[0].hp = 0; g.ms[0].dead = true;
    expect(voiceCues(g, st, [{ type: 'hit', i: 1, dmg: 99 }, { type: 'dead', i: 0 }])).toEqual(['perdimos-una']);
    g.ms[1].hp = 30;
    expect(voiceCues(g, st, [])).toEqual(['bajo-50']);
    // le queda una sola: en vez de "perdimos una", "queda una en pie"
    g.ms[1].hp = 0; g.ms[1].dead = true;
    expect(voiceCues(g, st, [{ type: 'dead', i: 1 }])).toEqual(['queda-una']);
    // la persona destruye una máquina rival: queda el último enemigo en pie
    g.ms[3].hp = 0; g.ms[3].dead = true;
    expect(voiceCues(g, st, [{ type: 'dead', i: 3 }])).toEqual(['ultimo-enemigo']);
    g.ms[4].hp = 0; g.ms[4].dead = true;
    expect(voiceCues(g, st, [{ type: 'dead', i: 4 }])).toEqual(['enemigo-destruido']);
  });
  it('primer, segundo y último movimiento en el turno de la persona (no en el de la computadora)', () => {
    const g = newGame([['tank', 'tank'], ['tank', 'tank']], [true, false], 1, 0, 3);
    const st = newVoiceState();
    toTurn(g);
    expect(g.turnTeam).toBe(0);
    g.move = 'moving';
    expect(voiceCues(g, st, [])).toEqual(['mov-1']);
    expect(voiceCues(g, st, [])).toEqual([]);
    g.move = 'ready'; g.actions = 1; g.acts = ['move'];
    g.move = 'moving';
    expect(voiceCues(g, st, [])).toEqual(['mov-2']);
    g.move = 'ready'; g.actions = 3; g.phase = 'shot';
    expect(voiceCues(g, st, [{ type: 'launch', style: 'none', owner: g.active }])).toEqual(['mov-3']);
    g.turnTeam = 1; g.phase = 'turn'; g.turns++; g.actions = 0; g.move = 'moving';
    expect(voiceCues(g, st, [])).toEqual([]);
  });
  it('cada voz tiene su grabación', () => {
    const files = import.meta.glob('./assets/land-machines/voz/*.mp3');
    for (const k of VOICE_KEYS) expect(files[`./assets/land-machines/voz/${k}.mp3`], k).toBeTruthy();
  });
});

describe('Land of Machines: el escenario no tiembla sin parar (corrección 21)', () => {
  it('si algo sacude el escenario sin parar, a los 3 segundos el sacudón se apaga', () => {
    const g = newGame([['tank'], ['tank']], [false, false], 1, 0, 11);
    for (let k = 0; k < 120 * 4; k++) { g.shake = Math.max(g.shake, 14); stepGame(g, 1 / 120, [noInput(), noInput()]); }
    expect(g.shake).toBeLessThanOrEqual(1.5);
    for (let k = 0; k < 60; k++) stepGame(g, 1 / 120, [noInput(), noInput()]);
    expect(g.shake).toBe(0);
  });
  it('lo que queda cayendo sin terminar se deshace y la partida sigue', () => {
    const g = newGame([['tank'], ['tank']], [false, false], 1, 0, 12);
    g.phase = 'settle'; g.phaseT = 10.5;
    g.world.falling.push({ id: 999, x: 400, y: 100, vx: 0, vy: 0, rot: 0, vr: 0, cells: [{ dx: 0, dy: 0, mat: 2, hp: 50, burn: 0, dir: 0 }], hit: new Set(), flying: false, bounces: 0, tips: 0 });
    stepGame(g, 1 / 120, [noInput(), noInput()]);
    expect(g.world.falling.length).toBe(0);
  });
});

describe('Land of Machines: tiempo de turno (corrección 23)', () => {
  it('se elige 60, 30, 15 o 0 (sin límite) segundos por turno', () => {
    expect([...TURN_TIMES]).toEqual([60, 30, 15, 0]);
    for (const t of [60, 15]) {
      const g = newGame([['tank'], ['tank']], [true, false], 1, 0, 5);
      g.turnT = t; toTurn(g);
      expect(g.turnLeft).toBe(t);
    }
    const g = newGame([['tank'], ['tank']], [true, false], 1, 0, 6);
    g.turnT = 0; toTurn(g);
    expect(g.turnLeft).toBe(Infinity);
    for (let k = 0; k < 120 * 70; k++) stepGame(g, 1 / 120, [noInput(), noInput()]);
    expect(g.phase).toBe('turn'); // sin límite: el turno no se termina solo
    expect(g.turnTeam).toBe(0);
  });
});

describe('Land of Machines: la computadora reparte sus acciones entre sus máquinas (corrección 25)', () => {
  it('en algunos turnos mueve o dispara con más de una máquina', () => {
    const g = newGame([['tank', 'laserbot', 'mechagorilla'], ['redtank', 'yellowbot', 'explorer']], [false, false], 2, 0, 302, 9);
    let used = new Set<number>(), turn = -1, multi = 0, switches = 0;
    for (let k = 0; k < 120 * 200 && g.phase !== 'done'; k++) {
      stepGame(g, 1 / 120, [noInput(), noInput()]);
      if (g.turns !== turn) { if (used.size > 1) multi++; used = new Set(); turn = g.turns; }
      for (const e of g.events) if (e.type === 'select') switches++;
      if (g.phase === 'turn' || g.phase === 'shot') used.add(g.active);
    }
    expect(switches).toBeGreaterThan(0);
    expect(multi).toBeGreaterThan(0);
  }, 120_000);
});
