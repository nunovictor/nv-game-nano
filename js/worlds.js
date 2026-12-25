// O aspeto dos cinco mundos: cores, chão, objetos gigantes e perigos. Tudo desenhado por código.
const TAU = Math.PI * 2, INK = '#1d2233';
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
const star = (g, c, n, R, r, a = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i & 1 ? r : R, t = a + i / n * Math.PI; g.lineTo(Math.cos(t) * q, Math.sin(t) * q); } g.closePath(); g.fill(); };
const line = (g, c, w, f) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); f(g); g.stroke(); };
const shade = (g, r, x = 8, y = 12) => disc(g, x, y, r, 'rgba(20,16,30,.2)');
/** Número pseudoaleatório fixo para cada quadrado do chão. */
export const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const blobby = (g, x, y, r, c, s = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = r * (0.78 + 0.3 * hash(i + s, s)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };

export const WORLDS = [
  { // Boca do Vulcão
    ground: '#4a2c27', road: '#77675f', edge: ['#ffb51f', '#2b1a19'], dash: 'rgba(255,226,170,.55)', pit: '#ff5a1c', pit2: '#ffb51f', roof: ['#5d3a31', '#3d2521'], dust: '#ff8a2a', offFx: 'rgba(255,190,140,.6)',
    tile(g, x, y, s, h, t) {
      blobby(g, x + s * h, y + s * 0.5, s * 0.55, h > 0.5 ? '#54342d' : '#432722', (h * 99) | 0);
      if (h > 0.7) { const a = 0.65 + 0.35 * Math.sin(t * 2 + h * 40); g.globalAlpha = a; line(g, '#ff6a1f', 9, g => { g.moveTo(x, y + s * h); g.lineTo(x + s * 0.4, y + s * 0.4); g.lineTo(x + s * 0.6, y + s * 0.7); g.lineTo(x + s, y + s * 0.5); }); line(g, '#ffd061', 3, g => { g.moveTo(x, y + s * h); g.lineTo(x + s * 0.4, y + s * 0.4); g.lineTo(x + s * 0.6, y + s * 0.7); g.lineTo(x + s, y + s * 0.5); }); g.globalAlpha = 1; }
    },
    things: [
      (g, t) => { shade(g, 92); blobby(g, 0, 0, 98, '#6b4337', 3); blobby(g, 0, 0, 70, '#8a5744', 5); disc(g, 0, 0, 38, '#ff5a1c'); disc(g, 0, 0, 27 + Math.sin(t * 3) * 3, '#ffb51f'); disc(g, -4, -3, 12, '#fff0b0'); for (const a of [0.4, 2.3, 4.2]) line(g, '#ff6a1f', 11, g => { g.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); g.lineTo(Math.cos(a + 0.25) * 62, Math.sin(a + 0.25) * 62); g.lineTo(Math.cos(a) * 88, Math.sin(a) * 88); }); },
      g => { shade(g, 40); blobby(g, 0, 0, 46, '#2e2023', 8); blobby(g, -7, -8, 30, '#4b373a', 2); blobby(g, -12, -13, 12, '#6b5254', 4); },
      (g, t) => { blobby(g, 0, 0, 56, '#d8440f', 6); blobby(g, 0, 0, 46, '#ff7a1c', 6); for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - u; disc(g, i * 24 - 24, (i % 2) * 22 - 10, 4 + u * 13, '#ffd061'); } g.globalAlpha = 1; },
      g => { shade(g, 46); // dragão a dormir
        g.lineCap = 'round'; line(g, '#3f9f63', 26, g => g.arc(0, 0, 40, 0.5, 5.4)); line(g, '#65c783', 9, g => g.arc(0, 0, 38, 0.8, 5)); box(g, 16, -50, 42, 34, 15, '#3f9f63'); disc(g, 48, -26, 4, INK); line(g, INK, 4, g => { g.moveTo(26, -38); g.lineTo(36, -38); }); for (let i = 0; i < 5; i++) { const a = 1 + i * 0.85; g.save(); g.translate(Math.cos(a) * 52, Math.sin(a) * 52); g.rotate(a); poly(g, '#ffc21a', 0, -9, 16, 0, 0, 9); g.restore(); } },
    ],
  },
  { // Glaciar
    ground: '#dbeffa', road: '#86a8c4', edge: ['#ffffff', '#1f78c8'], dash: 'rgba(255,255,255,.75)', pit: '#0e3a66', pit2: '#1c5c96', roof: ['#a9dcf5', '#7dc2e8'], dust: '#ffffff', offFx: 'rgba(255,255,255,.95)',
    tile(g, x, y, s, h) {
      if (h > 0.45) blobby(g, x + s * 0.5, y + s * h * 0.8, s * 0.42, '#cbe6f5', (h * 77) | 0);
      if (h < 0.3) { g.save(); g.translate(x + s * h * 2, y + s * 0.4); for (let i = 0; i < 3; i++) { g.rotate(Math.PI / 3); line(g, '#b5dbf0', 5, g => { g.moveTo(-17, 0); g.lineTo(17, 0); }); } g.restore(); }
    },
    things: [
      g => { shade(g, 58); disc(g, 0, 0, 64, '#f6fcff'); g.save(); g.beginPath(); g.arc(0, 0, 64, 0, TAU); g.clip(); for (const r of [22, 44]) line(g, '#a9cfe6', 4, g => g.arc(0, 0, r, 0, TAU)); for (let i = 0; i < 8; i++) line(g, '#a9cfe6', 4, g => { const a = i / 8 * TAU; g.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); g.lineTo(Math.cos(a + 0.12) * 66, Math.sin(a + 0.12) * 66); }); g.restore(); box(g, -25, 46, 50, 46, 18, '#e4f3fb'); box(g, -15, 60, 30, 32, 13, '#35597a'); },
      g => { shade(g, 44); for (const [a, l, c] of [[-0.9, 74, '#62b7ea'], [0.3, 88, '#8fd4f7'], [1.5, 60, '#4a9fd8'], [2.8, 78, '#7cc8f2'], [4, 66, '#a9e0fa']]) { g.save(); g.rotate(a); poly(g, c, -13, 0, -10, -l * 0.7, 0, -l, 12, -l * 0.65, 14, 0); poly(g, 'rgba(255,255,255,.55)', -13, 0, -10, -l * 0.7, 0, -l, -2, 0); g.restore(); } },
      (g, t) => { for (const [x, y, s] of [[-34, 6, 1], [22, -20, 0.85], [28, 34, 0.7]]) { g.save(); g.translate(x, y); g.scale(s, s); g.rotate(Math.sin(t * 3 + x) * 0.13); shade(g, 22, 4, 7); box(g, -21, -25, 42, 52, 21, '#24344f'); box(g, -13, -9, 26, 34, 13, '#fff'); disc(g, -7, -13, 5, '#fff'); disc(g, 7, -13, 5, '#fff'); disc(g, -6, -12, 2.4, INK); disc(g, 6, -12, 2.4, INK); poly(g, '#ff9d1f', -6, -6, 6, -6, 0, 4); g.restore(); } },
      g => { shade(g, 44, 4, 10); disc(g, 0, 16, 40, '#fff'); disc(g, 0, -24, 28, '#f3faff'); disc(g, -9, -30, 4, INK); disc(g, 9, -30, 4, INK); poly(g, '#ff8a1f', -4, -23, 6, -18, -22, -13); for (const y of [4, 20, 36]) disc(g, 0, y, 4, INK); box(g, -29, -10, 58, 12, 6, '#e23c3c'); box(g, 13, -4, 12, 34, 5, '#e23c3c'); },
    ],
  },
  { // Recife
    ground: '#23b3c6', road: '#dba866', edge: ['#ffffff', '#f2553d'], dash: 'rgba(120,72,30,.0)', pit: '#0b7f9c', pit2: '#5fdbe2', planks: true, roof: ['#ff7a5c', '#e95d44'], dust: '#c8fbff', offFx: '#e2feff',
    tile(g, x, y, s, h, t) {
      if (h > 0.62) blobby(g, x + s * 0.5, y + s * 0.5, s * 0.52, '#1ea4b9', (h * 55) | 0);
      const u = Math.sin(t * 1.4 + h * 30) * 12; g.globalAlpha = 0.55;
      line(g, '#8cecf0', 6, g => { g.moveTo(x + s * h * 0.7 + u, y + s * h); g.quadraticCurveTo(x + s * h * 0.7 + 22 + u, y + s * h - 16, x + s * h * 0.7 + 44 + u, y + s * h); g.quadraticCurveTo(x + s * h * 0.7 + 66 + u, y + s * h - 16, x + s * h * 0.7 + 88 + u, y + s * h); }); g.globalAlpha = 1;
    },
    things: [
      g => { blobby(g, 0, 0, 104, '#67d9de', 4); blobby(g, 0, 0, 84, '#f7dfa0', 4); for (const [x, y, q] of [[-22, -12, 0], [30, 20, 1]]) { g.save(); g.translate(x, y); shade(g, 34); for (let i = 0; i < 7; i++) { g.save(); g.rotate(i / 7 * TAU + q); g.fillStyle = i % 2 ? '#48b858' : '#2f9a4a'; g.beginPath(); g.ellipse(27, 0, 29, 10, 0.18, 0, TAU); g.fill(); g.restore(); } disc(g, -5, 4, 7, '#8a5a34'); disc(g, 6, -3, 7, '#9c6a40'); g.restore(); } },
      (g, t) => { const b = Math.sin(t * 1.2) * 0.06; g.rotate(b); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(0, 0, 112, 60, 0, 0, TAU); g.fill(); g.fillStyle = '#3c6fc4'; g.beginPath(); g.ellipse(0, 0, 94, 44, 0, 0, TAU); g.fill(); poly(g, '#3c6fc4', 78, 0, 128, -38, 114, 0, 128, 38); g.fillStyle = '#5b8fe0'; g.beginPath(); g.ellipse(-14, -4, 62, 25, 0, 0, TAU); g.fill(); disc(g, -64, -24, 6, '#fff'); disc(g, -64, 24, 6, '#fff'); disc(g, -65, -24, 3, INK); disc(g, -65, 24, 3, INK); const u = (t * 0.7) % 1; g.globalAlpha = 1 - u; for (const a of [-0.6, 0, 0.6]) disc(g, -20 + Math.sin(a) * 60 * u, -Math.cos(a) * 50 * u, 9 + u * 7, '#e8feff'); g.globalAlpha = 1; },
      (g, t) => { g.rotate(Math.sin(t) * 0.08); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(4, 8, 40, 72, 0, 0, TAU); g.fill(); g.fillStyle = '#b5633a'; g.beginPath(); g.moveTo(0, -72); g.quadraticCurveTo(40, -20, 27, 56); g.lineTo(-27, 56); g.quadraticCurveTo(-40, -20, 0, -72); g.fill(); g.fillStyle = '#e0a26c'; g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(28, -16, 19, 46); g.lineTo(-19, 46); g.quadraticCurveTo(-28, -16, 0, -56); g.fill(); poly(g, '#fff', 4, -46, 4, 36, 58, 22); poly(g, '#ffd23f', -4, -36, -4, 30, -40, 20); },
      (g, t) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, w = Math.sin(t * 2 + i) * 0.22; line(g, '#e8578c', 17, g => { g.moveTo(Math.cos(a) * 22, Math.sin(a) * 22); g.quadraticCurveTo(Math.cos(a + w) * 56, Math.sin(a + w) * 56, Math.cos(a + 0.45 + w) * 82, Math.sin(a + 0.45 + w) * 82); }); } disc(g, 0, 0, 38, '#f2709f'); for (const x of [-13, 13]) { disc(g, x, -5, 10, '#fff'); disc(g, x, -3, 5, INK); } line(g, INK, 4, g => g.arc(0, 9, 9, 0.3, 2.8)); },
    ],
  },
  { // Oficina: uma bancada gigante
    ground: '#1f7d68', road: '#454c60', edge: ['#ffd21f', '#1d2233'], dash: 'rgba(255,255,255,.7)', pit: '#0d1626', pit2: '#1c2a44', roof: ['#c9d2de', '#98a6b8'], dust: '#d6dbe4', offFx: 'rgba(220,240,232,.7)',
    tile(g, x, y, s, h, t, i, j) {
      g.fillStyle = '#2a8c76'; g.fillRect(x, y, s, 3); g.fillRect(x, y, 3, s); g.fillStyle = '#248570'; g.fillRect(x + s / 2, y, 2, s); g.fillRect(x, y + s / 2, s, 2);
      if ((i & 3) === 0 && (j & 3) === 0) { g.fillStyle = '#4fae97'; g.font = '30px "Lilita One",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(String(Math.abs(i * 5 + j)), x + 10, y + 10); }
    },
    things: [
      (g, t) => { g.save(); g.translate(10, 14); g.rotate(t * 0.5); star(g, 'rgba(20,16,30,.22)', 11, 92, 70); g.restore(); g.rotate(t * 0.5); star(g, '#f0a52a', 11, 92, 70); disc(g, 0, 0, 64, '#ffbf45'); disc(g, 0, 0, 26, '#1f7d68'); for (let i = 0; i < 5; i++) disc(g, Math.cos(i / 5 * TAU) * 45, Math.sin(i / 5 * TAU) * 45, 9, '#d98f1c'); },
      g => { box(g, -14, -96, 44, 208, 20, 'rgba(20,16,30,.2)'); box(g, -17, -60, 34, 170, 14, '#c9d2de'); box(g, -8, -44, 16, 138, 8, '#98a6b8'); disc(g, 0, -84, 42, '#c9d2de'); poly(g, '#1f7d68', -17, -140, 17, -140, 15, -80, -15, -80); disc(g, 0, 100, 27, '#c9d2de'); disc(g, 0, 100, 13, '#1f7d68'); },
      g => { shade(g, 44); star(g, '#8f9db1', 6, 50, 43); star(g, '#b9c4d2', 6, 44, 38); disc(g, 0, 0, 34, '#d6dee8'); g.rotate(0.6); box(g, -26, -6, 52, 12, 3, '#66758a'); box(g, -6, -26, 12, 52, 3, '#66758a'); },
      g => { g.rotate(-0.5); box(g, -12, -120, 42, 236, 10, 'rgba(20,16,30,.2)'); box(g, -19, -84, 38, 178, 4, '#ffcb2e'); box(g, -6, -84, 12, 178, 0, '#ffe07a'); poly(g, '#f3d9ac', -19, -84, 19, -84, 0, -136); poly(g, INK, -7, -118, 7, -118, 0, -136); box(g, -19, 90, 38, 14, 0, '#b9c4d2'); box(g, -19, 104, 38, 26, 9, '#f2788d'); },
    ],
  },
  { // Doçaria
    ground: '#ffc6d9', road: '#71432c', edge: ['#ffffff', '#ee3d5c'], dash: 'rgba(255,236,204,.8)', pit: '#4a2616', pit2: '#8a5233', roof: ['#f0b765', '#d9963f'], dust: '#fff0c9', offFx: '#fff',
    tile(g, x, y, s, h) {
      if (h > 0.5) blobby(g, x + s * 0.5, y + s * 0.5, s * 0.5, '#ffb6cf', (h * 88) | 0);
      const C = ['#ffd23f', '#38c5e0', '#ffffff', '#7ad05e', '#f0567d'];
      for (let k = 0; k < 3; k++) { const a = hash((h * 9999) | 0, k), b = hash(k, (h * 9999) | 0); g.save(); g.translate(x + a * s, y + b * s); g.rotate(a * 9); box(g, -13, -4, 26, 8, 4, C[(a * 5) | 0]); g.restore(); }
    },
    things: [
      g => { shade(g, 72); disc(g, 0, 0, 78, '#e2a35a'); blobby(g, 0, 0, 77, '#ff6fa3', 7); disc(g, 0, 0, 28, '#e2a35a'); disc(g, 0, 0, 23, '#ffc6d9'); const C = ['#fff', '#ffd23f', '#38c5e0', '#7ad05e']; for (let i = 0; i < 14; i++) { g.save(); g.rotate(i * 2.4); g.translate(40 + (i % 3) * 9, 0); g.rotate(i); box(g, -8, -3, 16, 6, 3, C[i % 4]); g.restore(); } },
      (g, t) => { box(g, -6, 20, 15, 118, 6, 'rgba(20,16,30,.18)'); box(g, -8, 10, 14, 122, 6, '#fff'); disc(g, 0, -20, 62, '#ee3d5c'); g.save(); g.translate(0, -20); for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.fillStyle = i & 1 ? '#fff' : '#ff8fb0'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(34, 4, 56, -22); g.arc(0, 0, 60, -0.37, 0.05); g.quadraticCurveTo(34, 22, 0, 0); g.fill(); } g.restore(); g.globalAlpha = 0.5; disc(g, -20, -44, 11, '#fff'); g.globalAlpha = 1; },
      g => { shade(g, 60); star(g, '#c8783a', 14, 64, 56); star(g, '#e2995a', 14, 57, 51); blobby(g, 0, 0, 49, '#fff4e0', 2); blobby(g, 0, 0, 34, '#ffe3ef', 5); blobby(g, 0, 0, 19, '#fff', 9); disc(g, 0, -2, 13, '#e2203f'); disc(g, -4, -6, 4, '#ff9aac'); },
      g => { shade(g, 48); const c = '#59c94f', d = '#7fe073'; for (const [x, y, r] of [[-30, -46, 16], [30, -46, 16], [-42, 8, 15], [42, 8, 15], [-22, 58, 19], [22, 58, 19]]) disc(g, x, y, r, c); disc(g, 0, 20, 41, c); disc(g, 0, -26, 35, c); disc(g, 0, 22, 25, d); disc(g, -12, -32, 4.5, INK); disc(g, 12, -32, 4.5, INK); disc(g, 0, -20, 11, d); disc(g, 0, -23, 4, INK); },
    ],
  },
];

/** Superfícies: recebe o caminho já feito da mancha e o ponto central. */
export const SURFACE = {
  gelo: { fill: 'rgba(205,240,255,.88)', rim: '#ffffff', spark: '#ffffff' },
  agua: { fill: 'rgba(52,180,214,.86)', rim: '#d9fbff', spark: '#e8feff' },
  oleo: { fill: '#17131f', rim: '#5b4b86', spark: '#c36be0' },
  mel: { fill: '#f5a31d', rim: '#c9760a', spark: '#ffe08a' },
  fogo: { fill: '#ff5a1c', rim: '#a82a08', spark: '#ffd061' },
  buraco: { fill: '#0c0a14', rim: '#fff', spark: null },
};
