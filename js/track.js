// Circuitos fechados. A simulação só conhece (s = distância ao longo da pista, o = desvio do centro);
// aqui converte-se isso para o plano, onde x cresce para a direita e y para baixo.
export const HW = 130;        // meia largura da estrada
export const LAPS = 3;
export const WARP = 800;      // quanto salta um portal
const LAP = 12000, STEP = 20, MIN_R = 215;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Traçados desenhados à mão, por pontos. Cada corrida pode ainda espelhar ou inverter o sentido.
export const LAYOUTS = [
  { name: 'Ferradura', theme: 0, pts: [[0, 0], [0, -3], [1, -5], [3, -5.4], [4.6, -4.4], [4.2, -2.8], [2.7, -2.1], [2.6, -0.6], [4.4, 0], [6.4, -0.6], [7.2, 1], [6, 2.6], [3, 2.7], [0.8, 2.2]] },
  { name: 'Serpente', theme: 1, pts: [[0, 0], [0, -4], [1.2, -5.4], [2.5, -4.2], [2.6, -1.8], [3.9, -0.7], [5.1, -1.9], [5.2, -4.3], [6.5, -5.5], [7.8, -4.2], [7.8, 0.2], [6.4, 1.8], [1.6, 1.9]] },
  { name: 'Montanha', theme: 2, pts: [[0, 0], [-0.4, -2.4], [1, -4], [3.2, -3.6], [4.4, -5], [6.4, -5.2], [7.4, -3.6], [6.2, -2.2], [4.2, -1.6], [4.4, 0], [6.6, 0.4], [7, 2.2], [5.2, 3], [1.4, 2.4]] },
  { name: 'Baía', theme: 3, pts: [[0, 0], [0.4, -3.4], [2, -4.8], [3.6, -3.8], [3.4, -2], [4.8, -1], [6.8, -2.2], [8.2, -1], [7.6, 1], [5.4, 1.4], [4.2, 3], [2, 3.2], [0.4, 2]] },
  { name: 'Trevo', theme: 0, pts: [[0, 0], [-1.6, -1.4], [-1, -3.4], [1.2, -3.6], [2.4, -5.2], [4.6, -5], [5.2, -3], [4, -1.4], [5, 0.2], [6.8, 1], [6.4, 3], [4, 3.4], [2.4, 1.8]] },
];

function build(L) {
  // Catmull-Rom fechada, reamostrada por comprimento e alisada até nenhuma curva ser impossível.
  const P = L.pts, n = P.length; let q = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      q.push([f(0), f(1)]);
    }
  }
  const N = LAP / STEP;
  const even = p => {
    const at = [0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const tot = at[p.length], out = [], k = LAP / tot;
    for (let i = 0, j = 0; i < N; i++) {
      const s = i / N * tot; while (at[j + 1] < s) j++;
      const f = (s - at[j]) / (at[j + 1] - at[j] || 1), a = p[j], b = p[(j + 1) % p.length];
      out.push([(a[0] + (b[0] - a[0]) * f) * k, (a[1] + (b[1] - a[1]) * f) * k]);
    }
    return out;
  };
  const bends = p => p.map((b, i) => {
    const a = p[(i + N - 3) % N], c = p[(i + 3) % N];
    let d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    d = Math.atan2(Math.sin(d), Math.cos(d)); return d / (3 * STEP);
  });
  q = even(q);
  for (let i = 0; i < 400 && Math.max(...bends(q).map(Math.abs)) > 1 / MIN_R; i++) {
    for (let k = 0; k < 6; k++) q = q.map((b, j) => { const a = q[(j + N - 1) % N], c = q[(j + 1) % N]; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; });
    q = even(q);
  }
  return { q, k: bends(q), N };
}

