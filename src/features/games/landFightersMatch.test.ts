import { describe, expect, it, vi } from 'vitest';
import { spinOf } from './landFightersRig';
import { MOVES, specialOf, buildOf, characterOf, hurtFighter, styleOf, likeOf, tripleOf, slides, isBuff, ARENA, CHARACTERS, POWERS, POWER_WAIT, noFighterInput, type CharacterId, type FighterInput } from './landFighters';
import { newAi, think } from './landFightersAi';
import { BLOOD, goreOf, newBlood, splash, stepBlood } from './landFightersBlood';
import { CUP_ROUNDS, MAX_CUP_PLAYERS, advanceCup, cupSlot, humansIn, isHuman, newCup, nextHumanMatch, setMatch } from './landFightersCup';
import { darkOf } from './landFightersPowers';
import { GIB_PARTS, newGibs, settled, stepGibs } from './landFightersGibs';
import { BREAK_T, COUNT, COUNT_AT, FULL, INTRO_T, LAST, ROUNDS, ROUND_TIME, TALK_EVERY, isDone, newMatch, percent, reachOf, stepMatch, takeEvents, type Match, type MatchEvent, type Side } from './landFightersMatch';

vi.setConfig({ testTimeout: 60000 }); // (simulan peleas enteras; en GitHub tardan más)

const DT = 1 / 120, none = noFighterInput;
const seeded = (seed = 1) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function run(m: Match, time: number, script: (t: number) => [Partial<FighterInput>, Partial<FighterInput>] = () => [{}, {}]) {
  const events: MatchEvent[] = [];
  for (let t = 0; t < time; t += DT) { const [a, b] = script(t); stepMatch(m, [{ ...none(), ...a }, { ...none(), ...b }], DT); events.push(...takeEvents(m)); }
  return events;
}
const ready = (ids: [CharacterId, CharacterId] = ['tony', 'duro'], gap = 0.95) => { const m = newMatch(ids); run(m, INTRO_T + 0.1); m.f[0].x = -gap / 2; m.f[1].x = gap / 2; return m; };
const once = (k: keyof FighterInput, extra: Partial<FighterInput> = {}) => (t: number): [Partial<FighterInput>, Partial<FighterInput>] => [{ ...extra, [k]: t > 0.1 && t < 0.15 }, {}];

