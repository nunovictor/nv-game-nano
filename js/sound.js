// Sons sintetizados: não há ficheiros de áudio para descarregar.
let ac, out, muted = false;
export function unlock() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = 0.35; out.connect(ac.destination);
    }
    if (ac.state !== 'running') ac.resume();
  } catch { /* sem som */ }
}
export const isMuted = () => muted;
export function mute(v) { muted = v; }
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
  bip: () => tone(440, 440, 0.16, 'square', 0.22),
  partida: () => tone(880, 880, 0.5, 'square', 0.25),
  ganhou: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'square', 0.2, i * 0.13)),
  perdeu: () => [392, 349, 311].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.4, i * 0.22)),
};
