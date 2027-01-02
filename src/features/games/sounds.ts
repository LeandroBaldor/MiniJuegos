// Efectos de sonido de los juegos, generados con Web Audio (sin archivos de audio).
// El contexto se crea recién con un clic o una tecla: los navegadores no dejan sonar nada antes.
import { AMBIENT_CHANNELS, type AmbientChannel } from './trepaSound';
import { LAVA_CHANNELS, type LavaChannel } from './lavaSound';
import { STORM_CHANNELS, type StormChannel } from './sharkSound';
import { INVASION_CHANNELS, type InvasionChannel } from './invasionSound';
import bombaUrl from './assets/sonidos/bomba.mp3';
import personaCaeUrl from './assets/sonidos/persona-cae.mp3';
import t800Url from './assets/sonidos/t800.mp3';
import lluviaUrl from './assets/sonidos/lluvia.mp3';
import tiburonAtacaUrl from './assets/sonidos/tiburon-ataca.mp3';
import gameOverUrl from './assets/sonidos/game-over.mp3';
import ganasteUrl from './assets/sonidos/ganaste.mp3';
import jugarUrl from './assets/sonidos/jugar.mp3';
import golUrl from './assets/sonidos/gol.mp3';
import penPasosUrl from './assets/sonidos/pen-pasos.mp3';
import kfuPasosUrl from './assets/sonidos/kfu-pasos.mp3';
import kfuTravesanoUrl from './assets/sonidos/kfu-travesano.mp3';
import kfuFuegosUrl from './assets/sonidos/kfu-fuegos.mp3';
import penPelotaUrl from './assets/sonidos/pen-pelota.mp3';
import penAtajaUrl from './assets/sonidos/pen-arquero-ataja.mp3';
import penRedUrl from './assets/sonidos/pen-red.mp3';
import penBoomUrl from './assets/sonidos/pen-explosion-jugador.mp3';
import penBoomBodyUrl from './assets/sonidos/pen-explosion-sangre.mp3';
import penArmUrl from './assets/sonidos/pen-t800-mov.mp3';
import penArmEndUrl from './assets/sonidos/pen-t800-fin.mp3';
import penHeadUrl from './assets/sonidos/pen-cabeza.mp3';
import penAshUrl from './assets/sonidos/pen-cenizas.mp3';
import penElectricUrl from './assets/sonidos/pen-electricidad.mp3';
import penFreezeUrl from './assets/sonidos/pen-congelamiento.mp3';
import penUfoUrl from './assets/sonidos/pen-ovni.mp3';
import invNodrizaUrl from './assets/sonidos/invasion-nave-nodriza.mp3';
import invOvniUrl from './assets/sonidos/invasion-ovni-nodriza.mp3';
import invOvniLlegaUrl from './assets/sonidos/invasion-ovni-nodriza-llega.mp3';
import invCorazonUrl from './assets/sonidos/invasion-corazon.mp3';
import radioH10Url from './assets/sonidos/invasion-radio-humanos-10.mp3';
import radioH20Url from './assets/sonidos/invasion-radio-humanos-20.mp3';
import radioH30Url from './assets/sonidos/invasion-radio-humanos-30.mp3';
import radioBombsRightUrl from './assets/sonidos/invasion-radio-bombas-derecha.mp3';
import radioBombsLeftUrl from './assets/sonidos/invasion-radio-bombas-izquierda.mp3';
import radioAheadUrl from './assets/sonidos/invasion-radio-mas-alienigenas.mp3';
import radioMotherUrl from './assets/sonidos/invasion-radio-nave-nodriza.mp3';
import radioUfoDownUrl from './assets/sonidos/invasion-radio-ovni-derribado.mp3';
import penUfoShotUrl from './assets/sonidos/pen-ovni-dispara.mp3';
import penFireworksUrl from './assets/sonidos/pen-fuegos-artificiales.mp3';
import penGiantStepUrl from './assets/sonidos/pen-paso-gigante.mp3';
import penScreamUrl from './assets/sonidos/pen-grito.mp3';
import { FINAL_END_AT, FINAL_SHOT_AT } from './kombatPenalties';
import { DEATH_AT, DEATH_LENGTH, type PenDeathType } from './kombatPenalties';
import hinchadaUrl from './assets/sonidos/hinchada.mp3';
import patadaUrl from './assets/sonidos/patada.mp3';
import trueno1Url from './assets/sonidos/trueno-1.mp3';
import trueno2Url from './assets/sonidos/trueno-2.mp3';
import trueno3Url from './assets/sonidos/trueno-3.mp3';
import lavaUrl from './assets/sonidos/lava.mp3';
import helicopteroUrl from './assets/sonidos/helicoptero.mp3';
import fuegoUrl from './assets/sonidos/fuego.mp3';
import personaQuemaUrl from './assets/sonidos/persona-quema.mp3';
import lavaAscensorUrl from './assets/sonidos/lava-ascensor.mp3';
import lavaElectricidadUrl from './assets/sonidos/lava-electricidad.mp3';
import lavaPersonaFuegoUrl from './assets/sonidos/lava-persona-fuego.mp3';
import lavaSirenaUrl from './assets/sonidos/lava-sirena.mp3';
import invTiroUrl from './assets/sonidos/invasion-tiro.mp3';
import invSangreAlienUrl from './assets/sonidos/invasion-sangre-alien.mp3';
import invSangreHumanoUrl from './assets/sonidos/invasion-sangre-humano.mp3';
import invBombaUrl from './assets/sonidos/invasion-bomba.mp3';
import invAutosUrl from './assets/sonidos/invasion-autos.mp3';
import invPajarosUrl from './assets/sonidos/invasion-pajaros.mp3';
import invPersonasUrl from './assets/sonidos/invasion-personas.mp3';
import invAmetralladoraUrl from './assets/sonidos/invasion-ametralladora.mp3';
import invBazookaVueloUrl from './assets/sonidos/invasion-bazooka-vuelo.mp3';
import invBazookaBoomUrl from './assets/sonidos/invasion-bazooka-explosion.mp3';
// La voz de cada especie (voz_<especie>.mp3 del usuario), mismo orden que `ALIEN_KINDS`.
import vozGrisUrl from './assets/sonidos/invasion-voz-gris.mp3';
import vozAnfibioUrl from './assets/sonidos/invasion-voz-anfibio.mp3';
import vozBrutoxUrl from './assets/sonidos/invasion-voz-brutox.mp3';
import vozEsporalUrl from './assets/sonidos/invasion-voz-esporal.mp3';
import vozMantisUrl from './assets/sonidos/invasion-voz-mantis.mp3';
import vozReptilianoUrl from './assets/sonidos/invasion-voz-reptiliano.mp3';
const ALIEN_VOICES = [vozGrisUrl, vozAnfibioUrl, vozBrutoxUrl, vozEsporalUrl, vozMantisUrl, vozReptilianoUrl];
export const ALIEN_VOICE_SECONDS = [2.14, 5.04, 3.76, 4.26, 0.63, 2.3]; // lo que dura cada voz
import invMusica1Url from './assets/sonidos/invasion-musica-1-predator.mp3';
import invMusica2Url from './assets/sonidos/invasion-musica-2-rambo.mp3';
import invMusica3Url from './assets/sonidos/invasion-musica-3-terminator.mp3';
import invRecargaUrl from './assets/sonidos/invasion-recarga.mp3';
import invGritoHombreUrl from './assets/sonidos/invasion-grito-hombre.mp3';
import invGritoMujerUrl from './assets/sonidos/invasion-grito-mujer.mp3';
import invLluviaUrl from './assets/sonidos/invasion-lluvia.mp3';
import propulsorUrl from './assets/sonidos/propulsor.mp3';
import trepaCiudadUrl from './assets/sonidos/trepa-ciudad.mp3';
import trepaPajarosUrl from './assets/sonidos/trepa-pajaros.mp3';
import trepaOvniUrl from './assets/sonidos/trepa-ovni.mp3';
import trepaLaserUrl from './assets/sonidos/trepa-laser.mp3';
import trepaEngranajeUrl from './assets/sonidos/trepa-engranaje.mp3';
import trepaEscalonesUrl from './assets/sonidos/trepa-escalones.mp3';
import trepaAscensorTecUrl from './assets/sonidos/trepa-ascensor-tec.mp3';
import trepaAbducidoUrl from './assets/sonidos/trepa-abducido.mp3';
import trepaFuegoTecUrl from './assets/sonidos/trepa-fuego-tec.mp3';
import trepaLluviaUrl from './assets/sonidos/trepa-lluvia.mp3';
import trepaVientoUrl from './assets/sonidos/trepa-viento.mp3';
import trepaHelicopteroUrl from './assets/sonidos/trepa-helicoptero.mp3';
import trepaAvionUrl from './assets/sonidos/trepa-avion.mp3';
import trepaPalomasUrl from './assets/sonidos/trepa-palomas.mp3';
import trepaAscensorUrl from './assets/sonidos/trepa-ascensor.mp3';
import trepaFuegoUrl from './assets/sonidos/trepa-fuego.mp3';
import trepaGroundImpactUrl from './assets/trepaluna/golpe_persona.mp3';
import trepaGritoUrl from './assets/sonidos/trepa-grito.mp3';
import agujeroNegroUrl from './assets/sonidos/agujero-negro.mp3';
import laserUrl from './assets/sonidos/laser.mp3';
import monstruoUrl from './assets/sonidos/monstruo-pez.mp3';
import puertaUrl from './assets/sonidos/puerta.mp3';
import explosionUrl from './assets/sonidos/explosion.mp3';
import gusanoUrl from './assets/sonidos/gusano.mp3';
import pasosUrl from './assets/sonidos/pasos.mp3';
import musicaGravedadUrl from './assets/sonidos/musica-gravedad.mp3';
import kbAroUrl from './assets/sonidos/kb-aro.mp3';
import kbRedUrl from './assets/sonidos/kb-red.mp3';
import kbDobleUrl from './assets/sonidos/kb-doble.mp3';
import kbTripleUrl from './assets/sonidos/kb-triple.mp3';
import kbAireUrl from './assets/sonidos/kb-pelota-aire.mp3';
import kbReboteUrl from './assets/sonidos/kb-rebote.mp3';
import kbAbucheoUrl from './assets/sonidos/kb-abucheo.mp3';
import kbFestejoUrl from './assets/sonidos/kb-festejo.mp3';
import kbPasoUrl from './assets/sonidos/kb-zapatillas-paso.mp3';
import kbSaltoUrl from './assets/sonidos/kb-zapatillas-salto.mp3';

type WithWebkit = typeof globalThis & { webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let ambient: Record<AmbientChannel, { gain: GainNode; max: number }> | null = null;
let master: AudioNode | null = null;

export function unlockSounds() {
  try {
    const Ctor = globalThis.AudioContext ?? (globalThis as WithWebkit).webkitAudioContext;
    if (!Ctor) return;
    ctx ??= new Ctor();
    if (ctx.state !== 'running') void ctx.resume(); // también si Safari lo dejó "interrumpido"
    master ??= limiter(ctx);
  } catch { /* sin audio: el juego sigue en silencio */ }
}

// Todo pasa por un limitador, así varios sonidos juntos no saturan. Después del limitador, un volumen general
// (`setSoundsVolume`: Invasión lo baja un 25% mientras se juega, para que se escuche más la música).
let soundsVolume = 1, volumeNode: GainNode | null = null;
function limiter(c: AudioContext) {
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.2;
  volumeNode = c.createGain(); volumeNode.gain.value = soundsVolume;
  comp.connect(volumeNode).connect(c.destination);
  return comp;
}
export function setSoundsVolume(v: number) {
  soundsVolume = v;
  if (volumeNode && ctx) volumeNode.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
}
const out = (c: AudioContext) => master ?? c.destination;
// Si el navegador pausó el audio (por ejemplo, al cambiar de pestaña o bloquear la pantalla), lo reactiva;
// ese sonido se pierde, pero los siguientes ya suenan.
const running = () => {
  if (!ctx) return null;
  if (ctx.state === 'running') return ctx;
  void ctx.resume().catch(() => { /* el navegador no lo dejó: se reintenta con el próximo sonido */ });
  return null;
};

function noiseBuffer(c: AudioContext) {
  if (noise) return noise;
  noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}
const noiseSource = (c: AudioContext, loop = true) => { const s = c.createBufferSource(); s.buffer = noiseBuffer(c); s.loop = loop; return s; };
const filter = (c: AudioContext, type: BiquadFilterType, frequency: number, Q = 1) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = Q; return f; };
const osc = (c: AudioContext, type: OscillatorType, frequency: number) => { const o = c.createOscillator(); o.type = type; o.frequency.value = frequency; return o; };
// Hace "temblar" un parámetro (volumen o tono) a cierta velocidad, para que el sonido tenga vida.
function wobble(c: AudioContext, param: AudioParam, rate: number, depth: number, type: OscillatorType = 'sine') {
  const lfo = osc(c, type, rate), amount = c.createGain();
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
}

// Sonidos de ambiente: suenan siempre, en silencio, y se suben según lo cerca que esté cada objeto.
type Channel = { gain: GainNode; max: number };
function ambientChannel(c: AudioContext, max: number, make: (out: GainNode) => void): Channel {
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.connect(out(c));
  make(gain);
  return { gain, max };
}
function buildAmbient(c: AudioContext) {
  const channel = (max: number, make: (out: GainNode) => void) => ambientChannel(c, max, make);
  // El clima de Trepaluna (grabaciones que se repiten sin corte; mientras cargan, un ruido parecido).
  const noisy = (type: BiquadFilterType, f: number, level: number) => (out: GainNode) => { const n = noiseSource(c), fl = filter(c, type, f), g = c.createGain(); g.gain.value = level; n.connect(fl).connect(g).connect(out); n.start(); };
  return {
    // La ciudad: tránsito, bocinas y gente (hasta los 1.000 m).
    city: channel(1, out => recorded(c, trepaCiudadUrl, 1.7, out, noisy('lowpass', 500, 0.15))),
    // Zona tecnológica: los láseres prendidos, los engranajes, los escalones que aparecen y desaparecen
    // (mientras están) y los elevadores mecánicos (pistones).
    laser: channel(0.7, out => recorded(c, trepaLaserUrl, 1, out, () => {})),
    gear: channel(0.75, out => recorded(c, trepaEngranajeUrl, 1, out, () => {})),
    blink: channel(0.6, out => recorded(c, trepaEscalonesUrl, 1, out, () => {})),
    piston: channel(0.7, out => recorded(c, trepaAscensorTecUrl, 1, out, () => {})),
    // Entre los 1.000 y los 2.000 m: pájaros cantando.
    birdsong: channel(0.8, out => recorded(c, trepaPajarosUrl, 1, out, () => {})),
    // Pisos que suben y bajan como ascensor: la grabación del ascensor.
    lift: channel(0.7, out => recorded(c, trepaAscensorUrl, 0.9, out, noisy('lowpass', 300, 0.2))),
    // La lluvia fuerte de la tormenta (de 2.000 a 3.000 m).
    rain: channel(1, out => recorded(c, trepaLluviaUrl, 1.1, out, noisy('highpass', 1500, 0.3))),
    // El viento fuerte de arriba (desde los 3.000 m).
    gale: channel(0.5, out => recorded(c, trepaVientoUrl, 0.95, out, noisy('bandpass', 400, 0.35))),
    // Fuego: un rugido grave con chisporroteo.
    fire: channel(0.12, out => { // (más bajo: cuando se prende suena la llamarada grabada, ver playFlame)
      const roar = noiseSource(c), body = filter(c, 'lowpass', 700);
      roar.connect(body).connect(out); roar.start();
      const crackle = noiseSource(c), hi = filter(c, 'bandpass', 2600, 3), level = c.createGain();
      level.gain.value = 0.25; wobble(c, level.gain, 9, 0.25, 'square');
      crackle.connect(hi).connect(level).connect(out); crackle.start();
    }),
    // Pisos que van y vienen, montacargas y engranajes: un motor grave que vibra.
    motor: channel(0.4, out => {
      const engine = osc(c, 'sawtooth', 58), low = filter(c, 'lowpass', 320), level = c.createGain();
      level.gain.value = 0.7; wobble(c, level.gain, 7, 0.3);
      engine.connect(low).connect(level).connect(out); engine.start();
    }),
    // Cinta transportadora: un traqueteo rápido.
    conveyor: channel(0.45, out => {
      const rattle = noiseSource(c), band = filter(c, 'bandpass', 1100, 4), level = c.createGain();
      level.gain.value = 0.5; wobble(c, level.gain, 14, 0.5, 'square');
      rattle.connect(band).connect(level).connect(out); rattle.start();
    }),
    // Bola de demolición: el "fsss" del aire al pasar.
    swing: channel(0.75, out => {
      const air = noiseSource(c), band = filter(c, 'bandpass', 450, 1.2);
      air.connect(band).connect(out); air.start();
    }),
    // Pájaros: piídos cortos que van y vienen.
    // Palomas: la grabación del arrullo y el aleteo (mientras carga, el piído sintetizado).
    bird: channel(0.8, out => recorded(c, trepaPalomasUrl, 1.6, out, out => {
      const tweet = osc(c, 'sine', 3000), gate = c.createGain(), pattern = c.createGain();
      wobble(c, tweet.frequency, 9, 900, 'sawtooth');
      gate.gain.value = 0.5; wobble(c, gate.gain, 2.6, 0.5, 'square');
      pattern.gain.value = 0.5; wobble(c, pattern.gain, 0.55, 0.5, 'square');
      tweet.connect(gate).connect(pattern).connect(out); tweet.start();
    })),
    // Aviones: el rugido grave del motor al pasar.
    // Aviones: la grabación del motor del avión.
    plane: channel(0.85, out => recorded(c, trepaAvionUrl, 0.8, out, out => {
      const jet = noiseSource(c), body = filter(c, 'lowpass', 650);
      jet.connect(body).connect(out); jet.start();
      const engine = osc(c, 'sawtooth', 74), low = filter(c, 'lowpass', 380), level = c.createGain();
      level.gain.value = 0.5; wobble(c, level.gain, 3, 0.15);
      engine.connect(low).connect(level).connect(out); engine.start();
    })),
    // Drones: zumbido agudo de hélices.
    drone: channel(0.2, out => {
      const buzz = osc(c, 'sawtooth', 260), low = filter(c, 'lowpass', 1600);
      wobble(c, buzz.frequency, 24, 22);
      buzz.connect(low).connect(out); buzz.start();
    }),
    // Meteoritos: un estruendo grave que chisporrotea.
    meteor: channel(0.6, out => {
      const rumble = noiseSource(c), low = filter(c, 'lowpass', 220);
      rumble.connect(low).connect(out); rumble.start();
      const crackle = noiseSource(c), band = filter(c, 'bandpass', 1500, 2), level = c.createGain();
      level.gain.value = 0.2; wobble(c, level.gain, 17, 0.2, 'square');
      crackle.connect(band).connect(level).connect(out); crackle.start();
    }),
    // Láseres y rayos: zumbido eléctrico.
    electric: channel(0.22, out => {
      const zap = osc(c, 'square', 120), band = filter(c, 'bandpass', 1800, 2), level = c.createGain();
      level.gain.value = 0.75; wobble(c, level.gain, 31, 0.25, 'square');
      zap.connect(band).connect(level).connect(out); zap.start();
    }),
    // Ventiladores: viento.
    wind: channel(0.65, out => {
      const air = noiseSource(c), low = filter(c, 'lowpass', 480), level = c.createGain();
      level.gain.value = 0.8; wobble(c, level.gain, 0.7, 0.2);
      air.connect(low).connect(level).connect(out); air.start();
    }),
    // Imanes y teletransportadores: un zumbido grave y parejo.
    hum: channel(0.3, out => {
      for (const f of [110, 221]) { const tone = osc(c, 'sine', f); tone.connect(out); tone.start(); }
    }),
    // Globo aerostático: el "fwoosh" del quemador de gas (fuerte cuando sube).
    balloon: channel(0.7, out => {
      const gas = noiseSource(c), band = filter(c, 'bandpass', 360, 0.8), level = c.createGain();
      level.gain.value = 0.8; wobble(c, level.gain, 13, 0.2);
      gas.connect(band).connect(level).connect(out); gas.start();
    }),
    // Dirigible: el golpeteo grave de la hélice.
    propeller: channel(0.5, out => {
      const engine = osc(c, 'sawtooth', 46), low = filter(c, 'lowpass', 260), chop = c.createGain();
      chop.gain.value = 0.5; wobble(c, chop.gain, 16, 0.5);
      engine.connect(low).connect(chop).connect(out); engine.start();
    }),
    // Baldosas voladoras: el zumbido de sus helicitas.
    // Baldosas voladoras (escalones con ventiladores): la grabación del helicóptero.
    hover: channel(0.6, out => recorded(c, trepaHelicopteroUrl, 0.8, out, out => {
      const whir = osc(c, 'sawtooth', 330), low = filter(c, 'lowpass', 1500), level = c.createGain();
      wobble(c, whir.frequency, 1.5, 15);
      level.gain.value = 0.6; wobble(c, level.gain, 38, 0.4);
      whir.connect(low).connect(level).connect(out); whir.start();
    })),
    // Pistones y bloques tecnológicos: aire comprimido y un zumbido hidráulico.
    hydraulic: channel(0.35, out => {
      const hiss = noiseSource(c), hi = filter(c, 'highpass', 2200), level = c.createGain();
      level.gain.value = 0.5; wobble(c, level.gain, 1.1, 0.4);
      hiss.connect(hi).connect(level).connect(out); hiss.start();
      const pump = osc(c, 'sine', 90); pump.connect(out); pump.start();
    }),
    // Ovnis y satélites: el clásico sonido ondulante de ciencia ficción.
    ufo: channel(0.8, out => recorded(c, trepaOvniUrl, 1, out, out => { // la grabación del ovni (mientras carga, el ondulante clásico)
      const quiet = c.createGain(); quiet.gain.value = 0.18; quiet.connect(out);
      for (const [f, rate, depth] of [[520, 7, 120], [780, 5, 60]]) { const tone = osc(c, 'sine', f); wobble(c, tone.frequency, rate, depth); tone.connect(quiet); tone.start(); }
    })),
  };
}