describe('Land of Fighters: la pelea', () => {
  it('el pesado pega y empuja más, el liviano corre y salta más', () => {
    const sample = (id: CharacterId) => {
      const m = ready([id, 'champ']);
      run(m, 0.7, once('punch'));
      const race = ready([id, 'champ'], 5);
      run(race, 0.5, () => [{ right: true }, {}]);
      const x = race.f[0].x;
      run(race, 0.7, once('jump'));
      return { damage: FULL - m.hp[1], push: m.f[1].x, x, height: race.f[0].y };
    };
    const big = sample('red'), small = sample('tony');
    expect(big.damage).toBeGreaterThan(small.damage * 1.3);
    expect(big.push).toBeGreaterThan(small.push);
    expect(small.x).toBeGreaterThan(big.x);
    expect(small.height).toBeGreaterThan(big.height * 1.3);
  });

  it('son 3 rounds de un minuto con la energía al 100% y, sin K.O., gana el que tiene más', () => {
    const m = newMatch(['tony', 'champ']); expect(m.hp).toEqual([100, 100]); expect(ROUNDS).toBe(3); expect(ROUND_TIME).toBe(60);
    run(m, INTRO_T + 0.1); expect(m.phase).toBe('fight'); m.hp = [70, 55];
    run(m, ROUND_TIME); expect(m.phase).toBe('break'); expect(m.round).toBe(1);
    run(m, BREAK_T + INTRO_T); expect(m.round).toBe(2); expect(m.phase).toBe('fight'); expect(m.hp).toEqual([70, 55]); // (la energía no se recupera)
    run(m, ROUND_TIME + BREAK_T + INTRO_T); expect(m.round).toBe(3);
    const ev = run(m, ROUND_TIME + 0.5); expect(ev.some(e => e.type === 'over')).toBe(true); expect([m.winner, m.how]).toEqual([0, 'points']); run(m, 5); expect(m.f[1].hurt).toBe('ko'); expect(m.f[1].y).toBe(0); expect(isDone(m)).toBe(true);
  });
  it('antes de cada round cuenta 3, 2, 1, FIGHT y recién ahí suena la campana', () => {
    const m = newMatch(['tony', 'champ']);
    for (let round = 1; round <= ROUNDS; round++) {
      expect(m.round).toBe(round); const ev = run(m, INTRO_T - 0.05 - m.phaseT); expect(m.phase).toBe('intro');
      expect(ev.filter(e => e.type === 'count').map(e => (e as { n: number }).n)).toEqual([3, 2, 1]); expect(ev[ev.length - 1].type).toBe('fight'); expect(COUNT_AT + COUNT[3]).toBeLessThan(INTRO_T);
      expect(run(m, 0.1).some(e => e.type === 'start')).toBe(true); expect(m.phase).toBe('fight');
      if (round < ROUNDS) { run(m, ROUND_TIME); run(m, BREAK_T - m.phaseT + 0.005); }
    }
  });
  it('el lanzallamas de Cyborg Heart llega al rival aunque esté en la otra punta', () => {
    const m = ready(['cyborg', 'tony'], 13); const ev = run(m, 2.6, once('power'));
    expect(ev.some(e => e.type === 'hit' && e.side === 1 && e.move === 'flame')).toBe(true); expect(m.hp[1]).toBeLessThan(100);
  });
  it('cada luchador habla cada 15 segundos, por turnos, en los tres rounds', () => {
    const m = newMatch(['tony', 'champ']), said: [number, number][] = []; run(m, INTRO_T + 0.01);
    while (m.phase === 'fight') { for (const e of run(m, 0.1)) if (e.type === 'talk') said.push([e.side, m.phaseT]); }
    expect(said.map(x => x[0])).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
    for (let i = 2; i < said.length; i++) expect(said[i][1] - said[i - 2][1]).toBeCloseTo(TALK_EVERY, 0);
  });
  it('un golpe baja la energía, tira para atrás y salpica para ese lado', () => {
    for (const k of ['punch', 'kick'] as const) {
      const m = ready(), x = m.f[1].x, ev = run(m, 0.9, once(k)), hit = ev.find(e => e.type === 'hit');
      expect(hit && hit.type === 'hit' && [hit.side, hit.dir]).toEqual([1, 1]); expect(m.hp[1]).toBeLessThan(FULL); expect(m.hp[0]).toBe(FULL); expect(m.f[1].x).toBeGreaterThan(x + 0.15); expect(m.hits).toEqual([1, 0]);
    }
  });
  // (sin contar la fuerza de cada uno, que se usa para emparejarlos)
  it('los golpes especiales conectan, sacan más energía y mandan más lejos', () => {
    const combo = (id: CharacterId, key: 'punch' | 'kick') => { const m = ready([id, 'karate']), ev = run(m, 2.4, t => [{ [key]: (t > 0.1 && t < 0.15) || (t > 0.22 && t < 0.27) }, {}]); return { lost: (FULL - m.hp[1]) / characterOf(id).power, far: m.f[1].x, moves: ev.flatMap(e => (e.type === 'hit' ? [e.move] : [])) }; };
    const plain = combo('inferno', 'kick'), hook = combo('dracula', 'punch');
    for (const id of ['tony', 'duro', 'ninja', 'verde'] as const) { const c = combo(id, 'kick'); expect(c.moves).toEqual(['kick', 'flipKick']); expect(c.lost).toBeGreaterThan(plain.lost); }
    for (const id of ['mantis', 'spider'] as const) { const c = combo(id, 'kick'); expect(c.moves).toEqual(['kick', 'dropKick']); expect(c.lost).toBeGreaterThan(plain.lost); expect(c.far).toBeGreaterThan(plain.far + 1); }
    for (const id of ['red', 'f11', 'champ', 'cyborg', 'shark', 'mutante', 'destroyer', 'frank', 'thor'] as const) { const c = combo(id, 'punch'); expect(c.moves).toEqual(['jab', 'upper', 'slam']); expect(c.lost).toBeGreaterThan(hook.lost * 1.3); expect(c.far).toBeGreaterThan(hook.far + 2); }
  });
  it('lejos no llega; agachado se esquiva lo alto y saltando, la patada baja', () => {
    const far = ready(['tony', 'duro'], 2.4); expect(run(far, 0.9, once('kick')).some(e => e.type === 'hit')).toBe(false);
    const duck = ready(); expect(run(duck, 0.9, t => [once('kick')(t)[0], { down: true }]).some(e => e.type === 'hit')).toBe(false);
    const low = ready(); expect(run(low, 0.9, t => [once('kick', { down: true })(t)[0], { down: true }]).some(e => e.type === 'hit')).toBe(true);
    const jump = ready(); expect(run(jump, 0.6, t => [{ down: true, kick: t > 0.1 && t < 0.15 }, { jump: t < 0.05 }]).some(e => e.type === 'hit')).toBe(false);
  });
  it('la guardia alta aguanta los golpes altos sin sangre ni K.O., pero no los bajos', () => {
    const m = ready(); m.hp[1] = LAST; const ev = run(m, 0.9, t => [once('kick')(t)[0], { block: true }]); expect(ev.some(e => e.type === 'block' && e.side === 1)).toBe(true); expect(ev.some(e => e.type === 'hit')).toBe(false); expect(m.hp[1]).toBe(LAST); expect(m.phase).toBe('fight');
    const low = ready(); expect(run(low, 0.9, t => [once('kick', { down: true })(t)[0], { block: true }]).some(e => e.type === 'hit')).toBe(true);
    const both = ready(); expect(run(both, 0.9, t => [once('kick', { down: true })(t)[0], { block: true, down: true }]).some(e => e.type === 'hit')).toBe(false);
  });
  it('avisa cada paso, para los sonidos', () => { const m = ready(['red', 'tony'], 3.4); const n = run(m, 1.2, () => [{ right: true }, {}]).filter(e => e.type === 'step' && e.side === 0).length; expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(5); });
  it('la energía se frena en el 10% y el golpe siguiente es K.O.', () => {
    const m = ready(); m.hp[1] = LAST + 0.5; const a = run(m, 1, once('kick')); expect(percent(m.hp[1])).toBe(LAST); expect(a.some(e => e.type === 'danger' && e.side === 1)).toBe(true); expect(m.phase).toBe('fight');
    m.f[0].x = -0.45; m.f[1].x = 0.45; m.safe = [0, 0]; const b = run(m, 1, once('punch')); expect(m.hp[1]).toBe(0); expect(b.some(e => e.type === 'ko' && e.side === 1)).toBe(true); expect([m.winner, m.how, m.phase]).toEqual([0, 'ko', 'over']); expect(m.f[1].hurt).toBe('ko');
    run(m, 1.2); expect(m.f[0].hurt).toBeNull(); expect(m.f[1].y).toBe(0); expect(isDone(m)).toBe(false); run(m, 15); expect(m.f[0].hurt).toBeNull(); expect(isDone(m)).toBe(true);
  });
  it('si terminan iguales hay round de oro: el primero que pega, gana', () => {
    const m = ready(); m.round = 3; m.clock = 0.2; m.hp = [60, 60]; run(m, 0.5 + BREAK_T + INTRO_T); expect(m.golden).toBe(true); expect(m.phase).toBe('fight');
    m.f[0].x = -0.45; m.f[1].x = 0.45; run(m, 1, once('punch')); expect([m.winner, m.how]).toEqual([0, 'golden']);
  });
  it('no se puede pegar sin parar: después de cuatro golpes seguidos hay un respiro', () => {
    const m = ready(['champ', 'tony']); m.f[1].x = ARENA; m.f[0].x = ARENA - 0.95;
    run(m, 12, t => [{ right: true, punch: Math.floor(t * 8) % 2 === 0 }, {}]); expect(m.hits[0]).toBeGreaterThan(5); expect(m.hits[0]).toBeLessThan(40);
  });
});

