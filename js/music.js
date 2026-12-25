// Uma música por mundo, tocada nota a nota pelo telemóvel (sem ficheiros de áudio).
// Melodia: um carácter por colcheia, 8 por compasso. Número = grau da escala, '.' = silêncio, '-' = prolonga.
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10];
export const SONGS = [
  { // Boca do Vulcão: pesada e a galope
    bpm: 152, key: 40, scale: PHR, lead: 'sawtooth', lv: 0.085, bass: 'sawtooth', beat: 'galope', drums: ['x..xx...x..xx.x.', '....x.......x...', 'x.x.x.x.x.x.x.x.', 'x.....x...x.....'],
    chords: [0, 0, 1, 0, 0, 5, 1, 0, 3, 3, 0, 0, 5, 1, 0, 0],
    tune: ['7-.78-7.', '4-.3-.4-', '8-.8a-8.', '7---....', '7-.78-7.', '9-.87-5.', '8-7-5-4-', '7---....', 'a-.a9-8.', '7-8-9---', '7-.75-4.', '7---5-7-', '9-.9a-9.', '8-7-8-a-', 'b---a-8-', '7---....'] },
  { // Glaciar: sinos leves
    bpm: 126, key: 45, scale: MAJ, lead: 'sino', lv: 0.17, bass: 'triangle', beat: 'pulo', arp: 'sino', drums: ['x.......x..x....', '....x.......x...', '..x...x...x...x.', '................'],
    chords: [0, 4, 5, 3, 0, 4, 3, 3, 5, 3, 0, 4, 5, 3, 4, 4],
    tune: ['9.b.9.7.', '8---4...', '7.9.7.5.', '7---....', '9.b.e.b.', 'd---b...', 'a.9.8.a.', '9---....', 'c.b.9.7.', 'a.9.7...', '9.9.b.9.', '8---....', 'c.b.9.7.', 'a.c.e...', 'd.b.8.b.', 'd---....'] },
  { // Recife: tambores de aço
    bpm: 116, key: 41, scale: MAJ, lead: 'aco', lv: 0.2, bass: 'triangle', beat: 'calipso', arp: 'aco', drums: ['x.....x.x.....x.', '....x.......x...', 'x.xxx.xxx.xxx.xx', '...x..x....x..x.'],
    chords: [0, 3, 4, 0, 0, 3, 4, 0, 3, 0, 4, 0, 3, 0, 4, 0],
    tune: ['7.79.b.9', '.a.a9.7.', '8.8a.8.6', '.7-.....', '7.79.b.c', '.c.ba.9.', '8.ab.a.8', '.7-.....', 'c.ca.c.c', '.b-.9...', 'b.ba.9.8', '.9-.7...', 'c.ca.c.c', '.b.9.7..', '8.9a.8.6', '.7-.....'] },
  { // Oficina: funk de máquinas
    bpm: 112, key: 43, scale: DOR, lead: 'square', lv: 0.06, bass: 'square', beat: 'funk', drums: ['x..x..x...x.....', '....x.......x..x', 'x.xxx.xxx.xxx.xx', '......x.......x.'],
    chords: [0, 0, 3, 0, 0, 0, 3, 4, 3, 3, 0, 0, 4, 3, 0, 0],
    tune: ['7..7.9.7', '....4.6.', 'a..a.9.7', '.6.7....', '7..7.9.b', '....9.7.', 'a..c.a.9', 'b---....', 'a.a.c.a.', '..9.7...', '9.9.b.9.', '..7.4...', 'b..b.a.8', 'a..a.9.7', '7.4.6.7.', '........'] },
  { // Doçaria: consola antiga, aos saltinhos
    bpm: 150, key: 48, scale: MAJ, lead: 'square', lv: 0.06, bass: 'triangle', beat: 'pulo', arp: 'square', drums: ['x.......x.......', '....x.......x...', '..x...x...x...xx', '................'],
    chords: [0, 5, 3, 4, 0, 5, 3, 4, 3, 4, 0, 5, 3, 4, 0, 0],
    tune: ['4.7.9.7.', '7.5.7...', '5.7.a.9.', '8---4...', '4.7.9.b.', 'c.b.9...', 'a.9.8.7.', '8---....', 'a.a.c.a.', 'b.b.d.b.', '9.b.e.b.', 'c---9...', 'a.c.a.8.', 'b.a.9.8.', '7.4.5.6.', '7---....'] },
];
const BASS = { galope: '0.000.000.000.00', pulo: '0...4...0...4...', calipso: '0.....4.7...4...', funk: '0..0..7...0.6.0.' };
const val = c => c >= '0' && c <= '9' ? +c : c.charCodeAt(0) - 87;
const hz = m => 440 * 2 ** ((m - 69) / 12);
const note = (s, d, oct = 0) => s.key + 12 * oct + s.scale[d % 7] + 12 * Math.floor(d / 7);