// levels: cuánto se escucha cada objeto (0 a 1); null apaga todo el ambiente (pausa, fin de partida).
export function setAmbient(levels: Record<AmbientChannel, number> | null) {
  if (!ctx || (!ambient && !levels)) return;
  ambient ??= buildAmbient(ctx); // se arma recién cuando un juego lo usa (Trepaluna)
  const t = ctx.currentTime;
  for (const name of AMBIENT_CHANNELS) {
    const { gain, max } = ambient[name];
    gain.gain.setTargetAtTime(levels ? levels[name] * max : 0, t, levels ? 0.08 : 0.03);
  }
}

// ---------- Sonidos de evento ----------
// Un tono que va de una frecuencia a otra, con un golpe de volumen al principio que se apaga.
function tone(c: AudioContext, type: OscillatorType, from: number, to: number, start: number, length: number, volume: number) {
  const o = osc(c, type, from), gain = c.createGain();
  o.frequency.setValueAtTime(from, start);
  o.frequency.exponentialRampToValueAtTime(to, start + length * 0.8);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(gain).connect(out(c));
  o.start(start);
  o.stop(start + length + 0.02);
}
function burst(c: AudioContext, type: BiquadFilterType, frequency: number, start: number, length: number, volume: number) {
  const s = noiseSource(c, false), f = filter(c, type, frequency), gain = c.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  s.connect(f).connect(gain).connect(out(c));
  s.start(start);
  s.stop(start + length + 0.02);
}

// Salto: un "boing" corto que sube de tono.
export function playJump(volume = 0.35) {
  const c = running(); if (!c) return;
  tone(c, 'square', 330, 760, c.currentTime, 0.14, volume);
}
// Trampolín: como una cama elástica. Primero el "thump" grave de la lona y después el "boooing" del
// resorte, que sube de tono y vibra cada vez menos hasta apagarse.
export function playTramp() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 120, 50, t, 0.18, 0.8); // la lona
  for (const [type, mult, volume] of [['triangle', 1, 0.6], ['sine', 2, 0.15]] as const) {
    const o = osc(c, type, 170 * mult), gain = c.createGain(), lfo = osc(c, 'sine', 11), depth = c.createGain();
    o.frequency.setValueAtTime(170 * mult, t + 0.03);
    o.frequency.exponentialRampToValueAtTime(430 * mult, t + 0.15);
    o.frequency.exponentialRampToValueAtTime(360 * mult, t + 0.8);
    depth.gain.setValueAtTime(90 * mult, t + 0.05); // la vibración del resorte, que se va calmando
    depth.gain.exponentialRampToValueAtTime(1, t + 0.8);
    lfo.connect(depth).connect(o.frequency);
    gain.gain.setValueAtTime(0.0001, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    o.connect(gain).connect(out(c));
    o.start(t + 0.03); lfo.start(t + 0.03); o.stop(t + 0.9); lfo.stop(t + 0.9);
  }
}
// Ladrillos o vidrio que se desarman.
export function playCrumble() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 4; i++) burst(c, 'bandpass', 900 + i * 500, t + i * 0.06, 0.12, 0.7);
}
// Te chocó un pájaro, un dron o la bola: un golpe seco.
export function playKnock() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 180, 60, t, 0.18, 0.8);
  burst(c, 'lowpass', 1200, t, 0.08, 0.7);
}
// Teletransportador: un barrido de ciencia ficción.
export function playTeleport() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 300, 1800, t, 0.3, 0.5);
  tone(c, 'triangle', 1800, 300, t + 0.12, 0.3, 0.3);
}
// Perder: quemado (llamarada) o electrocutado (chispazo), y en todos los casos un grito corto mientras cae.
export function playLose(reason: 'burn' | 'zap' | 'fall') {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  if (reason === 'burn') burst(c, 'lowpass', 900, t, 0.7, 0.9);
  else if (reason === 'zap') { tone(c, 'sawtooth', 1400, 90, t, 0.35, 0.5); burst(c, 'highpass', 3000, t, 0.25, 0.5); }
  // El grito al caer: la grabación (si todavía no cargó, el grito sintetizado).
  if (!playSample(trepaGritoUrl, 1.4, reason === 'fall' ? 0 : 0.12)) scream(c, t + (reason === 'fall' ? 0 : 0.12));
}
// Un "¡aaah!" corto: una voz sintética (cuerdas vocales + resonancias de la boca) que baja de tono.
// pitch: más agudo o más grave (cada persona grita distinto); volume: según lo lejos que esté.
function scream(c: AudioContext, start: number, pitch = 1, volume = 0.9) {
  const voice = osc(c, 'sawtooth', 620 * pitch), gain = c.createGain();
  voice.frequency.setValueAtTime(620 * pitch, start);
  voice.frequency.exponentialRampToValueAtTime(700 * pitch, start + 0.12);
  voice.frequency.exponentialRampToValueAtTime(300 * pitch, start + 0.75);
  wobble(c, voice.frequency, 7, 18 * pitch);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.04);
  gain.gain.setValueAtTime(volume, start + 0.5);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.8);
  voice.connect(gain);
  for (const [f, q, level] of [[800, 6, 1], [1200, 7, 0.7], [2600, 8, 0.25]]) {
    const formant = filter(c, 'bandpass', f, q), amount = c.createGain();
    amount.gain.value = level;
    gain.connect(formant).connect(amount).connect(out(c));
  }
  voice.start(start); voice.stop(start + 0.85);
}
// GAME OVER: la musiquita triste de los videojuegos viejos (cuatro notas que bajan y la última tiembla).
// thud: un golpe antes de la música (en Trepaluna, el personaje contra la calle).
// thud: un golpe antes (en Trepaluna, el personaje contra la calle). Suena la grabación de GAME OVER; mientras
// carga, la musiquita sintetizada.
export function playGameOver(thud = false) {
  whenRunning(c => {
    if (thud) burst(c, 'lowpass', 300, c.currentTime, 0.25, 0.8);
    if (!playSample(gameOverUrl, 0.9, thud ? 0.2 : 0)) gameOverTune(c);
  });
}
function gameOverTune(c: AudioContext) {
  const t = c.currentTime;
  const notes: [number, number, number][] = [[392, 0.25, 0.22], [370, 0.5, 0.22], [349, 0.75, 0.22], [330, 1.0, 0.9]];
  for (const [f, at, length] of notes) {
    const o = osc(c, 'square', f), gain = c.createGain(), s = t + at;
    if (length > 0.5) wobble(c, o.frequency, 6, 8);
    gain.gain.setValueAtTime(0.0001, s);
    gain.gain.exponentialRampToValueAtTime(0.28, s + 0.01);
    gain.gain.setValueAtTime(0.28, s + length * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.0001, s + length);
    o.connect(gain).connect(out(c));
    o.start(s); o.stop(s + length + 0.02);
  }
}
// Llegar a la Luna: un acorde que sube.
export function playWin() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => tone(c, 'square', f, f, t + i * 0.13, 0.35, 0.3));
}

// ---------- SkynetBall ----------
// Sonidos grabados (archivos .mp3): se cargan una sola vez y se reproducen por el mismo limitador que el resto.
const samples = new Map<string, AudioBuffer | 'loading'>();
// Para decodificar los archivos antes del primer clic (cuando todavía no hay audio) alcanza con un contexto
// "fuera de línea", que no hace ruido: así el sonido de "Jugar" ya está listo cuando lo tocás.
let offline: BaseAudioContext | null = null;
function decoder(): BaseAudioContext | null {
  if (ctx) return ctx;
  if (offline) return offline;
  const Offline = globalThis.OfflineAudioContext as typeof OfflineAudioContext | undefined;
  if (!Offline) return null;
  try { offline = new Offline(1, 1, 44100); } catch { return null; }
  return offline;
}
function loadSample(url: string) {
  const c = decoder();
  if (!c || samples.has(url)) return;
  samples.set(url, 'loading');
  fetch(url).then(r => r.arrayBuffer()).then(data => c.decodeAudioData(data)).then(buffer => { samples.set(url, buffer); })
    .catch(() => { samples.delete(url); }); // si falla, se reintenta la próxima vez y mientras suena el sintetizado
}
export function preloadSkynetSounds() { loadSample(t800Url); loadSample(personaCaeUrl); }
// Devuelve false si el archivo todavía no está listo (entonces suena el sonido sintetizado de respaldo).
function playSample(url: string, volume: number, delay = 0, rate = 1) {
  const c = running(), buffer = samples.get(url);
  if (!c || !(buffer instanceof AudioBuffer)) { loadSample(url); return false; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; source.playbackRate.value = rate; gain.gain.value = volume;
  source.connect(gain).connect(out(c)); source.start(c.currentTime + delay);
  return true;
}

// Si el audio todavía se está activando (recién se tocó "Jugar"), espera un instante y suena igual.
function whenRunning(play: (c: AudioContext) => void) {
  if (!ctx) return;
  if (ctx.state === 'running') { play(ctx); return; }
  void ctx.resume().then(() => { if (ctx?.state === 'running') play(ctx); }).catch(() => { /* sin audio */ });
}

// Enceste: un "¡tiling!" agudo y brillante, cuatro notas que suben con un destello al final.
export function playScore() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  [1319, 1760, 2217, 2637].forEach((f, i) => { tone(c, 'triangle', f, f, t + i * 0.06, 0.22, 0.32); tone(c, 'sine', f * 2, f * 2, t + i * 0.06, 0.12, 0.08); });
  tone(c, 'sine', 3520, 4186, t + 0.26, 0.35, 0.18);
}

// La persona cae: corto. Un golpe seco contra el piso y una salpicadura leve de sangre.
// hard (0 a 1): qué tan fuerte cayó.
export function playSplat(hard: number) {
  if (playSample(personaCaeUrl, 0.75 + hard * 0.25)) return; // el sonido grabado de la caída
  const c = running(); if (!c) return;
  const t = c.currentTime, k = 0.6 + hard * 0.4;
  tone(c, 'sine', 105, 50, t, 0.15, 3.4 * k); // el golpe
  burst(c, 'lowpass', 420, t, 0.07, 2.8 * k);
  const wet = noiseSource(c, false), band = filter(c, 'bandpass', 1500, 1.3), gain = c.createGain(); // salpicadura leve
  band.frequency.setValueAtTime(1500, t + 0.02); band.frequency.exponentialRampToValueAtTime(700, t + 0.13);
  gain.gain.setValueAtTime(0.0001, t + 0.015); gain.gain.exponentialRampToValueAtTime(0.3 * k, t + 0.03); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  wet.connect(band).connect(gain).connect(out(c)); wet.start(t + 0.015); wet.stop(t + 0.16);
}

// La persona pega en el borde del tacho de metal: un "clonk" seco y el metal del tacho que vibra un instante.
let lastBinHit = -1;
export function playBinHit() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  if (t - lastBinHit < 0.15) return; // si queda rodando sobre el borde, no repite el golpe
  lastBinHit = t;
  tone(c, 'sine', 210, 90, t, 0.12, 0.7);
  burst(c, 'bandpass', 1400, t, 0.05, 0.6);
  for (const [f, vol, length] of [[520, 0.35, 0.45], [1240, 0.2, 0.35], [2110, 0.12, 0.25], [3370, 0.06, 0.15]]) tone(c, 'sine', f, f * 0.97, t + 0.003, length, vol);
}

// Silbato de árbitro al empezar cada cuarto: un pitido agudo con el trino de la bolita.
export function playWhistle(pattern: [number, number][] = [[0, 0.18], [0.24, 0.55]]) {
  whenRunning(c => {
    const t = c.currentTime;
    for (const [at, length] of pattern) {
      const o = osc(c, 'sine', 2900), gain = c.createGain(), s = t + at;
      wobble(c, o.frequency, 32, 220, 'square'); // la bolita adentro del silbato
      gain.gain.setValueAtTime(0.0001, s); gain.gain.exponentialRampToValueAtTime(0.32, s + 0.02);
      gain.gain.setValueAtTime(0.32, s + length * 0.8); gain.gain.exponentialRampToValueAtTime(0.0001, s + length);
      o.connect(gain).connect(out(c)); o.start(s); o.stop(s + length + 0.02);
      burst(c, 'highpass', 4000, s, length * 0.9, 0.05); // el soplido
    }
  });
}

// Brazo robótico al tirar, como el T-800 de Terminator: el servomotor agudo y eléctrico que sube de tono
// (con un zumbido metálico y algo de suciedad), un motor grave debajo y un "ker-chunk" pesado de metal con
// un soplido de hidráulica cuando el brazo se frena al soltar.
function grit(c: AudioContext, amount: number) {
  const shaper = c.createWaveShaper(), curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * amount) / Math.tanh(amount); }
  shaper.curve = curve;
  return shaper;
}
export function playRobotThrow() {
  if (playSample(t800Url, 0.35)) return; // el sonido grabado del T-800
  const c = running(); if (!c) return;
  const t = c.currentTime, turn = 0.2;
  // Servo: dos osciladores apenas desafinados, con un vibrato rápido y eléctrico, sucios y resonantes.
  const band = filter(c, 'bandpass', 1500, 3), dirt = grit(c, 3), sg = c.createGain();
  for (const [type, detune] of [['sawtooth', 0], ['square', 14]] as const) {
    const o = osc(c, type, 820); o.detune.value = detune;
    o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(1650, t + turn * 0.8); o.frequency.exponentialRampToValueAtTime(1450, t + turn);
    wobble(c, o.frequency, 72, 35);
    o.connect(dirt); o.start(t); o.stop(t + turn + 0.04);
  }
  sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.42, t + 0.015); sg.gain.setValueAtTime(0.42, t + turn - 0.03); sg.gain.exponentialRampToValueAtTime(0.0001, t + turn + 0.02);
  dirt.connect(band).connect(sg).connect(out(c));
  // Motor grave debajo.
  const motor = osc(c, 'sawtooth', 62), low = filter(c, 'lowpass', 420), mg = c.createGain();
  motor.frequency.setValueAtTime(62, t); motor.frequency.exponentialRampToValueAtTime(96, t + turn);
  mg.gain.setValueAtTime(0.0001, t); mg.gain.exponentialRampToValueAtTime(0.4, t + 0.03); mg.gain.exponentialRampToValueAtTime(0.0001, t + turn + 0.03);
  motor.connect(low).connect(mg).connect(out(c)); motor.start(t); motor.stop(t + turn + 0.05);
  // Ker-chunk: golpe grave, chasquido metálico y metal que vibra un instante.
  const lock = t + turn;
  tone(c, 'sine', 140, 55, lock, 0.16, 1.1);
  burst(c, 'bandpass', 2400, lock, 0.035, 0.9);
  burst(c, 'lowpass', 700, lock + 0.035, 0.06, 0.7);
  for (const [f, vol, length] of [[960, 0.22, 0.22], [1730, 0.14, 0.18], [2890, 0.08, 0.12]]) tone(c, 'sine', f, f * 0.98, lock, length, vol);
  burst(c, 'highpass', 4500, lock + 0.05, 0.16, 0.18); // hidráulica
}

// Ventilador de la oficina: motor y aspas; level 0 lo apaga.
let fan: GainNode | null = null;
export function setFanSound(level: number) {
  if (!ctx || (!fan && level <= 0)) return;
  if (!fan) {
    fan = ctx.createGain(); fan.gain.value = 0; fan.connect(out(ctx));
    const motor = osc(ctx, 'sawtooth', 100), low = filter(ctx, 'lowpass', 380), chop = ctx.createGain();
    chop.gain.value = 0.55; wobble(ctx, chop.gain, 22, 0.3); // las aspas
    motor.connect(low).connect(chop).connect(fan); motor.start();
    const air = noiseSource(ctx), airLow = filter(ctx, 'bandpass', 700, 0.7), airLevel = ctx.createGain();
    airLevel.gain.value = 0.9; air.connect(airLow).connect(airLevel).connect(fan); air.start();
  }
  fan.gain.setTargetAtTime(Math.max(0, level) * 0.17, ctx.currentTime, 0.15);
}

