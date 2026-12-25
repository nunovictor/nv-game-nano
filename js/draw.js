import { HW, LAPS, rng } from './track.js?v=6';
import { LAST_CALL } from './world.js?v=6';

export const COLORS = ['#f0433a', '#1f8fff', '#ffc21a', '#22b07d', '#ff7ab8'];
export const NAMES = ['Vermelho', 'Azul', 'Amarelo', 'Verde', 'Rosa'];
const INK = '#1d2233', FONT = '"Lilita One", system-ui, sans-serif';
const TAU = Math.PI * 2;
const THEMES = [
  { a: '#7ecb52', b: '#74c149', road: '#565d70', tree: 'arvore' },
  { a: '#f3c56b', b: '#edba5b', road: '#6b5a55', tree: 'cato' },
  { a: '#eef6fb', b: '#e1eef7', road: '#5d6b80', tree: 'pinheiro' },
  { a: '#2f8f83', b: '#2a857a', road: '#3f4660', tree: 'palmeira' },
];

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
  constructor() { this.p = []; this.marks = []; }
  burst(x, z, cs, n = 16, v = 260) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.p.push({ x, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, l: 1, d: 1.4 + Math.random() * 1.4, r: 5 + Math.random() * 9, c: cs[i % cs.length] }); }
    if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
  }
  puff(x, z, c, r = 6) { this.p.push({ x, z, vx: (Math.random() - 0.5) * 50, vz: (Math.random() - 0.5) * 50, l: 0.8, d: 2, r, c }); }
  /** Marcas de pneus */
  skid(p) {
    const c = Math.cos(p.a), s = Math.sin(p.a);
    for (const w of [-17, 17]) this.marks.push({ x: p.x - c * 24 - s * w, z: p.z - s * 24 + c * w, a: p.a, l: 1 });
    if (this.marks.length > 500) this.marks.splice(0, this.marks.length - 500);
  }
  step(dt) {
    for (const p of this.p) { p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - 2 * dt; p.vz *= 1 - 2 * dt; p.l -= p.d * dt; } this.p = this.p.filter(p => p.l > 0);
    for (const m of this.marks) m.l -= dt / 5; this.marks = this.marks.filter(m => m.l > 0);
  }
}

/** Comandos no ecrã: rodar à esquerda, andar e disparar à direita. */
export function pads(vp) {
  const k = Math.min(1, vp.w / 380) * (vp.split ? 0.86 : 1), y = vp.h - vp.safe, w = vp.w;
  return { k, left: { x: 50 * k, y: y - 62 * k, r: 40 * k }, right: { x: 140 * k, y: y - 62 * k, r: 40 * k },
    up: { x: w - 56 * k, y: y - 116 * k, r: 46 * k }, down: { x: w - 56 * k, y: y - 34 * k, r: 29 * k }, fire: { x: w - 146 * k, y: y - 66 * k, r: 34 * k } };
}
/** Que comando está debaixo do dedo. As zonas são maiores do que os botões e dá para deslizar entre eles. */
export function padAt(vp, x, y) {
  const b = pads(vp), top = vp.h - vp.safe - 230 * b.k;
  if (y < top) return null;
  if (x < (b.right.x + b.fire.x) / 2) return x < (b.left.x + b.right.x) / 2 ? 'left' : 'right';
  return ['up', 'down', 'fire'].sort((m, n) => Math.hypot(x - b[m].x, y - b[m].y) - b[m].r - Math.hypot(x - b[n].x, y - b[n].y) + b[n].r)[0];
}

/** O que só se calcula uma vez por circuito. */
function scenery(T) {
  if (T.art) return T.art;
  const path = new Path2D(); T.pts.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath();
  const X = T.pts.map(p => p[0]), Y = T.pts.map(p => p[1]), box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  const r = rng(T.seed + 5), trees = [], M = 700, G = 165;
  for (let x = box[0] - M; x < box[2] + M; x += G) for (let y = box[1] - M; y < box[3] + M; y += G) {
    if (r() < 0.35) continue;
    const a = x + r() * 110, b = y + r() * 110, s = 0.9 + r() * 0.9; let d = 1e9;
    for (let i = 0; i < T.pts.length; i += 2) d = Math.min(d, Math.hypot(T.pts[i][0] - a, T.pts[i][1] - b));
    if (d > HW + 70) trees.push([a, b, s]);
  }
  return T.art = { path, box, trees };
}

