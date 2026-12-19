// Otros Mundos 1: La Mansión Embrujada — el sonido. Solo suenan los mp3 del usuario: pasos, susurros de fantasmas,
// gruñidos de demonio, puertas, selección, recolectar, la música de ambiente (ambiente-1 … 6, en ronda) y los truenos.
// No hay sonidos fabricados con ruido (respiración, viento, lluvia, zumbidos...): el usuario los oía como ruido blanco.
// La única excepción son las notas del piano del salón de música, que hacen falta para el acertijo.
// Los sonidos que vienen de un lugar se ubican a izquierda o derecha y se apagan con la distancia;
// si hay una pared en el medio, suenan ahogados.
type WithWebkit = typeof globalThis & { webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null, master: GainNode | null = null;

export function mansionAudio() {
  if (!ctx) {
    const Ctor = globalThis.AudioContext ?? (globalThis as WithWebkit).webkitAudioContext;
    if (!Ctor) return null;
    try { ctx = new Ctor(); } catch { return null; }
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    master = ctx.createGain(); master.gain.value = 1; master.connect(comp).connect(ctx.destination);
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
    void fetch(url).then(r => r.arrayBuffer()).then(b => ctx!.decodeAudioData(b)).then(buf => { samples.set(n, buf); }).catch(() => { /* sin el archivo: no suena */ });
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
// Las notas del piano (lo único que no es mp3: hacen falta para el acertijo del salón de música).
function tone(out: AudioNode, f: number, t: number, len: number, peak: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
const NOTE: Record<string, number> = { DO: 261.6, RE: 293.7, MI: 329.6, FA: 349.2, SOL: 392, LA: 440, SI: 493.9 };
function piano(out: AudioNode, f: number, t: number, peak = 0.12) { for (const [m, a] of [[1, 1], [2, 0.35], [3, 0.12]]) tone(out, f * m, t, 1.8, peak * a); }

// Ambiente: solo la música y los truenos de los mp3 (ya no hay zumbido, lluvia, viento ni respiración fabricados).
export function startAmbient() { if (!ok()) return; loadSamples(); startMusic(); }
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function setAmbient(_s: { on: boolean; outdoor: number; deep: boolean; tense: number; breath: boolean; t: number }) { /* nada que ajustar */ }
export function stopAmbient() { setSteps(false); }

// Un sonido; pan/gain/muffle para los que vienen de un lugar. Si no hay mp3 para ese sonido, no suena.
export function sfx(name: string, pan = 0, gain = 1, muffle = false) {
  if (!ok() || gain < 0.02) return;
  const t = now(), o = bus(pan, gain, muffle);
  if (name.startsWith('note:')) { piano(o, NOTE[name.slice(5)] ?? 440, t, 0.18); return; }
  if (name === 'piano') { ['MI', 'SOL', 'LA', 'SOL', 'MI', 'RE'].forEach((n, i) => piano(o, NOTE[n], t + i * 0.55, 0.1)); return; }
  // Susurros de fantasmas (también el susurro suelto que se oye en la casa).
  if (name === 'ghost:f' || name === 'ghost:m' || name === 'whisper') {
    const n = name === 'ghost:m' || (name === 'whisper' && Math.random() < 0.5) ? 'fantasma-hombre' : 'fantasma-mujer', buf = samples.get(n);
    if (buf) { const dur = Math.min(buf.duration, 3.5 + Math.random() * 3); playSample(n, o, { offset: Math.random() * Math.max(0, buf.duration - dur), dur, fade: 0.6, gain: name === 'whisper' ? 0.7 : 1.08 /* +20% */ }); }
    return;
  }
  if (name === 'select') { playSample('seleccion', o, { gain: 0.8 }); return; }
  if (name === 'demon') { // un gruñido de demonio (un pedazo de 2,5 a 4 s de demonio.mp3)
    const buf = samples.get('demonio');
    if (buf) { const dur = 2.5 + Math.random() * 1.5; playSample('demonio', o, { offset: Math.random() * Math.max(0, buf.duration - dur), dur, fade: 0.25, gain: 1.518, /* +20% */ rate: 0.92 + Math.random() * 0.16 }); }
    return;
  }
  // Pasos de algo que anda por la casa: un pedacito de pasos.mp3, más grave si es pesado.
  if (name === 'steps' || name === 'heavystep') {
    const buf = samples.get('pasos');
    if (buf) { const dur = name === 'steps' ? 1.8 : 0.8; playSample('pasos', o, { offset: Math.random() * Math.max(0, buf.duration - dur), dur, fade: 0.15, gain: 0.6, rate: name === 'heavystep' ? 0.7 : 0.9 }); }
    return;
  }
  if (name === 'collect') { playSample('recolectar', o, { gain: 1 }); return; }
  if (name === 'door' || name === 'doorcreak') { playSample('puerta-abierta', o, { gain: 0.9 }); return; }
  if (name === 'locked') { playSample('puerta-cerrada', o, { gain: 0.75 }); return; }
  if (name === 'doorclose' || name === 'knock') { playSample('puerta-cerrada', o, { gain: 0.85 }); return; }
  if (name === 'slam') { playSample('puerta-cerrada', o, { gain: 1.2 }); return; }
  // Todo lo demás (respiración, roces, golpes de aire, chispazos, latidos...) era ruido fabricado: ya no suena.
}