// ---------- ¡Cuidado, bloques! ----------
// Paso: un golpecito suave de zapatilla (alterna un poco el tono, como pie izquierdo y derecho).
let stepSide = 0;
export function playFootstep() {
  const c = running(); if (!c) return;
  stepSide = 1 - stepSide;
  const t = c.currentTime, f = stepSide ? 150 : 175;
  tone(c, 'sine', f, f * 0.6, t, 0.07, 0.35);
  burst(c, 'bandpass', 900, t, 0.035, 0.18);
}
// Una pieza de tetris se apoya: el "tok" seco de un bloque duro que cae. Si completó filas, una escalera de
// notas que sube (más larga cuantas más filas).
export function playBlockLand(lines: number) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 190, 75, t, 0.12, 0.6);
  burst(c, 'bandpass', 1200, t, 0.04, 0.45);
  tone(c, 'square', 420, 300, t, 0.03, 0.06);
  if (lines > 0) [523, 659, 784, 1047, 1319, 1568].slice(0, 2 + lines).forEach((f, i) => tone(c, 'square', f, f, t + 0.06 + i * 0.07, 0.14, 0.16));
}
export function preloadBlockSounds() { loadSample(bombaUrl); }
// Explosión de una bomba: el sonido grabado; si todavía no cargó, un estallido sintetizado que retumba.
export function playExplosion() {
  if (playSample(bombaUrl, 0.9)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 90, 28, t, 0.6, 1.2); // retumbo
  const blast = noiseSource(c, false), low = filter(c, 'lowpass', 2400), gain = c.createGain();
  low.frequency.setValueAtTime(2400, t); low.frequency.exponentialRampToValueAtTime(120, t + 0.8);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(1.1, t + 0.01); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  blast.connect(low).connect(gain).connect(out(c)); blast.start(t); blast.stop(t + 0.95);
  for (let i = 0; i < 6; i++) burst(c, 'highpass', 2500, t + 0.1 + Math.random() * 0.4, 0.03, 0.15); // escombros
}

// ---------- ¡El piso es de lava! ----------
let lavaAmbient: Record<LavaChannel, Channel> | null = null;
export function preloadLavaSounds() { for (const url of [lavaUrl, helicopteroUrl, lavaElectricidadUrl, fuegoUrl, personaQuemaUrl, lavaAscensorUrl, lavaPersonaFuegoUrl, lavaSirenaUrl, pasosUrl]) loadSample(url); }
// Un sonido de ambiente grabado que se repite sin corte (el mp3 deja un silencito en las puntas, se saltea).
// Mientras carga suena el sintetizado (`synth`) y, apenas está, se pasa a la grabación.
function recorded(c: AudioContext, url: string, volume: number, out: GainNode, synth: (out: GainNode) => void, loopFrom = 0.03, loopTo = 0.03) {
  const fallback = c.createGain(); fallback.connect(out);
  synth(fallback);
  whenLoaded(url, buffer => {
    const loop = c.createBufferSource(), level = c.createGain();
    loop.buffer = buffer; loop.loop = true; loop.loopStart = loopFrom; loop.loopEnd = buffer.duration - loopTo;
    level.gain.value = volume;
    loop.connect(level).connect(out); loop.start(0, loopFrom);
    fallback.gain.setTargetAtTime(0, c.currentTime, 0.3);
  });
}
function buildLavaAmbient(c: AudioContext): Record<LavaChannel, Channel> {
  const channel = (max: number, make: (out: GainNode) => void) => ambientChannel(c, max, make);
  return {
    // Lava: la grabación del burbujeo (mientras carga, un retumbo grave y espeso, burbujas que revientan
    // ("blup") y un chirrido de piedra que se quema).
    lava: channel(0.7, out => recorded(c, lavaUrl, 1.2, out, out => {
      const rumble = noiseSource(c), low = filter(c, 'lowpass', 150), level = c.createGain();
      level.gain.value = 0.9; wobble(c, level.gain, 0.4, 0.25);
      rumble.connect(low).connect(level).connect(out); rumble.start();
      for (const [f, rate, gateRate, depth] of [[170, 3.1, 2.3, 160], [230, 4.3, 1.7, 220]]) {
        const bubble = osc(c, 'sine', f), gate = c.createGain(), pattern = c.createGain();
        wobble(c, bubble.frequency, rate, depth, 'sawtooth'); // cada burbuja sube de tono al reventar
        gate.gain.value = 0.25; wobble(c, gate.gain, rate, 0.25, 'square');
        pattern.gain.value = 0.5; wobble(c, pattern.gain, gateRate * 0.31, 0.5, 'square');
        bubble.connect(gate).connect(pattern).connect(out); bubble.start();
      }
      const sizzle = noiseSource(c), hi = filter(c, 'highpass', 4500), hiss = c.createGain();
      hiss.gain.value = 0.06; wobble(c, hiss.gain, 0.9, 0.04);
      sizzle.connect(hi).connect(hiss).connect(out); sizzle.start();
    })),
    // Departamentos incendiados: la grabación del fuego (mientras carga, el rugido de las llamas y la madera
    // que cruje y chisporrotea).
    fire: channel(0.8, out => recorded(c, fuegoUrl, 1.3, out, out => {
      const roar = noiseSource(c), body = filter(c, 'lowpass', 600), level = c.createGain();
      level.gain.value = 0.85; wobble(c, level.gain, 2.3, 0.15);
      roar.connect(body).connect(level).connect(out); roar.start();
      const crackle = noiseSource(c), hi = filter(c, 'bandpass', 2800, 3), pops = c.createGain();
      pops.gain.value = 0.22; wobble(c, pops.gain, 11, 0.22, 'square'); wobble(c, pops.gain, 3.7, 0.12, 'square');
      crackle.connect(hi).connect(pops).connect(out); crackle.start();
    })),
    // Cortocircuitos: la grabación de la electricidad (mientras carga, un zumbido y chispazos que restallan).
    electric: channel(0.4, out => recorded(c, lavaElectricidadUrl, 1.5, out, out => {
      const hum = osc(c, 'sawtooth', 100), band = filter(c, 'bandpass', 900, 2), level = c.createGain();
      level.gain.value = 0.6; wobble(c, level.gain, 50, 0.3, 'square');
      hum.connect(band).connect(level).connect(out); hum.start();
      const arc = noiseSource(c), hi = filter(c, 'highpass', 3200), snap = c.createGain();
      snap.gain.value = 0.45; wobble(c, snap.gain, 17, 0.45, 'square'); wobble(c, snap.gain, 6.3, 0.3, 'square');
      arc.connect(hi).connect(snap).connect(out); arc.start();
    })),
    // Helicóptero: la grabación (mientras carga, el "chop-chop" de las palas, la turbina que silba y el motor).
    heli: channel(0.75, out => recorded(c, helicopteroUrl, 1.2, out, out => {
      const air = noiseSource(c), low = filter(c, 'lowpass', 700), chop = c.createGain();
      chop.gain.value = 0.5; wobble(c, chop.gain, 12, 0.5);
      air.connect(low).connect(chop).connect(out); air.start();
      const thump = osc(c, 'sine', 55), beat = c.createGain();
      beat.gain.value = 0.35; wobble(c, beat.gain, 12, 0.35);
      thump.connect(beat).connect(out); thump.start();
      const turbine = osc(c, 'sine', 2100), whine = c.createGain();
      whine.gain.value = 0.025; wobble(c, turbine.frequency, 0.3, 25);
      turbine.connect(whine).connect(out); turbine.start();
    })),
    // Gente prendida fuego: su propia grabación de fuego (mientras carga, un rugido de llamas sintetizado).
    burning: channel(0.7, out => recorded(c, lavaPersonaFuegoUrl, 1.2, out, out => {
      const roar = noiseSource(c), body = filter(c, 'lowpass', 700), level = c.createGain();
      level.gain.value = 0.7; wobble(c, level.gain, 3.1, 0.2);
      roar.connect(body).connect(level).connect(out); roar.start();
    })),
    // Sirena lejana: suena todo el tiempo, bajita y apagada (como a varias cuadras).
    siren: channel(0.09, out => recorded(c, lavaSirenaUrl, 1, out, () => { /* mientras carga, nada */ })),
    // Ascensor: la grabación del ascensor (mientras carga, el motor eléctrico que zumba y el cable que roza).
    elevator: channel(0.45, out => recorded(c, lavaAscensorUrl, 1.2, out, out => {
      const motor = osc(c, 'sawtooth', 82), low = filter(c, 'lowpass', 280), level = c.createGain();
      level.gain.value = 0.7; wobble(c, level.gain, 5, 0.12);
      motor.connect(low).connect(level).connect(out); motor.start();
      const cable = noiseSource(c), band = filter(c, 'bandpass', 650, 3), rub = c.createGain();
      rub.gain.value = 0.35;
      cable.connect(band).connect(rub).connect(out); cable.start();
    })),
  };
}
// levels: cuánto se escucha cada cosa (0 a 1); null apaga todo (pausa, fin de partida).
export function setLavaAmbient(levels: Record<LavaChannel, number> | null) {
  if (!ctx || (!lavaAmbient && !levels)) return;
  lavaAmbient ??= buildLavaAmbient(ctx);
  const t = ctx.currentTime;
  for (const name of LAVA_CHANNELS) {
    const { gain, max } = lavaAmbient[name];
    gain.gain.setTargetAtTime(levels ? levels[name] * max : 0, t, levels ? 0.1 : 0.03);
  }
}
// El ascensor llega a un piso: el "ding" de dos notas.
export function playElevatorDing(volume: number) {
  const c = running(); if (!c || volume <= 0.02) return;
  const t = c.currentTime;
  tone(c, 'sine', 1319, 1319, t, 0.9, 0.3 * volume);
  tone(c, 'sine', 1047, 1047, t + 0.28, 1.1, 0.3 * volume);
}
// Algo que se quema: un siseo fuerte que se apaga, chasquidos y el "fuuum" de la llamarada.
function sizzle(c: AudioContext, start: number, volume: number) {
  const hiss = noiseSource(c, false), hi = filter(c, 'highpass', 2600), gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.55 * volume, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
  hiss.connect(hi).connect(gain).connect(out(c)); hiss.start(start); hiss.stop(start + 1.55);
  burst(c, 'lowpass', 700, start, 0.6, 0.6 * volume);
  for (let i = 0; i < 7; i++) burst(c, 'bandpass', 2500 + Math.random() * 2000, start + 0.05 + Math.random() * 1.1, 0.025, 0.4 * volume);
}
// El personaje cae en la lava: un grito, el "plop" espeso al hundirse y cómo se quema.
export function playLavaFall() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  scream(c, t);
  tone(c, 'sine', 140, 40, t + 0.15, 0.35, 0.7);
  sizzle(c, t + 0.15, 1);
}
// Una persona del juego alcanzada por la lava: grita (cada una con su voz) y se quema (la grabación, un poco
// más grave o más aguda según la persona; si todavía no cargó, el siseo sintetizado).
export function playPersonBurn(volume: number, pitch: number) {
  const c = running(); if (!c || volume <= 0.03) return;
  const t = c.currentTime;
  scream(c, t, pitch, 0.9 * volume);
  const buffer = samples.get(personaQuemaUrl);
  if (!(buffer instanceof AudioBuffer)) { loadSample(personaQuemaUrl); sizzle(c, t + 0.05, volume * 0.8); return; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; source.playbackRate.value = 0.9 + (pitch - 0.8) * 0.35; gain.gain.value = 1.1 * volume;
  source.connect(gain).connect(out(c)); source.start(t + 0.05);
}

// ---------- Ciudad Tiburón ----------
let storm: Record<StormChannel, Channel> | null = null;
function buildStorm(c: AudioContext): Record<StormChannel, Channel> {
  const channel = (max: number, make: (out: GainNode) => void) => ambientChannel(c, max, make);
  return {
    // Lluvia: el siseo parejo del aguacero y gotas gruesas que golpean cerca.
    // Lluvia: la grabación (un tramo de 14 s que se repite sin que se note el corte); mientras carga, un
    // aguacero sintetizado.
    rain: channel(0.16, out => {
      const synth = c.createGain(); synth.connect(out);
      const shower = noiseSource(c), hi = filter(c, 'highpass', 500), low = filter(c, 'lowpass', 7000), level = c.createGain();
      level.gain.value = 0.8; wobble(c, level.gain, 0.23, 0.1);
      shower.connect(hi).connect(low).connect(level).connect(synth); shower.start();
      const drops = noiseSource(c), band = filter(c, 'bandpass', 3200, 2), patter = c.createGain();
      patter.gain.value = 0.3; wobble(c, patter.gain, 13, 0.2, 'square'); wobble(c, patter.gain, 7.7, 0.15, 'square');
      drops.connect(band).connect(patter).connect(synth); drops.start();
      whenLoaded(lluviaUrl, buffer => {
        const loop = c.createBufferSource(), level = c.createGain();
        loop.buffer = buffer; loop.loop = true; level.gain.value = 1.3;
        loop.connect(level).connect(out); loop.start();
        synth.gain.setTargetAtTime(0, c.currentTime, 0.3);
      });
    }),
    // Viento: un soplido grave que sube y baja, con un silbido entre los edificios.
    wind: channel(0.25, out => {
      const air = noiseSource(c), band = filter(c, 'bandpass', 480, 0.8), level = c.createGain();
      wobble(c, band.frequency, 0.17, 220);
      level.gain.value = 0.75; wobble(c, level.gain, 0.31, 0.25);
      air.connect(band).connect(level).connect(out); air.start();
      const whistle = noiseSource(c), tube = filter(c, 'bandpass', 1150, 9), soft = c.createGain();
      wobble(c, tube.frequency, 0.12, 260);
      soft.gain.value = 0.35; wobble(c, soft.gain, 0.21, 0.3);
      whistle.connect(tube).connect(soft).connect(out); whistle.start();
    }),
    // Agua en las calles: la corriente que corre, el chapoteo contra las paredes y algún gorgoteo.
    water: channel(0.45, out => {
      const flow = noiseSource(c), low = filter(c, 'lowpass', 850), level = c.createGain();
      level.gain.value = 0.75; wobble(c, level.gain, 1.3, 0.15);
      flow.connect(low).connect(level).connect(out); flow.start();
      const lap = noiseSource(c), band = filter(c, 'bandpass', 380, 1.5), slosh = c.createGain();
      slosh.gain.value = 0.4; wobble(c, slosh.gain, 0.55, 0.4);
      lap.connect(band).connect(slosh).connect(out); lap.start();
      const gurgle = osc(c, 'sine', 320), gate = c.createGain(), pattern = c.createGain();
      wobble(c, gurgle.frequency, 6, 140, 'sawtooth');
      gate.gain.value = 0.06; wobble(c, gate.gain, 6, 0.06, 'square');
      pattern.gain.value = 0.5; wobble(c, pattern.gain, 0.4, 0.5, 'square');
      gurgle.connect(gate).connect(pattern).connect(out); gurgle.start();
    }),
    // Hélice de los tiburones voladores: la grabación del helicóptero (mientras carga, el "chop-chop" de las
    // palas y el zumbido del motorcito).
    rotor: channel(2, out => recorded(c, helicopteroUrl, 1.3, out, out => {
      const air = noiseSource(c), low = filter(c, 'lowpass', 900), chop = c.createGain();
      chop.gain.value = 0.5; wobble(c, chop.gain, 16, 0.5);
      air.connect(low).connect(chop).connect(out); air.start();
      const motor = osc(c, 'sawtooth', 190), band = filter(c, 'lowpass', 1200), hum = c.createGain();
      hum.gain.value = 0.18; wobble(c, motor.frequency, 16, 12);
      motor.connect(band).connect(hum).connect(out); motor.start();
    })),
  };
}
export function setStormAmbient(levels: Record<StormChannel, number> | null) {
  if (!ctx || (!storm && !levels)) return;
  storm ??= buildStorm(ctx);
  const t = ctx.currentTime;
  for (const name of STORM_CHANNELS) {
    const { gain, max } = storm[name];
    gain.gain.setTargetAtTime(levels ? levels[name] * max : 0, t, levels ? 0.15 : 0.03);
  }
}
// Trueno: el chasquido del rayo y después un retumbo largo que rueda (más tarde y más grave si cayó lejos).
const TRUENOS = [trueno1Url, trueno2Url, trueno3Url];
export function preloadSharkSounds() { for (const url of [lluviaUrl, tiburonAtacaUrl, helicopteroUrl, ...TRUENOS]) loadSample(url); }
// Espera a que cargue una grabación y la entrega (si ya cargó, enseguida).
function whenLoaded(url: string, ready: (buffer: AudioBuffer) => void) {
  loadSample(url);
  const check = () => { const b = samples.get(url); if (b instanceof AudioBuffer) ready(b); else if (b) setTimeout(check, 250); };
  check();
}
// Trepaluna: el clima (la ciudad, la lluvia, el viento) y los truenos de la tormenta.
export function preloadTrepaSounds() { for (const url of [trepaGroundImpactUrl, trepaCiudadUrl, trepaLluviaUrl, trepaVientoUrl, trepaHelicopteroUrl, trepaAvionUrl, trepaPalomasUrl, trepaAscensorUrl, trepaFuegoUrl, trepaGritoUrl, trepaPajarosUrl, trepaOvniUrl, pasosUrl, trepaLaserUrl, trepaEngranajeUrl, trepaEscalonesUrl, trepaAscensorTecUrl, trepaAbducidoUrl, trepaFuegoTecUrl, ...TRUENOS]) loadSample(url); }
// Un caño de fuego que se prende cerca: la llamarada grabada (más fuerte cuanto más cerca, near de 0 a 1).
let lastFlame = -1;
export function playFlame(near: number, tech = false) { // tech: los caños de fuego de la zona tecnológica
  const c = running(); if (!c || c.currentTime - lastFlame < 0.25) return;
  lastFlame = c.currentTime;
  playSample(tech ? trepaFuegoTecUrl : trepaFuegoUrl, 0.04 + near * 0.22);
}
// El imán agarra al trepador y se lo lleva para arriba.
export function playAbducted() { playSample(trepaAbducidoUrl, 0.8); }
export function playThunder(near: number) {
  // La grabación (uno de los tres truenos, al azar): más tarde y más bajo si el rayo cayó lejos.
  if (playSample(TRUENOS[Math.floor(Math.random() * TRUENOS.length)], 0.15 + near * 0.2, (1 - near) * 0.5)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime + (1 - near) * 0.5;
  if (near > 0.4) { burst(c, 'highpass', 1800, t, 0.12, 0.6 * near); burst(c, 'lowpass', 3000, t, 0.25, 0.7 * near); }
  for (let i = 0; i < 4; i++) {
    const start = t + 0.05 + i * (0.25 + Math.random() * 0.35), length = 1.6 + Math.random() * 1.4;
    const rumble = noiseSource(c, false), low = filter(c, 'lowpass', 130 + near * 120 + Math.random() * 60), gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime((0.9 - i * 0.15) * (0.5 + near * 0.5), start + 0.08 + Math.random() * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    rumble.connect(low).connect(gain).connect(out(c)); rumble.start(start); rumble.stop(start + length + 0.05);
  }
}
// Pasos mojados: el golpe del pie y el chapoteo del agua en el piso.
let wetSide = 0;
export function playWetStep() {
  const c = running(); if (!c) return;
  wetSide = 1 - wetSide;
  const t = c.currentTime, f = wetSide ? 140 : 165;
  tone(c, 'sine', f, f * 0.6, t, 0.07, 0.3);
  burst(c, 'bandpass', 2200 + Math.random() * 800, t + 0.01, 0.07, 0.22);
}
// Algo cae al agua (el bombero o un tiburón que vuelve a zambullirse).
export function playSplash(size: number) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 220, 70, t, 0.18, 0.4 * size);
  burst(c, 'lowpass', 1800, t, 0.45 * size + 0.15, 0.6 * size);
  for (let i = 0; i < 4; i++) burst(c, 'bandpass', 1500 + Math.random() * 1500, t + 0.08 + Math.random() * 0.3, 0.04, 0.2 * size);
}
// Rescate: una campanita alegre que sube.
export function playRescue() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  [784, 988, 1175, 1568].forEach((f, i) => { tone(c, 'triangle', f, f, t + i * 0.08, 0.3, 0.32); tone(c, 'sine', f * 2, f * 2, t + i * 0.08, 0.2, 0.06); });
}
// El tiburón salta del agua: el "fuush" del agua que se abre y la ola que salpica.
export function playSharkLeap() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  const rush = noiseSource(c, false), band = filter(c, 'bandpass', 300, 1.2), gain = c.createGain();
  band.frequency.setValueAtTime(300, t); band.frequency.exponentialRampToValueAtTime(1600, t + 0.35);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.9, t + 0.05); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  rush.connect(band).connect(gain).connect(out(c)); rush.start(t); rush.stop(t + 0.65);
  tone(c, 'sine', 160, 50, t, 0.3, 0.6);
  for (let i = 0; i < 6; i++) burst(c, 'bandpass', 1800 + Math.random() * 2000, t + 0.1 + Math.random() * 0.45, 0.04, 0.25);
}
// El tiburón muerde: el golpe de la mandíbula y el chapoteo. who: el bombero o alguien que flotaba (las
// personas gritan; los perros y los gatos no). volume: según lo lejos que pase.
export function playSharkBite(who: 'player' | 'persona' | 'animal', volume = 1, pitch = 1) {
  const c = running(); if (!c || volume <= 0.03) return;
  const t = c.currentTime;
  if (!playSample(tiburonAtacaUrl, 0.9 * volume)) { // la grabación del ataque; mientras carga, uno sintetizado
    tone(c, 'sine', 120, 45, t, 0.2, 0.8 * volume);
    burst(c, 'bandpass', 900, t, 0.09, 0.6 * volume);
    burst(c, 'lowpass', 1500, t + 0.05, 0.4, 0.45 * volume);
  }
  if (who !== 'animal') scream(c, t + 0.02, who === 'player' ? 0.8 : pitch, 0.9 * volume);
}
// Un tiburón volador te vio: tres pitidos de alarma del aparato.
export function playFlyerWarn() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 3; i++) tone(c, 'square', 1250, 1250, t + i * 0.16, 0.1, 0.22);
}
// Se tira en picada: un silbido que baja de tono y el viento que corta.
export function playFlyerDive() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 1400, 380, t, 0.7, 0.3);
  const rush = noiseSource(c, false), band = filter(c, 'bandpass', 1500, 1), gain = c.createGain();
  band.frequency.setValueAtTime(1500, t); band.frequency.exponentialRampToValueAtTime(400, t + 0.6);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.6, t + 0.1); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  rush.connect(band).connect(gain).connect(out(c)); rush.start(t); rush.stop(t + 0.75);
}

