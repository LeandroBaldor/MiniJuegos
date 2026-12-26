// Land of Fighters: pasa las mallas de un personaje de un lado a otro como números sueltos (ver landFightersWorker.ts).
import { BufferAttribute, BufferGeometry } from 'three';
import { bodyGeometry } from './landFightersBody';
import type { CharacterId } from './landFighters';
import type { BoneName } from './landFightersRig';
import { robotModel } from './landFightersRobots';

export interface Request { key: string; id: CharacterId; detail: number }
type Numbers = Float32Array | Uint16Array | Uint32Array;
export interface Packed { bone: BoneName | null; data: Record<string, { array: Numbers; size: number }>; index: Numbers | null } // (bone null: la malla entera del Modelo)
const pack = (bone: BoneName | null, g: BufferGeometry): Packed => ({ bone, data: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { array: a.array as Numbers, size: a.itemSize }])), index: (g.index?.array as Numbers | undefined) ?? null });
export function packCharacter(id: CharacterId, detail: number): Packed[] { return id === 'modelo' ? [pack(null, bodyGeometry(detail))] : [...robotModel(id)].map(([bone, g]) => pack(bone, g)); }
export function unpack(p: Packed): BufferGeometry {
  const g = new BufferGeometry(); for (const [k, { array, size }] of Object.entries(p.data)) g.setAttribute(k, new BufferAttribute(array, size)); if (p.index) g.setIndex(new BufferAttribute(p.index, 1)); return g;
}
