import { describe, expect, it } from 'vitest';
import { type ClockState, EMPTY, LATE, advance, formatTimer, formatWatch, hourParts, nextAt } from './clockStore';

const at = (d: number, h: number, m: number, s = 0) => new Date(2026, 11, d, h, m, s).getTime(); // 25/12/2026 = viernes
const withAlarm = (days: number[], next: number): ClockState => ({ ...EMPTY, alarms: [{ id: 'a', time: '07:30', days, on: true, next }] });

describe('reloj', () => {
  it('calcula la próxima vez de una alarma', () => {
    expect(nextAt('07:30', [], at(25, 7, 0))).toBe(at(25, 7, 30));
    expect(nextAt('07:30', [], at(25, 7, 30))).toBe(at(26, 7, 30));
    expect(nextAt('07:30', [1], at(25, 8, 0))).toBe(at(28, 7, 30));
    expect(nextAt('07:30', [5], at(25, 8, 0))).toBe(new Date(2027, 0, 1, 7, 30).getTime());
  });
  it('la alarma de una vez suena y se apaga; la que se repite queda para la próxima', () => {
    const s = withAlarm([], at(25, 7, 30));
    expect(advance(s, at(25, 7, 29, 59))).toBe(s);
    expect(advance(s, at(25, 7, 30))).toMatchObject({ ring: { kind: 'alarma', label: '07:30' }, alarms: [{ on: false, next: null }] });
    expect(advance(withAlarm([5, 6], at(25, 7, 30)), at(25, 7, 30))).toMatchObject({ ring: { kind: 'alarma' }, alarms: [{ on: true, next: at(26, 7, 30) }] });
  });
  it('si pasó hace más de 10 minutos no suena, y sonando se corta a los 10 minutos', () => {
    expect(advance(withAlarm([], at(25, 7, 30)), at(25, 7, 30) + LATE).ring).toBeNull();
    const ringing = advance(withAlarm([], at(25, 7, 30)), at(25, 7, 30));
    expect(advance(ringing, at(25, 7, 30) + LATE).ring).toBeNull();
  });
  it('el temporizador suena al terminar y vuelve al tiempo elegido', () => {
    const s: ClockState = { ...EMPTY, timer: { total: 60_000, left: 60_000, endAt: 1_000_000 } };
    expect(advance(s, 1_000_000)).toMatchObject({ ring: { kind: 'temporizador', label: '00:01:00' }, timer: { endAt: null, left: 60_000 } });
  });
  it('muestra los tiempos', () => {
    expect(formatTimer(3_661_001)).toBe('01:01:02');
    expect(formatWatch(61_239)).toEqual({ main: '01:01', cents: '23' });
    expect(formatWatch(3_600_000)).toEqual({ main: '01:00:00', cents: '00' });
    expect(hourParts(0, 5, true)).toEqual({ hm: '12:05', suffix: 'AM' });
    expect(hourParts(20, 6, false)).toEqual({ hm: '20:06', suffix: '24H' });
  });
});