// ---------- Fútbol (patada, gol, silbato e hinchada: los usa Kombat Football) ----------
// Una patada a la pelota (pase, tiro o pase del rival): la grabación; mientras carga, un golpe sintetizado.
export function playKick(volume = 1) {
  const c = running(); if (!c) return;
  // La hinchada baja un instante para que la pelota se escuche bien.
  if (crowd) { const t = c.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(crowdLevel * 0.35, t, 0.01); crowd.gain.setTargetAtTime(crowdLevel, t + 0.25, 0.15); }
  tone(c, 'sine', 150, 60, c.currentTime, 0.12, 0.7 * volume); // el golpe grave del pie contra la pelota
  if (!playSample(patadaUrl, 2.5 * volume)) burst(c, 'bandpass', 1500, c.currentTime, 0.06, 0.6 * volume);
}
// ¡Gol!: la grabación del festejo (y la hinchada se levanta un rato).
export function playGoal() {
  playSample(golUrl, 0.9);
  if (crowd && ctx) { const t = ctx.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(0.55, t, 0.2); crowd.gain.setTargetAtTime(crowdLevel, t + 4, 1); }
}
// El silbato del árbitro: un pitazo largo para sacar del medio, dos al terminar el primer tiempo, tres
// (el último bien largo) al final del partido y uno corto y seco para dar la orden de patear un penal.
export function playRefWhistle(kind: 'kickoff' | 'half' | 'end' | 'penalty') {
  playWhistle(kind === 'kickoff' ? [[0, 0.6]] : kind === 'half' ? [[0, 0.35], [0.45, 0.9]] : kind === 'penalty' ? [[0, 0.42]] : [[0, 0.3], [0.4, 0.3], [0.8, 1.2]]);
}
// La hinchada de fondo: la grabación en bucle; level 0 la apaga.
let crowd: GainNode | null = null, crowdLevel = 0;
export function setCrowd(level: number) {
  if (!ctx) return;
  if (!crowd) {
    const c = ctx, gain = c.createGain();
    gain.gain.value = 0; gain.connect(out(c)); crowd = gain;
    whenLoaded(hinchadaUrl, buffer => {
      const loop = c.createBufferSource(); loop.buffer = buffer; loop.loop = true;
      loop.loopStart = 0.03; loop.loopEnd = buffer.duration - 0.03; // sin el silencito que el mp3 deja en las puntas
      loop.connect(gain); loop.start(0, 0.03);
    });
  }
  if (level * 0.22 === crowdLevel) return; // solo cuando cambia (así no pisa el festejo de un gol)
  crowdLevel = level * 0.22;
  crowd.gain.cancelScheduledValues(ctx.currentTime);
  crowd.gain.setTargetAtTime(crowdLevel, ctx.currentTime, 0.4);
}

// ---------- Invasión ----------
let invasionAmbient: Record<InvasionChannel, Channel> | null = null;
// La música de Invasión: las tres canciones del usuario, una atrás de otra y vuelta a empezar (Predator, Rambo,
// The Terminator). Va aparte del ambiente (que se corta en la pausa): sigue sonando en la pausa y en el arsenal, y se
// corta al terminar la partida o al salir del juego. Se toca con un <audio> (los archivos son largos) y cada canción
// tiene su volumen para que suenen parejas (Rambo está grabada más fuerte).
// Volúmenes por encima de 1 (el <audio> solo llega a 1): la canción pasa por el audio del navegador con su propio
// volumen y un limitador solo para la música, así no satura y no aplasta los otros sonidos del juego.
const INVASION_PLAYLIST = [{ url: invMusica1Url, volume: 1.35 }, { url: invMusica2Url, volume: 1.2 }, { url: invMusica3Url, volume: 1.35 }]; // (el Rambo nuevo está grabado apenas más fuerte)
let invMusic: { el: HTMLAudioElement; track: number; gain: GainNode | null } | null = null;
export function startInvasionMusic() {
  if (invMusic || typeof Audio === 'undefined') return; // (si ya está sonando, sigue)
  unlockSounds();
  const el = new Audio(), music: { el: HTMLAudioElement; track: number; gain: GainNode | null } = { el, track: 0, gain: null };
  if (ctx) {
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -3; comp.knee.value = 3; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.25;
      music.gain = ctx.createGain();
      ctx.createMediaElementSource(el).connect(music.gain).connect(comp).connect(ctx.destination);
    } catch { music.gain = null; }
  }
  const load = (i: number) => {
    music.track = i; el.src = INVASION_PLAYLIST[i].url;
    if (music.gain) { music.gain.gain.value = INVASION_PLAYLIST[i].volume; el.volume = 1; } else el.volume = Math.min(1, INVASION_PLAYLIST[i].volume);
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    void el.play().catch(() => undefined);
  };
  el.addEventListener('ended', () => { if (invMusic === music) load((music.track + 1) % INVASION_PLAYLIST.length); });
  invMusic = music;
  load(0);
}
export function stopInvasionMusic() {
  if (!invMusic) return;
  invMusic.el.pause(); invMusic.el.removeAttribute('src'); invMusic.el.load(); invMusic.gain?.disconnect();
  invMusic = null;
}
export function preloadInvasionSounds() { for (const url of [fuegoUrl, lluviaUrl, ...TRUENOS, invTiroUrl, invSangreAlienUrl, invSangreHumanoUrl, invBombaUrl, invAutosUrl, invPajarosUrl, invPersonasUrl, penUfoUrl, penUfoShotUrl, invAmetralladoraUrl, invBazookaVueloUrl, invBazookaBoomUrl, invRecargaUrl, invLluviaUrl, invNodrizaUrl, invOvniUrl, invOvniLlegaUrl, invCorazonUrl, invGritoHombreUrl, invGritoMujerUrl, ...ALIEN_VOICES, ...Object.values(RADIO)]) loadSample(url); }
// Voces en un idioma inventado: una voz (tono que sube y baja) que pasa por dos "formantes" que cambian todo
// el tiempo (las vocales) y se corta en sílabas.
function babble(c: AudioContext, out: AudioNode, pitch: number, rate: number) {
  const voice = osc(c, 'sawtooth', pitch), level = c.createGain(), syl = c.createGain();
  wobble(c, voice.frequency, 0.7 + rate * 0.1, pitch * 0.18); wobble(c, voice.frequency, 3.1, pitch * 0.06);
  const f1 = filter(c, 'bandpass', 600, 5), f2 = filter(c, 'bandpass', 1500, 6);
  wobble(c, f1.frequency, rate * 0.9, 260, 'square'); wobble(c, f2.frequency, rate * 1.3, 600, 'triangle');
  syl.gain.value = 0.5; wobble(c, syl.gain, rate, 0.5, 'square'); wobble(c, syl.gain, rate * 0.23, 0.35, 'square');
  level.gain.value = 0.35;
  voice.connect(f1).connect(syl); voice.connect(f2).connect(syl); syl.connect(level).connect(out); voice.start();
}
function buildInvasionAmbient(c: AudioContext): Record<InvasionChannel, Channel> {
  const channel = (max: number, make: (out: GainNode) => void) => ambientChannel(c, max, make);
  return {
    // La ciudad: la grabación de los autos (mientras carga, el rumor del tránsito y alguna bocina lejana).
    city: channel(0.55, out => recorded(c, invAutosUrl, 1, out, out => {
      const traffic = noiseSource(c), low = filter(c, 'lowpass', 380), level = c.createGain();
      level.gain.value = 0.7; wobble(c, level.gain, 0.13, 0.35); wobble(c, low.frequency, 0.21, 160);
      traffic.connect(low).connect(level).connect(out); traffic.start();
      const horn = osc(c, 'square', 415), hornF = filter(c, 'lowpass', 1400), hornGate = c.createGain();
      hornGate.gain.value = 0; wobble(c, hornGate.gain, 0.09, 0.04, 'square');
      horn.connect(hornF).connect(hornGate).connect(out); horn.start();
    })),
    // Pájaros: la grabación (mientras carga, trinos cortos que suben y bajan).
    birds: channel(0.4, out => recorded(c, invPajarosUrl, 1, out, out => {
      for (const [f, rate] of [[3200, 5.3], [4100, 7.1], [2700, 3.7]]) {
        const tw = osc(c, 'sine', f), gate = c.createGain(), phrase = c.createGain();
        wobble(c, tw.frequency, rate * 3, f * 0.18, 'sawtooth');
        gate.gain.value = 0.3; wobble(c, gate.gain, rate, 0.3, 'square');
        phrase.gain.value = 0.5; wobble(c, phrase.gain, rate * 0.11, 0.5, 'square');
        tw.connect(gate).connect(phrase).connect(out); tw.start();
      }
    })),
    // Gente hablando: la grabación (mientras carga, voces en un idioma inventado, una grave y una aguda).
    voices: channel(0.6, out => recorded(c, invPersonasUrl, 1, out, out => { babble(c, out, 125, 4.7); babble(c, out, 215, 5.9); })),
    // La tele: voces que salen por un parlante chico, con música de fondo.
    tv: channel(0.35, out => {
      const tinny = filter(c, 'bandpass', 1800, 1.2); tinny.connect(out);
      babble(c, tinny, 170, 6.4);
      const tune = osc(c, 'triangle', 330), tl = c.createGain(); tl.gain.value = 0.08; wobble(c, tune.frequency, 1.2, 60, 'square');
      tune.connect(tl).connect(tinny); tune.start();
    }),
    // La cocina: algo que se fríe en la sartén.
    kitchen: channel(0.3, out => {
      const sizzle = noiseSource(c), hi = filter(c, 'highpass', 3800), level = c.createGain();
      level.gain.value = 0.5; wobble(c, level.gain, 13, 0.25, 'square'); wobble(c, level.gain, 2.9, 0.15);
      sizzle.connect(hi).connect(level).connect(out); sizzle.start();
    }),
    // La obra: martillazos y una amoladora de fondo.
    work: channel(0.4, out => {
      const hit = noiseSource(c), band = filter(c, 'bandpass', 1500, 4), gate = c.createGain();
      gate.gain.value = 0.4; wobble(c, gate.gain, 2.6, 0.4, 'square');
      hit.connect(band).connect(gate).connect(out); hit.start();
      const grinder = osc(c, 'sawtooth', 2400), gl = c.createGain(); gl.gain.value = 0.02; wobble(c, gl.gain, 0.15, 0.02, 'square');
      grinder.connect(gl).connect(out); grinder.start();
    }),
    // Fuego: la grabación (mientras carga, un rugido con chisporroteo).
    fire: channel(0.8, out => recorded(c, fuegoUrl, 1.3, out, out => {
      const roar = noiseSource(c), body = filter(c, 'lowpass', 600), level = c.createGain();
      level.gain.value = 0.85; wobble(c, level.gain, 2.3, 0.15);
      roar.connect(body).connect(level).connect(out); roar.start();
    })),
    // Ovnis: el mismo zumbido del ovni de Kombat Penales (la parte pareja de la grabación, en loop; mientras carga, un zumbido grave).
    ufo: channel(1, out => recorded(c, penUfoUrl, 5, out, out => {
      const hum = osc(c, 'sawtooth', 48), low = filter(c, 'lowpass', 260), level = c.createGain();
      level.gain.value = 0.8; wobble(c, hum.frequency, 0.6, 6); wobble(c, level.gain, 7, 0.25);
      hum.connect(low).connect(level).connect(out); hum.start();
      const whine = osc(c, 'sine', 1900), wl = c.createGain(); wl.gain.value = 0.05; wobble(c, whine.frequency, 0.9, 220);
      whine.connect(wl).connect(out); whine.start();
    }, 2, 0.3)),
    // El corazón (corazon.mp3 del usuario, en loop): late cuando los aliens superan por más de 10 a los humanos.
    heart: channel(1, out => recorded(c, invCorazonUrl, 1.3, out, () => {})),
    // Los ovnis de la nave nodriza: alien_ovni del usuario, en loop.
    ovni: channel(1, out => recorded(c, invOvniUrl, 1.2, out, () => {})),
    // La nave nodriza: alien_nave_nodriza del usuario, en loop.
    mother: channel(1, out => recorded(c, invNodrizaUrl, 1.1, out, () => {})),
    // La lluvia: la grabación (mientras carga, un ruido suave y agudo).
    rain: channel(0.7, out => recorded(c, invLluviaUrl, 1, out, out => {
      const drops = noiseSource(c), hi = filter(c, 'highpass', 1800), level = c.createGain();
      level.gain.value = 0.35; wobble(c, level.gain, 0.2, 0.08);
      drops.connect(hi).connect(level).connect(out); drops.start();
    })),
    // Perros que ladran.
    dog: channel(0.3, out => {
      const bark = noiseSource(c), band = filter(c, 'bandpass', 700, 3), gate = c.createGain();
      gate.gain.value = 0; wobble(c, gate.gain, 1.7, 0.6, 'square'); wobble(c, gate.gain, 0.4, 0.4, 'square');
      bark.connect(band).connect(gate).connect(out); bark.start();
    }),
  };
}
export function setInvasionAmbient(levels: Record<InvasionChannel, number> | null) {
  if (!ctx || (!invasionAmbient && !levels)) return;
  invasionAmbient ??= buildInvasionAmbient(ctx);
  const t = ctx.currentTime;
  for (const name of INVASION_CHANNELS) {
    const { gain, max } = invasionAmbient[name];
    gain.gain.setTargetAtTime(levels ? levels[name] * max : 0, t, levels ? 0.12 : 0.03);
  }
}
// El disparo del rifle: un estampido seco con un eco que se va por la calle.
// La ametralladora: un solo disparo de la grabación que pasó el usuario (se toca uno por bala).
export function playMachineShot() {
  if (playSample(invAmetralladoraUrl, 1.6, 0, 0.96 + Math.random() * 0.08)) return;
  playRifleShot();
}
// La bazooka: sale el misil (bazooka_misil_sale del usuario, 4 s: suena mientras vuela)…
export function playBazookaShot() { playSample(invBazookaVueloUrl, 1.8); }
// …y explota (bazooka_1 del usuario).
export function playBazookaBoom() {
  if (playSample(invBazookaBoomUrl, 1.8)) return;
  playBlast(1);
}
// `delay` en segundos (Tiro al Blanco 2050 lo agenda al ritmo de la ráfaga); `volume`: Invasión usa 1,7, Tiro al Blanco 2050 0,9.
export function playRifleShot(delay = 0, volume = 1.7) {
  if (playSample(invTiroUrl, volume, delay)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime + delay;
  burst(c, 'lowpass', 5000, t, 0.12, 1.2);
  tone(c, 'sine', 140, 40, t, 0.35, 1.1);
  for (const [d, v] of [[0.18, 0.25], [0.42, 0.12], [0.75, 0.06]]) burst(c, 'lowpass', 1200, t + d, 0.35, v);
}
// El cerrojo: dos clics metálicos (atrás y adelante).
export function playBolt() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  burst(c, 'highpass', 3000, t + 0.12, 0.05, 0.35); tone(c, 'square', 900, 700, t + 0.12, 0.05, 0.08);
  burst(c, 'highpass', 2500, t + 0.38, 0.06, 0.4); tone(c, 'square', 600, 500, t + 0.38, 0.06, 0.1);
}
// Recarga: el cargador que sale, el nuevo que entra y el cerrojo.
// Recargar: la grabación que pasó el usuario (recarga.mp3); si no cargó, los clics sintetizados de antes.
// Cuando matan a un humano: grita, de hombre o de mujer (grito_hombre / grito_mujer del usuario). `volume` según lo
// cerca que pasó; un poco de variación de tono para que no suenen todos iguales.
export function playHumanScream(woman: boolean, volume: number) {
  if (volume < 0.05) return;
  playSample(woman ? invGritoMujerUrl : invGritoHombreUrl, 1.3 * volume, 0, 0.94 + Math.random() * 0.12); // solo estos dos gritos
}

