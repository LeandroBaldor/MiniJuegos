// Land of Machines: los sonidos. Usa las grabaciones que ya tiene el sitio (explosiones, fuego, electricidad,
// láser, propulsor, música de los Kombat) y sintetiza lo que falta (lanzamiento de misiles, derrumbes, golpes de
// metal, rebotes). Se dispara con los eventos de la partida.
import {
  playBazookaBoom, playKfButton, playKfElectric, playKfEnergy, playKfFire, playKfHit, playKfLaser, playKfThunder, playKfVsVoice,
  playPenExplosion, preloadGravitySounds, preloadInvasionSounds, preloadKombatSounds, preloadKombatUi, preloadPenaltySounds,
  setKfMusic, setThrustSound, unlockSounds,
} from './sounds';
import type { GameEvent } from './landMachinesSim';
import tankUrl from './assets/land-machines/sfx/tanque.mp3';
import fallUrl from './assets/land-machines/sfx/caida.mp3';
import machine1Url from './assets/land-machines/sfx/maquina-1.mp3';
import machine2Url from './assets/land-machines/sfx/maquina-2.mp3';
import machine3Url from './assets/land-machines/sfx/maquina-3.mp3';
import missileUrl from './assets/land-machines/sfx/misiles.mp3';
import { VOICE_KEYS, VOICE_PRIORITY, type VoiceKey } from './landMachinesVoice';

// las voces de la partida (corrección 18): assets/land-machines/voz/<clave>.mp3
const VOICE_URLS = import.meta.glob('./assets/land-machines/voz/*.mp3', { eager: true, import: 'default' }) as Record<string, string>;
const voiceUrl = (k: VoiceKey) => VOICE_URLS[`./assets/land-machines/voz/${k}.mp3`];

