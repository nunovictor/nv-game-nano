import { LEN, entY, rng } from './world.js?v=2';

export const COLORS = ['#f0433a', '#1f8fff', '#ffc21a', '#22b07d', '#ff7ab8'];
export const NAMES = ['Vermelho', 'Azul', 'Amarelo', 'Verde', 'Rosa'];
const INK = '#1d2233', FONT = '"Lilita One", system-ui, sans-serif';
const TAU = Math.PI * 2;
const BIOMES = [
  { a: '#7ecb52', b: '#74c149', road: '#565d70', tree: 'arvore' },
  { a: '#f3c56b', b: '#edba5b', road: '#6b5a55', tree: 'cato' },
  { a: '#eef6fb', b: '#e1eef7', road: '#5d6b80', tree: 'pinheiro' },
  { a: '#2f8f83', b: '#2a857a', road: '#3f4660', tree: 'palmeira' },
];
const biome = y => BIOMES[Math.max(0, Math.min(3, Math.floor(y / (LEN / 4))))];

function rr(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }

export function drawCar(g, color, { traffic = false, turbo = 0, t = 0 } = {}) {
  rr(g, -20, -30, 44, 66, 12, 'rgba(20,24,40,.25)');
  for (const x of [-22, 13]) for (const y of [-22, 12]) rr(g, x, y, 9, 16, 3, INK);
  if (turbo > 0) for (const x of [-9, 9]) {
    const l = 26 + Math.sin(t * 60 + x) * 9;
    g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(x - 7, 31); g.lineTo(x + 7, 31); g.lineTo(x, 31 + l); g.fill();
    g.fillStyle = '#fff3b0'; g.beginPath(); g.moveTo(x - 3, 31); g.lineTo(x + 3, 31); g.lineTo(x, 31 + l * 0.55); g.fill();
  }
  rr(g, -18, -33, 36, 66, 11, color);
  if (!traffic) { rr(g, -4, -33, 8, 66, 0, 'rgba(255,255,255,.85)'); rr(g, -20, 25, 40, 8, 3, INK); }
  rr(g, -13, -14, 26, 13, 5, '#cfeaff');
  rr(g, -13, 0, 26, 13, 4, color); rr(g, -13, 0, 26, 13, 4, 'rgba(255,255,255,.22)');
  rr(g, -12, 15, 24, 7, 3, '#32405c');
  rr(g, -15, -33, 9, 5, 2, '#fff7c9'); rr(g, 6, -33, 9, 5, 2, '#fff7c9');
}

function tree(g, k, s) {
  g.save(); g.scale(s, s); disc(g, 5, 7, 24, 'rgba(20,24,40,.16)');
  if (k === 'arvore') { disc(g, 0, 0, 24, '#3f9a3c'); disc(g, -5, -6, 15, '#59b648'); disc(g, -9, -10, 6, '#7bd05e'); }
  else if (k === 'cato') { rr(g, -7, -20, 14, 40, 7, '#3d9b5f'); rr(g, -20, -6, 40, 10, 5, '#3d9b5f'); rr(g, -2, -16, 3, 32, 1, '#6cc487'); }
  else if (k === 'pinheiro') for (const [r, c] of [[25, '#2c7a5b'], [18, '#fff'], [15, '#38916d'], [7, '#fff']]) {
    g.fillStyle = c; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = i % 2 ? r * 0.7 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  } else { for (let i = 0; i < 7; i++) { g.save(); g.rotate(i / 7 * TAU); rr(g, 0, -4, 27, 9, 5, i % 2 ? '#8fdc6b' : '#6cc457'); g.restore(); } disc(g, 0, 0, 5, '#8a5a34'); }
  g.restore();
}

function portal(g, t, out) {
  g.save(); g.scale(1, 0.8); disc(g, 0, 0, 44, out ? '#ffd23f' : INK); g.rotate(t * (out ? -3 : 3));
  const c = out ? ['#ffe98f', '#fff', '#ffc21a'] : ['#24d6c5', '#0d5c74', '#bafff4'];
  for (let r = 38, i = 0; r > 5; r -= 7, i++) { g.strokeStyle = c[i % 3]; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r, i * 0.9, i * 0.9 + 4.3); g.stroke(); }
  g.restore();
}