export function playReload() {
  if (playSample(invRecargaUrl, 1.3)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  for (const d of [0.1, 0.9, 1.6, 1.85]) { burst(c, 'bandpass', 1800, t + d, 0.07, 0.35); tone(c, 'square', 500, 380, t + d, 0.06, 0.06); }
}
export function playEmpty() { const c = running(); if (!c) return; burst(c, 'highpass', 3500, c.currentTime, 0.03, 0.3); }
// Vidrio que se rompe.
export function playGlass(volume = 1) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  for (let i = 0; i < 9; i++) { const d = Math.random() * 0.35; tone(c, 'sine', 2500 + Math.random() * 3500, 2000 + Math.random() * 2000, t + d, 0.12, 0.08 * volume); burst(c, 'highpass', 4000, t + d, 0.05, 0.15 * volume); }
}
// El alien que muere: un chillido que baja y un gorgoteo.
export function playAlienDeath(volume = 1) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sawtooth', 1400, 180, t, 0.7, 0.35 * volume);
  tone(c, 'square', 900, 120, t + 0.05, 0.6, 0.12 * volume);
  for (let i = 0; i < 5; i++) tone(c, 'sine', 160 + Math.random() * 120, 80, t + 0.4 + i * 0.08, 0.08, 0.2 * volume);
}
// El alien que explota: un golpe sordo y un chapoteo viscoso.
export function playGooBlast() {
  if (playSample(invSangreAlienUrl, 1)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 120, 35, t, 0.45, 0.9);
  burst(c, 'lowpass', 900, t, 0.35, 0.7);
  for (let i = 0; i < 6; i++) tone(c, 'sine', 300 + Math.random() * 400, 90, t + 0.08 + i * 0.05, 0.1, 0.18);
}
// Le pegaste a una persona: un grito.
export function playCivilianHit(volume = 1) { playSample(invSangreHumanoUrl, volume); const c = running(); if (!c) return; scream(c, c.currentTime + 0.05, 1, 0.5 * volume); }
// Un grito de la gente que corre.
export function playScream(volume: number, pitch: number) { const c = running(); if (!c || volume < 0.05) return; scream(c, c.currentTime, pitch, 0.5 * volume); }
// La bala rebota en un ovni: un "ping" metálico.
export function playRicochet() { const c = running(); if (!c) return; tone(c, 'sine', 2600, 3400, c.currentTime, 0.4, 0.3); tone(c, 'triangle', 5200, 4100, c.currentTime + 0.02, 0.3, 0.1); }
// Bomba desactivada: unos pitidos que bajan.
export function playDefuse() { const c = running(); if (!c) return; const t = c.currentTime; [1760, 1320, 880].forEach((f, i) => tone(c, 'square', f, f, t + i * 0.12, 0.1, 0.15)); }
// Una explosión, más fuerte cuanto más cerca de la mira.
export function playBlast(volume: number) {
  if (volume < 0.05) return;
  if (playSample(invBombaUrl, volume)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 90, 28, t, 0.6, 1.1 * volume);
  burst(c, 'lowpass', 1500, t, 0.8, 0.9 * volume);
}
// Un alien que habla (en su idioma): si se escucha esta voz cerca de la mira, ahí hay un alien.
// Habla el alien que está en la mira, con la voz de su especie (`kind` = id % 6).
// Los avisos por radio de un humano (audios del usuario). Devuelve si sonó (si no cargó todavía, no).
const RADIO = { h10: radioH10Url, h20: radioH20Url, h30: radioH30Url, bombsRight: radioBombsRightUrl, bombsLeft: radioBombsLeftUrl, aliensAhead: radioAheadUrl, mother: radioMotherUrl, ufoDown: radioUfoDownUrl };
// (los audios van tal cual los mandó el usuario, 3,63 s cada uno; se tocan bien fuerte, el limitador general evita que saturen)
export const RADIO_SECONDS = { h10: 3.63, h20: 3.63, h30: 3.63, bombsRight: 3.63, bombsLeft: 3.63, aliensAhead: 3.63, mother: 3.63, ufoDown: 3.63 };
export function playRadioCall(say: keyof typeof RADIO) { return playSample(RADIO[say], 3); }
export function playAlienVoice(kind: number, volume: number) { if (volume >= 0.05) playSample(ALIEN_VOICES[kind % ALIEN_VOICES.length], volume * 1.4, 0, 0.95 + Math.random() * 0.1); }
// El intercomunicador de los aliens: pitidos que suben y bajan y una voz metálica que tartamudea.
export function playAlienComm(volume: number) {
  const c = running(); if (!c || volume < 0.05) return;
  const t = c.currentTime;
  for (let i = 0; i < 6; i++) tone(c, 'square', 700 + Math.random() * 900, 400 + Math.random() * 1400, t + i * 0.11, 0.09, 0.07 * volume);
  for (let i = 0; i < 4; i++) tone(c, 'sawtooth', 180 + i * 35, 120 + Math.random() * 200, t + 0.7 + i * 0.22, 0.18, 0.1 * volume);
  burst(c, 'bandpass', 2500, t + 1.6, 0.25, 0.12 * volume);
}
// El rayo de un ovni: un "zap" que baja.
export function playLaser(volume: number) {
  if (volume < 0.03) return;
  if (playSample(penUfoShotUrl, volume)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sawtooth', 2200, 120, t, 0.9, 0.3 * volume);
  tone(c, 'square', 1100, 60, t + 0.05, 0.8, 0.12 * volume);
}
// Llega un ovni: una bocina grave que retumba.
export function playUfoArrive(kind: 'pen' | 'mother' = 'pen') {
  if (playSample(kind === 'mother' ? invOvniLlegaUrl : penUfoUrl, 1.6)) return; // (el de la nave nodriza: los primeros 4 s de alien_ovni) // la llegada del ovni de Kombat Penales
  const c = running(); if (!c) return;
  const t = c.currentTime;
  for (const f of [55, 82.5]) tone(c, 'sawtooth', f, f * 0.98, t, 2.2, 0.35);
  tone(c, 'sine', 440, 220, t + 0.3, 1.6, 0.1);
}
// El encendedor de un alien (clic y la llama) o su arma (un silbido que sube).
export function playLighter(volume: number) { const c = running(); if (!c || volume < 0.05) return; const t = c.currentTime; burst(c, 'highpass', 3000, t, 0.03, 0.3 * volume); burst(c, 'bandpass', 900, t + 0.05, 0.5, 0.25 * volume); }
export function playRayGun(volume: number) { const c = running(); if (!c || volume < 0.05) return; tone(c, 'sine', 300, 2400, c.currentTime, 0.5, 0.25 * volume); }
// Más aliens: el aviso de la radio del francotirador.
export function playRadioBeep() { const c = running(); if (!c) return; const t = c.currentTime; burst(c, 'bandpass', 2000, t, 0.25, 0.15); tone(c, 'sine', 1200, 1200, t + 0.05, 0.1, 0.15); tone(c, 'sine', 1200, 1200, t + 0.2, 0.1, 0.15); }

// ---------- Para todos los juegos ----------
// Al tocar "Jugar" (o "Jugar de nuevo"): activa el audio y suena la grabación de "Jugar".
export function playStart() {
  unlockSounds();
  whenRunning(() => { playSample(jugarUrl, 0.8); });
}
// Al ganar: la grabación de la victoria (mientras carga, un acorde que sube).
export function playWinFanfare() {
  whenRunning(() => { if (!playSample(ganasteUrl, 0.9)) playWin(); });
}
// Se cargan apenas se abre un juego, así suenan desde el primer clic.
export function preloadUiSounds() { for (const url of [jugarUrl, ganasteUrl, gameOverUrl]) loadSample(url); }
if (typeof window !== 'undefined' && typeof fetch === 'function') preloadUiSounds();

// ---------- Gravity Swap ----------
export function preloadGravitySounds() { for (const url of [bombaUrl, propulsorUrl, personaCaeUrl, agujeroNegroUrl, laserUrl, monstruoUrl, puertaUrl, explosionUrl, pasosUrl, musicaGravedadUrl, gusanoUrl, trepaFuegoUrl, ...TRUENOS]) loadSample(url); }
// La gravedad se dio vuelta: un "fuuiiip" que sube y un soplido.
export function playGravityFlip() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 180, 1400, t, 0.45, 0.4);
  tone(c, 'triangle', 90, 700, t, 0.45, 0.25);
  burst(c, 'bandpass', 1200, t, 0.35, 0.3);
}
export function playAstronautLand() { const c = running(); if (!c) return; burst(c, 'lowpass', 500, c.currentTime, 0.1, 0.5); }
// Láser que se prende: un zumbido eléctrico corto.
// Pasos del astronauta: la grabación trae muchas pisadas seguidas; cada paso suena una distinta (en orden).
const STEPS = [0.6, 1.12, 1.67, 2.2, 2.78, 3.34, 3.94, 4.5, 5.02, 5.56, 6.11, 6.64, 7.15, 7.67, 8.22, 8.79, 9.33, 9.85, 10.41, 11.01];
let stepIndex = 0;
export function playAstronautStep() {
  const c = running(); if (!c) return;
  const buffer = samples.get(pasosUrl);
  if (!(buffer instanceof AudioBuffer)) { loadSample(pasosUrl); return; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; source.playbackRate.value = 0.95 + Math.random() * 0.1; gain.gain.value = 0.2;
  source.connect(gain).connect(out(c));
  source.start(c.currentTime, STEPS[stepIndex] - 0.02, 0.3);
  stepIndex = (stepIndex + 1) % STEPS.length;
}
// Pasos del trepador de Trepaluna: la misma grabación de pisadas, una distinta en cada paso.
let trepaStep = 0;
export function playTrepaStep() {
  const c = running(); if (!c) return;
  const buffer = samples.get(pasosUrl);
  if (!(buffer instanceof AudioBuffer)) { loadSample(pasosUrl); return; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; source.playbackRate.value = 1.02 + Math.random() * 0.1; gain.gain.value = 0.32;
  source.connect(gain).connect(out(c));
  source.start(c.currentTime, STEPS[trepaStep] - 0.02, 0.28);
  trepaStep = (trepaStep + 1) % STEPS.length;
}
// Música de Gravity Swap: suena al empezar y, cada vez que termina, vuelve a sonar 10 segundos después.
// Se corta en la pausa y al perder (al seguir, arranca de nuevo al rato).
let music: AudioBufferSourceNode | null = null, musicGain: GainNode | null = null, musicNext = 0;
export function tickGravityMusic(on: boolean) {
  const c = running(); if (!c) return;
  if (!on) {
    if (music && musicGain) { musicGain.gain.setTargetAtTime(0, c.currentTime, 0.1); music.onended = null; music.stop(c.currentTime + 0.5); }
    music = null; musicGain = null; musicNext = 0;
    return;
  }
  if (!musicNext) musicNext = c.currentTime + 1;
  if (music || c.currentTime < musicNext) return;
  const buffer = samples.get(musicaGravedadUrl);
  if (!(buffer instanceof AudioBuffer)) { loadSample(musicaGravedadUrl); return; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; gain.gain.value = 0.3;
  source.connect(gain).connect(out(c)); source.start();
  source.onended = () => { if (music === source) { music = null; musicGain = null; musicNext = c.currentTime + 10; } };
  music = source; musicGain = gain;
}
// Explosión de Gravity Swap: la grabación (si explotan varias juntas, no se amontonan).
let lastBoom = -1;
export function playGravityBoom() {
  const c = running(); if (!c) return;
  if (c.currentTime - lastBoom < 0.12) return;
  lastBoom = c.currentTime;
  if (!playSample(explosionUrl, 0.8)) playExplosion();
}
// La cuenta regresiva de la bomba: un pitido electrónico por número (el 1, más agudo y doble).
export function playBombBeep(count: number) {
  const c = running(); if (!c) return;
  const t = c.currentTime, f = count === 1 ? 1760 : count === 2 ? 1320 : 1100;
  tone(c, 'square', f, f, t, 0.09, 0.12);
  if (count === 1) tone(c, 'square', f, f, t + 0.14, 0.09, 0.12);
}
// Si hay varios lásers prendiéndose juntos, suena uno solo.
let lastLaser = -1;
export function playLaserOn() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  if (t - lastLaser < 0.25) return;
  lastLaser = t;
  if (playSample(laserUrl, 0.45)) return; // la grabación del láser
  tone(c, 'sawtooth', 900, 1500, t, 0.12, 0.08); burst(c, 'highpass', 4000, t, 0.06, 0.08);
}
// Puerta: la grabación trae varios golpes mecánicos de casi un segundo; uno suena al abrirse y otro al cerrarse.
let lastDoor = -1;
export function playDoor(opening: boolean) {
  const c = running(), buffer = samples.get(puertaUrl);
  if (!c || c.currentTime - lastDoor < 0.3) return;
  lastDoor = c.currentTime;
  if (!(buffer instanceof AudioBuffer)) { loadSample(puertaUrl); burst(c, 'lowpass', 700, c.currentTime, 0.3, 0.3); return; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; gain.gain.value = 0.55;
  source.connect(gain).connect(out(c));
  if (opening) source.start(c.currentTime, 0.2, 0.65); else source.start(c.currentTime, 1.1, 0.75);
}
// Agujero negro: un ambiente grabado que suena en loop mientras hay uno cerca ("level" de 0 a 1: más fuerte
// cuanto más cerca). Se saltean el principio y el final de la grabación, que suben y bajan de a poco.
let hole: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
export function setBlackholeSound(level: number) {
  const c = running();
  if (!c) return;
  if (!hole) {
    if (level <= 0) return;
    const buffer = samples.get(agujeroNegroUrl);
    if (!(buffer instanceof AudioBuffer)) { loadSample(agujeroNegroUrl); return; }
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = buffer; source.loop = true; source.loopStart = 4; source.loopEnd = Math.min(buffer.duration, 24);
    gain.gain.value = 0;
    source.connect(gain).connect(out(c)); source.start(0, 4);
    hole = { source, gain };
  }
  hole.gain.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.8, c.currentTime, 0.15);
}
export function stopBlackholeSound() {
  const c = running();
  if (hole && c) { hole.gain.gain.setTargetAtTime(0, c.currentTime, 0.05); hole.source.stop(c.currentTime + 0.4); }
  hole = null;
}
export function playTurretShot() { const c = running(); if (!c) return; tone(c, 'square', 1400, 300, c.currentTime, 0.14, 0.14); }
// Al morir: un golpe húmedo, un chapoteo de sangre y un tono que baja.
export function playAstronautHit() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  burst(c, 'lowpass', 1500, t, 0.25, 0.8);
  burst(c, 'bandpass', 700, t + 0.03, 0.3, 0.55); // chapoteo
  tone(c, 'square', 600, 70, t + 0.05, 0.6, 0.25);
}
export function playGust() { const c = running(); if (!c) return; burst(c, 'bandpass', 500, c.currentTime, 1.4, 0.35); }
// El chorro de oxígeno (de respaldo, mientras carga la grabación): un soplido corto que suena seguido.
export function playThrust() { const c = running(); if (!c) return; burst(c, 'bandpass', 1800 + Math.random() * 400, c.currentTime, 0.14, 0.12); }
// El propulsor grabado: arranca con el principio del soplido y, mientras se mantiene la tecla, repite el tramo
// del medio sin corte; al soltar se apaga rápido. Devuelve false si la grabación todavía no está lista.
let thrust: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
export function setThrustSound(on: boolean) {
  const c = running();
  if (!on) {
    if (thrust && c) { const t = c.currentTime; thrust.gain.gain.cancelScheduledValues(t); thrust.gain.gain.setTargetAtTime(0, t, 0.04); thrust.source.stop(t + 0.3); }
    thrust = null;
    return true;
  }
  if (thrust) return true;
  const buffer = samples.get(propulsorUrl);
  if (!c || !(buffer instanceof AudioBuffer)) { loadSample(propulsorUrl); return false; }
  const source = c.createBufferSource(), gain = c.createGain();
  source.buffer = buffer; source.loop = true; source.loopStart = 0.18; source.loopEnd = Math.min(buffer.duration, 0.74);
  gain.gain.setValueAtTime(0.0001, c.currentTime); gain.gain.setTargetAtTime(0.95, c.currentTime, 0.015);
  source.connect(gain).connect(out(c)); source.start();
  thrust = { source, gain };
  return true;
}
// Al morir, además del golpe, el sonido de la caída de SkynetBall.
export function playTrepaGroundImpact() {
  if (!playSample(trepaGroundImpactUrl, 0.85)) playSplat(1);
}
export function playAstronautSplat() { playSplat(1); }
// Pasaste una bandera: dos notas que suben, como una campanita.
export function playCheckpoint() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  [784, 1175, 1568].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.09, 0.3, 0.28));
}
// El monstruo te vio: un rugido grave que tiembla.
const GROWLS: [number, number][] = [[0.45, 1.85], [3.2, 4.55], [5.25, 6.05], [6.6, 7.45], [8.25, 9.45], [10.35, 11.7], [12.35, 13.55], [14, 16.1], [16.45, 17.15]];
let growl = 0;
export function playMonsterRoar() {
  const c = running(); if (!c) return;
  // La grabación trae varios gruñidos con silencios en el medio: cada rugido usa otro (en orden).
  const buffer = samples.get(monstruoUrl);
  if (buffer instanceof AudioBuffer) {
    const [from, to] = GROWLS[growl]; growl = (growl + 1) % GROWLS.length;
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = buffer; gain.gain.value = 1.1; source.connect(gain).connect(out(c));
    source.start(c.currentTime, Math.max(0, from - 0.05), to - from + 0.15);
    return;
  }
  loadSample(monstruoUrl);
  const t = c.currentTime;
  tone(c, 'sawtooth', 140, 70, t, 0.7, 0.22);
  tone(c, 'square', 95, 55, t + 0.04, 0.65, 0.12);
  burst(c, 'lowpass', 600, t, 0.6, 0.35);
}
// El cometa entra: un silbido de fuego que baja.
export function playComet() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  burst(c, 'bandpass', 2400, t, 1.1, 0.3);
  tone(c, 'sine', 1800, 300, t, 1.1, 0.12);
}
// El gusano sale: un retumbo de tierra.
let lastWorm = -1;
export function playWorm() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  if (t - lastWorm < 0.4) return; // si salen varios juntos, suena uno
  lastWorm = t;
  if (playSample(gusanoUrl, 0.85)) return; // la grabación del gusano
  burst(c, 'lowpass', 220, t, 0.5, 0.7);
  tone(c, 'sawtooth', 70, 45, t, 0.45, 0.15);
}