describe('Land of Fighters: tres veces la misma tecla', () => {
  const three = (id: CharacterId, foe: CharacterId, key: 'punch' | 'kick', every = 0.13, gap = 1.3, more: Partial<FighterInput> = {}) => { const m = ready([id, foe], gap), ev = run(m, 4, t => [{ [key]: [0, 1, 2].some(n => t > 0.1 + n * every && t < 0.15 + n * every) }, more]), mv = tripleOf(id, key); return { m, mv, tried: ev.some(e => e.type === 'swing' && e.move === mv), hits: ev.filter(e => e.type === 'hit' && e.move === mv && e.side === 1).length, blocks: ev.filter(e => e.type === 'block' && e.move === mv).length, far: m.f[1].x }; };
  it('cada tipo de luchador tiene los suyos', () => {
    const of = (s: string) => CHARACTERS.filter(c => styleOf(c.id) === s && likeOf(c.id) === c.id).map(c => c.id).sort();
    for (const c of CHARACTERS) { const like = likeOf(c.id); for (const k of ['punch', 'kick'] as const) expect(tripleOf(c.id, k)).toBe(tripleOf(like, k)); expect(specialOf(c.id)).toBe(specialOf(like)); expect(characterOf(c.id).power).toBe(characterOf(like).power); expect(characterOf(c.id).speed).toBe(characterOf(like).speed); } // (los 19 nuevos pelean igual que el que pidió el usuario)
    expect(of('small')).toEqual(['dragon', 'duro', 'karate', 'ninja', 'pupo', 'tony', 'verde']); expect(of('machine')).toEqual(['cyborg', 'destroyer', 'f11', 'mantis', 'ranger', 'red', 'spider']); expect(of('big')).toEqual(['champ', 'dracula', 'frank', 'inferno', 'mutante', 'shark', 'thor']);
  });
  it('salen con todos, contra chicos y grandes, y entran todos los golpes: 1 en la patada con vuelta, 5 piñas y 3 patadas', () => {
    const count = { frontKick: 1, rush: 5, tripleKick: 3, launcher: 1, diagKick: 1, smash: 1 };
    for (const c of CHARACTERS) for (const foe of ['tony', 'destroyer'] as const) if (foe !== c.id) for (const key of ['punch', 'kick'] as const) { const r = three(c.id, foe, key); expect([c.id, foe, r.mv, r.tried, r.hits]).toEqual([c.id, foe, r.mv, true, count[r.mv]]); }
  });
  it('apretando más despacio también salen', () => { for (const c of CHARACTERS) for (const key of ['punch', 'kick'] as const) for (const every of [0.2, 0.32]) expect([c.id, key, every, three(c.id, 'karate', key, every).tried]).toEqual([c.id, key, every, true]); });
  it('los que con dos X dan la vuelta hacia atrás, con tres la dan hacia adelante, entera', () => {
    for (const c of CHARACTERS) expect([c.id, tripleOf(c.id, 'kick') === 'frontKick']).toEqual([c.id, specialOf(c.id) === 'flipKick']);
    expect(spinOf('flipKick', MOVES.flipKick.time)).toBeCloseTo(2 * Math.PI, 2); expect(spinOf('frontKick', MOVES.frontKick.time)).toBeCloseTo(-2 * Math.PI, 2); expect(spinOf('frontKick', 0)).toBeCloseTo(0, 5);
  });
  it('la guardia alta los para', () => { for (const id of ['tony', 'red', 'thor'] as const) for (const key of ['punch', 'kick'] as const) { const r = three(id, 'champ', key, 0.13, 1.3, { block: true }); expect(r.hits).toBe(0); expect(r.blocks).toBeGreaterThan(0); } });
  it('los chicos llegan corriendo desde lejos, y el empujón con los dos brazos manda lejos al rival', () => {
    expect(three('ninja', 'champ', 'punch', 0.13, 3.2).hits).toBe(5);
    for (const id of ['red', 'mantis', 'cyborg'] as const) expect(three(id, 'karate', 'punch').far).toBeGreaterThan(4);
  });
});

