// Land of Fighters: el cuadro del Mundial (igual que el de Kombat Penales: octavos, cuartos, semis y final de cada lado, con
// la copa en el medio) y la lista de las personas que juegan.
import type { CSSProperties, ReactNode } from 'react';
import { characterOf } from './landFighters';
import { MAX_CUP_PLAYERS, cupSlot, isHuman, nextHumanMatch, playerNo, type FightersCup } from './landFightersCup';
import { FACES } from './landFightersPics';
import type { CharacterId } from './landFighters';

const COLS = ['OCTAVOS', 'CUARTOS', 'SEMIS', 'FINAL'] as const;
const Face = ({ id, size, flip = false }: { id: CharacterId; size: number; flip?: boolean }) => <img className={`kf-portrait lof-face${flip ? ' lof-flip' : ''}`} src={FACES[id]} alt="" draggable={false} style={{ width: size, height: size, ['--lof-c' as string]: characterOf(id).color }} />;
const Trophy = ({ size }: { size: number }) => <svg className="kv-trophy" width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true">
  <defs><linearGradient id="lof-gold" x1="0" x2="1"><stop offset="0" stopColor="#7c4a03" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".55" stopColor="#f59e0b" /><stop offset="1" stopColor="#78350f" /></linearGradient></defs>
  <polygon points="50,3 55,15 68,16 58,24 61,37 50,30 39,37 42,24 32,16 45,15" fill="url(#lof-gold)" stroke="#451a03" strokeWidth="1.2" />
  <path d="M22 38 H78 C78 62 66 74 56 78 V90 H44 V78 C34 74 22 62 22 38 Z" fill="url(#lof-gold)" stroke="#451a03" strokeWidth="1.5" />
  <path d="M22 44 C8 44 8 62 26 64 M78 44 C92 44 92 62 74 64" fill="none" stroke="url(#lof-gold)" strokeWidth="5" />
  <path d="M30 98 H70 L74 112 H26 Z" fill="url(#lof-gold)" stroke="#451a03" strokeWidth="1.5" /><rect x="38" y="88" width="24" height="11" rx="2" fill="#92400e" />
  <rect x="16" y="111" width="68" height="11" rx="2" fill="#1c1917" stroke="#a16207" strokeWidth="1.5" /><text x="50" y="119" textAnchor="middle" fontSize="6.4" fontWeight="900" fill="#fcd34d" fontFamily="system-ui">LAND OF FIGHTERS</text>
  <path d="M34 44 C34 58 40 66 46 70" fill="none" stroke="#fff8" strokeWidth="3" strokeLinecap="round" />
</svg>;

