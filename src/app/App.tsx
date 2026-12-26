import { Vampyium2 } from '../features/games/Vampyium2Game';
import { FartFactory } from '../features/games/FartFactoryGame';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { JoystickHub } from '../features/games/JoystickHub';
import { ClockHub } from '../features/clock/ClockHub';
import { ClockPage } from '../features/clock/ClockPage';
import { Layout } from './Layout';
import { Games } from '../features/games/Games';
import { BlockRunner } from '../features/games/BlockRunnerGame';
import { Trepaluna } from '../features/games/TrepalunaGame';
import { LavaFloor } from '../features/games/LavaFloor';
import { SharkCity } from '../features/games/SharkCity';
import { PaperBall } from '../features/games/PaperBallGame';
import { Invasion } from '../features/games/InvasionGame';
import { GravitySwap } from '../features/games/GravitySwapGame';
import { KombatVoley } from '../features/games/KombatVoleyGame';
import { KombatPenalties } from '../features/games/KombatPenaltiesGame';
import { KombatBasket } from '../features/games/KombatBasketGame';
import { KombatFutbol } from '../features/games/KombatFutbolGame';
import { Vampyrium } from '../features/games/VampyriumGame';
import { LandOfWarriors } from '../features/games/LandGame';
import { LandOfMachines } from '../features/games/LandMachinesGame';
import { TiroAlBlanco } from '../features/games/TiroAlBlancoGame';
import { Tiro2050Game } from '../features/games/Tiro2050Game';
import { LandOfFighters } from '../features/games/LandFightersGame';
import { Mansion } from '../features/games/MansionGame';

// Solo la sección de Juegos: sin cuenta, sin sincronización. Los récords quedan guardados en el navegador.
export default function App() {
  return <HashRouter><JoystickHub /><ClockHub /><Routes><Route element={<Layout />}>
    <Route index element={<Games />} />
    <Route path="reloj" element={<ClockPage />} />
    <Route path="juegos" element={<Games />} />
    <Route path="juegos/fabrica" element={<FartFactory />} /><Route path="juegos/bloques" element={<BlockRunner />} />
    <Route path="juegos/trepaluna" element={<Trepaluna />} />
    <Route path="juegos/lava" element={<LavaFloor />} />
    <Route path="juegos/tiburon" element={<SharkCity />} />
    <Route path="juegos/cesto" element={<PaperBall />} />
    <Route path="juegos/invasion" element={<Invasion />} />
    <Route path="juegos/gravedad" element={<GravitySwap />} />
    <Route path="juegos/voley" element={<KombatVoley />} />
    <Route path="juegos/penales" element={<KombatPenalties />} />
    <Route path="juegos/basket" element={<KombatBasket />} />
    <Route path="juegos/futbol" element={<KombatFutbol />} />
    <Route path="juegos/vampyrium" element={<Vampyrium />} /><Route path="juegos/vampyium2" element={<Vampyium2/>}/>
    <Route path="juegos/land" element={<LandOfWarriors />} />
    <Route path="juegos/maquinas" element={<LandOfMachines />} />
    <Route path="juegos/fighters" element={<LandOfFighters />} />
    <Route path="juegos/mansion" element={<Mansion />} />
    <Route path="juegos/tiro" element={<TiroAlBlanco />} />
    <Route path="juegos/tiro-al-blanco-2050" element={<Tiro2050Game />} />
  </Route></Routes></HashRouter>;
}