let hiss; // ruído partilhado pelos pratos e tarolas
function noise(ac, to, t, d, f, type, vol) {
  if (!hiss || hiss.sampleRate !== ac.sampleRate) { hiss = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const x = hiss.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = hiss; l.type = type; l.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(l).connect(g).connect(to); s.start(t); s.stop(t + d);
}
function osc(ac, to, t, d, f, type, vol, f1 = f) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(to); o.start(t); o.stop(t + d + 0.01);
}
function voice(ac, to, t, d, f, kind, vol) {
  if (kind === 'sino') { osc(ac, to, t, d + 0.5, f, 'sine', vol); osc(ac, to, t, 0.25, f * 3.01, 'sine', vol * 0.35); }
  else if (kind === 'aco') { osc(ac, to, t, d + 0.12, f, 'sine', vol); osc(ac, to, t, d, f * 2.01, 'triangle', vol * 0.45); osc(ac, to, t, 0.07, f * 4.1, 'sine', vol * 0.3); }
  else osc(ac, to, t, d, f, kind, vol);
}
/** Quanto dura uma semicolcheia. */
export const stepTime = (song, fast) => 15 / song.bpm / (fast ? 1.14 : 1);
/** Agenda tudo o que toca na semicolcheia n. */
export function playStep(ac, to, song, n, t, fast) {
  const st = stepTime(song, fast), bar = Math.floor(n / 16) % 16, k = n % 16, round = Math.floor(n / 256), root = song.chords[bar], [K, S, H, X] = song.drums;
  if (K[k] === 'x') osc(ac, to, t, 0.16, 150, 'sine', 0.5, 42);
  if (S[k] === 'x') { noise(ac, to, t, 0.13, 1600, 'highpass', 0.17); osc(ac, to, t, 0.08, 210, 'triangle', 0.16, 120); }
  if (H[k] === 'x') noise(ac, to, t, 0.035, 7500, 'highpass', k % 4 ? 0.05 : 0.08);
  if (X[k] === 'x') { if (song.beat === 'funk') osc(ac, to, t, 0.1, 2350, 'square', 0.03); else osc(ac, to, t, 0.13, song.beat === 'calipso' ? 420 : 170, 'sine', 0.2, song.beat === 'calipso' ? 300 : 80); }
  if (bar % 8 === 7 && k >= 12) noise(ac, to, t, 0.07, 1200, 'highpass', 0.06 + (k - 12) * 0.025);
  const b = BASS[song.beat][k]; if (b !== '.') osc(ac, to, t, st * 1.8, hz(note(song, root + +b) - (song.key > 44 ? 12 : 0)), song.bass, song.bass === 'triangle' ? 0.3 : 0.1);
  if (song.arp ? k % 2 === 0 : k % 4 === 2) voice(ac, to, t, st * 1.6, hz(note(song, root + [0, 2, 4, 2][(k >> 1) % 4], 1)), song.arp || 'square', song.arp && song.arp !== 'square' ? 0.055 : 0.022);
  if (k % 2 === 0) { // melodia; na segunda passagem ganha uma segunda voz
    const m = song.tune[bar], i = k >> 1, c = m[i];
    if (c !== '.' && c !== '-') {
      let l = 1; while (m[i + l] === '-') l++;
      const f = hz(note(song, val(c), 1)); voice(ac, to, t, st * 2 * l * 0.92, f, song.lead, song.lv);
      if (round % 2) voice(ac, to, t, st * 2 * l * 0.8, hz(note(song, val(c) - 2, 1)), song.lead, song.lv * 0.45);
    }
  }
}