export function makeTrack(seed) {
  const r = rng(seed), L = LAYOUTS[seed % LAYOUTS.length];
  let { q, k, N } = build(L);
  if (r() < 0.5) { q = q.map(([x, y]) => [-x, y]); k = k.map(v => -v); }
  if (r() < 0.5) { q.reverse(); k = k.reverse().map(v => -v); }
  // Meta a dois terços da reta maior
  let best = 0, at = 0;
  for (let i = 0; i < N; i++) { let n = 0; while (n < N && Math.abs(k[(i + n) % N]) < 1 / 1100) n++; if (n > best) { best = n; at = i; } }
  const z = (at + Math.round(best * 0.6)) % N;
  q = [...q.slice(z), ...q.slice(0, z)]; k = [...k.slice(z), ...k.slice(0, z)];

  const lap = LAP, wrap = s => ((s % lap) + lap) % lap;
  const lerp = (s, f) => { const u = wrap(s) / STEP, i = Math.floor(u) % N; return f(i, (i + 1) % N, u - Math.floor(u)); };
  const xy = s => lerp(s, (i, j, f) => [q[i][0] + (q[j][0] - q[i][0]) * f, q[i][1] + (q[j][1] - q[i][1]) * f]);
  const bend = s => lerp(s, (i, j, f) => k[i] + (k[j] - k[i]) * f);        // > 0 vira à direita
  const dir = s => { const a = xy(s - 24), b = xy(s + 24); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const pos = (s, o) => { const c = xy(s), d = dir(s); return [c[0] - Math.sin(d) * o, c[1] + Math.cos(d) * o, d]; };
  /** Projeta um ponto na pista, à procura só perto de s, para não saltar para outro troço. */
  const near = (x, z, s) => {
    const i0 = Math.round(s / STEP); let best = Infinity, bs = s, bo = 0;
    for (let i = i0 - 16; i < i0 + 16; i++) {
      const a = q[((i % N) + N) % N], b = q[(((i + 1) % N) + N) % N], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), ex = x - a[0] - dx * f, ez = z - a[1] - dz * f, d = ex * ex + ez * ez;
      if (d < best) { best = d; bs = (i + f) * STEP; bo = Math.sign(dx * ez - dz * ex) * Math.sqrt(d); }
    }
    return { s: bs, o: bo };
  };
  /** Diferença mais curta entre dois pontos da pista, seja qual for a volta. */
  const rel = (a, b) => { const d = wrap(a - b); return d > lap / 2 ? d - lap : d; };

  // Pouca coisa na pista, e só nas retas: as curvas são para conduzir.
  const ents = [], used = []; let id = 0;
  const add = (kind, y, o) => { const [x, z, a] = pos(y, o); ents.push({ id: id++, k: kind, y: wrap(y), o, x, z, a }); };
  const calm = s => { for (let d = -140; d <= 140; d += 20) if (Math.abs(bend(s + d)) > 1 / 800) return false; return true; };
  const clear = (s, m) => Math.abs(rel(s, 0)) > 420 && used.every(u => Math.abs(rel(s, u)) > m);
  const spots = []; for (let s = 0; s < lap; s += 60) if (calm(s)) spots.push(s);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const place = (m, ok = () => true) => { const s = spots.find(s => clear(s, m) && ok(s)); if (s !== undefined) used.push(s); return s; };
  const side = () => (r() < 0.5 ? -1 : 1);
  const h = place(400, s => clear(s + WARP, 300) && clear(s - 200, 200));
  if (h !== undefined) { const o = side() * 78; used.push(h + WARP, h - 200); add('portal', h, o); add('saida', h + WARP, o); add('caixote', h - 200, o); }
  for (let i = 0; i < 2; i++) { const s = place(1600) ?? place(500); if (s !== undefined) for (const o of [-68, 0, 68]) add('premio', s, o); }
  for (let i = 0; i < 2; i++) { const s = place(500); if (s !== undefined) add('seta', s, side() * (20 + r() * 50)); }
  for (let i = 0; i < 2; i++) { const s = place(450); if (s !== undefined) add('caixote', s, side() * (35 + r() * 45)); }

  // Placas nas curvas apertadas, do lado de fora
  const signs = [];
  for (let s = 0; s < lap; s += 130) if (Math.abs(bend(s)) > 1 / 520) signs.push({ y: s, o: -Math.sign(bend(s)) * (HW + 46), d: Math.sign(bend(s)) });

  return { seed, name: L.name, theme: L.theme, lap, len: lap * LAPS, pts: q, xy, dir, pos, near, bend, rel, ents, signs };
}