export function CupBoard({ cup, round, reveal, width: W, height: H }: { cup: FightersCup; round: number; reveal: number; width: number; height: number }) {
  const col = W / 10, S = Math.round(Math.max(26, Math.min(col * 0.78, (H / 8) * 0.8))), top = 22, ph = H - top;
  const pos = (c: number, k: number) => { const half = (16 >> c) / 2, left = k < half, j = left ? k : k - half; return { x: left ? (c + 0.5) * col : W - (c + 0.5) * col, y: top + ((j + 0.5) * ph) / half, left }; };
  const mine = nextHumanMatch(cup, round), champ = cup.champion, lines: ReactNode[] = [], slots: ReactNode[] = [];
  for (let c = 0; c < 4; c++) for (let k = 0; k < 16 >> c; k++) {
    const p = pos(c, k), sl = cupSlot(cup, c, k), sgn = p.left ? 1 : -1, xin = p.x + (sgn * S) / 2;
    const n = c < 3 ? pos(c + 1, Math.floor(k / 2)) : { x: W / 2, y: top + ph / 2 }, nS = c < 3 ? S : S * 1.3, xout = n.x - (sgn * nS) / 2, xm = (xin + xout) / 2;
    const you = !!sl && isHuman(cup, sl.char), fresh = c === reveal - 1 && sl?.won;
    lines.push(<path key={`l${c}-${k}`} className={fresh ? 'kv-line-new' : undefined} d={`M${xin} ${p.y} H${xm} V${n.y} H${xout}`} fill="none" stroke={sl?.won ? (you ? '#fbbf24' : '#e2e8f0') : sl?.lost ? '#33415588' : '#64748b88'} strokeWidth={sl?.won ? (you ? 4 : 3) : 2} strokeLinejoin="round" pathLength={1} />);
    const current = !!mine && c === round && !champ && Math.floor(k / 2) === mine.index;
    slots.push(<div key={`s${c}-${k}-${sl?.char ?? ''}`} data-testid={`lof-slot-${c}-${k}`} title={sl ? characterOf(sl.char).name : undefined}
      className={`kv-slot${sl ? '' : ' kv-slot--empty'}${you ? ' kv-slot--you' : ''}${sl?.lost ? ' kv-slot--out' : ''}${current ? ' kv-slot--now' : ''}${c === reveal && c > 0 ? ' kv-slot--new' : ''}`}
      style={{ left: p.x - S / 2, top: p.y - S / 2, width: S, height: S, ['--d' as string]: `${0.15 + (k % (8 >> c)) * 0.05}s` }}>
      {sl ? <Face id={sl.char} size={S - 6} flip={!p.left} /> : <span>?</span>}
      {c === 0 && sl && you && cup.humans.length > 1 && <i className="kv-seed kv-seed--you" style={{ [p.left ? 'right' : 'left']: S + 4 }}>J{playerNo(cup, sl.char)}</i>}
      {sl && sl.score !== null && <b className={`kv-score${sl.won ? ' kv-score--won' : ''}`} style={{ [p.left ? 'left' : 'right']: S + 3 }}>{sl.score > 0 ? `${sl.score}%` : 'K.O.'}</b>}
    </div>);
  }
  const cS = Math.round(S * 1.3), heads = (right: boolean) => COLS.map((t, c) => <span key={`${t}${right}`} className={`kv-col${c === round && !champ ? ' kv-col--now' : ''}`} style={{ left: right ? W - (c + 0.5) * col : (c + 0.5) * col, ['--w' as string]: `${col}px` }}>{t}</span>);
  return <div className="kv-bracket" data-testid="lof-bracket" style={{ width: W, height: H }}>
    {heads(false)}{heads(true)}
    <svg className="kv-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">{lines}</svg>
    {slots}
    <div className="kv-cup" style={{ left: W / 2, top: top + ph / 2 - cS / 2 - Math.min(ph * 0.42, col * 2.3) - 4 }}><Trophy size={Math.min(ph * 0.34, col * 1.85)} /></div>
    <div data-testid="lof-champion" className={`kv-slot kv-slot--champ${champ ? (isHuman(cup, champ) ? ' kv-slot--you' : '') : ' kv-slot--empty'}${reveal === 4 ? ' kv-slot--new' : ''}`} title={champ ? characterOf(champ).name : 'Campeón'}
      style={{ left: W / 2 - cS / 2, top: top + ph / 2 - cS / 2, width: cS, height: cS, ['--d' as string]: '0.4s' }}>{champ ? <Face id={champ} size={cS - 6} /> : <span>🏆</span>}</div>
    <small className="kv-note" style={{ top: top + ph / 2 + cS / 2 + 8 }}>{champ ? `CAMPEÓN: ${characterOf(champ).name}` : 'Cruces sorteados al azar'}</small>
  </div>;
}

export function CupPlayers({ players, style }: { players: CharacterId[]; style?: CSSProperties }) {
  return <div className="lof-pick lof-pick--2 kv-players lof-players" style={style} data-testid="lof-cup-players">
    <b>JUGADORES</b>
    {players.length ? <ol>{players.map((c, i) => <li key={c} style={{ ['--kf-c' as string]: characterOf(c).color }}><Face id={c} size={38} /><span><small>JUGADOR {i + 1}</small>{characterOf(c).name}</span></li>)}</ol>
      : <p>Elegí uno o más luchadores (hasta {MAX_CUP_PLAYERS}). Los demás los maneja la máquina.</p>}
    <small>{players.length > 1 ? 'No se cruzan en octavos' : 'Cruces sorteados al azar'}</small>
  </div>;
}