describe('Land of Fighters: Pupo Man', () => {
  it('pega un poco más fuerte que Black Ninja, y es el que más alto y más rápido salta', () => {
    const hit = (id: CharacterId) => characterOf(id).power * buildOf(characterOf(id).body).power, jump = (id: CharacterId) => { const m = ready([id, 'duro'], 6); let top = 0, t = 0, air = 0; for (; t < 2; t += DT) { run(m, DT / 2, () => [{ jump: t < 0.05 }, {}]); top = Math.max(top, m.f[0].y); if (m.f[0].phase === 'air') air += DT; } return { top, speed: top / air }; };
    expect(hit('pupo')).toBeGreaterThan(hit('ninja')); expect(hit('pupo')).toBeLessThan(hit('ninja') * 1.25); const mine = jump('pupo'); for (const c of CHARACTERS) if (c.id !== 'pupo') { const o = jump(c.id); expect(mine.top).toBeGreaterThan(o.top * 1.25); expect(mine.speed).toBeGreaterThan(o.speed * 1.25); }
  });
  it('le llega y le llegan: todos los golpes conectan aunque sea chiquito', () => {
    for (const c of CHARACTERS) if (c.id !== 'pupo') for (const key of ['punch', 'kick'] as const) for (const ids of [['pupo', c.id], [c.id, 'pupo']] as [CharacterId, CharacterId][]) { const gap = characterOf(ids[0]).body + characterOf(ids[1]).body + 0.12, m = ready(ids, gap); expect([ids, key, run(m, 0.8, once(key)).some(e => e.type === 'hit')]).toEqual([ids, key, true]); }
  });
  it('se apaga la luz un segundo, desaparece, pega cinco segundos de la nada, se apaga otra vez y aparece donde estaba', () => {
    const m = ready(['pupo', 'duro'], 3), x = m.f[0].x; let dark = 0, lit = 0; const hits: number[] = [], lights: [number, boolean][] = [], seen: number[] = [];
    for (let t = 0; t < 9; t += DT) { const ev = run(m, DT / 2, () => [{ power: t < 0.05 }, {}]), d = darkOf(m.f[0]); if (d === 1) dark += DT; if (d === 0 && m.f[0].hidden) lit += DT; if (d < 1 && !m.f[0].hidden) seen.push(m.f[0].x); for (const e of ev) if (e.type === 'hit') { hits.push(t); expect(m.f[0].hidden).toBe(true); expect(d).toBe(0); } else if (e.type === 'lights') lights.push([t, e.on]); }
    expect(lights.map(l => l[1])).toEqual([false, true, false, true]); expect(lights[1][0] - lights[0][0]).toBeCloseTo(1, 1); expect(lights[2][0] - lights[1][0]).toBeGreaterThan(4.9); expect(lights[3][0] - lights[2][0]).toBeCloseTo(1, 1);
    expect(dark).toBeGreaterThan(1.8); expect(lit).toBeGreaterThan(4.8); expect(hits).toHaveLength(12); expect(m.f[0].hidden).toBe(false); expect(m.f[0].move).toBeNull(); for (const s of seen) expect(Math.abs(s - x)).toBeLessThan(0.4);
  });
  it('mientras no está no le pueden pegar, y si termina el round vuelve', () => {
    const m = ready(['pupo', 'duro'], 1); run(m, 5, t => [{ power: t < 0.05 }, { punch: Math.floor(t * 6) % 2 === 0 && t > 1, power: t > 1.5 && t < 1.6 }]); expect(m.f[0].hidden).toBe(true); expect(m.hp[0]).toBe(FULL); m.clock = 0.05; run(m, 1.5); expect(m.phase).toBe('break'); expect(m.f[0].hidden).toBe(false);
  });
});