// ---------- Kombat Football ----------
// El locutor que dice el nombre de cada luchador (como en Mortal Kombat): kf-nombre-<id>.mp3
const KF_NAMES = import.meta.glob('./assets/sonidos/kf-nombre-*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const kfNameUrl = (id: string) => KF_NAMES[`./assets/sonidos/kf-nombre-${id}.mp3`];
export function preloadKombatSounds() { for (const url of [golUrl, hinchadaUrl, patadaUrl, explosionUrl, laserUrl, trepaFuegoUrl, bombaUrl, ...TRUENOS, ...Object.values(KF_NAMES)]) loadSample(url); }
// (si ya estaba diciendo otro nombre, lo corta: así al recorrer la grilla rápido no se pisan)
let lastName: AudioBufferSourceNode | null = null;
export function playKfName(id: string, delay = 0) {
  const url = kfNameUrl(id); if (!url) return;
  unlockSounds();
  whenRunning(c => {
    const buffer = samples.get(url);
    if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
    try { lastName?.stop(); } catch { /* ya terminó */ }
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer; gain.gain.value = 1;
    src.connect(gain).connect(out(c)); src.start(c.currentTime + delay); lastName = src;
  });
}
// Los sonidos grabados de Kombat Football: botones, la pelota, el láser del mapa, el relator y el locutor.
const KF = import.meta.glob('./assets/sonidos/kf-*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const kf = (name: string) => KF[`./assets/sonidos/kf-${name}.mp3`];
export function preloadKombatUi() { for (const url of Object.values(KF_NAMES)) loadSample(url); for (const n of ['boton', 'voz-seleccionar', 'voz-vs', 'voz-versus', 'voz-escenario', 'musica']) loadSample(kf(n)); for (const n of ['pelota', 'salto', 'laser', 'fuego', 'electricidad', 'energia', 'trueno-1', 'trueno-2', 'trueno-3', 'trueno-4', 'trueno-5', 'gol-1', 'gol-2', 'gol-3', 'voz-fight', 'voz-finality', 'voz-gol-de-oro', 'voz-you-died', 'voz-primer-tiempo', 'voz-segundo-tiempo']) loadSample(kf(n)); }
// Cualquier botón del juego (menú, elegir luchador, iniciar, abandonar...).
let lastButton = 0;
export function playKfButton(volume = 0.8) { unlockSounds(); whenRunning(c => { if (c.currentTime - lastButton < 0.05) return; lastButton = c.currentTime; playSample(kf('boton'), volume); }); }
// La pelota: la misma grabación para la patada (más fuerte) y para cada rebote (según la velocidad).
export function playKfBall(volume: number, rate = 1) { playSample(kf('pelota'), volume, 0, rate); }
// El salto de los luchadores (la grabación, también en el 2° y 3° salto en el aire).
let lastJump = 0;
export function playKfJump() { const c = running(); if (!c || c.currentTime - lastJump < 0.06) return; lastJump = c.currentTime; playSample(kf('salto'), 0.7); }
// Los láseres del mapa.
let lastKfLaser = 0;
export function playKfLaser(volume = 0.9) { const c = running(); if (!c || c.currentTime - lastKfLaser < 0.3) return; lastKfLaser = c.currentTime; playSample(kf('laser'), volume); }
// Fuego, electricidad, energía y truenos (las grabaciones), con un poco de variación de tono para que no cansen.
const lastAt: Record<string, number> = {};
function kfOnce(name: string, volume: number, gap: number, rate = 1, delay = 0) { const c = running(); if (!c || c.currentTime - (lastAt[name] ?? -9) < gap) return; lastAt[name] = c.currentTime; playSample(kf(name), volume, delay, rate); }
export function playKfFire(volume = 0.8) { kfOnce('fuego', volume, 0.15, 0.9 + Math.random() * 0.2); }
export function playKfElectric(volume = 0.8) { kfOnce('electricidad', volume, 0.15, 0.9 + Math.random() * 0.25); }
export function playKfEnergy(volume = 0.8, rate = 1) { kfOnce('energia', volume, 0.12, rate); }
let lastThunder = -1;
export function playKfThunder(volume = 0.9, delay = 0) { let n = Math.floor(Math.random() * 5); if (n === lastThunder) n = (n + 1) % 5; lastThunder = n; kfOnce(`trueno-${n + 1}`, volume, 0.8, 1, delay); }
// ¡Gol!: el relator con uno de sus tres gritos (nunca el mismo dos veces seguidas) y la hinchada que se levanta.
let lastGol = -1;
export function playKfGoal() {
  let n = Math.floor(Math.random() * 3); if (n === lastGol) n = (n + 1 + Math.floor(Math.random() * 2)) % 3; lastGol = n;
  playSample(kf(`gol-${n + 1}`), 1);
  if (crowd && ctx) { const t = ctx.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(0.4, t, 0.2); crowd.gain.setTargetAtTime(crowdLevel, t + 4.5, 1); }
}
// El locutor: "Fight" + "Primer tiempo" al arrancar, "Segundo tiempo" al volver del entretiempo (después del silbato),
// "Finality" con el FATAL GOAL y "Seleccioná" al entrar a la elección de luchadores.
export function playKfKickoffVoice(half: 1 | 2, delay: number) {
  if (half === 1) { playSample(kf('voz-fight'), 1, delay); playSample(kf('voz-primer-tiempo'), 1, delay + 0.95); }
  else playSample(kf('voz-segundo-tiempo'), 1, delay);
}
// "Fear is weakness" en la pantalla VS, "Death round" al empezar el gol de oro y "You died" cuando un luchador
// recibe un FATAL GOAL y el rayo lo revienta.
export function playKfVsVoice() { unlockSounds(); whenRunning(() => { playSample(kf('voz-vs'), 1, 1.3); }); }
// La pantalla VS: el locutor dice "(luchador 1) versus (luchador 2)" de corrido, después "Fear is weakness" y
// "Seleccioná el escenario".
export function playKfVsSentence(p1: string, p2: string) {
  unlockSounds();
  whenRunning(() => {
    const dur = (url: string | undefined) => { const b = url ? samples.get(url) : undefined; return b instanceof AudioBuffer ? b.duration : 0.7; };
    const n1 = kfNameUrl(p1), vs = kf('voz-versus'), n2 = kfNameUrl(p2);
    let at = 0.35;
    if (n1) playSample(n1, 1, at); at += dur(n1) + 0.12;
    playSample(vs, 1, at); at += dur(vs) + 0.12;
    if (n2) playSample(n2, 1, at); at += dur(n2) + 0.5;
    playSample(kf('voz-vs'), 1, at); at += dur(kf('voz-vs')) + 0.3;
    playSample(kf('voz-escenario'), 1, at); // y después "Seleccioná el escenario" (con la misma voz robótica de los nombres)
  });
}
export function playKfGoldenRound() { playSample(kf('voz-gol-de-oro'), 1, 0.6); }
export function playKfYouDied() { playSample(kf('voz-you-died'), 1, 0.5); }
export function playKfFinality() { playSample(kf('voz-finality'), 1, 0.15); }
export function playKfSelectVoice() { unlockSounds(); whenRunning(() => { playSample(kf('voz-seleccionar'), 1, 0.1); }); }
// La música del menú: en bucle mientras se elige; se corta (con un fundido corto) cuando arranca el partido.
let kfMusic: { src: AudioBufferSourceNode; gain: GainNode } | null = null, musicWanted = false, musicVolume = 0.15;
export function setKfMusic(on: boolean, volume = 0.15) {
  musicWanted = on;
  musicVolume = volume;
  if (!on) {
    if (kfMusic && ctx) { const m = kfMusic, t = ctx.currentTime; m.gain.gain.cancelScheduledValues(t); m.gain.gain.setTargetAtTime(0, t, 0.08); try { m.src.stop(t + 0.5); } catch { /* ya paró */ } }
    kfMusic = null; return;
  }
  if (kfMusic) { if (ctx) kfMusic.gain.gain.setTargetAtTime(musicVolume, ctx.currentTime, 0.3); return; }
  unlockSounds();
  const url = kf('musica');
  const go = () => whenRunning(c => {
    if (!musicWanted || kfMusic) return;
    const buffer = samples.get(url);
    if (!(buffer instanceof AudioBuffer)) { loadSample(url); setTimeout(go, 300); return; }
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer; src.loop = true; gain.gain.value = 0;
    gain.gain.setTargetAtTime(musicVolume, c.currentTime, 0.3);
    src.connect(gain).connect(out(c)); src.start();
    kfMusic = { src, gain };
  });
  go();
}
// Si la página todavía no tuvo un clic o una tecla, el navegador no deja sonar nada: arranca con el primero.
export function kfMusicNeedsGesture() { return !ctx || ctx.state !== 'running'; }
export function setPenMusic(on: boolean) { setKfMusic(on, 0.15 * 1.5 * 1.5); }
// Una piña / patada al cuerpo: golpe grave y seco con un chasquido.
export function playKfHit(volume = 1) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 180, 45, t, 0.18, 0.9 * volume);
  burst(c, 'lowpass', 900, t, 0.12, 0.7 * volume);
  burst(c, 'highpass', 3000, t, 0.03, 0.35 * volume);
}
// Bloqueo: un escudo de energía que suena metálico.
export function playKfBlock() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'triangle', 900, 700, t, 0.25, 0.22); tone(c, 'sine', 1800, 1500, t, 0.18, 0.12);
  burst(c, 'bandpass', 2500, t, 0.08, 0.3);
}
// La pelota pega en el palo.
export function playKfPost() { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'triangle', 620, 600, t, 0.5, 0.3); tone(c, 'sine', 1240, 1200, t, 0.35, 0.12); }
// Un rebote de la pelota contra el piso (más fuerte cuanto más rápido venía).
export function playKfBounce(power: number) { const c = running(); if (!c || power < 0.08) return; tone(c, 'sine', 120, 70, c.currentTime, 0.1, 0.4 * power); }
// Las habilidades de cada personaje.
export function playKfPower(element: 'fire' | 'ice' | 'volt' | 'dark' | 'toxic' | 'rock', loud = false) {
  const defense = loud;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  if (element !== 'fire' && element !== 'volt') playSample(kf('energia'), 0.85); // (hielo, oscuridad, tóxico y roca: la descarga de energía)
  switch (element) {
    case 'toxic': burst(c, 'bandpass', 600, t, 0.5, 0.6); tone(c, 'sawtooth', 120, 60, t, 0.4, 0.15); for (let k = 0; k < 5; k++) tone(c, 'sine', 300 + k * 90, 500 + k * 120, t + k * 0.06, 0.08, 0.12); break; // burbujeo
    case 'rock': burst(c, 'lowpass', 220, t, 0.7, 0.9); tone(c, 'sine', 60, 30, t, 0.6, 0.6); break;
    case 'fire': if (!playSample(kf('fuego'), defense ? 1 : 0.85)) playSample(trepaFuegoUrl, 0.7); burst(c, 'lowpass', 400, t, 0.6, 0.6); tone(c, 'sawtooth', 90, 50, t, 0.5, 0.25); break;
    case 'ice': for (let k = 0; k < 6; k++) tone(c, 'sine', 2400 + k * 300, 1800 + k * 200, t + k * 0.04, 0.2, 0.1); burst(c, 'highpass', 4000, t, defense ? 0.7 : 0.5, 0.4); break;
    case 'volt': playSample(kf('electricidad'), 0.9); if (!playSample(kf('laser'), 0.6)) tone(c, 'square', 200, 1600, t, 0.3, 0.15); burst(c, 'highpass', 5000, t, 0.4, 0.4); tone(c, 'sawtooth', 60, 60, t, 0.5, 0.1); break;
    case 'dark': tone(c, 'sine', 900, 80, t, 0.7, 0.4); tone(c, 'triangle', 300, 1200, t + 0.1, 0.5, 0.15); burst(c, 'bandpass', 300, t, 0.6, 0.3); break;
  }
}
// FATAL GOAL: un golpe enorme, un estruendo que sube y una campanada grave.
export function playKfFatal() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 70, 30, t, 1.4, 1.1);
  tone(c, 'sawtooth', 55, 220, t + 0.1, 1.2, 0.18);
  burst(c, 'lowpass', 600, t, 1.2, 0.8);
  [110, 165, 220].forEach((f, i) => tone(c, 'triangle', f, f, t + 0.05 + i * 0.02, 1.6, 0.18));
  playSample(explosionUrl, 0.7, 0.05);
}
// Agarró un potenciador o cambió la pelota: un arpegio corto que sube.
export function playKfPickup() { const c = running(); if (!c) return; const t = c.currentTime; [660, 880, 1320].forEach((f, i) => tone(c, 'triangle', f, f, t + i * 0.06, 0.18, 0.22)); }