let ac: AudioContext | null = null, master: GainNode | null = null, noiseBuf: AudioBuffer | null = null;
export let lomVolume = 1;
export function setLomVolume(v: number) { lomVolume = v; if (master) master.gain.value = 0.9 * v; }
function ctx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ac = new C(); master = ac.createGain(); master.gain.value = 0.9 * lomVolume; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac.state === 'running' ? ac : null;
}
export function unlockLom() { unlockSounds(); ctx(); loadFiles(); }
function noise(type: BiquadFilterType, f0: number, f1: number, len: number, vol: number, delay = 0, q = 1) {
  const c = ctx(); if (!c || !noiseBuf || !master) return;
  const t = c.currentTime + delay, src = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf; src.loop = true; fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(fl).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + len + 0.05);
}
function tone(type: OscillatorType, f0: number, f1: number, len: number, vol: number, delay = 0) {
  const c = ctx(); if (!c || !master) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05);
}
// Grabaciones propias (corrección 15): el motor de los tanques, el ruido de las máquinas al moverse (3 recortes de la
// grabación, uno según la máquina) y el golpe de una máquina al caer al piso.
const FILES: Record<string, string> = { tank: tankUrl, fall: fallUrl, m0: machine1Url, m1: machine2Url, m2: machine3Url, flight: missileUrl };
for (const k of VOICE_KEYS) { const u = voiceUrl(k); if (u) FILES['v:' + k] = u; }
const bufs = new Map<string, AudioBuffer>(), loading = new Set<string>();
function rawCtx(): AudioContext | null { ctx(); return ac; }
function loadFiles() {
  const c = rawCtx(); if (!c || typeof fetch === 'undefined') return;
  for (const [k, url] of Object.entries(FILES)) {
    if (bufs.has(k) || loading.has(k)) continue;
    loading.add(k);
    void fetch(url).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(buf => { bufs.set(k, buf); }).catch(() => { loading.delete(k); });
  }
}
function playBuf(key: string, vol: number, rate = 1) {
  const c = ctx(), b = bufs.get(key); if (!c || !b || !master) { loadFiles(); return; }
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
  src.connect(g).connect(master); src.start();
}
// sonidos en loop que siguen mientras dura algo (el motor del tanque, el ruido de la máquina que camina)
const loops = new Map<string, { src: AudioBufferSourceNode; g: GainNode }>();
export function setLomLoop(key: string, on: boolean, vol = 0.5, loopAt?: [number, number]) {
  const c = ctx(), cur = loops.get(key);
  if (!on || lomVolume < 0.01) {
    if (cur && c) { cur.g.gain.setTargetAtTime(0, c.currentTime, 0.06); cur.src.stop(c.currentTime + 0.4); loops.delete(key); }
    return;
  }
  if (cur || !c || !master) return;
  const b = bufs.get(key); if (!b) { loadFiles(); return; }
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = b; src.loop = true; if (loopAt) { src.loopStart = loopAt[0]; src.loopEnd = Math.min(b.duration, loopAt[1]); }
  g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.setTargetAtTime(vol, c.currentTime, 0.05);
  src.connect(g).connect(master); src.start(); loops.set(key, { src, g });
}
// Voces: de a una por vez (no se pisan). Si se juntan, las importantes pasan primero y las de los movimientos o el daño
// que quedaron viejas se saltean.
const VOICE_VOL = 1.15;
let voiceOn: AudioBufferSourceNode | null = null;
const voiceQueue: { key: VoiceKey; t: number }[] = [];
function nextVoice() {
  const c = ctx(); voiceOn = null;
  if (!c || !master) { voiceQueue.length = 0; return; }
  while (voiceQueue.length) {
    const v = voiceQueue.shift()!;
    if (VOICE_PRIORITY[v.key] <= 1 && performance.now() - v.t > 2500) continue; // ya pasó el momento
    const b = bufs.get('v:' + v.key); if (!b) continue;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = b; g.gain.value = VOICE_VOL;
    src.connect(g).connect(master); src.onended = () => { if (voiceOn === src) nextVoice(); };
    src.start(); voiceOn = src; return;
  }
}
export function playLomVoice(keys: VoiceKey[]) {
  if (!keys.length || lomVolume < 0.01) return;
  for (const key of keys) {
    if (voiceQueue.some(v => v.key === key)) continue;
    voiceQueue.push({ key, t: performance.now() });
  }
  voiceQueue.sort((a, b) => VOICE_PRIORITY[b.key] - VOICE_PRIORITY[a.key]);
  while (voiceQueue.length > 3) voiceQueue.pop();
  if (!voiceOn) nextVoice();
}
/** La voz del final (hemos ganado / perdido la batalla): corta lo que se esté diciendo y suena enseguida. */
export function playLomVoiceNow(key: VoiceKey) { stopLomVoice(); playLomVoice([key]); }
export function stopLomVoice() { voiceQueue.length = 0; const v = voiceOn; voiceOn = null; try { v?.stop(); } catch { /* ya terminó */ } }
// (corrección 22) misiles.mp3 mientras haya misiles o disparos en camino hacia el enemigo (no tenían sonido en el aire):
// arranca desde el principio y, si el vuelo es largo, repite la parte pareja del medio (0,3–1,8 s); al llegar se apaga
export function setLomFlight(on: boolean) { setLomLoop('flight', on, 0.8, [0.3, 1.8]); }
export function stopLomLoops() { for (const k of [...loops.keys()]) setLomLoop(k, false); }
export function preloadLomSounds() { preloadKombatSounds(); preloadKombatUi(); preloadPenaltySounds(); preloadGravitySounds(); preloadInvasionSounds(); loadFiles(); }
export const playLomButton = () => playKfButton();
export function setLomMusic(on: boolean) { setKfMusic(on && lomVolume > 0.01, 0.16 * lomVolume); }
export function lomThrust(on: boolean) { setThrustSound(on && lomVolume > 0.01); }