describe('Land of Fighters: los brazos de Frankenstein', () => {
  it('salen, pegan los dos, vuelven y recién ahí termina el movimiento', () => {
    for (const gap of [1.8, 6, 12]) {
      const m = ready(['frank', 'tony'], gap); let out = 0; const ev = []; for (let t = 0; t < 5; t += DT) { ev.push(...run(m, DT / 2, () => [{ power: t < 0.05 }, {}])); if (m.f[0].flown) { out += DT; expect(m.f[0].move).toBe('rocketArms'); } }
      expect(ev.filter(e => e.type === 'dock')).toHaveLength(2); expect(out).toBeGreaterThan(0.1); expect(m.f[0].flown).toBe(0); expect(m.f[0].move).toBeNull(); expect(ev.filter(e => e.type === 'hit')).toHaveLength(2);
    }
  });
  it('si lo golpean mientras tanto, igual los recupera', () => {
    const m = ready(['frank', 'tony'], 9); run(m, 1, t => [{ power: t < 0.05 }, {}]); expect(m.f[0].flown).toBe(3); hurtFighter(m.f[0], 'high', -1, 3, 0.5); run(m, 3); expect(m.f[0].flown).toBe(0); expect(m.shots).toHaveLength(0);
  });
});

describe('Land of Fighters: los ataques especiales (tecla C)', () => {
  const use = (id: CharacterId, gap: number, foe: Partial<FighterInput> = {}) => { const m = ready([id, id === 'tony' ? 'duro' : 'tony'], gap), ev = run(m, 5.5, t => [{ power: t > 0.1 && t < 0.15 }, foe]); return { m, ev, lost: FULL - m.hp[1] }; };
  const shots: Partial<Record<CharacterId, [string, number]>> = { red: ['missile', 5], f11: ['bullet', 30], tony: ['fire', 5], mantis: ['thorn', 5], inferno: ['bigFire', 1], ninja: ['star', 5], verde: ['star', 5], dracula: ['bat', 5], mutante: ['acid', 8], ranger: ['grenade', 5], dragon: ['dragon', 1], frank: ['fist', 2], spider: ['sting', 5],
    cazador: ['orb', 5], armor: ['rocket', 1], redman: ['rocket', 1], reptile: ['rocket', 1], piranha: ['fish', 5], wolf: ['moon', 1], helsing: ['cross', 1], ronin: ['dragonet', 5], scott: ['bomb', 10], xeno: ['spit', 10], diabliator: ['fire', 5] }; // (Diabliator copia a Tony)
  it('cada uno tiene el suyo, y tira lo que corresponde', () => {
    for (const c of CHARACTERS) { const { ev } = use(c.id, 2.2), s = shots[c.id], out = ev.flatMap(e => (e.type === 'shot' ? [e.kind] : [])); expect(out, c.id).toEqual(s ? Array(s[1]).fill(s[0]) : []); }
    expect(use('champ', 3).ev.some(e => e.type === 'quake')).toBe(true); expect(use('cyborg', 2).ev.some(e => e.type === 'flame')).toBe(true); expect(use('shark', 3).ev.some(e => e.type === 'leap')).toBe(true);
  });
  it('todos lastiman, y con la guardia sacan mucho menos', () => {
    for (const c of CHARACTERS) if (!isBuff(POWERS[c.id]) && c.id !== 'darkfight') { const open = use(c.id, 2.2), guard = use(c.id, 2.2, { block: true }); expect(open.lost, c.id).toBeGreaterThan(4); expect(guard.lost, c.id).toBeGreaterThan(0); expect(guard.lost, c.id).toBeLessThan(open.lost * 0.45); }
  });
  it('el láser de Black Destroyer llega desde la otra punta y se esquiva saltando', () => {
    const { ev, lost } = use('destroyer', 8); expect(ev.filter(e => e.type === 'laser')).toHaveLength(1); expect(lost).toBeGreaterThan(4);
    const m = ready(['destroyer', 'tony'], 3); m.f[1].y = 6.5; m.f[1].phase = 'air'; run(m, 0.75, t => [{ power: t < 0.05 }, {}]); expect(m.hp[1]).toBe(FULL);
  });
  it('los rayos de Thor lo dejan electrocutado dos segundos, sin poder moverse; con la guardia, no', () => {
    const go = (foe: Partial<FighterInput>) => { const m = ready(['thor', 'tony'], 3); let bolts = 0, shocked = 0; const x: number[] = []; for (let t = 0; t < 5; t += DT) { const ev = run(m, DT / 2, () => [{ power: t < 0.05 }, t > 1.4 ? { ...foe, left: true, punch: Math.floor(t * 10) % 2 === 0 } : foe]); bolts += ev.filter(e => e.type === 'bolt').length; if (m.f[1].shock > 0) { shocked += DT; if (t > 1.4) { x.push(m.f[1].x); expect(m.f[1].move).toBeNull(); expect(m.f[1].hurt).not.toBeNull(); } } } return { m, bolts, shocked, x }; };
    const a = go({}); expect(a.bolts).toBe(3); expect(a.shocked).toBeGreaterThan(2); expect(a.shocked).toBeLessThan(2.7); expect(Math.max(...a.x) - Math.min(...a.x)).toBeLessThan(0.05);
    const b = go({ block: true }); expect(b.bolts).toBe(3); expect(b.shocked).toBe(0);
  });
  it('si le pegan mientras está electrocutado, sigue electrocutado', () => { const m = ready(['thor', 'tony'], 1.1); run(m, 5, t => [{ power: t < 0.05, punch: t > 1.8 && t < 1.85 }, {}]); expect(m.hits[0]).toBeGreaterThan(3); expect(m.f[1].shock).toBe(0); expect(m.f[1].hurt).toBeNull(); });
  it('Karate Man y El Duro pegan el doble durante diez segundos', () => {
    for (const id of ['karate', 'duro'] as const) {
      const hit = (power: boolean, at: number) => { const m = ready([id, 'champ']); run(m, at, t => [{ power: power && t > 0.1 && t < 0.15 }, {}]); m.f[0].x = -0.45; m.f[1].x = 0.45; run(m, 0.6, once('punch')); return FULL - m.hp[1]; };
      const plain = hit(false, 2); for (const at of [2, 9.5]) expect(hit(true, at)).toBeCloseTo(plain * 2, 5); expect(hit(true, 11)).toBeCloseTo(plain, 5);
    }
  });
  it('las granadas quedan pegadas y explotan a los dos segundos', () => {
    const m = ready(['ranger', 'tony'], 2.2), high: number[] = [], at: { stick: number[]; boom: number[] } = { stick: [], boom: [] };
    for (let t = 0; t < 5; t += DT) for (const e of run(m, DT / 2, () => [{ power: t > 0.1 && t < 0.15 }, {}])) if (e.type === 'stick' || e.type === 'boom') { at[e.type].push(t); if (e.type === 'stick') high.push(e.y); }
    expect(Math.max(...high) - Math.min(...high)).toBeGreaterThan(0.9); // (repartidas por todo el cuerpo)
    expect(at.stick).toHaveLength(5); expect(at.boom).toHaveLength(5); expect(at.boom[0] - at.stick[0]).toBeGreaterThan(1.95); expect(at.boom[0] - at.stick[0]).toBeLessThan(2.2);
  });
  it('hay que esperar a que se recargue, y el mismo ataque no deja en el 10% y noquea a la vez', () => {
    const m = ready(['mantis', 'tony'], 2.2), ev = run(m, 6, t => [{ power: Math.floor(t * 10) % 2 === 0 }, {}]); expect(ev.filter(e => e.type === 'shot')).toHaveLength(5); expect(m.f[0].charge).toBeGreaterThan(POWER_WAIT - 7); expect(POWER_WAIT).toBe(15);
    const n = ready(['mantis', 'tony'], 2.2); n.hp[1] = LAST + 2; run(n, 3, once('power')); expect(n.hp[1]).toBe(LAST); expect(n.phase).toBe('fight');
    n.f[0].charge = 0; n.f[0].x = -1; n.f[1].x = 1.2; run(n, 2, once('power')); expect(n.winner).toBe(0);
  });
  it('el pisotón no agarra al que está en el aire', () => { const m = ready(['champ', 'tony'], 2.2); run(m, 1.4, t => [{ power: t > 0.1 && t < 0.15 }, { jump: t > 0.3 && t < 0.35 }]); expect(m.hp[1]).toBe(FULL); });
});

