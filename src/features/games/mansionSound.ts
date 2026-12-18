// Otros Mundos 1: La Mansión Embrujada — el sonido. Los pasos, los susurros de los fantasmas, las puertas, la selección en los
// diálogos y la música de ambiente (ambiente-1 … 6, en orden y en ronda) son archivos mp3; el resto se genera
// con Web Audio. Los sonidos que vienen de un
// lugar (una puerta, los pasos de algo, un susurro) se ubican a izquierda o derecha y se apagan con la
// distancia; si hay una pared en el medio, suenan ahogados. Hay lluvia y truenos afuera, viento, un zumbido
// grave, y una música lenta que aparece y se va, alternando con silencios.
type WithWebkit = typeof globalThis & { webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
let amb: { drone: GainNode; rain: GainNode; wind: GainNode; music: GainNode; breath: GainNode } | null = null;

export function mansionAudio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext ?? (globalThis as WithWebkit).webkitAudioContext;
    if (!Ctor) return null;
    try { ctx = new Ctor(); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    master = ctx.createGain(); master.gain.value = 1; master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 2; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
const ok = () => !!mansionAudio() && !!master;

// ── Los mp3.
const FILES = import.meta.glob('./assets/mansion/*.mp3', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const fileUrl = (n: string) => FILES[`./assets/mansion/${n}.mp3`];
const samples = new Map<string, AudioBuffer>();
let samplesAsked = false;
function loadSamples() {
  if (samplesAsked || !ctx || typeof fetch === 'undefined') return;
  samplesAsked = true;
  for (const n of ['demonio', 'recolectar', 'pasos', 'fantasma-mujer', 'fantasma-hombre', 'seleccion', 'puerta-abierta', 'puerta-cerrada']) {
    const url = fileUrl(n); if (!url) continue;
    void fetch(url).then(r => r.arrayBuffer()).then(b => ctx!.decodeAudioData(b)).then(buf => { samples.set(n, buf); }).catch(() => { /* sin el archivo: queda el sonido sintetizado */ });
  }
}
export const hasSample = (n: string) => samples.has(n);
function playSample(n: string, out: AudioNode, opt: { offset?: number; dur?: number; rate?: number; gain?: number; fade?: number } = {}) {
  const buf = samples.get(n); if (!buf || !ctx) return false;
  const c = ctx, src = c.createBufferSource(), g = c.createGain(), t = c.currentTime, fade = opt.fade ?? 0;
  src.buffer = buf; src.playbackRate.value = opt.rate ?? 1;
  const dur = Math.min(opt.dur ?? buf.duration, buf.duration - (opt.offset ?? 0)), peak = opt.gain ?? 1;
  if (fade > 0) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + fade); g.gain.setValueAtTime(peak, t + Math.max(fade, dur - fade)); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
  else g.gain.value = peak;
  src.connect(g).connect(out); src.start(t, opt.offset ?? 0, dur + 0.05);
  return true;
}

// Los pasos del protagonista: el mp3 en bucle mientras camina (más rápido si corre).
let steps: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
export function setSteps(moving: boolean, run = false, soft = false) {
  if (!ctx || !master) return;
  if (!steps) {
    const buf = samples.get('pasos'); if (!buf) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = buf; src.loop = true; gain.gain.value = 0;
    src.connect(gain).connect(master); src.start(0, Math.random() * buf.duration); steps = { src, gain };
  }
  const t = ctx.currentTime;
  steps.src.playbackRate.setTargetAtTime(run ? 1.5 : 1, t, 0.05);
  steps.gain.gain.setTargetAtTime(moving ? (soft ? 0.16 : 0.3) * (run ? 1.15 : 1) : 0, t, moving ? 0.03 : 0.06); // 50% más bajos
}

// La música de ambiente: ambiente-1, 2, … 6 y vuelve a empezar; y los truenos (truenos.mp3) en bucle, encima.
// Los dos suenan fuerte desde la pantalla de inicio (desde el primer toque o tecla) hasta salir del juego.
const AMBIENT = [1, 2, 3, 4, 5, 6].map(i => fileUrl(`ambiente-${i}`)).filter(Boolean);
// Cuándo pega cada trueno fuerte dentro de truenos.mp3 (segundos), para el relámpago en las ventanas.
export const THUNDER_HITS = [35.8, 46.7, 55.1, 64, 77.5, 86.2, 100.5, 111.6, 117.9, 122.5, 138.3, 148.1];
let track: HTMLAudioElement | null = null, thunderEl: HTMLAudioElement | null = null, trackIdx = 0, musicOn = false;
function playTrack() {
  if (typeof Audio === 'undefined' || !AMBIENT.length) return;
  if (!track) {
    track = new Audio(AMBIENT[trackIdx % AMBIENT.length]); track.volume = 1; track.preload = 'auto';
    track.addEventListener('ended', () => { trackIdx = (trackIdx + 1) % AMBIENT.length; if (track) { track.src = AMBIENT[trackIdx]; if (musicOn) void track.play().catch(() => { /* sin permiso para sonar */ }); } });
  }
  const tu = fileUrl('truenos');
  if (!thunderEl && tu) { thunderEl = new Audio(tu); thunderEl.loop = true; thunderEl.volume = 1; thunderEl.preload = 'auto'; }
  void track.play().catch(() => { musicOn = false; });
  void thunderEl?.play().catch(() => { /* sin permiso todavía */ });
}
export function startMusic() { musicOn = true; playTrack(); }
export function stopMusic() { musicOn = false; track?.pause(); thunderEl?.pause(); }
export const musicPlaying = () => !!track && !track.paused;
// Bajo tierra los truenos se oyen menos (pero se oyen).
export function setMusicDeep(deep: boolean) { if (thunderEl) thunderEl.volume = deep ? 0.54 : 1; }
export const thunderTime = () => thunderEl && !thunderEl.paused ? thunderEl.currentTime : -1;
export const ambientTrack = () => trackIdx + 1;
const now = () => ctx!.currentTime;

// Un "bus" para un sonido ubicado: paneo, volumen y (si hay pared) un filtro que lo ahoga.
function bus(pan = 0, gain = 1, muffle = false): AudioNode {
  const c = ctx!, g = c.createGain(); g.gain.value = gain;
  let head: AudioNode = g;
  if (muffle) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g); head = lp; }
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(master!); }
  else g.connect(master!);
  return head;
}
function env(g: GainNode, t: number, peak: number, a: number, len: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + len); }
function tone(out: AudioNode, type: OscillatorType, f0: number, f1: number, t: number, len: number, peak: number, a = 0.01) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + len);
  env(g, t, peak, a, len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
function hiss(out: AudioNode, type: BiquadFilterType, f0: number, t: number, len: number, peak: number, a = 0.005, f1?: number, q = 1) {
  const c = ctx!, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + len);
  env(g, t, peak, a, len); s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05);
}
const NOTE: Record<string, number> = { DO: 261.6, RE: 293.7, MI: 329.6, FA: 349.2, SOL: 392, LA: 440, SI: 493.9 };
function piano(out: AudioNode, f: number, t: number, peak = 0.12) { for (const [m, a] of [[1, 1], [2, 0.35], [3, 0.12]]) tone(out, 'triangle', f * m, f * m * 0.998, t, 1.8, peak * a, 0.004); }

