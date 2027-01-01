// Land of Fighters: los ataques especiales de los 19 personajes del 1/1/2027 que no son un proyectil: las maldiciones (fuego dorado,
// humo negro y lluvia de lava, que lastiman durante cinco segundos), los que pegan cuerpo a cuerpo y el que se convierte en su rival.
// Los proyectiles están con los demás, en landFightersPowers.ts. Medidas en metros y segundos.
import { ARENA, POWERS, characterOf, growOf, hurtFighter, isPower, type CharacterId, type Fighter, type Power } from './landFighters';
import { explode, lyingX, strikeBody } from './landFightersFinish';
import { LAST, type Match, type Side } from './landFightersMatch';
import type { Wound } from './landFightersPowers';

export type CurseKind = 'gold' | 'smoke' | 'lava';
// Lo que le queda encima al rival: cada CURSE_EVERY segundos lo lastima. Con la guardia alta en el momento justo, dura mucho menos.
export interface CurseState { kind: CurseKind; t: number; next: number; move: Power; volley: number }
export const CURSES: Partial<Record<Power, { kind: CurseKind; at: number }>> = { goldFire: { kind: 'gold', at: 0.56 }, blackSmoke: { kind: 'smoke', at: 0.62 }, lavaRain: { kind: 'lava', at: 0.62 } };
export const CURSE_T = 5, CURSE_EVERY = 0.5, CURSE_GUARD = 1.5;
export const newCurse = (f: Fighter, kind: CurseKind, t: number): CurseState => ({ kind, t, next: CURSE_EVERY, move: f.move as Power, volley: f.volley });
// Dark Fight: cuándo desaparece, cuándo aparece atrás del rival y cada golpe (piña, patada, piña, patada, piña, patada).
export const SHADOW = { gone: 0.42, back: 0.78, hits: [0.9, 1.12, 1.36, 1.58, 1.82, 2.08] };
// Evil Tiger: el salto y las ocho piñas. King Orco: los tres martillazos (salta solo para el primero).
export const TIGER = { leap: 0.3, land: 0.8, hits: Array.from({ length: 8 }, (_, i) => 0.88 + i * 0.13) }, SMASHES = [0.66, 1.2, 1.74];
// Minotauro: cae, el rival se va para arriba, vuela hasta él y lo espera con el gancho.
export const PULL = { leap: 0.3, v: 5.6, quake: 1.04, top: 1.5, hit: 1.95, height: 2.2 };
export const KICK = { from: 0.42, to: 1.05, speed: 10.5, y: 0.5 }; // Leonidas
export const MORPH_AT = 0.55; // Diabliator
// En cuál de sus golpes va el que corre atrás del rival mientras pega: para que le lleguen todos.
export const nextHit = (m: Power, t: number): number | null => (m === 'shadowCombo' ? SHADOW.hits : m === 'tigerRush' ? [TIGER.land, ...TIGER.hits] : m === 'tripleSmash' ? SMASHES : []).find(h => h > t) ?? null;

const tall = (f: Fighter) => (f.duck ? 1.15 : 1.75) * growOf(f.id), space = (a: Fighter, b: Fighter) => Math.max(1.05, (characterOf(a.id).body + characterOf(b.id).body) * 1.03);
// En quién se convierte: en el que tiene enfrente (si fuera otro igual a él, en Red Destroyer).
export const mimicOf = (foe: Pick<Fighter, 'id' | 'mask'>): CharacterId => { const id = foe.mask ?? foe.id; return id === 'diabliator' ? 'red' : id; };
export function transform(f: Fighter, into: CharacterId) { f.mask = f.id; f.id = into; f.move = POWERS[into]; f.moveT = 0; f.landed = false; f.beat = -1; }
export const unmask = (f: Fighter) => { if (!f.mask || isPower(f.move)) return false; f.id = f.mask; f.mask = null; return true; };

