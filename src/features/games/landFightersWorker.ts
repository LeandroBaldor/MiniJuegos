// Land of Fighters: arma los cuerpos en 3D aparte, para que la página no se trabe mientras tanto.
import { packCharacter, type Request } from './landFightersPack';

self.onmessage = (e: MessageEvent<Request>) => {
  const packed = packCharacter(e.data.id, e.data.detail), buffers = packed.flatMap(p => [...Object.values(p.data).map(a => a.array.buffer), ...(p.index ? [p.index.buffer] : [])]);
  (self as unknown as Worker).postMessage({ key: e.data.key, packed }, buffers as ArrayBuffer[]);
};
