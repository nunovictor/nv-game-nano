import { LAPS, LOOP_GO, rng } from './track.js?v=7';
import { LAST_CALL, jetOn, loopAt } from './world.js?v=7';
import { SURFACE, WORLDS, hash } from './worlds.js?v=7';

export const COLORS = ['#f0433a', '#1f8fff', '#ffc21a', '#22b07d', '#ff7ab8'];
export const NAMES = ['Vermelho', 'Azul', 'Amarelo', 'Verde', 'Rosa'];
const INK = '#1d2233', FONT = '"Lilita One", system-ui, sans-serif';
const TAU = Math.PI * 2;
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

/** O que só se calcula uma vez por circuito: contornos, manchas e objetos do cenário. */
function scenery(T) {
  if (T.art) return T.art;
  const P = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
  const loop = pts => { const p = P(pts); p.closePath(); return p; };
  const run = (a, b, o, st = 20) => { const r = []; for (let s = a; s < b; s += st) r.push(T.pos(s, typeof o === 'function' ? o(s) : o)); r.push(T.pos(b, typeof o === 'function' ? o(b) : o)); return r; };
  const strip = (a, b, l, r) => loop([...run(a, b, l), ...run(a, b, r).reverse()]);
  const left = loop(run(0, T.lap - 20, s => -T.hw(s))), right = loop(run(0, T.lap - 20, s => T.hw(s)));
  const road = new Path2D(); road.addPath(left); road.addPath(right);
  const mid = loop(T.pts), isles = T.forks.map(f => { let a = f.s, b = f.s + f.len; while (T.isle(a) < 3) a += 10; while (T.isle(b) < 3) b -= 10; return { path: strip(a, b, s => -T.isle(s), s => T.isle(s)), a, b }; });
  const zones = T.zones.map(z => {
    let pts;
    if (z.blob) { const wob = hash(z.s | 0, z.k.length) * 6; pts = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = 1 + Math.sin(a * 3 + wob) * 0.07 + Math.sin(a * 5 + wob * 2) * 0.05; pts.push(T.pos(z.s + z.len / 2 + Math.cos(a) * z.len / 2 * q, z.o + Math.sin(a) * z.w * q)); } }
    else pts = [...run(z.s, z.s + z.len, s => -T.hw(s)), ...run(z.s, z.s + z.len, s => T.hw(s)).reverse()];
    const c = T.pos(z.s + z.len / 2, z.o); return { ...z, path: loop(pts), x: c[0], y: c[1], r: z.len * 0.7 + 60 };
  });
  const gaps = T.gaps.map(q => { const c = T.pos(q.s + q.len / 2, 0); return { ...q, path: strip(q.s, q.s + q.len, -215, 215), x: c[0], y: c[1] }; });
  const tunnels = T.tunnels.map(t => ({ ...t, floor: strip(t.s, t.s + t.len, s => -T.hw(s), s => T.hw(s)), path: strip(t.s, t.s + t.len, s => -T.hw(s) - 46, s => T.hw(s) + 46) }));
  const planks = []; if (WORLDS[T.theme].planks) { const p = new Path2D(); for (let s = 0; s < T.lap; s += 40) { const h = T.hw(s), a = T.pos(s, -h), b = T.pos(s, h); p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]); } planks.push(p); }
  // Objetos gigantes, longe da estrada
  const X = T.pts.map(p => p[0]), Y = T.pts.map(p => p[1]), box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  const r = rng(T.seed + 5), things = [], M = 900, Q = 330;
  for (let x = box[0] - M; x < box[2] + M; x += Q) for (let y = box[1] - M; y < box[3] + M; y += Q) {
    const a = x + r() * 190, b = y + r() * 190, n = WORLDS[T.theme].things.length, k = Math.floor(r() * n), s = 0.8 + r() * 0.75, rot = (r() - 0.5) * 0.9; let ok = r() > 0.16;
    for (let i = 0; ok && i < T.pts.length; i += 3) if (Math.hypot(T.pts[i][0] - a, T.pts[i][1] - b) < T.hw(i * 20) + 60 + 95 * s) ok = false;
    if (ok) things.push([a, b, s, k, rot]);
  }
  for (const f of T.forks) for (const d of [-150, 0, 150]) { const [x, y, a] = T.pos(f.s + f.len / 2 + d, 0); things.push([x, y, 0.5, Math.floor(r() * WORLDS[T.theme].things.length), a]); }
  return T.art = { left, right, road, mid, isles, zones, gaps, tunnels, planks, box, things };
}