const LASER_VOL = 0.5; // el sonido de los láseres, a la mitad (corrección 3)
const last = new Map<string, number>();
function once(key: string, gap: number) { const n = performance.now(); if ((last.get(key) ?? 0) > n - gap * 1000) return false; last.set(key, n); return true; }
// Lanzamiento de un misil: un soplido que sube y un golpe grave.
// (corrección 15: todos los disparos más fuertes, SHOT_VOL)
const SHOT_VOL = 1.8, sv = (v: number) => Math.min(1, v * SHOT_VOL);
function launch(style: string) {
  const heavy = style === 'heavy' || style === 'fire' || style === 'gold';
  noise('bandpass', 500, 2600, 0.45, sv(heavy ? 0.5 : 0.38), 0, 1.2);
  tone('sawtooth', heavy ? 110 : 160, 45, 0.25, sv(heavy ? 0.28 : 0.2));
  noise('lowpass', 1800, 200, 0.3, sv(0.3));
  tone('sine', 70, 35, 0.35, sv(0.3)); // el golpe grave del disparo
  if (style === 'cyan-violet' || style === 'green-volt' || style === 'gold') playKfElectric(sv(0.35));
  if (style === 'cyan-aura' || style === 'green-aura') playKfEnergy(sv(0.35), 1.2);
}
function boom(size: number, fx: string) {
  if (size >= 90) { playPenExplosion(); noise('lowpass', 900, 60, 1.6, 0.9); return; }
  if (size >= 40) { if (once('boom', 0.09)) { if (Math.random() < 0.5) playBazookaBoom(); else playPenExplosion(); } }
  noise('lowpass', 1400 + size * 10, 50, 0.4 + size / 90, Math.min(0.9, 0.25 + size / 90));
  tone('sine', 90, 30, 0.35 + size / 120, Math.min(0.6, 0.15 + size / 120));
  if (fx === 'fire' && once('fire', 0.8)) playKfFire(0.6);
  if ((fx === 'volt-yellow' || fx === 'volt-green') && once('volt', 0.4)) playKfElectric(0.7);
  if (fx === 'shock-green') { tone('sine', 220, 40, 0.8, 0.35); noise('bandpass', 300, 80, 0.9, 0.4, 0, 0.8); }
  if (fx === 'energy') playKfEnergy(0.6, 0.8);
}
// Derrumbe: golpe grave, crujido y piedritas.
function crash(n: number, speed: number) {
  const v = Math.min(1, 0.3 + n * 0.06 + speed / 1400);
  noise('lowpass', 500, 60, 0.7 + n * 0.03, v);
  for (let k = 0; k < Math.min(8, 2 + n); k++) noise('bandpass', 1500 + Math.random() * 2500, 800, 0.08, 0.18 * v, 0.05 + Math.random() * 0.5, 2);
  if (n > 6 && once('thunder', 2)) playKfThunder(0.4);
}
function breakSound(mat: number) {
  if (!once('break', 0.04)) return;
  if (mat === 5) { tone('square', 520 + Math.random() * 200, 180, 0.18, 0.12); noise('highpass', 3000, 1500, 0.2, 0.15); } // metal
  else if (mat === 6) { noise('bandpass', 900, 300, 0.25, 0.3, 0, 2); tone('triangle', 200, 90, 0.12, 0.12); } // madera
  else noise('bandpass', 1200, 200, 0.3, 0.35, 0, 0.9);
}
export function playLomEvents(events: GameEvent[]) {
  for (const e of events) {
    switch (e.type) {
      case 'launch': launch(e.style); break;
      case 'second':
        if (e.kind.startsWith('beam')) { if (e.kind.endsWith('volt')) playKfElectric(sv(0.9)); else playKfLaser(sv(0.9 * LASER_VOL)); tone('sawtooth', 300, 900, 0.5, sv(0.15 * LASER_VOL)); }
        else if (e.kind.startsWith('fireball')) { playKfFire(sv(0.9)); noise('bandpass', 400, 1500, 0.5, sv(0.4)); }
        else if (e.kind === 'bouncer') playKfEnergy(sv(0.8), 1.4);
        else if (e.kind === 'homing') { playKfEnergy(sv(0.7), 1.1); for (let k = 0; k < 5; k++) tone('sine', 700, 1300, 0.12, sv(0.08), k * 0.12); }
        else if (e.kind.startsWith('spread')) { if (e.kind.endsWith('fire')) playKfFire(sv(0.8)); for (let k = 0; k < 6; k++) { noise('bandpass', 2400, 1200, 0.06, sv(0.22), k * 0.05, 1.6); tone('square', 1200, 500, 0.05, sv(0.05), k * 0.05); } }
        else if (e.kind === 'drop') { for (let k = 0; k < 6; k++) tone('sine', 900, 200, 0.5, sv(0.08), k * 0.18); }
        else if (e.kind === 'airstrike') { tone('sawtooth', 600, 1400, 0.4, sv(0.08)); for (let k = 0; k < 5; k++) tone('sine', 1500, 300, 0.7, sv(0.07), 0.6 + k * 0.12); }
        else if (e.kind === 'grenade') { for (let k = 0; k < 6; k++) { noise('bandpass', 700, 300, 0.12, sv(0.3), k * 0.09, 1.5); tone('square', 180, 90, 0.06, sv(0.08), k * 0.09); } }
        else { for (let k = 0; k < 8; k++) { noise('bandpass', 2000, 900, 0.09, sv(0.25), k * 0.07, 1.4); tone('square', 900, 300, 0.07, sv(0.06), k * 0.07); } }
        break;
      case 'boom': boom(e.size, e.fx); break;
      case 'hit': if (once('hit', 0.12)) { playKfHit(Math.min(1, 0.4 + e.dmg / 15)); tone('square', 240, 120, 0.12, 0.12); } break;
      case 'break': breakSound(e.mat); break;
      case 'land': crash(e.n, e.speed); break;
      case 'barrel': break; // la explosión ya suena
      case 'laser': if (once('laser', 0.5)) { playKfLaser(0.9 * LASER_VOL); tone('sawtooth', 1200, 2200, 0.25, 0.06 * LASER_VOL); } break;
      case 'ko': tone('square', 523, 523, 0.18, 0.14); tone('square', 659, 659, 0.18, 0.14, 0.18); tone('square', 784, 784, 0.4, 0.14, 0.36); break;
      case 'fight': tone('square', 440, 440, 0.12, 0.15); tone('square', 880, 880, 0.3, 0.15, 0.12); break;
      case 'bounce': if (once('bounce', 0.06)) tone('triangle', 300, 140, 0.08, 0.12); break;
      case 'jump': noise('bandpass', 300, 120, 0.2, 0.3); tone('sine', 120, 60, 0.18, 0.25); playBuf('fall', 0.55, 1.15); break; // (solo saltan los tanques)
      case 'mland': if (once('mland' + e.i, 0.25)) playBuf('fall', Math.min(1.4, 0.15 + (e.speed - 160) / 600), e.speed > 600 ? 0.9 : 1); break; // más fuerte cuanto más alto cayó
      case 'ignite': if (once('ignite', 1.2)) playKfFire(0.45); break;
      case 'turn': tone('triangle', 660, 660, 0.1, 0.12); tone('triangle', 990, 990, 0.16, 0.12, 0.1); break;
      case 'dead': playPenExplosion(); noise('lowpass', 700, 40, 1.8, 0.9); break;
      case 'quake': noise('lowpass', 300, 30, 1.6, 1); tone('sine', 60, 25, 1.2, 0.6); if (once('thunder', 1)) playKfThunder(0.6); break;
      case 'sudden': tone('sawtooth', 220, 110, 0.6, 0.15); tone('sawtooth', 165, 82, 0.8, 0.15, 0.3); break;
    }
  }
}
export const playLomVs = () => playKfVsVoice();
// Alarma de los últimos 5 segundos del turno: dos tonos de sirena por segundo (más agudos en los últimos 2).
export function playLomAlarm(sec: number) {
  const hi = sec <= 2 ? 1180 : 980, lo = hi * 0.75, v = sec <= 2 ? 0.2 : 0.15;
  tone('square', hi, hi, 0.16, v); tone('square', lo, lo, 0.16, v, 0.18);
  tone('sawtooth', hi * 0.5, hi * 0.5, 0.3, v * 0.35);
}