export function icon(g, k, s = 1) {
  g.save(); g.scale(s, s);
  if (k === 'missil') { g.rotate(0.6); g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(-5, 16); g.lineTo(5, 16); g.lineTo(0, 27); g.fill(); rr(g, -13, 6, 26, 11, 3, '#f0433a'); rr(g, -7, -12, 14, 29, 3, '#fff'); g.fillStyle = '#f0433a'; g.beginPath(); g.moveTo(-7, -10); g.quadraticCurveTo(0, -31, 7, -10); g.fill(); }
  else if (k === 'mina') { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); rr(g, -3, -21, 6, 12, 2, INK); g.restore(); } disc(g, 0, 0, 15, INK); disc(g, 0, 0, 7, '#f0433a'); disc(g, -2, -2, 2.5, '#fff'); }
  else if (k === 'turbo') { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; for (const y of [-10, 3, 16]) { g.beginPath(); g.moveTo(-13, y); g.lineTo(0, y - 11); g.lineTo(13, y); g.stroke(); } }
  else if (k === 'escudo') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -20); g.lineTo(17, -13); g.quadraticCurveTo(17, 11, 0, 21); g.quadraticCurveTo(-17, 11, -17, -13); g.fill(); g.fillStyle = '#1f8fff'; g.beginPath(); g.moveTo(0, -13); g.lineTo(11, -8); g.quadraticCurveTo(11, 7, 0, 14); g.fill(); }
  else { g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -23); g.lineTo(0, -10); g.stroke(); } disc(g, 0, 0, 3, '#fff'); }
  g.restore();
}

export class FX {
  constructor() { this.p = []; }
  burst(y, o, cs, n = 16, v = 260) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.p.push({ y, o, vy: Math.sin(a) * s, vo: Math.cos(a) * s, l: 1, d: 1.4 + Math.random() * 1.4, r: 4 + Math.random() * 7, c: cs[i % cs.length] }); }
    if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
  }
  puff(y, o, c, r = 6) { this.p.push({ y, o, vy: 40, vo: (Math.random() - 0.5) * 40, l: 0.8, d: 2, r, c }); }
  step(dt) { for (const p of this.p) { p.y += p.vy * dt; p.o += p.vo * dt; p.vy *= 1 - 2 * dt; p.vo *= 1 - 2 * dt; p.l -= p.d * dt; } this.p = this.p.filter(p => p.l > 0); }
}

/** Onde fica o botão de disparo dentro da vista. */
export const button = vp => ({ x: vp.w - 62, y: vp.h - 66 - vp.safe, r: 46 });

