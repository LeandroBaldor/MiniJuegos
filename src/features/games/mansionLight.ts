// Otros Mundos 1: La Mansión Embrujada — las fuentes de luz. La mansión está siempre a oscuras: solo se ve lo que alumbra la luz
// que llevás. Cada fuente dura un tiempo (configurable acá) y se va apagando de a poco cuando se agota.

export type LightType = 'fosforo' | 'vela_peq' | 'vela_grande' | 'lampara' | 'linterna';
export interface LightDef { name: string; dur: number; r: number; cone?: number; flicker: number; color: string }
// Duración en segundos y alcance en casilleros. Ajustables.
export const LIGHTS: Record<LightType, LightDef> = {
  fosforo: { name: 'Fósforo', dur: 10, r: 1.9, flicker: 0.14, color: '255,170,80' },
  vela_peq: { name: 'Vela pequeña', dur: 180, r: 3.4, flicker: 0.06, color: '255,160,70' },
  vela_grande: { name: 'Vela grande', dur: 360, r: 4.3, flicker: 0.05, color: '255,165,75' },
  lampara: { name: 'Lámpara de aceite', dur: 480, r: 4.8, flicker: 0.025, color: '255,190,110' },
  linterna: { name: 'Linterna', dur: 600, r: 7.5, cone: 0.48, flicker: 0.01, color: '230,235,255' },
};
export const LIGHT_ORDER: LightType[] = ['linterna', 'lampara', 'vela_grande', 'vela_peq', 'fosforo'];
export const REFILL = { aceite: 240, pilas: 300 };
export const DARK_R = 0.95; // sin luz: los ojos se acostumbran apenas
export const CANDELABRA_TIME = 120, CANDELABRA_R = 3.8;

// Lo que lleva encendido el jugador. left = segundos que le quedan a la fuente puesta.
export interface LightState { type: LightType | null; left: number; on: boolean; tank: { lampara: number; linterna: number }; gutter: number }
export const newLight = (): LightState => ({ type: null, left: 0, on: true, tank: { lampara: 0, linterna: 0 }, gutter: 0 });

// Cuántas de cada fuente quedan (las velas y fósforos se cuentan en el inventario; la lámpara y la linterna
// tienen su tanque).
export function available(inv: Record<string, number>, L: LightState): LightType[] {
  return LIGHT_ORDER.filter(t => (t === 'lampara' || t === 'linterna') ? (inv[t] ?? 0) > 0 && (L.tank[t] > 0 || (L.type === t && L.left > 0)) : (inv[t] ?? 0) > 0 || (L.type === t && L.left > 0));
}
// Prende una fuente: una vela o un fósforo nuevo se saca del inventario (la que ya estaba prendida sigue).
export function equip(inv: Record<string, number>, L: LightState, t: LightType) {
  if (L.type === t && L.left > 0) { L.on = true; return true; }
  // Guardar lo que quedaba de la lámpara o la linterna.
  if (L.type === 'lampara' || L.type === 'linterna') L.tank[L.type] = L.left;
  if (t === 'lampara' || t === 'linterna') {
    if (!inv[t] || L.tank[t] <= 0) return false;
    L.type = t; L.left = L.tank[t]; L.on = true; return true;
  }
  if (!inv[t]) return false;
  inv[t]--; if (!inv[t]) delete inv[t];
  L.type = t; L.left = LIGHTS[t].dur; L.on = true;
  return true;
}
export function radiusOf(L: LightState, time: number, reduce = false) {
  if (!L.type || !L.on || L.left <= 0 || L.gutter > 0) return DARK_R;
  const d = LIGHTS[L.type], frac = L.left / d.dur;
  const dim = frac < 0.22 ? 0.5 + 0.5 * (frac / 0.22) : 1; // se va apagando
  const fl = reduce ? 0 : d.flicker * (frac < 0.22 ? 2.2 : 1);
  return d.r * dim * (1 + Math.sin(time * 11.3) * fl * 0.5 + Math.sin(time * 6.7 + 1) * fl * 0.5);
}
export const lightFrac = (L: LightState) => L.type ? Math.max(0, L.left / LIGHTS[L.type].dur) : 0;
export const isLit = (L: LightState) => !!L.type && L.on && L.left > 0 && L.gutter <= 0;