const TILE = 280;
export function drawView(g, w, p, vp, fx, { hud = true, dt = 0.016 } = {}) {
  const T = w.track, A = scenery(T), th = WORLDS[T.theme], t = w.t + 99, midY = vp.h * (vp.split ? 0.46 : hud ? 0.43 : 0.5);
  // Afasta-se um pouco mais com a velocidade
  p.zoom = (p.zoom || 0) + (Math.min(1, Math.max(0, (Math.hypot(p.vx, p.vz) - 350) / 500)) * (p.loop || p.th ? 0 : 1) - (p.zoom || 0)) * Math.min(1, dt * 1.2);
  const S = Math.min(vp.w / 930, vp.h / 1130) * (1 - 0.12 * p.zoom);
  g.save(); g.translate(vp.x, vp.y);
  if (vp.flip) { g.translate(vp.w, vp.h); g.rotate(Math.PI); }
  g.beginPath(); g.rect(0, 0, vp.w, vp.h); g.clip();

  // A câmara nunca roda: segue o carro e adianta-se para o lado para onde ele vai.
  const cap = v => Math.max(-1, Math.min(1, v / 680)), still = p.th > 0 || p.fall > 0;
  const lx = still ? (p.cam?.lx || 0) : cap(p.vx) * vp.w / S * 0.25, lz = still ? (p.cam?.lz || 0) : cap(p.vz) * vp.h / S * 0.21;
  if (!p.cam || Math.hypot(p.x - p.cam.x, p.z - p.cam.z) > 420) p.cam = { lx, lz, x: p.x, z: p.z };
  const e = Math.min(1, dt * 2.4), c = p.cam; c.lx += (lx - c.lx) * e; c.lz += (lz - c.lz) * e;
  const fol = still ? Math.min(1, dt * 7) : 1; c.x += (p.x - c.x) * fol; c.z += (p.z - c.z) * fol;
  const px = c.x + c.lx, py = c.z + c.lz;

  g.save(); g.translate(vp.w / 2, midY); g.scale(S, S);
  if (p.shake > 0) g.translate((Math.random() - 0.5) * 16 * p.shake, (Math.random() - 0.5) * 16 * p.shake);
  g.translate(-px, -py);
  const mx = px, my = py + (vp.h / 2 - midY) / S, vw = vp.w / 2 / S, vh = vp.h / 2 / S;
  const seen = (x, y, m = 70) => Math.abs(x - mx) < vw + m && Math.abs(y - my) < vh + m;
  const spot = (x, y, a, fn, m) => { if (!seen(x, y, m)) return; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); fn(); g.restore(); };
  const put = (s, o, fn, m) => { const [x, y, a] = T.pos(s, o); spot(x, y, a, fn, m); };
  // O que está alto aproxima-se da câmara
  const lift = (x, y, h) => { const k = 1 + h / 1300; return [mx + (x - mx) * k, my + (y - my) * k - h * 0.32]; };
  const UP = -Math.PI / 2;

  const floor = () => {
    g.fillStyle = th.ground; g.fillRect(mx - vw - 30, my - vh - 30, 2 * vw + 60, 2 * vh + 60);
    for (let i = Math.floor((mx - vw) / TILE) - 1; i * TILE < mx + vw; i++) for (let j = Math.floor((my - vh) / TILE) - 1; j * TILE < my + vh; j++) th.tile(g, i * TILE, j * TILE, TILE, hash(i, j), t, i, j);
  };
  floor();

  const kerb = path => { g.setLineDash([]); g.strokeStyle = th.edge[0]; g.lineWidth = 24; g.stroke(path); g.setLineDash([46, 46]); g.strokeStyle = th.edge[1]; g.stroke(path); g.setLineDash([]); };
  g.lineJoin = 'round'; g.lineCap = 'butt';
  g.save(); g.translate(10, 16); g.fillStyle = 'rgba(20,16,30,.2)'; g.fill(A.road, 'evenodd'); g.strokeStyle = 'rgba(20,16,30,.2)'; g.lineWidth = 24; g.stroke(A.left); g.stroke(A.right); g.restore();
  kerb(A.left); kerb(A.right);
  g.fillStyle = th.road; g.fill(A.road, 'evenodd');
  for (const q of A.planks) { g.strokeStyle = 'rgba(120,72,30,.42)'; g.lineWidth = 4; g.stroke(q); }
  g.strokeStyle = th.dash; g.lineWidth = 7; g.setLineDash([48, 58]); g.stroke(A.mid); g.setLineDash([]);

  for (const z of A.zones) if (seen(z.x, z.y, z.r)) {
    const c = SURFACE[z.k]; g.fillStyle = c.fill;
    if (z.blob) { g.strokeStyle = z.k === 'buraco' ? th.edge[0] : c.rim; g.lineWidth = z.k === 'buraco' ? 14 : 10; g.stroke(z.path); }
    g.fill(z.path); g.save(); g.clip(z.path);
    if (z.k === 'buraco') { g.translate(9, 16); g.fillStyle = th.pit; g.globalAlpha = 0.5; g.fill(z.path); }
    else for (let i = 0; i < (z.blob ? 7 : 16); i++) {
      const u = hash(i, z.s | 0), v = hash(z.s | 0, i + 9), [x, y, a] = T.pos(z.s + u * z.len, z.blob ? z.o + (v - 0.5) * z.w * 1.5 : (v - 0.5) * 2 * T.hw(z.s));
      const f = (t * (z.k === 'fogo' ? 0.9 : 0.4) + v) % 1; g.fillStyle = g.strokeStyle = c.spark;
      if (z.k === 'gelo') { g.globalAlpha = 0.9; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 24, y + 24); g.lineTo(x + 24, y - 24); g.stroke(); }
      else if (z.k === 'agua') { g.globalAlpha = 0.8 * (1 - f); g.lineWidth = 5; g.beginPath(); g.arc(x, y, 8 + f * 34, 0, TAU); g.stroke(); }
      else if (z.k === 'oleo') { g.globalAlpha = 0.5; g.lineWidth = 7; g.strokeStyle = ['#c36be0', '#38c5e0', '#7ad05e'][i % 3]; g.beginPath(); g.arc(x, y, 16 + i * 3, a, a + 1.9); g.stroke(); }
      else { g.globalAlpha = 1 - f; disc(g, x, y, 5 + f * 15, c.spark); }
    }
    g.restore();
  }
  // Buracos a toda a largura, com a estrada partida
  for (const q of A.gaps) if (seen(q.x, q.y, 420)) {
    g.fillStyle = th.pit; g.fill(q.path); g.save(); g.clip(q.path); g.strokeStyle = th.pit2; g.lineWidth = 9; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const [x, y, a] = T.pos(q.s + 14 + i * 28, Math.sin(i * 2.4 + t * 1.5) * 130); g.beginPath(); g.moveTo(x - Math.sin(a) * 34, y + Math.cos(a) * 34); g.lineTo(x + Math.sin(a) * 34, y - Math.cos(a) * 34); g.stroke(); }
    g.restore();
    for (const [s, d] of [[q.s, -1], [q.s + q.len, 1]]) put(s, 0, () => { const h = T.hw(s); for (let i = 0; i < 13; i++) { const x = -h + i * h * 2 / 13; g.fillStyle = th.road; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h / 6.5, 0); g.lineTo(x + h / 13, -d * (-9 - (i * 7) % 15)); g.fill(); } }, 200);
  }
  // Ilhas das bifurcações
  for (const q of A.isles) { const [x, y] = T.pos((q.a + q.b) / 2, 0); if (!seen(x, y, 560)) continue; kerb(q.path); g.save(); g.clip(q.path); floor(); g.restore(); }

  put(0, 0, () => { const h = T.hw(0), k = h / 7; for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) & 1 ? '#fff' : INK; g.fillRect(-h + i * k, -j * k, k + 0.5, k + 0.5); } }, 200);
  for (const s of T.signs) put(s.y, s.o, () => {
    g.scale(s.d * 1.15, 1.15); rr(g, -26, -20, 56, 46, 8, 'rgba(20,24,40,.25)'); rr(g, -28, -23, 56, 46, 8, th.edge[1]);
    g.strokeStyle = th.edge[0]; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round';
    for (const x of [-12, 8]) { g.beginPath(); g.moveTo(x - 5, -12); g.lineTo(x + 7, 0); g.lineTo(x - 5, 12); g.stroke(); }
  });
  for (const q of T.ramps) put(q.s + 45, q.o || 0, () => {
    const W = q.w; rr(g, -W + 8, -36, W * 2, 100, 6, 'rgba(20,16,30,.28)');
    const gr = g.createLinearGradient(0, 50, 0, -50); gr.addColorStop(0, '#ff9d1f'); gr.addColorStop(1, '#ffe27a'); rr(g, -W, -50, W * 2, 100, 6, gr);
    g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; for (const y of [30, 4, -22]) { g.beginPath(); g.moveTo(-W * 0.45, y + 10); g.lineTo(0, y - 14); g.lineTo(W * 0.45, y + 10); g.stroke(); }
    g.fillStyle = '#c95f0a'; g.fillRect(-W, -54, W * 2, 9);
  }, 150);
  for (const m of fx.marks) if (seen(m.x, m.z)) { g.fillStyle = T.theme === 1 ? '#4f86ad' : INK; g.globalAlpha = Math.min(0.3, m.l * 0.4); g.save(); g.translate(m.x, m.z); g.rotate(m.a); g.fillRect(-9, -4.5, 18, 9); g.restore(); }
  g.globalAlpha = 1;
  for (const e of T.ents) if (!w.isGone(e) && e.k !== 'jato') spot(e.x, e.z, e.k === 'premio' ? UP : e.a, () => {
    g.scale(1.25, 1.25);
    if (e.k === 'premio') { const s = 1 + Math.sin(t * 5 + e.id) * 0.06; g.scale(s, s); rr(g, -19, -15, 42, 42, 10, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 10, '#ffd23f'); rr(g, -16, -16, 32, 32, 7, '#ff9f1c'); g.fillStyle = '#fff'; g.font = '28px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2); }
    else if (e.k === 'caixote') { rr(g, -18, -16, 42, 42, 4, 'rgba(20,24,40,.25)'); rr(g, -21, -21, 42, 42, 4, '#8a5a34'); rr(g, -16, -16, 32, 32, 2, '#c78a50'); g.strokeStyle = '#8a5a34'; g.lineWidth = 6; g.beginPath(); g.moveTo(-15, -15); g.lineTo(15, 15); g.moveTo(15, -15); g.lineTo(-15, 15); g.stroke(); }
    else if (e.k === 'seta') { rr(g, -28, -30, 56, 60, 10, '#1fb8a8'); g.save(); g.beginPath(); g.rect(-28, -30, 56, 60); g.clip(); g.strokeStyle = '#eafffb'; g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; const k = (t * 60) % 24; for (let i = -1; i < 4; i++) { const q = 34 - i * 24 - k + 12; g.beginPath(); g.moveTo(-15, q); g.lineTo(0, q - 13); g.lineTo(15, q); g.stroke(); } g.restore(); }
    else portal(g, t, e.k === 'saida');
  });
  // Jatos de fogo: o cano avisa antes de disparar
  for (const e of T.ents) if (e.k === 'jato') put(e.y, e.d * T.hw(e.y), () => {
    g.scale(e.d, 1); const on = jetOn(e, t), soon = !on && jetOn(e, t + 0.5);
    if (on) for (let i = 0; i < 15; i++) { const u = (t * 2.6 + i / 15) % 1; g.globalAlpha = 1 - u * 0.65; disc(g, -18 - u * (T.hw(e.y) + 2), Math.sin(i * 9) * (7 + 24 * u), 13 + u * 21, i % 3 ? '#ff7a1c' : '#ffd061'); }
    g.globalAlpha = 1; rr(g, -18, -27, 58, 54, 12, INK); rr(g, -26, -16, 20, 32, 6, soon || on ? '#ffb51f' : '#6b7488');
  }, 220);

  // Dentro do túnel fica escuro, e veem-se os faróis
  const me = T.within(T.tunnels, p.y) && Math.abs(p.o) < T.hw(p.y) + 40 && p.warp <= 0; p.roof = (p.roof ?? 0) + ((me ? 1 : 0) - (p.roof ?? 0)) * Math.min(1, dt * 7);
  const cars = [...w.rivals(p), p];
  for (const q of A.tunnels) {
    g.fillStyle = 'rgba(12,10,26,.62)'; g.fill(q.floor);
    for (const k of cars) if (T.within([q], k.y) && seen(k.x, k.z, 400)) { g.save(); g.clip(q.floor); g.translate(k.x, k.z); g.rotate(k.a); const gr = g.createRadialGradient(20, 0, 10, 20, 0, 330); gr.addColorStop(0, 'rgba(255,240,180,.75)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(10, 0); g.arc(10, 0, 330, -0.42, 0.42); g.fill(); g.restore(); }
  }

  for (const s of w.shots) spot(s.x, s.z, s.k === 'mina' ? UP : s.a, () => {
    g.scale(1.35, 1.35);
    if (s.k === 'laser') { rr(g, -6, -22, 12, 44, 6, '#ff5a1f'); rr(g, -3, -18, 6, 36, 3, '#fff6c2'); }
    else if (s.k === 'missil') { g.rotate(-0.6); icon(g, 'missil', 1.15); }
    else icon(g, 'mina', 1.1);
  });
  const car = q => {
    const h = q.h || 0, [x, y] = lift(q.x, q.z, h);
    if (h > 4 && !q.th) spot(q.x + h * 0.25, q.z + h * 0.35, q.a, () => { g.globalAlpha = 0.28; rr(g, -24, -42, 48, 84, 14, INK); g.globalAlpha = 1; });
    spot(x, y, q.a, () => {
      g.rotate(q.spin > 0 ? q.spin * 15.7 : 0); let s = 1.35 * (1 + h / 520);
      if (q.warp > 0) s *= 1 - Math.sin(Math.min(1, q.warp / 0.7) * Math.PI / 2) * 0.8;
      if (q.fall > 0) { const f = Math.min(1, q.fall / 0.75); s *= f; g.rotate((1 - f) * 5); }
      g.scale(s, s);
      if (q.th > 0) { const k = Math.cos(q.th); g.scale(1, Math.sign(k || 1) * Math.max(0.3, Math.abs(k))); }
      if (q.imm > 0 && q.spin <= 0 && !q.th && Math.floor(t * 14) & 1) g.globalAlpha = 0.45;
      drawCar(g, q.color, { turbo: q.turbo, t }); g.globalAlpha = 1;
      if (q.th > 0 && Math.cos(q.th) < 0) { rr(g, -16, -31, 32, 62, 10, '#2c3348'); for (const u of [-18, 18]) rr(g, -13, u - 4, 26, 8, 3, '#6b7488'); }
      if (q.burn > 0) for (let i = 0; i < 5; i++) { const u = (t * 3 + i / 5) % 1; g.globalAlpha = 1 - u; disc(g, Math.sin(i * 7) * 13, 8 + u * 38, 12 - u * 6, i & 1 ? '#ffd061' : '#ff6a1f'); } g.globalAlpha = 1;
      if (q.shield > 0) { g.globalAlpha = q.shield < 2 && Math.floor(t * 8) & 1 ? 0.25 : 0.6; g.strokeStyle = '#7fe3ff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    }, 140);
  };
  const low = q => (q.h || 0) < 26; for (const q of cars) if (low(q)) car(q);
  for (const [x, y, s, k, rot] of A.things) if (seen(x, y, 150 * s)) { g.save(); g.translate(x, y); g.scale(s, s); g.rotate(rot); th.things[k](g, t + Math.abs(x)); g.restore(); }

  // Loops: uma fita que sobe, dá a volta e volta a descer
  for (const L of T.loops) {
    const c = T.pos(L.s + LOOP_GO / 2, 0); if (!seen(c[0], c[1], 420)) continue;
    const N = 40, e = []; for (let i = 0; i <= N; i++) { const u = i / N, [s, , h] = loopAt(u, L.s), o = -52 + 104 * u, r = 46; const a = T.pos(s, o - r), b = T.pos(s, o + r); e.push([lift(a[0], a[1], h), lift(b[0], b[1], h), h]); }
    g.fillStyle = 'rgba(20,16,30,.1)'; g.fill(strip4(T, L.s - 130, L.s + LOOP_GO + 130, 104));
    const seg = [...Array(N).keys()].filter(i => e[i][2] > 14 || e[i + 1][2] > 14).sort((a, b) => e[a][2] - e[b][2]), under = i => i > N * 0.25 && i < N * 0.75;
    for (const i of seg) { const [a, b, h] = e[i], [a2, b2] = e[i + 1]; g.fillStyle = under(i) ? (i & 1 ? '#c93a56' : '#a92c46') : (i & 1 ? '#ff5d7c' : '#ffd23f'); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...b2); g.lineTo(...a2); g.closePath(); g.fill(); g.lineCap = 'round'; g.lineWidth = 11 * (1 + h / 500); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(...a); g.lineTo(...a2); g.moveTo(...b); g.lineTo(...b2); g.stroke(); }
  }
  for (const q of cars) if (!low(q)) car(q);

  for (const q of A.tunnels) {
    g.globalAlpha = 1 - p.roof * 0.9; g.lineJoin = 'round'; g.fillStyle = th.roof[0]; g.fill(q.path); g.strokeStyle = th.roof[1]; g.lineWidth = 16; g.stroke(q.path);
    for (let s = q.s + 50; s < q.s + q.len; s += 90) put(s, 0, () => { const h = T.hw(s) + 40; rr(g, -h, -13, h * 2, 26, 8, th.roof[1]); rr(g, -h * 0.55, -6, h * 1.1, 8, 4, 'rgba(255,255,255,.28)'); }, 200);
    g.globalAlpha = 1;
    for (const s of [q.s, q.s + q.len]) put(s, 0, () => { const h = T.hw(s) + 56; rr(g, -h, -17, h * 2, 34, 12, th.edge[1]); for (let x = -h + 14; x < h - 20; x += 52) rr(g, x, -8, 26, 16, 5, th.edge[0]); }, 220);
  }
  for (const q of fx.p) if (seen(q.x, q.z)) { g.globalAlpha = Math.min(1, q.l * 1.5); disc(g, q.x, q.z, q.r * 1.4 * (0.5 + q.l), q.c); }
  g.globalAlpha = 1;
  g.restore();
  if (p.warp > 0.3) { g.fillStyle = `rgba(186,255,244,${(p.warp - 0.3) * 1.8})`; g.fillRect(0, 0, vp.w, vp.h); }
  if (hud) drawHud(g, w, p, vp);
  g.restore();
}
function strip4(T, a, b, w) { const p = new Path2D(); let i = 0; for (const [o, d] of [[-w, 1], [w, -1]]) for (let k = 0; k <= 8; k++) { const u = d > 0 ? k / 8 : 1 - k / 8, [x, y] = T.pos(a + (b - a) * u, o); i++ ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); return p; }

/** Mapa do circuito com os carros, para se ver o que vem a seguir. */
function minimap(g, w, p, x, y, size) {
  const T = w.track, { mid: path, box } = scenery(T), bw = box[2] - box[0], bh = box[3] - box[1], k = (size - 22) / Math.max(bw, bh);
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
  else if (p.lost > 0) text(g, 'De volta à pista!', vp.w / 2, m, 42);
  else if (p.wrong > 0.8) text(g, 'Sentido contrário!', vp.w / 2, m, 38, '#ffd23f');
  else if (p.lap === LAPS && p.y - w.track.lap * (LAPS - 1) < 1100) text(g, 'Última volta!', vp.w / 2, m, 46, '#ffd23f');
  else if (rivals.some(q => q.fin !== null)) text(g, 'Despacha-te! ' + Math.max(0, Math.ceil(Math.min(...rivals.filter(q => q.fin !== null).map(q => q.fin)) + LAST_CALL - w.t)), vp.w / 2, m, 38);
}