describe('Land of Fighters: el remate', () => {
  const finish = (id: CharacterId, foe: CharacterId, side: 0 | 1, at: number) => {
    const m = ready(side ? [foe, id] : [id, foe]); m.f[0].x = at - 0.45; m.f[1].x = at + 0.45; m.hp[side ? 0 : 1] = LAST; m.safe = [0, 0];
    const ev = run(m, 1, t => { const p = once('punch')(t)[0]; return side ? [{}, p] : [p, {}]; }); expect(ev.some(e => e.type === 'ko')).toBe(true); let t = 0; while (!isDone(m) && t < 25) { t += 0.1; ev.push(...run(m, 0.1)); } return { m, ev, t };
  };
  it('con cualquiera, el ganador le tira su especial al caído y explota una sola vez, también contra la jaula', () => {
    for (const [i, c] of CHARACTERS.entries()) for (const [side, at] of [[0, 0], [1, 0], [0, ARENA - 0.6], [1, 0.6 - ARENA]] as const) {
      const foe = CHARACTERS[(i + 7) % CHARACTERS.length].id, { m, ev, t } = finish(c.id, foe, side, at), burst = ev.filter(e => e.type === 'burst');
      expect(burst).toHaveLength(1); expect(burst[0].type === 'burst' && burst[0].side).toBe(side ? 0 : 1); expect(ev.some(e => e.type === 'swing' && e.side === side && e.move === POWERS[c.id])).toBe(true);
      expect(t).toBeLessThan(16); expect(isDone(m)).toBe(true); expect(m.winner).toBe(side); expect(m.f[side].hurt).toBeNull(); expect(Math.abs(burst[0].type === 'burst' ? burst[0].x : 99)).toBeLessThanOrEqual(ARENA);
    }
  });
  it('si gana por puntos no hay remate', () => { const m = ready(); m.round = 3; m.clock = 0.2; m.hp = [80, 60]; const ev = run(m, 12); expect(m.how).toBe('points'); expect(isDone(m)).toBe(true); expect(ev.some(e => e.type === 'burst')).toBe(false); expect(m.f[0].hurt).toBeNull(); });
  it('las piernas, los brazos, el torso y la cabeza caen repartidos adentro del octágono y se quedan quietos', () => {
    for (const x of [0, ARENA - 0.3, 0.3 - ARENA]) {
      const g = newGibs(GIB_PARTS.map((part, i) => ({ part, a: [x + (i - 3) * 0.2 - 0.25, 0.3], b: [x + (i - 3) * 0.2 + 0.25, 0.3], thick: 0.14 })), x, 1, ARENA + 0.2, seeded(6)); let high = 0;
      for (let t = 0; t < 7; t += 1 / 60) { stepGibs(g, 1 / 60, () => {}, () => {}); high = Math.max(high, ...g.gibs.map(o => o.s.y)); }
      const xs = g.gibs.map(o => o.s.x); expect(xs).toHaveLength(6); expect(high).toBeGreaterThan(1.5); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2.5); expect(settled(g)).toBe(true);
      for (const o of g.gibs) { expect(Math.abs(o.s.x)).toBeLessThanOrEqual(ARENA + 0.2); expect(o.s.y).toBeLessThan(0.5); expect(o.s.y).toBeGreaterThan(0); }
    }
  });
});

