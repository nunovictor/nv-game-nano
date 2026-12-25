// Sons sintetizados: não há ficheiros de áudio para descarregar.
import { SONGS, playStep, stepTime } from './music.js?v=7';
let ac, out, tune, muted = false;
export function unlock() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = 0.35;
      const c = ac.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 8; out.connect(c).connect(ac.destination);
      tune = ac.createGain(); tune.gain.value = 0; tune.connect(c);
    }
    if (ac.state !== 'running') ac.resume();
  } catch { /* sem som */ }
}
export const isMuted = () => muted;
export function mute(v) { muted = v; if (v) { engine([]); stopTune(); } }

// ---------- música ----------
// Agenda as notas um pouco antes de tocarem, para o ritmo não depender dos fotogramas.
let song = null, step = 0, at = 0, fast = false;
const LEVEL = 0.65;
export function music(world, hurry = false) {
  if (!ac || muted || ac.state !== 'running') { song = null; return; }
  const s = SONGS[world], now = ac.currentTime;
  if (s !== song) { song = s; step = 0; at = now + 0.06; tune.gain.cancelScheduledValues(now); tune.gain.setTargetAtTime(LEVEL, now, 0.02); }
  if (at < now - 0.25) at = now + 0.05; // o telemóvel esteve parado
  fast = hurry;
  while (at < now + 0.22) { playStep(ac, tune, song, step++, at, fast); at += stepTime(song, fast); }
}
export function stopTune() { if (!song || !ac) return; song = null; tune.gain.cancelScheduledValues(ac.currentTime); tune.gain.setTargetAtTime(0, ac.currentTime, 0.12); }

// ---------- motor e pneus ----------
let motors = [];
/** Um valor por carro de quem joga neste telemóvel: { v, gas, slip, air }. Lista vazia cala os motores. */
export function engine(cars) {
  if (!ac || ac.state !== 'running') return;
  if (muted) cars = [];
  const t = ac.currentTime;
  while (motors.length < cars.length) {
    const a = ac.createOscillator(), b = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(), n = ac.createBufferSource(), f = ac.createBiquadFilter(), s = ac.createGain();
    a.type = 'sawtooth'; b.type = 'square'; l.type = 'lowpass'; g.gain.value = s.gain.value = 0; a.connect(l); b.connect(l); l.connect(g).connect(out);
    const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), x = buf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    n.buffer = buf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 3; n.connect(f).connect(s).connect(out);
    a.start(); b.start(); n.start(); motors.push({ a, b, l, g, s });
  }
  motors.forEach((m, i) => {
    const c = cars[i]; m.g.gain.setTargetAtTime(c ? (c.gas ? 0.13 : 0.075) : 0, t, 0.06); m.s.gain.setTargetAtTime(c ? Math.min(0.3, c.slip / 900) : 0, t, 0.05);
    if (!c) return;
    // Sobe de tom dentro de cada mudança, como uma caixa de velocidades
    const v = Math.min(1.5, Math.abs(c.v) / 670), gear = Math.min(3, Math.floor(v * 3.6)), f = 46 + v * 42 + (v * 3.6 - gear) * 26 + (c.air ? 22 : 0);
    m.a.frequency.setTargetAtTime(f, t, 0.05); m.b.frequency.setTargetAtTime(f * 0.502, t, 0.05); m.l.frequency.setTargetAtTime(280 + v * 700 + (c.gas ? 250 : 0), t, 0.08);
  });
}
export const pause = hidden => { if (ac) hidden ? ac.suspend() : ac.resume(); };
function tone(f0, f1, d, type = 'square', vol = 0.3, at = 0) {
  if (!ac || muted || ac.state !== 'running') return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d);
}
function noise(d, f, vol = 0.6) {
  if (!ac || muted || ac.state !== 'running') return;
  const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
  const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; l.type = 'lowpass'; l.frequency.value = f; g.gain.value = vol;
  s.connect(l).connect(g).connect(out); s.start();
}
export const sfx = {
  laser: () => tone(900, 220, 0.14, 'square', 0.16),
  missil: () => { tone(180, 700, 0.45, 'sawtooth', 0.2); noise(0.4, 1800, 0.3); },
  mina: () => tone(300, 120, 0.18, 'triangle', 0.4),
  turbo: () => { tone(200, 900, 0.5, 'sawtooth', 0.18); noise(0.5, 2500, 0.3); },
  escudo: () => { tone(400, 800, 0.25, 'sine', 0.4); tone(600, 1200, 0.3, 'sine', 0.3, 0.1); },
  bloqueio: () => tone(1200, 500, 0.3, 'sine', 0.5),
  dano: () => { noise(0.45, 900, 0.9); tone(160, 40, 0.4, 'triangle', 0.5); },
  partiu: () => noise(0.22, 1600, 0.6),
  premio: () => [660, 880, 1320].forEach((f, i) => tone(f, f, 0.1, 'square', 0.14, i * 0.06)),
  portal: () => { tone(1400, 200, 0.5, 'sine', 0.4); tone(300, 1600, 0.6, 'sine', 0.3, 0.1); },
  toque: () => noise(0.1, 700, 0.4),
  vazio: () => tone(140, 120, 0.06, 'square', 0.12),
  volta: () => [784, 1047].forEach((f, i) => tone(f, f, 0.14, 'square', 0.18, i * 0.1)),
  salto: () => tone(260, 900, 0.32, 'triangle', 0.4),
  aterra: () => { noise(0.18, 500, 0.8); tone(110, 50, 0.16, 'sine', 0.6); },
  queda: () => tone(900, 90, 0.7, 'triangle', 0.4),
  loop: () => { tone(300, 1100, 0.5, 'sine', 0.3); tone(1100, 350, 0.5, 'sine', 0.3, 0.5); },
  gelo: () => [1900, 2400, 2100].forEach((f, i) => tone(f, f * 1.1, 0.09, 'sine', 0.16, i * 0.05)),
  agua: () => { noise(0.35, 2600, 0.6); tone(500, 200, 0.2, 'sine', 0.2); },
  oleo: () => tone(260, 90, 0.35, 'sine', 0.5),
  mel: () => tone(150, 75, 0.3, 'triangle', 0.5),
  fogo: () => noise(0.5, 1200, 0.7),
  bip: () => tone(440, 440, 0.16, 'square', 0.22),
  partida: () => tone(880, 880, 0.5, 'square', 0.25),
  ganhou: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'square', 0.2, i * 0.13)),
  perdeu: () => [392, 349, 311].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.4, i * 0.22)),
};
