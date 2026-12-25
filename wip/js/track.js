// Circuitos fechados. A simulação só conhece (s = distância ao longo da pista, o = desvio do centro);
// aqui converte-se isso para o plano, onde x cresce para a direita e y para baixo.
export const HW = 130;        // meia largura da estrada
export const LAPS = 3;
export const WARP = 800;      // quanto salta um portal
const LAP = 15000, STEP = 20, MIN_R = 245;
export const LOOP_R = 150, LOOP_GO = 140; // raio do loop e quanto avança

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
  { name: 'Boca do Vulcão', theme: 0, pts: [[0, 0], [0, -3], [1, -5], [3, -5.4], [4.6, -4.4], [4.2, -2.8], [2.7, -2.1], [2.6, -0.6], [4.4, 0], [6.4, -0.6], [7.2, 1], [6, 2.6], [3, 2.7], [0.8, 2.2]] },
  { name: 'Recife', theme: 2, pts: [[0, 0], [0, -4], [1.2, -5.4], [2.5, -4.2], [2.6, -1.8], [3.9, -0.7], [5.1, -1.9], [5.2, -4.3], [6.5, -5.5], [7.8, -4.2], [7.8, 0.2], [6.4, 1.8], [1.6, 1.9]] },
  { name: 'Glaciar', theme: 1, pts: [[0, 0], [-0.4, -2.4], [1, -4], [3.2, -3.6], [4.4, -5], [6.4, -5.2], [7.4, -3.6], [6.2, -2.2], [4.2, -1.6], [4.4, 0], [6.6, 0.4], [7, 2.2], [5.2, 3], [1.4, 2.4]] },
  { name: 'Oficina', theme: 3, pts: [[0, 0], [0.4, -3.4], [2, -4.8], [3.6, -3.8], [3.4, -2], [4.8, -1], [6.8, -2.2], [8.2, -1], [7.6, 1], [5.4, 1.4], [4.2, 3], [2, 3.2], [0.4, 2]] },
  { name: 'Doçaria', theme: 4, pts: [[0, 0], [-1.6, -1.4], [-1, -3.4], [1.2, -3.6], [2.4, -5.2], [4.6, -5], [5.2, -3], [4, -1.4], [5, 0.2], [6.8, 1], [6.4, 3], [4, 3.4], [2.4, 1.8]] },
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
  // Arredonda para todos os telemóveis chegarem exatamente ao mesmo circuito.
  return { q: q.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]), k: bends(q).map(v => Math.round(v * 1e6) / 1e6), N };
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

  // ---------- o que há neste mundo ----------
  // Tudo é marcado por distância (s) e desvio (o). Cada elemento reserva o seu troço, para nunca se atropelarem.
  const ents = [], zones = [], gaps = [], forks = [], loops = [], tunnels = [], ramps = [], taken = [[lap - 520, 860]]; let id = 0;
  const add = (kind, y, o, x) => { const [px, pz, a] = pos(y, o); ents.push({ id: id++, k: kind, y: wrap(y), o, x: px, z: pz, a, ...x }); };
  const calm = (s, len, m) => { for (let d = 0; d <= len; d += 40) if (Math.abs(bend(s + d)) > m) return false; return true; };
  const clear = (s, len) => taken.every(([a, l]) => wrap(s - a) >= l && wrap(a - s) >= len);
  const spots = []; for (let s = 0; s < lap; s += 50) spots.push(s);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  const reserve = (len, bendMax, ok = () => true) => {
    for (const m of [bendMax, bendMax * 1.35, bendMax * 1.8]) { const s = spots.find(s => clear(s, len) && calm(s, len, m) && ok(s)); if (s !== undefined) { taken.push([s, len]); return s; } }
  };
  const side = () => (r() < 0.5 ? -1 : 1), W = L.theme;
  const blob = (kind, s, o, len = 190, w = 62) => zones.push({ k: kind, s: wrap(s), len, o, w, blob: true });
  const band = (kind, s, len) => zones.push({ k: kind, s: wrap(s), len, o: 0, w: 400 });

  // Rampa com buraco a toda a largura: quem passa pela rampa chega sempre ao outro lado.
  let s = reserve(1350, 1 / 1000); if (s !== undefined) { ramps.push({ s: wrap(s + 480), w: 86 }); gaps.push({ s: wrap(s + 590), len: 250, ramp: wrap(s + 480) }); }
  s = reserve(1100, 1 / 560); if (s !== undefined) forks.push({ s, len: 1100 });
  s = reserve(760, 1 / 900); if (s !== undefined) loops.push({ s: wrap(s + 330) });
  s = reserve(820, 1 / 250); if (s !== undefined) tunnels.push({ s, len: 820 });
  s = reserve(320, 1 / 800, s => clear(s + 260 + WARP, 260));
  if (s !== undefined) { const o = side() * 82; taken.push([wrap(s + 260 + WARP), 260]); add('portal', s + 260, o); add('saida', s + 260 + WARP, o); add('caixote', s + 60, o); }
  // Duas bifurcações de estilo: um lado arriscado e rápido, outro calmo e com prémio.
  for (const f of forks) { const d = side(), m = f.s + f.len / 2; add('seta', m - 170, d * 175); blob(['fogo', 'gelo', 'agua', 'oleo', 'mel'][W], m + 90, d * 215, 200, 50); add('premio', m, -d * 175); }
  for (let i = 0; i < 2; i++) { s = reserve(300, 1 / 700); if (s !== undefined) for (const o of [-72, 0, 72]) add('premio', s + 150, o); }
  // Salto solto, só pelo gozo
  s = reserve(950, 1 / 800); if (s !== undefined) { const o = side() * 45; ramps.push({ s: wrap(s + 200), w: 62, o }); }
  s = reserve(260, 1 / 700); if (s !== undefined) add('seta', s + 130, side() * 40);
  // Perigos próprios de cada mundo
  if (W === 0) for (let i = 0; i < 2; i++) { s = reserve(260, 1 / 500); if (s !== undefined) add('jato', s + 130, 0, { d: side(), p: i * 1.3 }); }
  if (W === 1) for (let i = 0; i < 2; i++) { s = reserve(620, 1 / 330); if (s !== undefined) band('gelo', s, 620); }
  if (W === 2) for (let i = 0; i < 2; i++) { s = reserve(340, 1 / 400); if (s !== undefined) band('agua', s + 40, 260); }
  if (W === 3) for (let i = 0; i < 3; i++) { s = reserve(260, 1 / 400); if (s !== undefined) blob('oleo', s + 30, side() * (30 + r() * 40)); }
  if (W === 4) for (let i = 0; i < 3; i++) { s = reserve(280, 1 / 400); if (s !== undefined) blob(i ? 'mel' : 'gelo', s + 30, side() * (35 + r() * 35), 220, 66); }
  if (W === 0) { s = reserve(260, 1 / 400); if (s !== undefined) blob('fogo', s + 30, side() * 62, 190, 56); }
  // Buracos de meia pista: contornam-se
  for (let i = 0; i < 2; i++) { s = reserve(280, 1 / 600); if (s !== undefined) blob('buraco', s + 60, side() * 74, 150, 48); }
  s = reserve(200, 1 / 700); if (s !== undefined) add('caixote', s + 100, side() * (35 + r() * 45));

  const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  const inFork = s => { for (const f of forks) { const d = wrap(s - f.s); if (d < f.len) return d; } return -1; };
  /** Meia largura da estrada, e da ilha no meio das bifurcações. */
  const hw = s => { const d = inFork(s); return d < 0 ? HW : HW + 135 * smooth(Math.min(d, 1100 - d) / 230); };
  const isle = s => { const d = inFork(s); return d < 0 ? 0 : 88 * smooth((Math.min(d, 1100 - d) - 190) / 130); };
  const lane = (s, o) => { const i = isle(s); return i > 4 ? (o < 0 ? -1 : 1) * (i + hw(s)) / 2 : 0; };
  const off = (s, o) => Math.abs(o) > hw(s) + 8 || (isle(s) > 12 && Math.abs(o) < isle(s) - 4);
  const within = (list, s) => list.find(e => wrap(s - e.s) < e.len);
  const zoneAt = (s, o) => zones.find(z => { const d = wrap(s - z.s); if (d > z.len) return false; const u = d / z.len * 2 - 1, v = (o - z.o) / z.w; return z.blob ? u * u + v * v < 1 : Math.abs(o) < hw(s); });
  /** Sítio seguro para voltar à pista. */
  const safe = s => {
    for (const g of gaps) if (wrap(s - g.ramp + 100) < 100 + g.len + 260) return [g.ramp - 330, 0];
    for (const z of zones) if (z.k === 'buraco' && wrap(s - z.s + 60) < z.len + 120) return [s - 200, -Math.sign(z.o) * 60];
    for (const l of loops) if (wrap(s - l.s + 60) < 260) return [l.s - 200, 0];
    return [s, lane(s, 1)];
  };

  // Placas nas curvas apertadas, do lado de fora
  const signs = [];
  for (let s = 0; s < lap; s += 130) if (Math.abs(bend(s)) > 1 / 520 && !within(tunnels, s)) signs.push({ y: s, o: -Math.sign(bend(s)) * (hw(s) + 52), d: Math.sign(bend(s)) });

  return { seed, name: L.name, theme: L.theme, lap, len: lap * LAPS, pts: q, xy, dir, pos, near, bend, rel, wrap, ents, signs, zones, gaps, forks, loops, tunnels, ramps, hw, isle, lane, off, zoneAt, safe, within };
}