describe('Land of Fighters: la piña con deslizamiento', () => {
  const far = (id: CharacterId) => { let best = 0; for (let gap = 0.8; gap < 3.4; gap += 0.05) { const m = ready([id, 'tony'], gap); if (run(m, 0.6, once('punch')).some(e => e.type === 'hit')) best = gap; } return best - reachOf(id, 'jab', 'tony'); };
  it('los humanos y los de baja estatura avanzan con todo el cuerpo al pegar; los grandotes, no', () => {
    for (const c of CHARACTERS) { expect(slides(c.id)).toBe(!['red', 'cyborg', 'shark', 'mutante', 'spider', 'destroyer', 'frank'].includes(likeOf(c.id))); if (slides(c.id)) expect(far(c.id)).toBeGreaterThan(0.35); else expect(far(c.id)).toBeLessThan(0.2); }
  });
});

describe('Land of Fighters: la máquina', () => {
  const fight = (la: number, lb: number, seed: number) => {
    const rand = seeded(seed), n = CHARACTERS.length, a = seed % n, b = (a + 1 + (seed * 5) % (n - 1)) % n, m = newMatch([CHARACTERS[a].id, CHARACTERS[b].id]), ai = [newAi(la), newAi(lb)]; let t = 0;
    while (!isDone(m) && t < 400) { t += DT; stepMatch(m, ([0, 1] as Side[]).map(s => (m.phase === 'fight' ? think(ai[s], m.f[s], m.f[s ? 0 : 1], { mine: m.hp[s], his: m.hp[s ? 0 : 1], left: m.clock }, DT, rand) : none())) as [FighterInput, FighterInput], DT); takeEvents(m); }
    return { m, t };
  };
  it('las peleas entre máquinas terminan, con golpes de los dos lados', () => {
    for (let i = 1; i < 9; i++) { const { m, t } = fight(1, 1, i); expect(m.winner).not.toBeNull(); expect(t).toBeLessThan(400); expect(m.hits[0]).toBeGreaterThan(5); expect(m.hits[1]).toBeGreaterThan(5); for (const f of m.f) expect(Math.abs(f.x)).toBeLessThanOrEqual(ARENA); }
  });
  it('bloquea seguido', () => { const m = newMatch(['tony', 'duro']), ai = newAi(1), rand = seeded(4); let n = 0; for (let t = 0; t < 40; t += DT) { const go = m.phase === 'fight'; if (go) { m.f[0].x = m.f[1].x - 1; m.hp = [90, 90]; } stepMatch(m, [{ ...none(), punch: go && Math.floor(t * 3) % 3 === 0, kick: go && Math.floor(t * 3) % 3 === 1 }, go ? think(ai, m.f[1], m.f[0], { mine: 90, his: 90, left: 30 }, DT, rand) : none()], DT); n += takeEvents(m).filter(e => e.type === 'block').length; } expect(n).toBeGreaterThan(6); });
  it('una pelea pareja llega al segundo o al tercer round', () => { let n = 0; for (let i = 1; i < 41; i++) { const { m } = fight(1.15, 1.15, i); expect(m.round).toBeGreaterThan(1); if (m.round >= 3) n++; } expect(n).toBeGreaterThan(24); });
  it('permite ocupar ambas puntas de la arena y recorrerla en sentido inverso', () => {
    const m = ready(['tony', 'duro']);
    run(m, 6, () => [{ left: true }, { right: true }]);
    expect(m.f.map(f => f.x)).toEqual([-ARENA, ARENA]);
    run(m, 10, () => [{ right: true, jump: m.f[0].x > -1.5 && m.f[0].x < -0.8 }, { left: true }]);
    expect(m.f.map(f => f.x)).toEqual([ARENA, -ARENA]);
  });
  it('la difícil le gana casi siempre a la fácil', () => { let wins = 0; for (let i = 1; i < 13; i++) if (fight(2, 0, i).m.winner === 0) wins++; expect(wins).toBeGreaterThanOrEqual(10); });
});