// ---------------------------------------------------------------- Vampyrium
// Espada: un "fuish" de aire cortado y un brillo metálico.
export function playVampSlash() { const c = running(); if (!c) return; const t = c.currentTime; burst(c, 'bandpass', 2400 + Math.random() * 600, t, 0.16, 0.45); tone(c, 'triangle', 2200, 1500, t + 0.02, 0.12, 0.05); }
// Tira una estaca: soplido corto que baja.
export function playVampThrow() { const c = running(); if (!c) return; const t = c.currentTime; burst(c, 'bandpass', 1300, t, 0.2, 0.35); tone(c, 'sine', 600, 300, t, 0.15, 0.08); }
// La estaca se clava en la piedra.
export function playVampStakeHit() { const c = running(); if (!c) return; const t = c.currentTime; burst(c, 'lowpass', 900, t, 0.08, 0.4); tone(c, 'square', 180, 90, t, 0.07, 0.08); }
// El vampiro muere: un siseo que se ahoga y un chisporroteo.
export function playVampDeath() {
  const c = running(); if (!c) return; const t = c.currentTime;
  tone(c, 'sawtooth', 520 + Math.random() * 120, 140, t, 0.45, 0.14); burst(c, 'highpass', 3500, t, 0.5, 0.22);
  for (let i = 0; i < 6; i++) burst(c, 'highpass', 5000, t + 0.05 + i * 0.06 + Math.random() * 0.03, 0.03, 0.25);
}
// Los huesos que salen volando: estallido y tablitas de madera (huesos) que golpetean.
export function playVampBones() {
  const c = running(); if (!c) return; const t = c.currentTime;
  burst(c, 'lowpass', 600, t, 0.25, 0.5);
  for (let i = 0; i < 8; i++) { const at = t + 0.05 + i * 0.045 + Math.random() * 0.03, f = 900 + Math.random() * 1400; tone(c, 'triangle', f, f * 0.8, at, 0.06, 0.12); }
}
export function playVampHiss(volume = 0.5) { const c = running(); if (!c) return; burst(c, 'highpass', 2800, c.currentTime, 0.35, 0.25 * volume); tone(c, 'sawtooth', 300, 200, c.currentTime, 0.3, 0.05 * volume); }
export function playVampDive() { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'sawtooth', 900, 260, t, 0.5, 0.06); burst(c, 'bandpass', 700, t, 0.5, 0.2); }
export function playVampWing() { const c = running(); if (!c) return; burst(c, 'lowpass', 400, c.currentTime, 0.12, 0.25); }
// El cazador recibe un golpe: un gruñido grave.
export function playVampHurt() { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'sawtooth', 190, 110, t, 0.22, 0.2); burst(c, 'lowpass', 500, t, 0.15, 0.4); }
// Se cae al vacío: un grito que baja y se pierde.
export function playVampFall() { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'sawtooth', 520, 90, t, 1.1, 0.12); tone(c, 'sine', 260, 60, t, 1.2, 0.15); }
export function playVampCrate() { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'sine', 140, 60, t, 0.18, 0.5); burst(c, 'lowpass', 1200, t, 0.12, 0.35); }
// La luz sagrada de la cruz: un acorde de coro que se abre y un estallido.
export function playVampHoly() {
  const c = running(); if (!c) return; const t = c.currentTime;
  for (const [f, d] of [[392, 0], [494, 0.04], [587, 0.08], [784, 0.12], [988, 0.16]] as const) { tone(c, 'triangle', f, f, t + d, 1.6, 0.09); tone(c, 'sine', f * 2, f * 2, t + d, 1.2, 0.03); }
  burst(c, 'highpass', 1800, t, 1.2, 0.3);
}
export function playVampCombo(n: number) { const c = running(); if (!c) return; const t = c.currentTime, f = 520 * Math.pow(1.12, Math.min(8, n)); tone(c, 'square', f, f, t, 0.1, 0.06); tone(c, 'square', f * 1.5, f * 1.5, t + 0.08, 0.14, 0.06); }
export function playVampMenu(open: boolean) { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'triangle', open ? 440 : 660, open ? 660 : 440, t, 0.12, 0.12); burst(c, 'bandpass', 3000, t, 0.06, 0.15); }
// Las trampas: los pinches que salen, el fuego que se prende y el péndulo que pasa (más fuerte cuanto más cerca).
export function playVampSpikes(volume = 0.9) { vampOnce('pinches', volume, 0.12); }
export function playVampTrapFire(volume = 0.9) { vampOnce('trampa-fuego', volume, 0.25); }
export function playVampPendulum(volume = 0.8) { vampOnce('pendulo', volume, 0.1); }
export function playVampSwing() { const c = running(); if (!c) return; burst(c, 'bandpass', 500, c.currentTime, 0.5, 0.18); }
// La campana de la iglesia (suena cada tanto y cuando se abre la puerta).
export function playVampBell(volume = 0.25) {
  const c = running(); if (!c) return; const t = c.currentTime;
  for (const [f, k] of [[196, 1], [392, 0.5], [494, 0.25], [784, 0.15], [1174, 0.08]] as const) tone(c, 'sine', f, f * 0.995, t, 3.5, volume * k);
}
// Las grabaciones de Vampyrium: espada, salto, alas de los voladores, fuego, explosión y la música de fondo.
const VAMP_S = import.meta.glob('./assets/sonidos/vamp-*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const vs = (name: string) => VAMP_S[`./assets/sonidos/vamp-${name}.mp3`];
// Los fondos de cada nivel son pesados: se cargan recién cuando se juega ese nivel.
export function preloadVampSounds(level = 0) {
  for (const [k, url] of Object.entries(VAMP_S)) if ((!k.includes('/vamp-nivel-') && !k.includes('/vamp-land-') && !k.includes('/vamp-lluvia-sangre') && !k.includes('/vamp-cuervos') && !k.includes('/vamp-dragon')) || (level === 10 && k.includes('/vamp-dragon')) || k.endsWith(`/vamp-nivel-${level}.mp3`) || (level === 9 && k.includes('/vamp-lluvia-sangre')) || (level === 1 && k.includes('/vamp-cuervos'))) loadSample(url);
}
const vampLast: Record<string, number> = {};
function vampOnce(name: string, volume: number, gap: number, rate = 1, file = name) { const c = running(); if (!c || c.currentTime - (vampLast[name] ?? -9) < gap) return true; vampLast[name] = c.currentTime; return playSample(vs(file), volume, 0, rate); }
// El tajo de la espada (la grabación, un poquito distinta cada vez; mientras carga, el sintetizado).
export function playVampSword() { if (!vampOnce('espada', 1, 0.05, 0.94 + Math.random() * 0.12)) playVampSlash(); }
export function playVampJumpSound(double: boolean) { if (!vampOnce('salto', double ? 0.55 : 0.75, 0.05, double ? 1.12 : 1)) playJump(double ? 0.22 : 0.3); }
// El vampiro se prende fuego y después revienta.
export function playVampBurn() { vampOnce('fuego', 0.75, 0.12, 0.92 + Math.random() * 0.16); }
export function playVampExplosion() { if (!vampOnce('explosion', 1, 0.06, 0.9 + Math.random() * 0.2)) playExplosion(); }
// Pasos del cazador (dos pisadas grabadas, alternadas), la voz de los vampiros y el rayo de la cruz.
let vampStepN = 0;
export function playVampStep() { vampStepN = 1 - vampStepN; if (!vampOnce(`paso-${vampStepN + 1}`, 0.55, 0.12, 0.95 + Math.random() * 0.1)) playFootstep(); }
export function playVampVoice(volume = 0.6) { vampOnce('voz', volume, 0.45, 0.88 + Math.random() * 0.24); }
export function playVampDeep(rate = 0.7, volume = 0.75) { vampOnce('voz', volume, 0.3, rate); } // voz grave (gigante, hombre lobo, Drácula)
export function playVampHammer() { if (!vampOnce('martillo', 1, 0.1, 0.95 + Math.random() * 0.1)) playExplosion(); } // el martillo contra el piso
export function playVampDraculaBlast() { vampOnce('explosion-dracula', 1, 0.3); } // el dragón explota
export function playVampPunch() { vampOnce('golpe-persona', 1, 0.1); } // el golpe de Drácula que tira al cazador por el aire
export function playVampStaff() { vampOnce('baculo', 0.8, 0.25, 0.95 + Math.random() * 0.1); } // el báculo del mago
export function playVampFlame() { vampOnce('lanzallamas', 0.85, 0.3); } // el fuego del dragón
export function playVampCrossbow() { if (!vampOnce('ballesta', 0.9, 0.05, 0.95 + Math.random() * 0.1)) playVampThrow(); } // la ballesta
export function playVampGarlicBomb() { if (!vampOnce('bomba-ajo', 1, 0.08, 0.95 + Math.random() * 0.1)) playExplosion(); } // la bomba de ajo que explota
export function playVampPistol() { if (!vampOnce('pistola', 0.9, 0.05, 0.95 + Math.random() * 0.1)) playVampThrow(); } // la pistola de fuego
// El hombre lobo (la grabación del usuario, hombre_lobo_2, cortada en partes): cuando aparece, el aullido; cuando salta o
// ataca, uno de sus 6 gruñidos al azar (no se encima: un gruñido cada 1,6 s como mucho).
export function playVampWolf(volume = 1.3, howl = false) {
  const name = howl ? 'hombre-lobo-aullido' : `hombre-lobo-${1 + Math.floor(Math.random() * 6)}`;
  if (!vampOnce(howl ? 'hombre-lobo-aullido' : 'hombre-lobo', volume, howl ? 3 : 1.6, 0.97 + Math.random() * 0.06, name)) playVampDeep(0.55, 0.8);
}
// El vampiro que se derrite con el ácido de la armadura verde.
export function playVampAcid() { if (!vampOnce('acido', 1, 0.15, 0.95 + Math.random() * 0.1)) playVampBurn(); }
export function playVampCross() { if (!vampOnce('rayos-cruz', 1, 0.3)) playVampHoly(); }
// Loops: las alas de los voladores (más fuerte cuantos más hay), la música del nivel y la tormenta.
interface Loop { src: AudioBufferSourceNode; gain: GainNode }
const vampLoops: Record<string, Loop | null> = {};
const loopUrl = (name: string) => name === 'lluvia' ? lluviaUrl : vs(name);
function setVampLoop(name: string, level: number) {
  const c = running(); if (!c) return;
  let l = vampLoops[name];
  if (!l) {
    if (level <= 0) return;
    const url = loopUrl(name); if (!url) return;
    const buffer = samples.get(url);
    if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer; src.loop = true; gain.gain.value = 0;
    src.connect(gain).connect(out(c)); src.start(0, name.startsWith('musica') || name.startsWith('nivel') || name === 'land-musica' ? 0 : Math.random() * buffer.duration);
    l = vampLoops[name] = { src, gain };
  }
  l.gain.gain.setTargetAtTime(Math.max(0, level), c.currentTime, name === 'alas' || name.startsWith('dragon') ? 0.12 : 0.6);
  if (level <= 0) { const dead = l; vampLoops[name] = null; try { dead.src.stop(c.currentTime + 2); } catch { /* ya paró */ } }
}
// La música del menú de Vampyrium (se llama seguido mientras está el menú: arranca apenas el navegador deja sonar).
// Land of Warriors: la música del menú (en vuelta) y el sonido de los botones.
export function setLandMenuMusic(on: boolean) { setVampLoop('land-musica', on ? 0.5 : 0); }
export function playLandButton() { if (!vampOnce('land-boton', 0.9, 0.04)) playVampButton(); }
export function preloadLandSounds() { for (const n of ['land-musica', 'land-boton']) loadSample(vs(n)); }
export function setVampMenuMusic(on: boolean) { setVampLoop('musica-menu', on ? 0.5 : 0); }
// El sonido de elegir algo en los menús (niveles, botones y armas).
export function playVampButton() { vampOnce('boton', 0.8, 0.06); }
// El botón de los menús (los niveles, Jugar, ¡A cazar!, Siguiente nivel, Pausa...).
export function playVampMenuButton() { if (!vampOnce('boton-2', 1, 0.06)) playVampButton(); }
export function setVampWings(level: number) { setVampLoop('alas', Math.min(0.7, level)); }
// El sonido de fondo de cada nivel (su grabación; si no tiene, la música del castillo). En el 1 truenos y cuervos, y en el 9 llueve sangre (lluvia con truenos).
let vampAmbientName = '';
export function setVampAmbient(on: boolean, level = 1) {
  const name = vs(`nivel-${level}`) ? `nivel-${level}` : 'musica-1';
  if (vampAmbientName && vampAmbientName !== name) setVampLoop(vampAmbientName, 0);
  vampAmbientName = on ? name : '';
  setVampLoop(name, on ? (name === 'musica-1' ? 0.32 : 0.5) : 0);
  setVampLoop('cuervos', on && level === 1 ? 0.55 : 0);
  setVampLoop('lluvia-sangre', on && level === 9 ? 0.8 : 0);
  if (!on) { setVampLoop('alas', 0); setVampDragon(null); }
}
// El dragón: con la boca cerrada gruñe (dragon_1); con la boca abierta ruge y suena el fuego (dragon_2 + dragon_fire); las alas mientras vuela.
export function setVampDragon(mouth: 'shut' | 'open' | null, wings = 0) {
  setVampLoop('dragon-1', mouth === 'shut' ? 0.6 : 0);
  setVampLoop('dragon-2', mouth === 'open' ? 0.75 : 0);
  setVampLoop('dragon-fuego', mouth === 'open' ? 0.8 : 0);
  setVampLoop('dragon-alas', mouth ? wings : 0);
}

// ---------- Kombat Penales (sonidos que pasó el usuario) ----------
// Los pasos mientras corre a la pelota, la patada, la atajada del arquero y la pelota pegando en la red.
// Mientras el archivo carga, suena el sintetizado de Kombat Football.
export function preloadPenaltySounds() { for (const url of [penScreamUrl, penUfoUrl, penUfoShotUrl, penFireworksUrl, penGiantStepUrl, penPasosUrl, penPelotaUrl, penAtajaUrl, penRedUrl, penBoomUrl, penBoomBodyUrl, penArmUrl, penArmEndUrl, penHeadUrl, penAshUrl, penElectricUrl, penFreezeUrl, vs('fuego'), vs('acido')]) loadSample(url); }
let penVoice: { src: AudioBufferSourceNode; gain: GainNode; type: PenDeathType } | null = null;
// Sigue el reloj de la animación, incluyendo el polvo final; al reanudar continúa desde el mismo punto.
export function syncPenDeathAudio(type: PenDeathType | null, elapsed = 0) {
  const c = ctx; if (!c) return;
  const url = type === 'ash' ? penAshUrl : type === 'violet' ? penElectricUrl : type === 'ice' ? penFreezeUrl : null;
  const duration = type === 'ash' ? DEATH_LENGTH : type ? DEATH_AT[type] : 0;
  if (penVoice && (!url || elapsed >= duration || penVoice.type !== type)) {
    const old = penVoice; penVoice = null; old.gain.gain.cancelScheduledValues(c.currentTime);
    if (c.state === 'running') old.gain.gain.setTargetAtTime(0, c.currentTime, 0.025); else old.gain.gain.setValueAtTime(0, c.currentTime);
    try { old.src.stop(c.currentTime + (c.state === 'running' ? 0.1 : 0)); } catch { /* ya terminó */ }
  }
  if (!url || !type || elapsed >= duration) return;
  if (!running()) return;
  if (penVoice) { penVoice.gain.gain.setTargetAtTime(Math.min(1, (duration - elapsed) / 0.15), c.currentTime, 0.02); return; }
  const buffer = samples.get(url); if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
  const src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buffer; src.loop = true; gain.gain.setValueAtTime(0, c.currentTime); gain.gain.linearRampToValueAtTime(1, c.currentTime + 0.03);
  src.connect(gain).connect(out(c)); penVoice = { src, gain, type }; src.onended = () => { if (penVoice?.src === src) penVoice = null; }; src.start(c.currentTime, elapsed % buffer.duration);
}
export function playPenDeathStart(type: PenDeathType) {
  syncPenDeathAudio(type, 0);
  if (type === 'head') { if (!playSample(penHeadUrl, 1)) playVampDeath(); }
  else if (type === 'ash' || type === 'ice' || type === 'violet' || type === 'stomp') return;
  else if (type === 'acid') playVampAcid();
  else if (type !== 'explosion') playVampDeath();
}
export function playPenSteps() { playSample(penPasosUrl, 0.15, 0, 1.35); } // (bien bajito)
export function playPenKick() { if (!playSample(penPelotaUrl, 1.6)) playKfBall(1.3, 0.85); }
export function playPenSave() { if (!playSample(penAtajaUrl, 1)) playKfBall(1, 0.6); }
export function playPenNet() { playSample(penRedUrl, 1, 0.08); }
// Todas las explosiones mezclan explosion_jugador.mp3 y explosion_sangre.mp3.
export function playPenExplosion() { const a = playSample(penBoomUrl, 1), b = playSample(penBoomBodyUrl, 1); if (!a && !b) playExplosion(); }
export function playPenStomp() {
  const c = running(), buffer = samples.get(penGiantStepUrl);
  // La pista de 16 s contiene varias pisadas: reproducir sólo el primer impacto y su cola.
  if (c && buffer instanceof AudioBuffer) {
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer;
    gain.gain.value = 1; src.connect(gain).connect(out(c)); src.start(c.currentTime, 0.2, 1.6);
  } else loadSample(penGiantStepUrl);
  playSample(penBoomBodyUrl, 1);
}
export function playPenScream() { playSample(penScreamUrl, 1); }

const penaltySceneVoices = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
// Los bucles siguen la escena, se detienen al pausar y reanudan desde el reloj del juego.
export function syncPenaltySceneAudio(finaleTime: number | null, champion = false) {
  const c = ctx; if (!c) return;
  const active = new Map<string, { url: string; offset: number; volume: number }>();
  if (finaleTime !== null && finaleTime < FINAL_END_AT) {
    active.set('flight', { url: penUfoUrl, offset: finaleTime, volume: 2 });
    if (finaleTime >= 0.8 && finaleTime < FINAL_SHOT_AT + 0.65) active.set('beam', { url: penUfoShotUrl, offset: finaleTime - 0.8, volume: 1 });
  }
  if (champion) active.set('fireworks', { url: penFireworksUrl, offset: 0, volume: 0.85 });
  for (const [name, voice] of penaltySceneVoices) if (!active.has(name)) {
    voice.gain.gain.cancelScheduledValues(c.currentTime); voice.gain.gain.setValueAtTime(0, c.currentTime);
    try { voice.src.stop(c.currentTime); } catch { /* ya terminó */ }
    penaltySceneVoices.delete(name);
  }
  if (!running()) return;
  for (const [name, spec] of active) {
    if (penaltySceneVoices.has(name)) continue;
    const buffer = samples.get(spec.url); if (!(buffer instanceof AudioBuffer)) { loadSample(spec.url); continue; }
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer; src.loop = true; gain.gain.value = spec.volume;
    src.connect(gain).connect(out(c)); penaltySceneVoices.set(name, { src, gain });
    src.start(c.currentTime, spec.offset % buffer.duration);
  }
}
// Los brazos del piedra, papel o tijera (T-800.mp3 del usuario): un tramo corto en cada movimiento y el final cuando muestran la mano.
export function playPenArm(end = false) { if (!playSample(end ? penArmEndUrl : penArmUrl, 1)) playKfButton(end ? 0.9 : 0.45); }

// ---------- Kombat Football: los peligros de la cancha ----------
// La hélice del tiburón volador (la misma grabación del helicóptero de Ciudad Tiburón), en un loop que sube y
// baja según haya un tiburón en la cancha (level 0 = no suena).
let kfRotor: GainNode | null = null;
export function setKfRotor(level: number) {
  const c = ctx; if (!c) return;
  if (!kfRotor) {
    if (level <= 0) return;
    const g = c.createGain(); g.gain.value = 0; g.connect(out(c)); kfRotor = g;
    whenLoaded(helicopteroUrl, buffer => { const src = c.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(g); src.start(); });
  }
  kfRotor.gain.setTargetAtTime(Math.max(0, level) * 1.3, c.currentTime, level > 0 ? 0.12 : 0.25);
}
export function preloadKfHazardSounds() { for (const url of [helicopteroUrl, explosionUrl, bombaUrl, tiburonAtacaUrl]) loadSample(url); }
// El meteorito que cae: un silbido que baja y un rugido de fuego que crece.
export function playKfMeteorFall(length = 1.8) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 1900, 380, t, length, 0.12);
  const roar = noiseSource(c, false), band = filter(c, 'bandpass', 500, 0.9), gain = c.createGain();
  band.frequency.setValueAtTime(1600, t); band.frequency.exponentialRampToValueAtTime(260, t + length);
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.6, t + length * 0.95); gain.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.05);
  roar.connect(band).connect(gain).connect(out(c)); roar.start(t); roar.stop(t + length + 0.1);
}
// El impacto: la explosión grabada, la bomba y un retumbo grave largo (fuerte).
export function playKfMeteorImpact() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  playSample(explosionUrl, 1.2); playSample(bombaUrl, 1, 0.04);
  tone(c, 'sine', 70, 22, t, 1.6, 1.3);
  const rumble = noiseSource(c, false), low = filter(c, 'lowpass', 400), gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(1, t + 0.05); gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  rumble.connect(low).connect(gain).connect(out(c)); rumble.start(t); rumble.stop(t + 2.3);
  for (let i = 0; i < 10; i++) burst(c, 'highpass', 2200, t + 0.15 + Math.random() * 0.9, 0.04, 0.18); // las piedras que caen
}
// Kombat Football: la pierna gigante pisa (un golpe sordo y grave, el piso que tiembla y, si agarró a alguien, el
// crujido).
export function playKfStomp(hit: boolean) {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 95, 28, t, 0.7, 1.4);
  tone(c, 'triangle', 60, 30, t, 0.5, 0.6);
  const rumble = noiseSource(c, false), low = filter(c, 'lowpass', 260), gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.9, t + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  rumble.connect(low).connect(gain).connect(out(c)); rumble.start(t); rumble.stop(t + 1.2);
  if (hit) for (let i = 0; i < 6; i++) burst(c, 'bandpass', 900 + Math.random() * 1400, t + 0.02 + i * 0.025, 0.05, 0.35); // el crujido
}

// ---------- Kombat Basket: los sonidos que pasó el usuario (en assets/sonidos/kb-*.mp3, recortados y con el volumen
// emparejado). Si un archivo todavía no cargó, suena el sintetizado de antes.
export function preloadKbSounds() { for (const url of [kbAroUrl, kbRedUrl, kbDobleUrl, kbTripleUrl, kbAireUrl, kbReboteUrl, kbAbucheoUrl, kbFestejoUrl, kbPasoUrl, kbSaltoUrl]) loadSample(url); }
// El pique de la pelota en el piso (power 0..1: cada pique, más suave).
export function playKbBounce(power = 1) {
  if (power < 0.05) return;
  if (playSample(kbReboteUrl, 1.2 * power, 0, 0.96 + Math.random() * 0.08)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 190, 85, t, 0.14, 0.55 * power); burst(c, 'lowpass', 700, t, 0.06, 0.35 * power); burst(c, 'bandpass', 2400, t, 0.02, 0.08 * power);
}
// La pelota contra el arco del aro (aro_arco).
export function playKbRim(power = 1) {
  if (playSample(kbAroUrl, 0.9 * power, 0, 0.97 + Math.random() * 0.06)) return;
  const c = running(); if (!c) return;
  const t = c.currentTime, v = 0.3 * power;
  tone(c, 'triangle', 1180, 1150, t, 0.55, v); tone(c, 'sine', 1870, 1840, t, 0.4, v * 0.6); tone(c, 'sine', 2960, 2900, t, 0.25, v * 0.35); tone(c, 'sine', 420, 400, t, 0.3, v * 0.5);
  burst(c, 'bandpass', 3200, t, 0.05, 0.25 * power);
}
// La pelota contra el tablero (no hay grabación: sintetizado).
export function playKbBoard() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'sine', 150, 70, t, 0.2, 0.6); burst(c, 'bandpass', 900, t, 0.09, 0.5); burst(c, 'highpass', 4000, t, 0.03, 0.15);
  tone(c, 'triangle', 980, 960, t + 0.02, 0.25, 0.06);
}
// La pelota atravesando la red (aro_red) y, después de la red, la voz: "doble" o "triple".
export function playKbSwish(points: 2 | 3 = 2) {
  const red = playSample(kbRedUrl, 1.2);
  const voiceAt = red ? 0.42 : 0.3;
  if (!playSample(points === 3 ? kbTripleUrl : kbDobleUrl, points === 3 ? 1.3 : 0.45, voiceAt)) loadSample(points === 3 ? kbTripleUrl : kbDobleUrl);
  if (red) return;
  const c = running(); if (!c) return;
  const t = c.currentTime, s = noiseSource(c, false), f = filter(c, 'bandpass', 5200, 0.8), g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
  f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(7000, t + 0.3);
  s.connect(f).connect(g).connect(out(c)); s.start(t); s.stop(t + 0.4);
}
// El lanzamiento perfecto: un destello brillante que sube.
export function playKbPerfect() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  [784, 988, 1175, 1568, 1976].forEach((f, i) => { tone(c, 'triangle', f, f, t + i * 0.055, 0.32, 0.1); tone(c, 'sine', f * 2, f * 2, t + i * 0.055, 0.22, 0.04); });
}
// El tiro fallado: dos notas que bajan (suave, abajo del abucheo).
export function playKbMiss() {
  const c = running(); if (!c) return;
  const t = c.currentTime;
  tone(c, 'square', 330, 310, t, 0.16, 0.04); tone(c, 'square', 220, 170, t + 0.17, 0.32, 0.045);
}
// La pelota sale de las manos y vuela hacia el aro (pelota_aire).
export function playKbRelease() { if (playSample(kbAireUrl, 0.8)) return; const c = running(); if (!c) return; burst(c, 'bandpass', 1400, c.currentTime, 0.18, 0.12); }
// Las zapatillas: cuando camina hacia otro lugar (paso) y cuando salta para tirar (salto).
export function playKbSneaker(jump = false) { if (!playSample(jump ? kbSaltoUrl : kbPasoUrl, jump ? 0.25 : 0.3, 0, 0.95 + Math.random() * 0.1)) playFootstep(); }
// El público: festeja la canasta (publico_acierto) o abuchea el error (el final de publico_abucheo).
let lastCrowdShot: AudioBufferSourceNode | null = null;
export function playKbCrowd(cheer: boolean) {
  const c = running(); if (!c) return;
  const url = cheer ? kbFestejoUrl : kbAbucheoUrl, buffer = samples.get(url);
  if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
  try { lastCrowdShot?.stop(c.currentTime + 0.25); } catch { /* ya terminó */ } // (no se pisan un festejo y un abucheo)
  const src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buffer; gain.gain.value = 0.7; src.connect(gain).connect(out(c)); src.start(c.currentTime); lastCrowdShot = src;
  src.onended = () => { if (lastCrowdShot === src) lastCrowdShot = null; };
}
// Corta el público (al salir del partido).
export function stopKbCrowd() { const c = ctx; if (!c || !lastCrowdShot) return; try { lastCrowdShot.stop(c.currentTime + 0.1); } catch { /* ya terminó */ } lastCrowdShot = null; }
// La música del menú de Kombat Basket (la de Kombat Penales) con su volumen (0..1).
export function setKbMusic(on: boolean, volume = 1) { setKfMusic(on && volume > 0.01, 0.15 * 1.5 * 1.5 * volume); }

