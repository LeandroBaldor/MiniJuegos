// Mansión Umbral: los sonidos, todos generados con Web Audio (sin archivos): el viento y el zumbido de la casa,
// los pasos, los cortes de luz con trueno, los fantasmas que susurran, los demonios y el corazón cuando queda
// poca vida. El contexto se crea con el primer clic (los navegadores no dejan sonar nada antes).
type WithWebkit = typeof globalThis & { webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
let amb: { drone: GainNode; wind: GainNode; eerie: GainNode; windF: BiquadFilterNode } | null = null;
let volume = 1;

export function mansionAudio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext ?? (globalThis as WithWebkit).webkitAudioContext;
    if (!Ctor) return null;
    try { ctx = new Ctor(); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    master = ctx.createGain(); master.gain.value = volume; master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 2; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
export function setMansionVolume(v: number) { volume = v; if (master) master.gain.value = v; }
const out = () => master!;
const now = () => ctx!.currentTime;
function env(g: GainNode, t: number, peak: number, attack: number, length: number) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
}
function tone(type: OscillatorType, from: number, to: number, t: number, length: number, peak: number, attack = 0.01, dest?: AudioNode) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + length);
  env(g, t, peak, attack, length); o.connect(g).connect(dest ?? out()); o.start(t); o.stop(t + length + 0.05);
}
function hiss(type: BiquadFilterType, freq: number, t: number, length: number, peak: number, attack = 0.005, toFreq?: number, q = 1) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t + length);
  env(g, t, peak, attack, length); s.connect(f).connect(g).connect(out()); s.start(t, Math.random()); s.stop(t + length + 0.05);
}
const ok = () => !!mansionAudio() && !!master;