const TILE = 260;
export function drawView(g, w, p, vp, fx, { hud = true, dt = 0.016 } = {}) {
  const T = w.track, A = scenery(T), th = THEMES[T.theme], S = Math.min(vp.w / 900, vp.h / 1100), midY = vp.h * (vp.split ? 0.46 : hud ? 0.43 : 0.5);
  g.save(); g.translate(vp.x, vp.y);
  if (vp.flip) { g.translate(vp.w, vp.h); g.rotate(Math.PI); }
  g.beginPath(); g.rect(0, 0, vp.w, vp.h); g.clip();

  // A câmara nunca roda: segue o carro e adianta-se para o lado para onde ele vai.
  const lx = Math.max(-1, Math.min(1, p.vx / 560)) * vp.w / S * 0.24, lz = Math.max(-1, Math.min(1, p.vz / 560)) * vp.h / S * 0.2;
  if (!p.cam || Math.hypot(p.x - p.cam.px, p.z - p.cam.pz) > 300) p.cam = { lx, lz };
  const e = Math.min(1, dt * 2.2); p.cam.lx += (lx - p.cam.lx) * e; p.cam.lz += (lz - p.cam.lz) * e; p.cam.px = p.x; p.cam.pz = p.z;
  const px = p.x + p.cam.lx, py = p.z + p.cam.lz;

  g.save(); g.translate(vp.w / 2, midY); g.scale(S, S);
  if (p.shake > 0) g.translate((Math.random() - 0.5) * 14 * p.shake, (Math.random() - 0.5) * 14 * p.shake);
  g.translate(-px, -py);
  // Centro e raio do que se vê, para não desenhar o resto
  const mx = px, my = py + (vp.h / 2 - midY) / S, R = Math.hypot(vp.w, vp.h) / 2 / S;
  const seen = (x, y, m = 60) => Math.hypot(x - mx, y - my) < R + m;
  const spot = (x, y, a, fn) => { if (!seen(x, y)) return; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); fn(); g.restore(); };
  const put = (s, o, fn) => { const [x, y, a] = T.pos(s, o); spot(x, y, a, fn); };
  const UP = -Math.PI / 2;

  g.fillStyle = th.a; g.fillRect(mx - R - 20, my - R - 20, 2 * R + 40, 2 * R + 40);
  g.fillStyle = th.b;
  for (let i = Math.floor((mx - R) / TILE); i * TILE < mx + R; i++) for (let j = Math.floor((my - R) / TILE); j * TILE < my + R; j++) if ((i + j) & 1) g.fillRect(i * TILE, j * TILE, TILE, TILE);

  const line = (c, lw, dash = []) => { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(dash); g.stroke(A.path); };
  g.lineJoin = 'round'; g.lineCap = 'butt';
  line('rgba(29,34,51,.13)', HW * 2 + 70); line('#fff', HW * 2 + 30); line('#f0433a', HW * 2 + 30, [50, 50]);
  line(th.road, HW * 2); line('rgba(255,255,255,.5)', 6, [46, 54]); g.setLineDash([]);

  put(0, 0, () => { const c = HW / 7; for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) & 1 ? '#fff' : INK; g.fillRect(-HW + i * c, -j * c, c + 0.5, c + 0.5); } });
  for (const s of T.signs) put(s.y, s.o, () => {
    g.scale(s.d, 1); rr(g, -26, -20, 56, 46, 8, 'rgba(20,24,40,.25)'); rr(g, -28, -23, 56, 46, 8, '#f0433a');
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
    for (const x of [-12, 8]) { g.beginPath(); g.moveTo(x - 5, -12); g.lineTo(x + 7, 0); g.lineTo(x - 5, 12); g.stroke(); }
  });
  g.fillStyle = INK; for (const m of fx.marks) if (seen(m.x, m.z)) { g.globalAlpha = Math.min(0.3, m.l * 0.4); g.save(); g.translate(m.x, m.z); g.rotate(m.a); g.fillRect(-7, -4, 14, 8); g.restore(); } g.globalAlpha = 1;
  for (const e of T.ents) if (!w.isGone(e)) spot(e.x, e.z, e.k === 'premio' ? UP : e.a, () => {
    g.scale(1.15, 1.15);
    if (e.k === 'premio') { const s = 1 + Math.sin(w.t * 5 + e.id) * 0.06; g.scale(s, s); rr(g, -19, -15, 42, 42, 10, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 10, '#ffd23f'); rr(g, -16, -16, 32, 32, 7, '#ff9f1c'); g.fillStyle = '#fff'; g.font = '28px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2); }
    else if (e.k === 'caixote') { rr(g, -18, -16, 42, 42, 4, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 4, '#8a5a34'); rr(g, -16, -16, 32, 32, 2, '#c78a50'); g.strokeStyle = '#8a5a34'; g.lineWidth = 6; g.beginPath(); g.moveTo(-15, -15); g.lineTo(15, 15); g.moveTo(15, -15); g.lineTo(-15, 15); g.stroke(); }
    else if (e.k === 'seta') { rr(g, -28, -30, 56, 60, 10, '#1fb8a8'); g.save(); g.beginPath(); g.rect(-28, -30, 56, 60); g.clip(); g.strokeStyle = '#eafffb'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; const k = (w.t * 60) % 24; for (let i = -1; i < 4; i++) { const q = 34 - i * 24 - k + 12; g.beginPath(); g.moveTo(-15, q); g.lineTo(0, q - 13); g.lineTo(15, q); g.stroke(); } g.restore(); }
    else portal(g, w.t, e.k === 'saida');
  });
  for (const s of w.shots) spot(s.x, s.z, s.k === 'mina' ? UP : s.a, () => {
    g.scale(1.25, 1.25);
    if (s.k === 'laser') { rr(g, -6, -22, 12, 44, 6, '#ff5a1f'); rr(g, -3, -18, 6, 36, 3, '#fff6c2'); }
    else if (s.k === 'missil') { g.rotate(-0.6); icon(g, 'missil', 1.15); }
    else icon(g, 'mina', 1.1);
  });
  for (const q of [...w.rivals(p), p]) spot(q.x, q.z, q.a, () => {
    g.rotate(q.spin > 0 ? q.spin * 15.7 : 0); g.scale(1.25, 1.25);
    if (q.warp > 0) { const s = 1 - Math.sin(Math.min(1, q.warp / 0.7) * Math.PI / 2) * 0.8; g.scale(s, s); }
    if (q.imm > 0 && q.spin <= 0 && Math.floor(w.t * 14) & 1) g.globalAlpha = 0.45;
    drawCar(g, q.color, { turbo: q.turbo, t: w.t }); g.globalAlpha = 1;
    if (q.shield > 0) { g.globalAlpha = q.shield < 2 && Math.floor(w.t * 8) & 1 ? 0.25 : 0.6; g.strokeStyle = '#7fe3ff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  });
  for (const q of fx.p) if (seen(q.x, q.z)) { g.globalAlpha = Math.min(1, q.l * 1.5); disc(g, q.x, q.z, q.r * 1.3 * (0.5 + q.l), q.c); }
  g.globalAlpha = 1;
  for (const [x, y, s] of A.trees) if (seen(x, y)) { g.save(); g.translate(x, y); tree(g, th.tree, s); g.restore(); }
  g.restore();
  if (p.warp > 0.3) { g.fillStyle = `rgba(186,255,244,${(p.warp - 0.3) * 1.8})`; g.fillRect(0, 0, vp.w, vp.h); }
  if (hud) drawHud(g, w, p, vp);
  g.restore();
}

/** Mapa do circuito com os carros, para se ver o que vem a seguir. */
function minimap(g, w, p, x, y, size) {
  const T = w.track, { path, box } = scenery(T), bw = box[2] - box[0], bh = box[3] - box[1], k = (size - 22) / Math.max(bw, bh);
  rr(g, x, y, size, size, 16, 'rgba(29,34,51,.62)');
  const X = v => x + size / 2 + (v - (box[0] + box[2]) / 2) * k, Y = v => y + size / 2 + (v - (box[1] + box[3]) / 2) * k;
  g.save(); g.translate(X(0), Y(0)); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 5.5 / k; g.stroke(path); g.restore();
  const [a, b, d] = T.pos(0, 0); g.save(); g.translate(X(a), Y(b)); g.rotate(d); g.fillStyle = '#ffd23f'; g.fillRect(-2, -7, 4, 14); g.restore();
  for (const c of [...w.rivals(p), p]) { const u = X(c.x), v = Y(c.z), r = c === p ? 7 : 5; disc(g, u, v, r + 2, c === p ? '#fff' : INK); disc(g, u, v, r, c.color); }
}

function text(g, s, x, y, size, c = '#fff', align = 'center') {
  g.font = size + 'px ' + FONT; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = Math.max(5, size / 6); g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y);
}

function drawPads(g, w, p, vp) {
  const b = pads(vp), it = p.item, on = vp.held || {};
  const plate = (c, name, col) => { disc(g, c.x, c.y + 4, c.r, 'rgba(20,24,40,.35)'); disc(g, c.x, c.y, c.r, on[name] ? '#ffd23f' : 'rgba(255,255,255,.88)'); if (col) disc(g, c.x, c.y, c.r - 4 * b.k, col); };
  const arrow = (c, r, s, col = INK) => { g.save(); g.translate(c.x, c.y); g.rotate(r); g.scale(s * b.k, s * b.k); g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -14); g.lineTo(15, 10); g.lineTo(-15, 10); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  // Setas curvas: rodar para um lado e para o outro
  const bent = (c, d) => { g.save(); g.translate(c.x, c.y); g.scale(d * b.k, b.k); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(0, 5, 14, -Math.PI, 0.5); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(-25, 2); g.lineTo(-3, 2); g.lineTo(-14, 16); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  plate(b.left, 'left'); bent(b.left, 1); plate(b.right, 'right'); bent(b.right, -1);
  plate(b.up, 'up'); arrow(b.up, 0, 1.2); plate(b.down, 'down'); arrow(b.down, Math.PI, 0.75);
  plate(b.fire, 'fire', it ? { missil: '#ffb11a', mina: '#ffd23f', turbo: '#1fb8a8', escudo: '#0f5fc2' }[it] : p.ammo >= 1 ? '#f0433a' : '#8b95ab');
  g.save(); g.translate(b.fire.x, b.fire.y); icon(g, it || 'laser', (it ? 0.9 : 0.8) * b.k); g.restore();
  if (it) text(g, { missil: 'Míssil', mina: 'Mina', turbo: 'Turbo', escudo: 'Escudo' }[it], b.fire.x, b.fire.y - b.fire.r - 13, 18);
  else for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.42; disc(g, b.fire.x + Math.cos(a) * (b.fire.r + 9), b.fire.y + Math.sin(a) * (b.fire.r + 9), 4.5, p.ammo >= i + 1 ? '#ffd23f' : 'rgba(29,34,51,.45)'); }
}

function drawHud(g, w, p, vp) {
  const rivals = w.rivals(p), top = vp.split ? 14 : 14 + vp.top;
  minimap(g, w, p, 10, vp.split ? 12 : top + 48, vp.split ? 96 : Math.min(132, vp.w * 0.32));
  const place = w.ranking().indexOf(p) + 1, first = place === 1;
  if (w.t > 0) text(g, place + '.º', vp.w - 20, top + 24, 42, first ? '#ffd23f' : '#fff', 'right');

  if (w.t > 0) text(g, `Volta ${p.lap}/${LAPS}`, vp.w - 20, top + 60, 22, '#fff', 'right');
  drawPads(g, w, p, vp);

  const m = vp.h * (vp.split ? 0.3 : 0.32);
  if (w.t < 0) {
    if (!vp.split) text(g, w.track.name, vp.w / 2, m - 96, 30);
    const n = Math.ceil(-w.t); if (n <= 3) { const f = 1 + (n + w.t) * -0.25 + 0.25; text(g, String(n), vp.w / 2, m, 110 * f, '#ffd23f'); }
    const b = pads(vp); text(g, 'Rodar', (b.left.x + b.right.x) / 2, b.left.y - b.left.r - 18, 20); text(g, 'Avançar', b.up.x - 6, b.up.y - b.up.r - 16, 20);
  } else if (w.t < 0.9) text(g, 'Força!', vp.w / 2, m, 76, '#ffd23f');
  else if (p.fin !== null) text(g, 'Chegaste!', vp.w / 2, m, 58, '#ffd23f');
  else if (p.lost > 0) text(g, 'Fora da pista!', vp.w / 2, m, 42);
  else if (p.wrong > 0.8) text(g, 'Sentido contrário!', vp.w / 2, m, 38, '#ffd23f');
  else if (p.lap === LAPS && p.y - w.track.lap * (LAPS - 1) < 1100) text(g, 'Última volta!', vp.w / 2, m, 46, '#ffd23f');
  else if (rivals.some(q => q.fin !== null)) text(g, 'Despacha-te! ' + Math.max(0, Math.ceil(Math.min(...rivals.filter(q => q.fin !== null).map(q => q.fin)) + LAST_CALL - w.t)), vp.w / 2, m, 38);
}
