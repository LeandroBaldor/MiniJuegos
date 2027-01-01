import { describe, expect, it, vi } from 'vitest';
import { MOVES, POWERS, characterOf, likeOf, noFighterInput, type CharacterId, type FighterInput } from './landFighters';
import { newMatch, stepMatch, takeEvents, type Match, type MatchEvent } from './landFightersMatch';

vi.setConfig({ testTimeout: 60000 }); // (simulan peleas enteras; en GitHub tardan más)

const DT = 1 / 120;
type Keys = Partial<FighterInput>;
function ready(a: CharacterId, b: CharacterId, gap: number): Match {
  const m = newMatch([a, b]); for (let i = 0; i < 2000 && m.phase !== 'fight'; i++) { stepMatch(m, [noFighterInput(), noFighterInput()], DT); takeEvents(m); }
  m.f[0].x = -gap / 2; m.f[1].x = gap / 2; return m;
}
function run(m: Match, seconds: number, mine: (t: number) => Keys, his: Keys = {}, each: () => void = () => {}): MatchEvent[] {
  const ev: MatchEvent[] = []; for (let t = 0; t < seconds; t += DT) { stepMatch(m, [{ ...noFighterInput(), ...mine(t) }, { ...noFighterInput(), ...his }], DT); ev.push(...takeEvents(m)); each(); } return ev;
}
const power = (t: number) => ({ power: t < 0.05 }), hits = (ev: MatchEvent[], move: string) => ev.filter(e => e.type === 'hit' && e.move === move && e.side === 1);

describe('Land of Fighters: los ataques de los 19 nuevos', () => {
  it('el fuego dorado, el humo negro y la lluvia de lava duran cinco segundos; con la guardia alta, mucho menos', () => {
    for (const id of ['anubis', 'imhotep', 'lava'] as const) {
      const on = (guard: boolean) => { const m = ready(id, 'thor', 3); let s = 0; run(m, 7.5, power, { block: guard }, () => { if (m.f[1].curse) s += DT; }); expect(m.f[1].curse).toBeNull(); return { s, lost: 100 - m.hp[1] }; };
      const open = on(false), shut = on(true); expect(open.s, id).toBeGreaterThan(4.8); expect(open.s).toBeLessThan(5.2); expect(shut.s).toBeLessThan(2); expect(shut.lost).toBeLessThan(open.lost * 0.5);
    }
  });
  it('Dark Fight desaparece, aparece atrás del rival y mete los seis golpes', () => {
    const m = ready('darkfight', 'tony', 3.5); let gone = false; const ev = run(m, MOVES.shadowCombo.time, power, {}, () => { gone ||= m.f[0].hidden; });
    expect(gone).toBe(true); expect(m.f[0].hidden).toBe(false); expect(m.f[0].x).toBeGreaterThan(m.f[1].x); expect(hits(ev, 'shadowCombo')).toHaveLength(6);
  });
  it('Diabliator se convierte en su rival, tira el ataque de él y vuelve a ser Diabliator', () => {
    for (const foe of ['tony', 'red', 'thor', 'armor', 'darkfight'] as const) {
      const m = ready('diabliator', foe, 3.2); let was: string = ''; const ev = run(m, 6.5, power, {}, () => { if (m.f[0].mask) was = m.f[0].id; });
      expect(was, foe).toBe(foe); expect(m.f[0].id).toBe('diabliator'); expect(m.f[0].mask).toBeNull(); expect(hits(ev, POWERS[foe]).length, foe).toBeGreaterThan(0);
    }
  });
  it('Evil Tiger pega ocho piñas y King Orco tres martillazos', () => {
    for (const [id, n] of [['tiger', 8], ['orco', 3]] as const) for (const foe of ['tony', 'destroyer'] as const) { const m = ready(id, foe, 3.5); expect(hits(run(m, 3, power), POWERS[id]), `${id} ${foe}`).toHaveLength(n); }
  });
  it('el Minotauro levanta al rival y le pega cuando baja hacia él', () => {
    const m = ready('minotauro', 'tony', 3.5); let top = 0; const ev = run(m, 3, power, {}, () => { if (m.f[0].grab !== null) top = Math.max(top, m.f[1].y); });
    expect(top).toBeGreaterThan(1.5); expect(hits(ev, 'quakeLift')).toHaveLength(1); expect(m.f[0].grab).toBeNull();
  });
  it('Leonidas vuela con la patada y deja al rival lejos', () => { const m = ready('leonidas', 'tony', 3.5), x = m.f[1].x; expect(hits(run(m, 1.6, power), 'missileKick')).toHaveLength(1); expect(m.f[1].x).toBeGreaterThan(x + 0.8); });
  it('tienen la fuerza y la velocidad del que pidió el usuario', () => { for (const [id, like] of [['anubis', 'thor'], ['cazador', 'duro'], ['armor', 'cyborg'], ['darkfight', 'ninja'], ['diabliator', 'destroyer'], ['tiger', 'shark'], ['imhotep', 'mantis'], ['orco', 'mutante'], ['helsing', 'ninja'], ['xeno', 'cyborg']] as const) { expect(likeOf(id)).toBe(like); expect([characterOf(id).power, characterOf(id).speed]).toEqual([characterOf(like).power, characterOf(like).speed]); } });
});
