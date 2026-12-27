// Qué hace cada botón del joystick en cada juego (mientras se juega). Son las mismas teclas del teclado.
import type { Dir, Profile } from './joystick';

type Keys = Profile['keys'];
const letter = (k: string) => [k, `Key${k.toUpperCase()}`] as const;
const SPACE = [' ', 'Space'] as const, ESC = ['Escape', 'Escape'] as const, SHIFT = ['Shift', 'ShiftLeft'] as const;
const arrow = (d: Dir) => { const k = `Arrow${d[0].toUpperCase()}${d.slice(1)}`; return [k, k] as const; };
const LEFT = arrow('left'), RIGHT = arrow('right'), UP = arrow('up'), DOWN = arrow('down');
const MOVE: Keys = { left: LEFT, right: RIGHT, up: UP, down: DOWN };
const side = (what: string) => [what, what] as const; // (en los juegos de a dos: ver `padKey`)

export const JOY = {
  bloques: { hint: 'Palanca o cruz: moverse · {a}: saltar', keys: { ...MOVE, a: SPACE, x: SPACE } },
  trepar: { hint: 'Palanca o cruz: moverse y trepar · {a}: saltar', keys: { ...MOVE, a: SPACE, x: SPACE } },
  gravedad: { hint: 'Palanca o cruz: moverse · {a}: impulso · {y}: volver a la última bandera', keys: { ...MOVE, a: SPACE, y: letter('r') } },
  fabrica: { hint: 'Palanca o cruz: elegir camino · {a}: impulso', keys: { left: LEFT, right: RIGHT, up: UP, a: SPACE, x: SPACE } },
  vampViejo: { hint: '{a}: saltar · {x}: atacar (mantenerlo: cambiar de arma)', keys: { ...MOVE, a: UP, x: SPACE } },
  vamp: { hint: '{a}: saltar · {x}: atacar (mantenerlo: cambiar de arma) · {y}: tirar la espada · {b}: giro · {rb}: estocada', keys: { ...MOVE, a: UP, x: SPACE, y: letter('x'), b: letter('c'), rb: letter('v') } },
  vampMenu: { hint: 'Palanca o cruz: elegir el arma · {a}: usarla · {b}: cerrar', keys: { ...MOVE, a: SPACE, x: SPACE, b: ESC } },
  mansion: { hint: '{a}: usar y hablar · {x}: crucifijo · {b} o {rt}: correr · {y}: luz · {lt}: cambiar de luz · {lb}: agua bendita · {rb}: té · {select}: mapa', keys: { ...MOVE, a: letter('e'), x: SPACE, b: SHIFT, rt: SHIFT, y: letter('f'), lt: letter('l'), lb: letter('q'), rb: letter('t'), select: letter('m') } },
  mansionTexto: { hint: 'Palanca o cruz: elegir · {a}: aceptar', keys: { up: UP, down: DOWN, a: letter('e') } },
  mansionNota: { hint: '{a} o {b}: cerrar', keys: { a: letter('e'), b: ESC } },
  voley: { hint: 'Palanca o cruz: moverse · {a}: saltar · {x}: golpear · {b}: levantar', split: true, keys: { left: side('left'), right: side('right'), up: side('up'), down: side('down'), a: side('up'), x: side('hit'), rb: side('hit'), b: side('set'), y: side('set') } },
  futbol: { hint: 'Palanca o cruz: correr · {a}: saltar · {x} o {b}: patear', split: true, keys: { left: side('left'), right: side('right'), up: side('up'), a: side('up'), x: side('kick'), b: side('kick'), rb: side('kick') } },
  penales: { hint: 'Arriba: {lb} izquierda · {y} medio · {rb} derecha — Abajo: {lt} izquierda · {a} medio · {rt} derecha', keys: { ...MOVE, x: LEFT, a: DOWN, b: RIGHT, y: UP, lb: letter('q'), rb: letter('e'), lt: letter('a'), rt: letter('d') } },
  penalesMano: { hint: 'Piedra, papel o tijera: {x} piedra · {a} papel · {b} tijera', keys: { left: LEFT, down: DOWN, right: RIGHT, x: LEFT, a: DOWN, b: RIGHT } },
  basket: { hint: '← →: elegir el lugar · ↑ doble · ↓ triple · {a}: lanzar', keys: { ...MOVE, a: SPACE, x: SPACE, lb: letter('q'), rb: letter('e') } },
  cesto: { hint: 'Palanca: estirar la gomera · {a}: soltar · {b}: aflojar', keys: {} },
  invasion: { hint: 'Palancas: mover la mira · {rt} o {a}: disparar · {rb} / {lb}: zoom · {lt}: aguantar la respiración · {x}: recargar · {y}: arsenal', keys: { left: LEFT, right: RIGHT, up: UP, down: DOWN, x: letter('r'), y: SPACE, lt: SHIFT } },
  tiro: { hint: 'Palancas: mover la mira · {rt} o {a}: disparar · {lt}: apuntar fino · {x}: recargar · {y}: cambiar de arma', keys: { x: letter('r'), y: letter('q') } },
  tiro2050: { hint: 'Palancas: mover la mira · {rt} o {a}: disparar · {lt}: apuntar fino · {rb} / {lb}: zoom · {y}: cambiar de arma', keys: { y: SPACE } },
  maquinas: { hint: '← →: moverse · ↑ ↓: apuntar · {a}: saltar · {x} o {rt}: disparar · {lb} / {rb}: arma · {y}: otra máquina · palanca derecha: ángulo y fuerza', keys: { left: LEFT, right: RIGHT, up: letter('w'), down: letter('s'), a: UP, x: SPACE, rt: SPACE, lb: letter('q'), rb: letter('e') } },
  fighters: { hint: 'Palanca o cruz: caminar y agacharse · {a}: saltar · {x}: piña · {b}: patada · {y} o {rb}: bloquear · {rt}: ataque especial', keys: { left: LEFT, right: RIGHT, up: UP, down: DOWN, a: UP, x: letter('z'), b: letter('x'), y: SPACE, rb: SPACE, lb: SPACE, rt: letter('c'), lt: letter('c') } },
  fighters2: { hint: 'Palanca o cruz: caminar y agacharse · {a}: saltar · {x}: piña · {b}: patada · {y} o {rb}: bloquear · {rt}: ataque especial', split: true, keys: { left: side('left'), right: side('right'), up: side('jump'), down: side('down'), a: side('jump'), x: side('punch'), b: side('kick'), y: side('block'), rb: side('block'), lb: side('block'), rt: side('power'), lt: side('power') } },
  land: { hint: 'Palanca izquierda: la flecha · {a}: elegir · {x}: dar la orden · {lb} + {a}: recuadro · {b}: cancelar · palanca derecha: el mapa · {rt} / {lt}: zoom', cursor: true, keys: { left: LEFT, right: RIGHT, up: UP, down: DOWN, rleft: LEFT, rright: RIGHT, rup: UP, rdown: DOWN, b: ESC } },
} satisfies Record<string, Profile>;

// Para apuntar: cuánto se mueve la mira en este cuadro (de −1 a 1 por lado). Inclinando poco va despacio; manda la
// palanca que más se mueve, así sirve con cualquiera de las dos.
export function aimStep(f: { lx: number; ly: number; rx: number; ry: number }): [number, number] {
  const l = Math.hypot(f.lx, f.ly), r = Math.hypot(f.rx, f.ry), v = Math.max(l, r); if (!v) return [0, 0];
  const [x, y] = r >= l ? [f.rx, f.ry] : [f.lx, f.ly], k = 0.25 + 0.75 * v;
  return [x * k, y * k];
}