// ── El ambiente: un zumbido grave, viento y, en la oscuridad, un tono que pone los pelos de punta.
export function startMansionAmbient() {
  if (!ok() || amb) return;
  const c = ctx!;
  const drone = c.createGain(); drone.gain.value = 0;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
  for (const f of [43.6, 44.1, 65.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
  lp.connect(drone).connect(out());
  const ws = c.createBufferSource(); ws.buffer = noise; ws.loop = true;
  const windF = c.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = 1.4;
  const wind = c.createGain(); wind.gain.value = 0;
  const lfo = c.createOscillator(), lfoG = c.createGain(); lfo.frequency.value = 0.13; lfoG.gain.value = 220; lfo.connect(lfoG).connect(windF.frequency); lfo.start();
  ws.connect(windF).connect(wind).connect(out()); ws.start();
  const eerie = c.createGain(); eerie.gain.value = 0;
  for (const [f, dt] of [[392, 0], [415.3, 0.3], [587, 0.7]]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 4 + dt; vg.gain.value = 6; v.connect(vg).connect(o.frequency); v.start(); o.connect(eerie); o.start(); }
  eerie.connect(out());
  amb = { drone, wind, eerie, windF };
}
export function setMansionAmbient(level: { on: boolean; dark: boolean; cellar: boolean }) {
  if (!amb || !ctx) return;
  const t = now();
  amb.drone.gain.setTargetAtTime(level.on ? (level.dark || level.cellar ? 0.11 : 0.05) : 0, t, 0.6);
  amb.wind.gain.setTargetAtTime(level.on ? (level.cellar ? 0.02 : 0.09) : 0, t, 0.8);
  amb.eerie.gain.setTargetAtTime(level.on && (level.dark || level.cellar) ? 0.012 : 0, t, 1.2);
}

let stepSide = 0;
export function sfx(name: string) {
  if (!ok()) return;
  const t = now();
  switch (name) {
    case 'step': stepSide ^= 1; hiss('lowpass', stepSide ? 320 : 260, t, 0.09, 0.22); tone('sine', stepSide ? 90 : 80, 50, t, 0.08, 0.12); break;
    case 'pickup': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, t + i * 0.07, 0.25, 0.14)); break;
    case 'key': [392, 523, 784].forEach((f, i) => tone('triangle', f, f, t + i * 0.1, 0.4, 0.16)); tone('sine', 1568, 1568, t + 0.3, 0.6, 0.05); break;
    case 'doc': hiss('bandpass', 3000, t, 0.12, 0.2, 0.01, 1800, 2); hiss('bandpass', 2400, t + 0.14, 0.16, 0.16, 0.01, 4000, 2); break;
    case 'gate': tone('square', 900, 700, t, 0.04, 0.12); tone('sawtooth', 70, 130, t + 0.08, 0.9, 0.08, 0.2); hiss('bandpass', 600, t + 0.08, 0.9, 0.05, 0.2, 900, 6); break;
    case 'locked': tone('square', 300, 280, t, 0.05, 0.12); tone('square', 300, 280, t + 0.12, 0.05, 0.12); break;
    case 'swing': hiss('bandpass', 700, t, 0.2, 0.25, 0.02, 2600, 1.5); break;
    case 'hit': tone('square', 900, 180, t, 0.12, 0.13); hiss('highpass', 2500, t, 0.08, 0.15); break;
    case 'killGhost': [880, 740, 587, 440].forEach((f, i) => tone('sine', f, f * 0.7, t + i * 0.06, 0.5, 0.08)); hiss('bandpass', 1500, t, 0.8, 0.07, 0.1, 400, 3); break;
    case 'killDemon': tone('sawtooth', 160, 40, t, 0.6, 0.2); hiss('lowpass', 900, t, 0.5, 0.25, 0.01, 200); break;
    case 'throw': hiss('bandpass', 1200, t, 0.18, 0.15, 0.02, 500, 2); break;
    case 'splash': hiss('highpass', 1800, t, 0.35, 0.3, 0.005); hiss('bandpass', 4000, t + 0.05, 0.6, 0.08, 0.05, 6000, 2); break;
    case 'flicker': for (let i = 0; i < 6; i++) tone('square', 60, 60, t + i * 0.25 + Math.random() * 0.1, 0.08, 0.05); break;
    case 'blackout': tone('sawtooth', 120, 28, t, 0.9, 0.12, 0.01); thunder(t + 0.2, 1); break;
    case 'lights': tone('sawtooth', 40, 120, t, 0.5, 0.06, 0.2); tone('square', 60, 60, t + 0.5, 0.3, 0.02); break;
    case 'thunder': thunder(t, 0.6); break;
    case 'talk': tone('triangle', 660, 620, t, 0.06, 0.06); break;
    case 'boss': tone('sawtooth', 70, 35, t, 1.8, 0.3, 0.1); tone('sawtooth', 105, 50, t, 1.6, 0.2, 0.1); hiss('lowpass', 500, t, 1.6, 0.3, 0.1, 120); thunder(t + 0.4, 1); break;
    case 'fire': hiss('lowpass', 1400, t, 0.45, 0.22, 0.03, 300); tone('sawtooth', 200, 80, t, 0.3, 0.06); break;
    case 'chime': for (let i = 0; i < 3; i++) for (const [f, a] of [[392, 0.16], [784, 0.07], [1180, 0.04]]) tone('sine', f, f, t + i * 0.9, 2.2, a, 0.005); break;
    case 'hurt': tone('sine', 120, 40, t, 0.25, 0.3); hiss('lowpass', 800, t, 0.15, 0.2); tone('triangle', 330, 220, t, 0.18, 0.06); break;
    case 'ghost': hiss('bandpass', 1300, t, 1.2, 0.08, 0.3, 700, 6); hiss('bandpass', 2100, t + 0.2, 1, 0.05, 0.3, 1200, 8); break;
    case 'imp': tone('square', 1200, 1800, t, 0.12, 0.05); tone('square', 1600, 900, t + 0.13, 0.15, 0.05); break;
    case 'hound': tone('sawtooth', 75, 60, t, 0.8, 0.14, 0.05); hiss('lowpass', 300, t, 0.8, 0.12, 0.05); break;
    case 'cornelio': tone('sawtooth', 220, 110, t, 1, 0.12, 0.05); hiss('bandpass', 1000, t, 1, 0.1, 0.1, 300, 4); break;
    case 'dead': tone('sine', 220, 55, t, 1.6, 0.25); tone('triangle', 330, 82, t, 1.6, 0.1); break;
    case 'won': [262, 330, 392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, t + i * 0.12, 1.6, 0.12)); break;
    case 'lost': [392, 370, 311, 233, 196].forEach((f, i) => tone('sawtooth', f, f * 0.98, t + i * 0.35, 1.2, 0.07, 0.05)); thunder(t + 1.5, 1); break;
    case 'tea': hiss('bandpass', 900, t, 0.6, 0.12, 0.05, 1600, 3); tone('sine', 660, 880, t + 0.5, 0.3, 0.05); break;
    case 'wax': hiss('highpass', 2500, t, 0.12, 0.3, 0.003); hiss('bandpass', 700, t + 0.08, 0.5, 0.1, 0.05, 400, 1); break;
    case 'heart': tone('sine', 70, 45, t, 0.15, 0.4); tone('sine', 65, 40, t + 0.22, 0.15, 0.3); break;
    case 'closed': thunder(t, 1); [196, 247, 294, 392].forEach((f, i) => tone('sine', f, f, t + 1 + i * 0.25, 2.5, 0.1, 0.2)); break;
    case 'mission': [523, 784].forEach((f, i) => tone('triangle', f, f, t + i * 0.15, 0.6, 0.1)); break;
  }
}
function thunder(t: number, near: number) {
  hiss('highpass', 1800, t, 0.15, 0.4 * near);
  for (let i = 0; i < 4; i++) hiss('lowpass', 150 + Math.random() * 80, t + 0.05 + i * (0.25 + Math.random() * 0.3), 1.6 + Math.random() * 1.2, (0.7 - i * 0.12) * near, 0.08);
}
export function stopMansionAudio() { if (amb) setMansionAmbient({ on: false, dark: false, cellar: false }); }