// Lo que hace el que está tirando su ataque (igual en la pelea y contra el rival quieto del entrenamiento). `was`: por dónde iba en el paso anterior.
export function performStrike(m: Match, side: Side, was: number, wound: Wound) {
  const f = m.f[side], other = (side ? 0 : 1) as Side, foe = m.f[other], mv = f.move as Power, now = f.moveT, at = (t: number) => was < t && now >= t, finale = m.finish?.stage === 'power' && m.winner === side, x = finale ? lyingX(foe) : foe.x, gap = (x - f.x) * f.face;
  const blow = (i: number, n: number, reach = 0.55) => {
    if (finale) { strikeBody(m, side, mv, x, 0.25, f.face); return; }
    if (gap > -0.35 && gap < characterOf(f.id).body + characterOf(foe.id).body + reach && foe.y < f.y + 1.7) wound(m, side, mv, foe.x - f.face * characterOf(foe.id).body * 0.4, foe.y + tall(foe) * [0.8, 0.5, 0.72, 0.6][i % 4], f.face, { volley: f.volley, last: i === n - 1 });
  };
  const c = CURSES[mv]; if (c && at(c.at) && !foe.hidden && (finale || foe.hurt !== 'ko')) {
    foe.curse = newCurse(f, c.kind, foe.guard && !finale ? CURSE_GUARD : CURSE_T); m.events.push({ type: 'curse', side: other, kind: c.kind, x, y: finale ? 0.3 : foe.y + 1.1 * growOf(foe.id) });
  }
  if (mv === 'shadowCombo') {
    if (at(SHADOW.gone)) { f.hidden = true; m.events.push({ type: 'poof', side, x: f.x, y: f.y + 1, look: 'dark' }); }
    if (at(SHADOW.back)) { // aparece justo atrás del rival, mirándole la espalda; si no hay lugar contra la jaula, lo corre para adelante
      const d = finale ? 1.05 : space(f, foe), to = finale ? (Math.sign(x) || 1) as 1 | -1 : foe.face; let px = x - to * d; if (Math.abs(px) > ARENA) { px = Math.sign(px) * ARENA; if (!finale) foe.x = px + to * d; }
      f.x = px; f.y = 0; f.vx = 0; f.face = to; f.hidden = false; m.events.push({ type: 'poof', side, x: px, y: 1, look: 'dark' });
    }
    SHADOW.hits.forEach((t, i) => { if (at(t)) { m.events.push({ type: 'swing', side, move: i % 2 ? 'kick' : 'jab' }); blow(i, 6); } });
  }
  if (mv === 'tigerRush') { if (at(TIGER.leap)) m.events.push({ type: 'swing', side, move: 'smash' }); TIGER.hits.forEach((t, i) => { if (at(t)) { m.events.push({ type: 'swing', side, move: 'jab' }); blow(i, 8); } }); }
  if (mv === 'tripleSmash') SMASHES.forEach((t, i) => { if (at(t - 0.08)) m.events.push({ type: 'swing', side, move: 'smash' }); if (at(t)) blow(i, 3, 0.65); });
  if (mv === 'missileKick') {
    if (at(KICK.from)) m.events.push({ type: 'swing', side, move: 'flipKick' });
    if (!finale && !f.landed && now >= KICK.from && now < KICK.to && gap > -0.2 && gap < characterOf(f.id).body + characterOf(foe.id).body + 0.5 && foe.y < f.y + 1.2 && foe.hurt !== 'ko') { f.landed = true; f.vx = -f.face * 1.8; f.vy = 2.2; wound(m, side, mv, foe.x - f.face * 0.2, foe.y + 1.15 * growOf(foe.id), f.face, { volley: f.volley, last: true }); }
  }
  if (mv === 'quakeLift') {
    if (at(PULL.quake)) {
      m.events.push({ type: 'quake', side, x: f.x }); const dir = (Math.sign(foe.x - f.x) || f.face) as 1 | -1;
      if (finale) { explode(m); return; }
      if (foe.y < 0.3 && foe.hurt !== 'ko' && !foe.hidden && m.phase === 'fight') {
        if (foe.guard && dir * foe.face < 0) wound(m, side, mv, foe.x, foe.y + 0.5, dir, { volley: f.volley, last: true }); // (con la guardia alta no lo levanta)
        else { f.landed = true; f.grab = foe.x; hurtFighter(foe, 'high', dir, 0, PULL.hit - PULL.quake + 0.3, 0.1); foe.taken--; foe.flung = true; }
      }
    }
    if (f.landed && f.grab !== null && now >= PULL.quake) {
      if (m.phase !== 'fight' || foe.hurt === 'ko' || !foe.hurt) f.grab = null;
      else if (now < PULL.hit) { // primero para arriba y después hacia el Minotauro, en un arco
        const ease = (u: number) => u * u * (3 - 2 * u), u = ease(Math.min(1, (now - PULL.quake) / (PULL.top - PULL.quake))), q = Math.max(0, Math.min(1, (now - PULL.top) / (PULL.hit - PULL.top))), to = f.x + f.face * space(f, foe);
        foe.x = Math.max(-ARENA, Math.min(ARENA, f.grab + (to - f.grab) * ease(q))); foe.y = Math.max(0.02, PULL.height * u - (PULL.height - 0.55) * q * q); foe.vx = foe.vy = 0; foe.phase = 'air';
      } else { f.grab = null; m.events.push({ type: 'swing', side, move: 'upper' }); wound(m, side, mv, foe.x - f.face * 0.2, foe.y + 1, f.face, { volley: f.volley, last: true }); }
    }
  }
  if (mv === 'mimic' && at(MORPH_AT)) { m.events.push({ type: 'poof', side, x: f.x, y: f.y + 1, look: 'red' }); transform(f, mimicOf(foe)); m.events.push({ type: 'swing', side, move: f.move! }); }
}
// Las maldiciones siguen aunque el que las tiró ya esté haciendo otra cosa.
export function stepCurses(m: Match, dt: number, wound: Wound) {
  for (const s of [0, 1] as const) {
    const f = m.f[s], c = f.curse; if (!c) continue; c.t -= dt; c.next -= dt;
    if (c.next <= 0) {
      c.next += CURSE_EVERY; const from = m.f[s ? 0 : 1];
      if (m.phase === 'fight' && !f.hidden && !(m.hp[s] <= LAST + 1e-6 && m.spent[s] === c.volley)) wound(m, s ? 0 : 1, c.move, f.x, f.y + tall(f) * 0.6, f.face, { volley: c.volley, soft: true });
      if (from.hurt === 'ko') c.t = Math.min(c.t, 0.5);
    }
    if (c.t <= 0) f.curse = null;
  }
}
