// Land of Fighters: la sección TEST, solo para probar los movimientos (la pidió el usuario y después se borra).
// Para sacarla: borrar este archivo, la pantalla 'test' de LandFightersGame.tsx, lo de `test` en LandFightersFight.tsx y
// `.lof-test` en landFighters.css.
import { useMemo, useState } from 'react';
import { Fight, type FightSetup, type TestApi } from './LandFightersFight';
import { CHARACTERS, STAGES, type CharacterId, type StageId } from './landFighters';

export function LandFightersTest({ first, onExit }: { first: CharacterId; onExit: () => void }) {
  const [me, setMe] = useState<CharacterId>(first), [rival, setRival] = useState<CharacterId>(first === 'tony' ? 'karate' : 'tony'), [stage, setStage] = useState<StageId>('octagono');
  const [bones, setBones] = useState(false), [slow, setSlow] = useState(false), [guard, setGuard] = useState(false), [music, setMusic] = useState(true), [crowd, setCrowd] = useState(true);
  const setup = useMemo<FightSetup>(() => ({ n: 0, ids: [me, rival], two: false, level: 0, stage, title: 'TEST', labels: ['VOS', 'RIVAL QUIETO'] }), [me, rival, stage]);
  const after = (id: CharacterId) => CHARACTERS[(CHARACTERS.findIndex(c => c.id === id) + 1) % CHARACTERS.length].id;
  const list = (label: string, testid: string, value: CharacterId, on: (id: CharacterId) => void, skip?: CharacterId) => <label>{label}
    <select value={value} data-testid={testid} onChange={e => { on(e.target.value as CharacterId); e.currentTarget.blur(); }}>{CHARACTERS.map(c => <option key={c.id} value={c.id} disabled={c.id === skip}>{c.name}</option>)}</select></label>;
  const button = (text: string, on: () => void, pressed?: boolean) => <button type="button" aria-pressed={pressed} onClick={e => { e.currentTarget.blur(); on(); }}>{text}</button>;
  const panel = (api: TestApi) => <div className="lof-test" role="group" aria-label="Test de movimientos" data-testid="lof-test">
    {list('Jugador', 'lof-test-me', me, id => { setMe(id); if (id === rival) setRival(after(id)); })}
    {list('Rival', 'lof-test-rival', rival, setRival, me)}
    {button('Esqueleto', () => setBones(b => !b), bones)}
    {button('Cámara lenta', () => setSlow(b => !b), slow)}
    {button('Rival bloquea', () => setGuard(b => !b), guard)}
    {button('Música', () => setMusic(b => !b), music)}
    {button('Público', () => setCrowd(b => !b), crowd)}
    {button('Noquearme', () => api.ko(0))}
    {button('Noquear al rival', () => api.ko(1))}
    {button('Levantar', api.up)}
    {button(`Fondo: ${STAGES.find(s => s.id === stage)!.name}`, () => setStage(s => (s === 'octagono' ? 'hangar' : 'octagono')))}
  </div>;
  return <Fight key={`${me}-${rival}-${stage}`} setup={setup} onEnd={() => {}} onExit={onExit} test={{ bones, slow, guard, music, crowd, panel }} />;
}