// Ambiente continuo.
export function startAmbient() {
  if (!ok()) return;
  loadSamples(); startMusic();
  if (amb) return;
  const c = ctx!, mk = () => { const g = c.createGain(); g.gain.value = 0; g.connect(master!); return g; };
  const drone = mk(), rain = mk(), wind = mk(), music = mk(), breath = mk();
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
  for (const f of [41.2, 41.6, 61.7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
  lp.connect(drone);
  const rs = c.createBufferSource(); rs.buffer = noise; rs.loop = true; const rf = c.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 2400; rf.Q.value = 0.5; rs.connect(rf).connect(rain); rs.start();
  const ws = c.createBufferSource(); ws.buffer = noise; ws.loop = true; const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 380; wf.Q.value = 1.4;
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 200; lfo.connect(lg).connect(wf.frequency); lfo.start(); ws.connect(wf).connect(wind); ws.start();
  // Música: acordes lentos y graves (re menor), aparecen y se van.
  for (const f of [146.8, 174.6, 220, 293.7]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 0.2 + f / 1000; vg.gain.value = 1.5; v.connect(vg).connect(o.frequency); v.start(); o.connect(music); o.start(); }
  // Respiración (cuando estás escondido o con poca vida).
  const bs = c.createBufferSource(); bs.buffer = noise; bs.loop = true; const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 900; bf.Q.value = 2;
  const bl = c.createOscillator(), blg = c.createGain(); bl.frequency.value = 0.35; blg.gain.value = 0.5; const bmod = c.createGain(); bmod.gain.value = 0.5; bl.connect(blg).connect(bmod.gain); bl.start();
  bs.connect(bf).connect(bmod).connect(breath); bs.start();
  amb = { drone, rain, wind, music, breath };
}
let musicPhase = 0;
export function setAmbient(s: { on: boolean; outdoor: number; deep: boolean; tense: number; breath: boolean; t: number }) {
  if (!amb || !ctx) return;
  const t = now(), on = s.on ? 1 : 0;
  // La música aparece unos 70 s y se va otros 70-120 s.
  musicPhase = (s.t % 170);
  const music = musicPhase < 70 ? Math.sin(Math.PI * musicPhase / 70) : 0;
  amb.drone.gain.setTargetAtTime(on * (0.012 + s.tense * 0.06 + (s.deep ? 0.03 : 0)), t, 0.8);
  // Sin lluvia ni viento sintetizados: sonaban como un ruido blanco constante (la lluvia y los truenos son del mp3).
  amb.rain.gain.setTargetAtTime(0, t, 0.3);
  amb.wind.gain.setTargetAtTime(0, t, 0.3);
  amb.music.gain.setTargetAtTime(on * 0 * music, t, 2); // la música ahora es la de los mp3
  amb.breath.gain.setTargetAtTime(on && s.breath ? 0.05 : 0, t, 0.5);
}
export function stopAmbient() { if (amb) setAmbient({ on: false, outdoor: 0, deep: false, tense: 0, breath: false, t: 0 }); setSteps(false); }

// Un sonido; pan/gain/muffle para los que vienen de un lugar.
let stepSide = 0;
export function sfx(name: string, pan = 0, gain = 1, muffle = false) {
  if (!ok() || gain < 0.02) return;
  const t = now(), o = bus(pan, gain, muffle);
  if (name.startsWith('note:')) { piano(o, NOTE[name.slice(5)] ?? 440, t, 0.18); return; }
  // Los que vienen de archivo.
  if (name === 'ghost:f' || name === 'ghost:m') {
    const n = name === 'ghost:f' ? 'fantasma-mujer' : 'fantasma-hombre', buf = samples.get(n);
    if (buf) { const dur = Math.min(buf.duration, 3.5 + Math.random() * 3); playSample(n, o, { offset: Math.random() * Math.max(0, buf.duration - dur), dur, fade: 0.6, gain: 1.08 /* +20% */ }); }
    else hiss(o, 'bandpass', 2200, t, 1.2, 0.05, 0.3, 3400, 4);
    return;
  }
  if (name === 'select' && playSample('seleccion', o, { gain: 0.8 })) return;
  if (name === 'demon') { // un gruñido de demonio (un pedazo de 2,5 a 4 s de demonio.mp3)
    const buf = samples.get('demonio');
    if (buf) { const dur = 2.5 + Math.random() * 1.5; playSample('demonio', o, { offset: Math.random() * Math.max(0, buf.duration - dur), dur, fade: 0.25, gain: 1.518, /* +20% */ rate: 0.92 + Math.random() * 0.16 }); }
    return;
  }
  if (name === 'collect' && playSample('recolectar', o, { gain: 1 })) return;
  if ((name === 'door' || name === 'doorcreak') && playSample('puerta-abierta', o, { gain: 0.9 })) return;
  if (name === 'locked' && playSample('puerta-cerrada', o, { gain: 0.75 })) return;
  if (name === 'doorclose' && playSample('puerta-cerrada', o, { gain: 0.85 })) return;
  if (name === 'slam' && playSample('puerta-cerrada', o, { gain: 1.2 })) { tone(o, 'sine', 90, 40, t, 0.3, 0.25); return; }
  switch (name) {
    case 'step:wood': stepSide ^= 1; hiss(o, 'bandpass', stepSide ? 420 : 360, t, 0.09, 0.25, 0.004, undefined, 2); tone(o, 'sine', 110, 60, t, 0.07, 0.12); if (Math.random() < 0.12) tone(o, 'triangle', 190, 150, t + 0.02, 0.18, 0.04); break; // con algún crujido
    case 'step:marble': stepSide ^= 1; hiss(o, 'highpass', 2600, t, 0.05, 0.12); tone(o, 'sine', 160, 90, t, 0.05, 0.08); break;
    case 'step:stone': stepSide ^= 1; hiss(o, 'bandpass', 900, t, 0.08, 0.16, 0.003, undefined, 1.5); break;
    case 'step:tile': hiss(o, 'highpass', 3200, t, 0.04, 0.1); tone(o, 'sine', 200, 120, t, 0.04, 0.05); break;
    case 'step:grass': hiss(o, 'bandpass', 1800, t, 0.12, 0.08, 0.01, 900, 1); break;
    case 'step:carpet': hiss(o, 'lowpass', 400, t, 0.08, 0.1); break;
    case 'pickup': [523, 659, 784].forEach((f, i) => tone(o, 'triangle', f, f, t + i * 0.07, 0.22, 0.12)); break;
    case 'key': [392, 523, 784].forEach((f, i) => tone(o, 'triangle', f, f, t + i * 0.09, 0.4, 0.14)); tone(o, 'square', 2400, 2200, t, 0.03, 0.04); break;
    case 'doc': hiss(o, 'bandpass', 3000, t, 0.12, 0.2, 0.01, 1800, 2); hiss(o, 'bandpass', 2400, t + 0.14, 0.16, 0.16, 0.01, 4000, 2); break;
    case 'door': case 'doorcreak': tone(o, 'sawtooth', 90, 160, t, 0.8, 0.07, 0.15); hiss(o, 'bandpass', 700, t, 0.8, 0.05, 0.2, 1100, 8); tone(o, 'square', 600, 500, t, 0.03, 0.05); break;
    case 'slam': hiss(o, 'lowpass', 600, t, 0.4, 0.6, 0.002, 120); tone(o, 'sine', 90, 40, t, 0.3, 0.4); break;
    case 'locked': tone(o, 'square', 300, 280, t, 0.05, 0.1); tone(o, 'square', 300, 280, t + 0.12, 0.05, 0.1); break;
    case 'unlock': tone(o, 'square', 900, 700, t, 0.04, 0.1); tone(o, 'square', 1200, 900, t + 0.1, 0.05, 0.08); break;
    case 'hurt': tone(o, 'sine', 120, 40, t, 0.3, 0.35); hiss(o, 'lowpass', 800, t, 0.2, 0.25); tone(o, 'sawtooth', 220, 70, t, 0.4, 0.08); break;
    case 'swing': hiss(o, 'bandpass', 700, t, 0.25, 0.2, 0.02, 2600, 1.5); [784, 988].forEach((f, i) => tone(o, 'sine', f, f, t + i * 0.05, 0.6, 0.06)); break;
    case 'repel': tone(o, 'sawtooth', 300, 80, t, 0.6, 0.12); hiss(o, 'highpass', 2000, t, 0.4, 0.15); break;
    case 'throw': hiss(o, 'bandpass', 1200, t, 0.18, 0.15, 0.02, 500, 2); break;
    case 'splash': hiss(o, 'highpass', 1800, t, 0.35, 0.3); hiss(o, 'bandpass', 4000, t + 0.05, 0.6, 0.08, 0.05, 6000, 2); break;
    case 'talk': tone(o, 'triangle', 660, 620, t, 0.06, 0.05); break;
    case 'stairs': for (let i = 0; i < 4; i++) { hiss(o, 'bandpass', 500, t + i * 0.15, 0.08, 0.2, 0.004, undefined, 2); tone(o, 'sine', 100, 60, t + i * 0.15, 0.06, 0.1); } break;
    case 'hide': hiss(o, 'bandpass', 900, t, 0.3, 0.15, 0.02, 400, 2); tone(o, 'sawtooth', 120, 90, t + 0.1, 0.3, 0.04, 0.05); break;
    case 'unhide': hiss(o, 'bandpass', 700, t, 0.25, 0.12, 0.02, 1200, 2); break;
    case 'lighton': case 'match': hiss(o, 'highpass', 2500, t, 0.12, 0.3, 0.003); hiss(o, 'bandpass', 700, t + 0.08, 0.5, 0.1, 0.05, 400, 1); break;
    case 'lightoff': hiss(o, 'bandpass', 1500, t, 0.25, 0.1, 0.02, 600, 1); break;
    case 'lightout': tone(o, 'sine', 330, 110, t, 1.2, 0.08); hiss(o, 'bandpass', 900, t, 0.6, 0.06, 0.02, 300, 2); break;
    case 'gutter': hiss(o, 'bandpass', 1400, t, 0.3, 0.12, 0.01, 500, 1); tone(o, 'sine', 200, 60, t, 1.2, 0.05, 0.3); break;
    case 'chapter': [220, 262, 330].forEach((f, i) => tone(o, 'sine', f, f, t + i * 0.25, 2, 0.08, 0.2)); break;
    case 'evidence': [440, 415, 392].forEach((f, i) => tone(o, 'sine', f, f, t + i * 0.18, 1.2, 0.07, 0.05)); break;
    case 'dead': tone(o, 'sine', 220, 50, t, 1.8, 0.25); tone(o, 'triangle', 330, 70, t, 1.8, 0.1); break;
    case 'endgood': [262, 330, 392, 523, 659].forEach((f, i) => piano(o, f, t + i * 0.3, 0.12)); break;
    case 'endbad': [294, 277, 233, 196, 147].forEach((f, i) => piano(o, f, t + i * 0.4, 0.12)); thunder(o, t + 1.6, 1); break;
    case 'boss': tone(o, 'sawtooth', 60, 30, t, 2.2, 0.3, 0.2); tone(o, 'sawtooth', 90, 45, t, 2, 0.2, 0.2); hiss(o, 'lowpass', 500, t, 2, 0.3, 0.1, 100); thunder(o, t + 0.4, 1); break;
    case 'orb': hiss(o, 'lowpass', 900, t, 0.5, 0.2, 0.05, 200); tone(o, 'sine', 140, 70, t, 0.5, 0.08); break;
    case 'spotted': case 'sting': tone(o, 'sawtooth', 880, 830, t, 0.5, 0.06, 0.005); tone(o, 'sawtooth', 932, 880, t, 0.5, 0.05, 0.005); hiss(o, 'highpass', 3000, t, 0.4, 0.08); break;
    case 'whisper': hiss(o, 'bandpass', 1500, t, 1.4, 0.09, 0.3, 700, 7); hiss(o, 'bandpass', 2300, t + 0.3, 1, 0.06, 0.3, 1300, 9); break;
    case 'knock': for (let i = 0; i < 3; i++) { tone(o, 'sine', 140, 80, t + i * 0.22, 0.08, 0.3); hiss(o, 'lowpass', 500, t + i * 0.22, 0.06, 0.2); } break;
    case 'steps': for (let i = 0; i < 4; i++) { hiss(o, 'bandpass', 380, t + i * 0.45, 0.1, 0.25, 0.004, undefined, 2); tone(o, 'sine', 90, 50, t + i * 0.45, 0.08, 0.15); } break;
    case 'heavystep': hiss(o, 'lowpass', 300, t, 0.2, 0.4, 0.004); tone(o, 'sine', 60, 30, t, 0.2, 0.3); break;
    case 'skitter': for (let i = 0; i < 5; i++) hiss(o, 'highpass', 3000, t + i * 0.05, 0.03, 0.12); break;
    case 'drag': hiss(o, 'bandpass', 500, t, 0.7, 0.12, 0.2, 300, 3); break;
    case 'breath': hiss(o, 'bandpass', 800, t, 0.9, 0.1, 0.4, 500, 2); hiss(o, 'bandpass', 700, t + 1.1, 0.7, 0.08, 0.2, 400, 2); break;
    case 'scrape': hiss(o, 'bandpass', 900, t, 0.6, 0.18, 0.05, 1300, 6); tone(o, 'sawtooth', 70, 80, t, 0.6, 0.04); break;
    case 'cloth': hiss(o, 'bandpass', 1200, t, 1, 0.06, 0.3, 700, 1); break;
    case 'whoosh': hiss(o, 'bandpass', 400, t, 0.8, 0.15, 0.2, 1600, 1.5); break;
    case 'stone': hiss(o, 'lowpass', 400, t, 0.5, 0.25, 0.05, 200); tone(o, 'sawtooth', 50, 60, t, 0.5, 0.06); break;
    case 'mimic': for (let i = 0; i < 4; i++) { const f = 220 + Math.random() * 80; tone(o, 'sawtooth', f, f * 0.95, t + i * 0.16, 0.14, 0.04, 0.02); hiss(o, 'bandpass', 1000 + Math.random() * 800, t + i * 0.16, 0.12, 0.05, 0.02, undefined, 6); } break;
    case 'clock': for (let i = 0; i < 12; i++) tone(o, 'square', i % 2 ? 1800 : 1500, i % 2 ? 1700 : 1400, t + i * 0.5, 0.02, 0.05); for (let i = 0; i < 3; i++) for (const [f, a] of [[392, 0.1], [784, 0.05]]) tone(o, 'sine', f, f, t + 6 + i * 0.9, 2, a, 0.005); break;
    case 'tick': tone(o, 'square', 1600, 1500, t, 0.015, 0.03); break;
    case 'piano': { const seq = ['MI', 'SOL', 'LA', 'SOL', 'MI', 'RE']; seq.forEach((n, i) => piano(o, NOTE[n], t + i * 0.55, 0.1)); break; }
    case 'thunder': thunder(o, t, 0.7); break;
    case 'wrong': tone(o, 'sawtooth', 110, 100, t, 1, 0.1, 0.02); tone(o, 'sawtooth', 116, 106, t, 1, 0.08, 0.02); break;
    case 'heart': tone(o, 'sine', 70, 45, t, 0.15, 0.35); tone(o, 'sine', 65, 40, t + 0.22, 0.15, 0.25); break;
  }
}
function thunder(o: AudioNode, t: number, near: number) {
  hiss(o, 'highpass', 1800, t, 0.15, 0.35 * near);
  for (let i = 0; i < 4; i++) hiss(o, 'lowpass', 150 + Math.random() * 80, t + 0.05 + i * (0.25 + Math.random() * 0.3), 1.6 + Math.random() * 1.2, (0.6 - i * 0.12) * near, 0.08);
}