// ---------------------------------------------------------------- Kombat Futbol (los sonidos que pasó el usuario)
// kfu-pasos.mp3: un tramo de su pasos.mp3 (0,40–4,82 s, cortado en silencios para que se repita sin salto) que suena en
// bucle mientras alguien corre (más fuerte si corren los dos). kfu-travesano.mp3: el primer golpe de su travesaño.mp3.
export function preloadKfuSounds() { for (const url of [kfuPasosUrl, kfuTravesanoUrl, kfuFuegosUrl]) loadSample(url); }
export function playKfuCrossbar(power: number) { if (!playSample(kfuTravesanoUrl, 0.55 + Math.min(1, power) * 0.6)) playPenSave(); }
let kfuSteps: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
export function setKfuSteps(runners: number) {
  const c = runners > 0 ? running() : ctx;
  if (runners <= 0 || !c) {
    if (kfuSteps && c) { const v = kfuSteps; v.gain.gain.setTargetAtTime(0, c.currentTime, 0.03); try { v.src.stop(c.currentTime + 0.15); } catch { /* ya terminó */ } }
    kfuSteps = null; return;
  }
  const buffer = samples.get(kfuPasosUrl); if (!(buffer instanceof AudioBuffer)) { loadSample(kfuPasosUrl); return; }
  if (!kfuSteps) {
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buffer; src.loop = true; gain.gain.value = 0;
    src.connect(gain).connect(out(c)); src.start(c.currentTime, Math.random() * buffer.duration);
    kfuSteps = { src, gain };
  }
  kfuSteps.gain.gain.setTargetAtTime(runners > 1 ? 0.55 : 0.4, c.currentTime, 0.04);
}
// kfu-fuegos.mp3: su fuegos_artificiales.mp3 (28 s, con fundido al final), cuando sale campeón del mundial.
let kfuFireworks: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let kfuFireworksWait = 0;
export function playKfuFireworks(tries = 0) {
  if (tries === 0) stopKfuFireworks();
  const c = running(); if (!c) return;
  const buffer = samples.get(kfuFuegosUrl);
  if (!(buffer instanceof AudioBuffer)) { // (si todavía no cargó, espera hasta 4 s)
    loadSample(kfuFuegosUrl);
    if (tries < 20) kfuFireworksWait = window.setTimeout(() => playKfuFireworks(tries + 1), 200);
    return;
  }
  const src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buffer; gain.gain.value = 0.85; src.connect(gain).connect(out(c)); src.start();
  src.onended = () => { if (kfuFireworks?.src === src) kfuFireworks = null; };
  kfuFireworks = { src, gain };
}
export function stopKfuFireworks() {
  clearTimeout(kfuFireworksWait);
  const v = kfuFireworks, c = ctx; kfuFireworks = null;
  if (!v || !c) return;
  v.gain.gain.setTargetAtTime(0, c.currentTime, 0.15); try { v.src.stop(c.currentTime + 0.8); } catch { /* ya terminó */ }
}

// ---------------------------------------------------------------- Land of Fighters
// Los sonidos que mandó el usuario (26/12/2026), recortados al ras para que suenen justo con el golpe; el público ya viene
// con mucha reverberación y sin agudos, como si estuviera lejos.
const LOF_FILES = import.meta.glob('./assets/fighters/sonidos/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const lof = (n: string) => LOF_FILES[`./assets/fighters/sonidos/${n}.mp3`];
export function preloadLofSounds() { for (const url of [...Object.values(LOF_FILES), invBazookaBoomUrl, laserUrl, ...TRUENOS]) loadSample(url); }
const lofTurn: Record<string, number> = {};
const lofNext = (name: string, of: number) => `${name}-${(lofTurn[name] = ((lofTurn[name] ?? -1) + 1) % of) + 1}`; // (se alternan)
const lofPlay = (name: string, volume: number, rate = 1) => { const url = lof(name); if (url) playSample(url, volume, 0, rate); };
const lofVary = (by: number) => 1 - by + Math.random() * by * 2;
export function playLofHit(metal: boolean, force: number, blocked = false) { lofPlay(lofNext(metal ? 'metal' : 'persona', 2), blocked ? 0.28 : 0.7 + 0.25 * force, blocked ? 0.82 : lofVary(0.04)); }
export function playLofSplash(force: number) { lofPlay('salpicadura', 0.55 + 0.3 * force, lofVary(0.08)); }
let lofVoiceAt = -9;
export function playLofPain(pan = 0) { const c = running(); if (!c || c.currentTime - lofVoiceAt < 0.4) return; lofVoiceAt = c.currentTime; const buffer = samples.get(lof(lofNext('voz', 10))); if (!(buffer instanceof AudioBuffer)) return; const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer; src.playbackRate.value = lofVary(0.03); gain.gain.value = 0.6; src.connect(gain).connect(lofPan(c, pan)); src.start(); }
// Un canal: -1 suena solo en el parlante izquierdo; 1, solo en el derecho.
function lofPan(c: AudioContext, pan: number): AudioNode { if (!pan || !c.createStereoPanner) return out(c); const p = c.createStereoPanner(); p.pan.value = pan; p.connect(out(c)); return p; }
export function playLofSwing(kick: boolean) { lofPlay('velocidad', kick ? 0.6 : 0.5, kick ? 0.88 : lofVary(0.06)); }
// Los movimientos de los robots y, más suave, de los cyborgs. Si está el archivo `robots-cyborgs` (el pedido del usuario), usa ese.
export function playLofServo(cyborg = false) { const k = cyborg ? 0.6 : 1; if (lof('robots-cyborgs')) lofPlay('robots-cyborgs', 0.7 * k, lofVary(0.05)); else lofPlay(lofNext('robot', 2), 0.4 * k, lofVary(0.05)); }
// robot: 1 los robots grandes, 0,45 los cyborgs, 0 los demás
// quiet: los humanos y los que miden como ellos, mucho más bajo (pedido del usuario)
export function playLofStep(robot: number, land = false, quiet = false) { const k = quiet ? 0.42 : 1; if (robot > 0) lofPlay(lofNext('paso-robot', 4), (land ? 0.95 : 0.65) * robot * k, lofVary(0.04)); else lofPlay(lofNext('paso', 4), (land ? 0.6 : 0.36) * k, lofVary(0.06)); }
// Los ataques especiales (la tecla C), con los sonidos del usuario (`ataque-…`, 27/12/2026), recortados para que caigan justo con
// el movimiento. Los de Red Destroyer y Ranger todavía no llegaron: están hechos con código. Las explosiones, las de Invasión.
// `long`: suena mientras dura el ataque (ver `keepLofPower`).
const LOF_POWER: Record<string, { file: string; volume: number; every?: number; long?: boolean; vary?: number }> = {
  'shot-star': { file: 'ataque-ninja', volume: 0.9, vary: 0.05 }, quake: { file: 'ataque-champ', volume: 1.5 }, flame: { file: 'ataque-cyborg', volume: 1, long: true }, 'shot-bat': { file: 'ataque-dracula', volume: 0.95, every: 2 },
  aura: { file: 'ataque-duro', volume: 1, long: true }, leap: { file: 'ataque-shark', volume: 1 }, 'shot-bullet': { file: 'ataque-f11', volume: 1, every: 3.4, long: true }, 'shot-bigFire': { file: 'ataque-inferno', volume: 1.1 },
  electric: { file: 'ataque-karate', volume: 0.85, long: true }, 'start-mouthSpikes': { file: 'ataque-mantis', volume: 1 }, 'shot-acid': { file: 'ataque-mutante', volume: 1.1, every: 1 }, 'shot-sting': { file: 'ataque-spider', volume: 0.7, vary: 0.05 }, 'shot-fire': { file: 'ataque-tony', volume: 0.85, vary: 0.04 },
  // Los cuatro nuevos usan sonidos que ya estaban (el láser y los truenos, más abajo).
  // Los de los 19 del 1/1/2027. El 2/1/2027 el usuario mandó los de Anubis, los tres Cyber, Dark Fight, Diabliator, Imhotep y Lava Titan; los demás usan los que ya estaban.
  'shot-orb': { file: 'ataque-tony', volume: 0.75, vary: 0.05 }, 'shot-dragonet': { file: 'ataque-tony', volume: 0.85, vary: 0.05 }, 'shot-moon': { file: 'ataque-inferno', volume: 1.05 }, 'shot-cross': { file: 'ataque-inferno', volume: 0.95 }, 'shot-spit': { file: 'ataque-mutante', volume: 1.1, every: 1.2 },
  'curse-gold': { file: 'ataque-anubis', volume: 1.05, long: true }, 'curse-smoke': { file: 'ataque-imhotep', volume: 1.05, long: true }, 'curse-lava': { file: 'ataque-lava', volume: 1.1, long: true },
  'shot-rocket': { file: 'ataque-cyber', volume: 1 }, 'start-shadowCombo': { file: 'ataque-darkfight', volume: 1.1 }, 'start-mimic': { file: 'ataque-diabliator', volume: 1.1 },
  'lights-off': { file: 'luz', volume: 1.15 }, 'lights-on': { file: 'luz', volume: 1.15 }, dock: { file: 'metal-2', volume: 0.55, vary: 0.05 }, 'shot-dragon': { file: 'ataque-inferno', volume: 1.1 }, shock: { file: 'ataque-karate', volume: 0.85, long: true },
};
const lofAt: Record<string, number> = {}, lofLong: ({ src: AudioBufferSourceNode; gain: GainNode } | undefined)[] = [];
export function playLofPower(what: string, side: 0 | 1) {
  const c = running(); if (!c) return; const t = c.currentTime, own = LOF_POWER[what], key = `${what}${side}`, v = () => 0.92 + Math.random() * 0.16;
  if (t - (lofAt[key] ?? -9) < (own?.every ?? (what === 'boom-acid' ? 0.09 : 0.03))) return; lofAt[key] = t;
  if (own) {
    if (!own.long) { lofPlay(own.file, own.volume, lofVary(own.vary ?? 0)); return; }
    const slot = what.startsWith('curse-') ? side === 0 ? 2 : 3 : side; keepLofPower(slot, false); const url = lof(own.file), buffer = samples.get(url); if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer; gain.gain.value = own.volume; src.connect(gain).connect(out(c)); src.start(); lofLong[slot] = { src, gain }; return;
  }
  const boom = (k: number) => { if (playSample(invBazookaBoomUrl, k)) return; tone(c, 'sine', 130 * v(), 34, t, 0.45 * k + 0.15, 1.1 * k); burst(c, 'lowpass', 900 * v(), t, 0.4 * k + 0.1, 1.1 * k); };
  if (what === 'poof-dark') return; // (Dark Fight: ya suena su ataque)
  if (what === 'poof-red') { if (t - (lofAt['start-mimic' + side] ?? -9) < 1) return; burst(c, 'lowpass', 900 * v(), t, 0.55, 1); burst(c, 'bandpass', 2200, t, 0.22, 0.4); tone(c, 'sine', 210, 52, t, 0.5, 0.5); return; }
  if (what === 'shot-fish') { burst(c, 'bandpass', 1500 * v(), t, 0.16, 0.7); tone(c, 'sine', 420 * v(), 880, t, 0.12, 0.16); return; }
  if (what === 'shot-bomb') { tone(c, 'sine', 1900 * v(), 520, t, 0.55, 0.07); return; }
  if (what === 'boom-orb') { tone(c, 'sine', 900 * v(), 160, t, 0.25, 0.35); burst(c, 'highpass', 2800, t, 0.16, 0.4); return; }
  if (what === 'boom-moon' || what === 'boom-cross') { boom(0.8); tone(c, 'sine', 660 * v(), 220, t, 0.6, 0.25); return; }
  if (what === 'boom-rocket') { boom(1.1); return; } if (what === 'boom-bomb' || what === 'boom-dragonet') { boom(0.5); return; }
  if (what === 'boom-spit') { burst(c, 'highpass', 3000 * v(), t, 0.22, 0.2); burst(c, 'lowpass', 700, t, 0.07, 0.45); return; }
  if (what === 'shot-missile' || what === 'shot-fist') { burst(c, 'bandpass', 900 * v(), t, 0.45, 0.8); burst(c, 'highpass', 3000, t, 0.12, 0.3); tone(c, 'sawtooth', 190 * v(), 520, t, 0.32, 0.1); }
  else if (what === 'laser') { if (!playSample(laserUrl, 0.9)) tone(c, 'sawtooth', 900, 240, t, 0.9, 0.2); tone(c, 'sawtooth', 88, 82, t, 0.88, 0.16); tone(c, 'square', 1320, 1180, t, 0.88, 0.04); }
  else if (what === 'bolt') { playSample(TRUENOS[Math.floor(Math.random() * TRUENOS.length)], 0.8); burst(c, 'highpass', 2600 * v(), t, 0.16, 0.7); burst(c, 'lowpass', 420, t, 0.5, 0.8); }
  else if (what === 'shot-grenade') { burst(c, 'lowpass', 700, t, 0.1, 0.9); tone(c, 'sine', 210 * v(), 90, t, 0.13, 0.6); }
  else if (what === 'stick') { tone(c, 'square', 1250, 1250, t, 0.05, 0.1); burst(c, 'bandpass', 1800, t, 0.05, 0.5); }
  else if (what === 'boom-missile' || what === 'boom-fist' || what === 'boom-grenade') boom(0.75); else if (what === 'boom-bigFire' || what === 'boom-dragon') boom(1.1); else if (what === 'boom-fire') boom(0.45);
  else if (what === 'boom-acid') { burst(c, 'highpass', 3200 * v(), t, 0.4, 0.22); burst(c, 'lowpass', 600, t, 0.08, 0.5); }
}
// Si el ataque se corta (lo golpearon, pausa, salir), su sonido también. 2 y 3: el fuego dorado, el humo o la lava que tiene encima el luchador 0 o 1.
export function keepLofPower(side: 0 | 1 | 2 | 3, on: boolean) { const l = lofLong[side]; if (on || !l) return; lofLong[side] = undefined; if (!ctx) return; l.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); try { l.src.stop(ctx.currentTime + 0.4); } catch { /* ya paró */ } if (lofAt['shot-bullet' + side]) lofAt['shot-bullet' + side] = -9; }
// El conteo antes de cada round ("3, 2, 1, FIGHT!") y las voces de los luchadores (varias frases por personaje: se eligen al azar sin repetir la última).
const LOF_VOICES = import.meta.glob('./assets/fighters/voces/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const lofVoices = (id: string) => Object.keys(LOF_VOICES).filter(k => k.startsWith(`./assets/fighters/voces/${id}-`)).map(k => LOF_VOICES[k]);
export function preloadLofVoices(ids: readonly string[]) { for (const id of ids) for (const url of lofVoices(id)) loadSample(url); }
export const lofCountReady = () => samples.get(lof('conteo')) instanceof AudioBuffer;
const lofSaid: Record<string, string> = {}, lofSpeech: Record<string, { src: AudioBufferSourceNode; gain: GainNode; to: AudioNode; pan: number; end: number } | undefined> = {};
function lofSay(key: string, url: string, volume: number, pan = 0) {
  const c = running(), buffer = samples.get(url); if (!c || !(buffer instanceof AudioBuffer)) { loadSample(url); return; }
  hushLof(key); const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer; gain.gain.value = volume; const to = lofPan(c, pan); src.connect(gain).connect(to); src.start(); lofSpeech[key] = { src, gain, to, pan, end: c.currentTime + buffer.duration };
}
export function playLofCount() { lofSay('conteo', lof('conteo'), 1); }
// Los que tienen que hablar mucho más bajo que el resto (lo pidió el usuario).
const LOF_QUIET: Record<string, number> = { ninja: 0.22, verde: 0.22 };
export function playLofVoice(id: string, side: 0 | 1, pan: number) { const all = lofVoices(id), other = all.filter(u => u !== lofSaid[id]), from = other.length ? other : all; if (!from.length) return; const url = from[Math.floor(Math.random() * from.length)]; lofSaid[id] = url; lofSay(`voz${side}`, url, 1.15 * (LOF_QUIET[id] ?? 1), pan); }
// Si se cruzan mientras hablan, la voz cambia de parlante con el personaje.
export function panLofVoice(side: 0 | 1, pan: number) { const l = lofSpeech[`voz${side}`]; if (!l || !ctx || l.pan === pan || !(l.to instanceof StereoPannerNode)) return; l.pan = pan; l.to.pan.setTargetAtTime(pan, ctx.currentTime, 0.08); }
// Corta las voces y el conteo (pausa, salir).
export function hushLof(key?: string) { for (const k of key ? [key] : Object.keys(lofSpeech)) { const l = lofSpeech[k]; lofSpeech[k] = undefined; if (!l || !ctx) continue; l.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04); try { l.src.stop(ctx.currentTime + 0.3); } catch { /* ya paró */ } } }
const lofTalking = () => !!ctx && Object.values(lofSpeech).some(l => l && l.end > ctx!.currentTime);
export function playLofGameOver() { unlockSounds(); lofPlay('gameover', 1); }
// La música de la pelea y el público, en vuelta. level 0: se van apagando.
const lofLoops: Record<string, { src: AudioBufferSourceNode; gain: GainNode } | undefined> = {};
export function setLofLoop(name: 'musica' | 'publico', level: number) {
  const c = running(), old = lofLoops[name];
  if (level <= 0) { if (old && ctx) { old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25); try { old.src.stop(ctx.currentTime + 1.5); } catch { /* ya paró */ } lofLoops[name] = undefined; } return; }
  if (!c) return;
  let l = old;
  if (!l) {
    const url = lof(name), buffer = samples.get(url); if (!(buffer instanceof AudioBuffer)) { loadSample(url); return; }
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = buffer; src.loop = true; gain.gain.value = 0; src.connect(gain).connect(out(c)); src.start();
    l = lofLoops[name] = { src, gain };
  }
  const quiet = lofTalking(); l.gain.gain.setTargetAtTime(level * (quiet ? 0.5 : 1), c.currentTime, quiet ? 0.12 : 0.5); // (baja un poco cuando habla alguien)
}
export function playLofBell(times = 1, k = 1) {
  const c = running(); if (!c) return;
  for (let i = 0; i < times; i++) { const t = c.currentTime + i * 0.3; tone(c, 'triangle', 1180, 1160, t, 1.3, 0.34 * k); tone(c, 'sine', 2790, 2760, t, 0.8, 0.14 * k); tone(c, 'sine', 3960, 3900, t, 0.35, 0.08 * k); burst(c, 'highpass', 4000, t, 0.03, 0.25 * k); }
}
export function playLofFall(k = 1) { const c = running(); if (!c) return; const t = c.currentTime; tone(c, 'sine', 95, 32, t, 0.4, 1.2 * k); burst(c, 'lowpass', 340, t, 0.28, 0.9 * k); }