describe('Land of Fighters: la sangre', () => {
  it('cada uno tiene la suya', () => {
    const of = (b: string) => CHARACTERS.filter(c => c.blood === b).map(c => c.id).sort();
    expect(of('yellow')).toEqual(['armor', 'cyborg', 'destroyer', 'f11', 'ranger', 'red', 'redman']); expect(of('green')).toEqual(['frank', 'mantis', 'orco', 'reptile', 'spider', 'xeno']); expect(of('black')).toEqual(['anubis', 'diabliator', 'dracula', 'imhotep', 'inferno']); expect(of('lava')).toEqual(['lava']); expect(of('violet')).toEqual(['mutante']); expect(of('red')).toContain('shark'); expect(of('red')).toHaveLength(20);
    for (const c of CHARACTERS) expect(BLOOD[c.blood]).toHaveLength(3);
  });
  it('el noqueado queda salpicado en todo el cuerpo, siempre igual', () => { for (const c of CHARACTERS) { const g = goreOf(c.id); expect(new Set(g.map(s => s.part)).size).toBe(10); expect(goreOf(c.id)).toEqual(g); } });
  it('sale para el lado al que retrocede el golpeado, cae y deja manchas', () => {
    for (const dir of [1, -1]) {
      const b = newBlood(), rand = seeded(5); splash(b, 0, 1.4, dir, 'red', 1, rand); expect(b.drops.length).toBeGreaterThan(120); expect(b.jets.length).toBeGreaterThan(4);
      const there = b.drops.filter(d => d.vx * dir > 0).length; expect(there / b.drops.length).toBeGreaterThan(0.85);
      for (let i = 0; i < 300; i++) stepBlood(b, 1 / 60, 4.6, rand); expect(b.drops).toHaveLength(0); expect(b.puffs).toHaveLength(0); expect(b.stains.length).toBeGreaterThan(120); expect(b.stains.reduce((s, o) => s + o.x, 0) * dir).toBeGreaterThan(0);
    }
  });
});

describe('Land of Fighters: el Mundial', () => {
  it('son 16 en el cuadro, están todas las personas y no se cruzan en octavos', () => {
    for (let s = 1; s < 25; s++) {
      const people = CHARACTERS.slice(s % 9, (s % 9) + MAX_CUP_PLAYERS).map(c => c.id), cup = newCup(people, seeded(s)), all = cup.rounds[0].flatMap(m => [m.a, m.b]);
      expect(new Set(all).size).toBe(16); expect(people.every(p => all.includes(p))).toBe(true); expect(cup.rounds[0].every(m => !(isHuman(cup, m.a) && isHuman(cup, m.b)))).toBe(true);
    }
  });
  it('ganando las cuatro peleas se sale campeón', () => {
    const rand = seeded(3); let cup = newCup(['shark'], rand), round = 0, done: string | null = null;
    for (let i = 0; i < CUP_ROUNDS.length; i++) { const m = nextHumanMatch(cup, round)!; expect(m.chars[0]).toBe('shark'); expect(m.humans).toEqual([true, false]); cup = setMatch(cup, round, m.index, { score: m.flipped ? [0, 60] : [60, 0], winner: m.flipped ? 1 : 0 }); const a = advanceCup(cup, round, rand); cup = a.cup; round = a.round; done = a.done; }
    expect(done).toBe('champion'); expect(cup.champion).toBe('shark'); expect(cupSlot(cup, 3, 0)?.won || cupSlot(cup, 3, 1)?.won).toBe(true);
  });
  it('si pierden todas las personas, se simula hasta el campeón', () => {
    const rand = seeded(9); let cup = newCup(['tony', 'champ'], rand);
    for (let i = 0; i < 2; i++) { const m = nextHumanMatch(cup, 0)!; cup = setMatch(cup, 0, m.index, { score: m.flipped ? [40, 0] : [0, 40], winner: m.flipped ? 0 : 1 }); if (i === 0) expect(advanceCup(cup, 0, rand).round).toBe(0); }
    const a = advanceCup(cup, 0, rand); expect(a.done).toBe('out'); expect(a.cup.champion).not.toBeNull(); expect(humansIn(a.cup, 3)).toHaveLength(0);
  });
});