export function drawView(g, w, p, vp, fx, { hud = true } = {}) {
  const T = w.track, S = Math.min(vp.w / 420, vp.h / 680), carY = vp.h * (vp.split ? 0.66 : hud ? 0.7 : 0.62);
  vp.scale = S;
  g.save(); g.translate(vp.x, vp.y);
  if (vp.flip) { g.translate(vp.w, vp.h); g.rotate(Math.PI); }
  g.beginPath(); g.rect(0, 0, vp.w, vp.h); g.clip();

  const tx = T.cx(p.y + 170) * 0.55 + (T.cx(p.y) + p.o) * 0.45;
  p.cam = p.cam === undefined ? tx : p.cam + (tx - p.cam) * 0.14;
  const y0 = p.y - (vp.h - carY) / S - 60, y1 = p.y + carY / S + 60, half = vp.w / 2 / S;
  g.save(); g.translate(vp.w / 2, carY); g.scale(S, S);
  if (p.shake > 0) g.translate((Math.random() - 0.5) * 16 * p.shake, (Math.random() - 0.5) * 16 * p.shake);
  const X = (y, o) => T.cx(y) + o - p.cam, Y = y => p.y - y;
  const at = (y, o, f, slope) => { g.save(); g.translate(X(y, o), Y(y)); if (slope) g.rotate(Math.atan((T.cx(y + 30) - T.cx(y - 30)) / 60)); f(); g.restore(); };

  // Chão e estrada, em faixas
  const STEP = 40, s0 = Math.floor(y0 / STEP) * STEP;
  for (let y = s0; y < y1; y += STEP) { const b = biome(y); g.fillStyle = Math.floor(y / 160) & 1 ? b.a : b.b; g.fillRect(-half - 20, Y(y + STEP) - 0.5, half * 2 + 40, STEP + 3); }
  const quad = (y, l0, r0, l1, r1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X(y, l0), Y(y) + 2); g.lineTo(X(y, r0), Y(y) + 2); g.lineTo(X(y + STEP, r1), Y(y + STEP)); g.lineTo(X(y + STEP, l1), Y(y + STEP)); g.fill(); };
  for (let y = s0; y < y1; y += STEP) {
    const a = T.hw(y), b = T.hw(y + STEP);
    quad(y, -a - 11, a + 11, -b - 11, b + 11, Math.floor(y / STEP) & 1 ? '#fff' : '#f0433a');
    quad(y, -a, a, -b, b, biome(y).road);
    if (Math.floor(y / STEP) % 3 === 0) quad(y, -3, 3, -3, 3, 'rgba(255,255,255,.6)');
  }
  for (const [gy, n] of [[60, 0], [LEN, 1]]) if (gy > y0 && gy < y1) at(gy, 0, () => {
    const h = T.hw(gy); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) & 1 ? '#fff' : INK; g.fillRect(-h + i * h / 6, -j * 16, h / 6 + 0.5, 16); }
    if (n) { g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(-80, -100, 160, 44, 12); g.fill(); g.fillStyle = INK; g.font = '30px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('META', 0, -77); }
  });
  // Árvores
  for (let i = Math.floor((y0 - 40) / 95); i * 95 < y1 + 40; i++) {
    const r = rng(i * 7919 + T.seed); r();
    for (const sd of [-1, 1]) if (r() < 0.75) { const y = i * 95 + r() * 60, o = sd * (T.hw(y) + 60 + r() * r() * 260), s = 0.8 + r() * 0.6; at(y, o, () => tree(g, biome(y).tree, s)); }
  }
  // Objetos
  const TC = ['#8b95ab', '#b98ad8', '#6fb7c9', '#d9a066'];
  for (const e of T.ents) {
    const y = entY(e, w.t); if (y < y0 || y > y1 || w.isGone(e)) continue;
    at(y, e.o, () => {
      if (e.k === 'premio') { const s = 1 + Math.sin(w.t * 5 + e.id) * 0.06; g.scale(s, s); rr(g, -19, -15, 42, 42, 10, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 10, '#ffd23f'); rr(g, -16, -16, 32, 32, 7, '#ff9f1c'); g.fillStyle = '#fff'; g.font = '28px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2); }
      else if (e.k === 'caixote') { rr(g, -18, -16, 42, 42, 4, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 4, '#8a5a34'); rr(g, -16, -16, 32, 32, 2, '#c78a50'); g.strokeStyle = '#8a5a34'; g.lineWidth = 6; g.beginPath(); g.moveTo(-15, -15); g.lineTo(15, 15); g.moveTo(15, -15); g.lineTo(-15, 15); g.stroke(); }
      else if (e.k === 'rocha') { g.fillStyle = 'rgba(20,24,40,.25)'; g.beginPath(); g.ellipse(4, 7, 27, 22, 0, 0, TAU); g.fill(); g.fillStyle = '#7d879b'; g.beginPath(); for (const [a, b] of [[-25, 6], [-18, -16], [2, -23], [21, -13], [26, 7], [12, 21], [-14, 20]]) g.lineTo(a, b); g.fill(); g.fillStyle = '#a9b2c3'; g.beginPath(); for (const [a, b] of [[-16, -12], [2, -19], [15, -10], [2, -1], [-14, 2]]) g.lineTo(a, b); g.fill(); }
      else if (e.k === 'seta') { rr(g, -28, -30, 56, 60, 10, '#1fb8a8'); g.save(); g.beginPath(); g.rect(-28, -30, 56, 60); g.clip(); g.strokeStyle = '#eafffb'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; const k = (w.t * 60) % 24; for (let i = -1; i < 4; i++) { const q = 34 - i * 24 - k + 12; g.beginPath(); g.moveTo(-15, q); g.lineTo(0, q - 13); g.lineTo(15, q); g.stroke(); } g.restore(); }
      else if (e.k === 'transito') drawCar(g, TC[e.c], { traffic: true });
      else portal(g, w.t, e.k === 'saida');
    }, e.k !== 'premio');
  }
  for (const s of w.shots) if (s.y > y0 && s.y < y1) at(s.y, s.o, () => {
    if (s.k === 'laser') { rr(g, -6, -22, 12, 44, 6, '#ff5a1f'); rr(g, -3, -18, 6, 36, 3, '#fff6c2'); }
    else if (s.k === 'missil') { if (s.dir < 0) g.rotate(Math.PI); g.rotate(-0.6); icon(g, 'missil', 1.15); }
    else icon(g, 'mina', 1.1);
  }, true);
  for (const q of [...w.rivals(p), p]) if (q.y > y0 && q.y < y1) at(q.y, q.o, () => {
    g.rotate(Math.atan2(q.vo, Math.max(q.v, 260)) * 0.8 + (q.spin > 0 ? q.spin * 12 : 0));
    if (q.warp > 0) { const s = 1 - Math.sin(Math.min(1, q.warp / 0.7) * Math.PI / 2) * 0.8; g.scale(s, s); }
    if (q.imm > 0 && q.spin <= 0 && Math.floor(w.t * 14) & 1) g.globalAlpha = 0.45;
    drawCar(g, q.color, { turbo: q.turbo, t: w.t }); g.globalAlpha = 1;
    if (q.shield > 0) { g.globalAlpha = q.shield < 2 && Math.floor(w.t * 8) & 1 ? 0.25 : 0.6; g.strokeStyle = '#7fe3ff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }, true);
  for (const f of fx.p) if (f.y > y0 && f.y < y1) { g.globalAlpha = Math.min(1, f.l * 1.5); disc(g, X(f.y, f.o), Y(f.y), f.r * (0.5 + f.l), f.c); }
  g.globalAlpha = 1; g.restore();
  if (p.warp > 0.3) { g.fillStyle = `rgba(186,255,244,${(p.warp - 0.3) * 1.8})`; g.fillRect(0, 0, vp.w, vp.h); }
  if (hud) drawHud(g, w, p, vp);
  g.restore();
}

function text(g, s, x, y, size, c = '#fff', align = 'center') {
  g.font = size + 'px ' + FONT; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = Math.max(5, size / 6); g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y);
}

function drawHud(g, w, p, vp) {
  const rivals = w.rivals(p), top = vp.split ? 14 : 14 + vp.top;
  // Progresso dos dois até à meta
  const bx = 24, by = top + 62, bh = vp.h * (vp.split ? 0.9 : 0.6) - by;
  rr(g, bx - 5, by, 10, bh, 5, 'rgba(29,34,51,.55)');
  g.fillStyle = '#fff'; g.fillRect(bx - 9, by - 2, 18, 4);
  for (const c of [...rivals, p]) { const f = Math.min(1, Math.max(0, c.y / LEN)); disc(g, bx, by + bh * (1 - f), c === p ? 12 : 9, '#fff'); disc(g, bx, by + bh * (1 - f), c === p ? 9 : 6, c.color); }
  const place = w.ranking().indexOf(p) + 1, first = place === 1;
  if (w.t > 0) text(g, place + '.º', vp.w - 20, top + 24, 42, first ? '#ffd23f' : '#fff', 'right');

  const b = button(vp), it = p.item;
  disc(g, b.x, b.y + 5, b.r, 'rgba(20,24,40,.35)'); disc(g, b.x, b.y, b.r, '#fff');
  disc(g, b.x, b.y, b.r - 5, it ? { missil: '#ffb11a', mina: '#ffd23f', turbo: '#1fb8a8', escudo: '#0f5fc2' }[it] : p.ammo >= 1 ? '#f0433a' : '#8b95ab');
  g.save(); g.translate(b.x, b.y); icon(g, it || 'laser', it ? 1.15 : 1); g.restore();
  if (it) text(g, { missil: 'Míssil', mina: 'Mina', turbo: 'Turbo', escudo: 'Escudo' }[it], b.x, b.y - b.r - 14, 20);
  else for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.32; disc(g, b.x + Math.cos(a) * (b.r + 11), b.y + Math.sin(a) * (b.r + 11), 5, p.ammo >= i + 1 ? '#ffd23f' : 'rgba(29,34,51,.45)'); }

  const m = vp.h * (vp.split ? 0.3 : 0.32);
  if (w.t < 0) {
    const n = Math.ceil(-w.t); if (n <= 3) { const f = 1 + (n + w.t) * -0.25 + 0.25; text(g, String(n), vp.w / 2, m, 110 * f, '#ffd23f'); }
    const hx = vp.w * 0.4 + Math.sin(w.t * 4) * 36, hy = vp.h - 62 - vp.safe;
    text(g, 'Arrasta para conduzir', vp.w * 0.4, hy - 40, 20); disc(g, hx, hy, 17, 'rgba(255,255,255,.9)'); disc(g, hx, hy, 9, '#f0433a');
  } else if (w.t < 0.9) text(g, 'Força!', vp.w / 2, m, 76, '#ffd23f');
  else if (p.fin !== null) text(g, 'Chegaste!', vp.w / 2, m, 58, '#ffd23f');
  else if (rivals.some(q => q.fin !== null)) text(g, 'Despacha-te! ' + Math.max(0, Math.ceil(Math.min(...rivals.filter(q => q.fin !== null).map(q => q.fin)) + 10 - w.t)), vp.w / 2, m, 38);
}
