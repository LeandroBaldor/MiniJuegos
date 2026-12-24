import { describe, expect, it } from 'vitest';
import { dirsOf, hatDirs, nearest, padKey, readPad, stick, withNames, type RawPad } from './joystick';
import { JOY, aimStep } from './joystickProfiles';

const pad = (o: Partial<RawPad> & { on?: number[] } = {}): RawPad => ({
  id: 'Xbox', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], ...o,
  buttons: Array.from({ length: o.buttons?.length ?? 17 }, (_, i) => ({ pressed: !!o.on?.includes(i), value: o.on?.includes(i) ? 1 : 0 })),
});

describe('joystick', () => {
  it('lee los botones y la cruz de un control conocido', () => {
    const s = readPad(pad({ on: [0, 14, 9] }));
    expect(s.btn.a && s.btn.start).toBe(true);
    expect(dirsOf(s)).toEqual({ left: true, right: false, up: false, down: false });
  });
  it('la palanca tiene zona muerta y no salta si se inclina apenas hacia arriba', () => {
    expect(stick(0.1, 0.1)).toEqual([0, 0]);
    expect(dirsOf(readPad(pad({ axes: [0.8, -0.35, 0, 0] })))).toEqual({ left: false, right: true, up: false, down: false });
  });
  it('entiende la cruz de los controles genéricos (un eje de 8 posiciones) y no se confunde cuando está suelta', () => {
    expect(hatDirs(-1)).toEqual(['up']); expect(hatDirs(-0.42857)).toEqual(['right']); expect(hatDirs(1)).toEqual(['up', 'left']);
    expect(hatDirs(1.28571)).toEqual([]); expect(hatDirs(0)).toEqual([]);
    const s = readPad(pad({ id: 'USB Gamepad', mapping: '', axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.14286] }));
    expect(s.btn.down).toBe(true);
  });
  it('un eje clavado desde que se conectó no cuenta hasta que se mueve', () => {
    const rest: (number | null)[] = [-1, 0, 0, 0];
    expect(readPad(pad({ axes: [-1, 0, 0, 0] }), undefined, rest).lx).toBe(0);
    expect(readPad(pad({ axes: [0.9, 0, 0, 0] }), undefined, rest).lx).toBeGreaterThan(0.5);
  });
  it('respeta los botones configurados a mano', () => {
    const s = readPad(pad({ mapping: '', on: [2] }), { a: 2, x: 0 });
    expect(s.btn.a).toBe(true); expect(s.btn.x).toBe(false);
  });
  it('usa el nombre de los botones de cada marca', () => {
    expect(withNames('{a} {x}', 'Xbox 360')).toBe('A X');
    expect(withNames('{a} {x}', 'DualSense Wireless Controller')).toBe('✕ □');
    expect(withNames('{a} {x}', 'Pro Controller (Vendor: 057e)')).toBe('B Y');
  });
  it('en los menús va al botón más cercano para ese lado', () => {
    const r = (x: number, y: number) => ({ r: { left: x, top: y, right: x + 10, bottom: y + 10, width: 10, height: 10 } as DOMRect });
    expect(nearest(r(0, 0).r, [r(100, 0), r(20, 30), r(0, 40)], 'right')).toBe(0);
    expect(nearest(r(0, 0).r, [r(100, 0), r(20, 30), r(0, 40)], 'down')).toBe(2);
    expect(nearest(r(0, 0).r, [r(100, 0)], 'left')).toBe(-1);
  });
  it('entre dos, cada control es un jugador', () => {
    expect(padKey('Pad2:kick')).toEqual([1, 'kick']); expect(padKey('ArrowUp')).toBeNull();
  });
  it('todas las ayudas nombran botones que existen y apuntar despacio es posible', () => {
    for (const p of Object.values(JOY)) expect(withNames(p.hint, 'Xbox')).not.toMatch(/[{}]/);
    expect(aimStep({ lx: 0, ly: 0, rx: 0, ry: 0 })).toEqual([0, 0]);
    expect(aimStep({ lx: 0.2, ly: 0, rx: 1, ry: 0 })).toEqual([1, 0]);
  });
});
