// Simulação da corrida. Não toca no ecrã nem na rede: recebe comandos, emite eventos.
// Tudo na pista é guardado como (y = distância percorrida, o = desvio do centro da estrada).
// Em rede, cada telemóvel manda no seu próprio carro e decide se foi atingido.

export const LEN = 34000;
export const ITEMS = ['missil', 'mina', 'turbo', 'escudo'];
const MAX_V = 520, WARP = 1100, AMMO = 5;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeTrack(seed) {
  const r = rng(seed), p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
  const cx = y => {
    const f = clamp((y - 300) / 900, 0, 1);
    return f * (Math.sin(y / 900 + p1) * 95 + Math.sin(y / 370 + p2) * 34);
  };
  const hw = y => 136 + Math.sin(y / 1500 + p3) * 16;
  let ents = [], n = 0;
  const add = (k, y, o, x) => ents.push({ id: n++, k, y, o, ...x });
  const lanes = [-92, -46, 0, 46, 92];
  const lane = () => lanes[Math.floor(r() * 5)];

  // Portais: levam o carro 1100 unidades para a frente, mas há um caixote a tapar.
  const holes = [0.17, 0.38, 0.6, 0.81].map(f => ({ y: LEN * f + r() * 900, o: r() < 0.5 ? -88 : 88 }));
  for (const h of holes) {
    add('portal', h.y, h.o);
    add('saida', h.y + WARP, h.o);
    add('caixote', h.y - 210, h.o);
    add('rocha', h.y - 40, h.o > 0 ? 28 : -28);
  }
  const free = y => holes.every(h => Math.abs(y - h.y) > 330 && Math.abs(y - h.y - WARP) > 260);

  for (let y = 1100; y < LEN - 500; y += 210 + r() * 90) {
    const k = r();
    if (!free(y)) continue;
    if (k < 0.24) for (const o of [-80, 0, 80]) add('premio', y, o);
    else if (k < 0.62) {
      const a = lane(); let b = lane();
      add(r() < 0.6 ? 'caixote' : 'rocha', y, a);
      if (b !== a) add(r() < 0.6 ? 'caixote' : 'rocha', y + r() * 60, b);
    } else if (k < 0.75) add('seta', y, lane());
    else if (k < 0.95) add('transito', y, lane(), { c: Math.floor(r() * 4) });
  }
  // O trânsito anda, por isso tira-se da frente dele o que está parado.
  const cars = ents.filter(e => e.k === 'transito');
  ents = ents.filter(e => !['caixote', 'rocha'].includes(e.k) ||
    !cars.some(c => Math.abs(c.o - e.o) < 45 && Math.abs(c.y - e.y) < 500));
  return { seed, cx, hw, ents, bend: y => (cx(y + 60) - 2 * cx(y) + cx(y - 60)) / 3600 };
}

export const entY = (e, t) => e.k === 'transito' ? e.y + 170 * (t - e.y / 500) : e.y;

export class World {
  /** players: [{id, local, bot, color}] */
  constructor(seed, players, { send = () => {}, on = () => {} } = {}) {
    this.track = makeTrack(seed);
    this.send = send; this.on = on;
    this.t = -3.5; this.gone = new Map(); this.shots = []; this.nShot = 0; this.seq = 0;
    const grid = i => players.length > 2 ? (i - (players.length - 1) / 2) * 52 : i ? 50 : -50;
    this.players = players.map((p, i) => ({
      ...p, y: 0, o: grid(i), ot: grid(i), v: 0, vo: 0, spin: 0, stun: 0, imm: 0, turbo: 0,
      shield: 0, item: null, ammo: AMMO, cd: 0, fin: null, warp: 0, shake: 0, think: 0, net: null, lastSeq: -1,
    }));
  }
  rivals(p) { return this.players.filter(q => q !== p); }
  remove(id) { this.players = this.players.filter(p => p.id !== id); }
  /** Alvo do míssil: o mais próximo à frente ou, para quem vai em primeiro, o mais próximo atrás. */
  target(p) {
    const r = this.rivals(p).filter(q => q.fin === null), d = q => Math.abs(q.y - p.y), front = r.filter(q => q.y >= p.y);
    return (front.length ? front : r).sort((a, b) => d(a) - d(b))[0];
  }
  isGone(e) { const u = this.gone.get(e.id); return u !== undefined && this.t < u; }

  /** Arrastar o dedo: d em unidades do mundo. */
  steer(p, d) { if (!p.fin && p.spin <= 0) p.ot = clamp(p.ot + d, -215, 215); }

  fire(p) {
    if (this.t < 0 || p.fin !== null || p.spin > 0 || p.cd > 0) return;
    const k = p.item;
    if (k === 'turbo') { p.turbo = 1.8; this.on('turbo', p); }
    else if (k === 'escudo') { p.shield = 9; this.on('escudo', p); }
    else {
      if (!k) { if (p.ammo < 1) return this.on('vazio', p); p.ammo--; }
      const kind = k || 'laser';
      const s = { id: p.id + this.nShot++, own: p.id, k: kind, o: p.o, t: this.t,
        y: p.y + (kind === 'mina' ? -55 : 45), v: kind === 'mina' ? 0 : kind === 'missil' ? 1000 : p.v + 1000 };
      if (kind === 'missil') s.to = this.target(p)?.id;
      this.addShot(s); this.send({ t: 'shot', s });
    }
    p.item = null; p.cd = 0.28;
  }
  addShot(s) { this.shots.push({ ...s, born: this.t }); this.on('tiro', s); }

  hurt(p, k) {
    if (p.shield > 0) { p.shield = 0; p.imm = 0.8; this.on('bloqueio', p); return; }
    p.turbo = 0; p.shake = 1;
    if (k === 'laser') { p.v *= 0.55; p.stun = 0.35; p.imm = 1.7; }
    else if (k === 'caixote') { p.v *= 0.55; p.imm = 0.5; }
    else if (k === 'rocha') { p.v *= 0.25; p.stun = 0.3; p.imm = 1; }
    else { p.v *= 0.2; p.spin = k === 'transito' ? 0.7 : 1.1; p.imm = 2.6; p.ot = p.o; }
    this.on('dano', p, k);
  }
  smash(e, sid) {
    if (this.isGone(e)) return;
    this.gone.set(e.id, Infinity);
    this.on('partiu', e);
    if (sid) this.shots = this.shots.filter(s => s.id !== sid);
  }

  recv(m) {
    const r = this.players.find(p => p.id === m.f && !p.local); if (!r) return;
    if (m.t === 's') {
      if (m.n <= r.lastSeq) return;
      r.lastSeq = m.n; r.net = m;
      if (m.w > 0 && r.warp <= 0) this.on('portal', r);
      Object.assign(r, { spin: m.sp, shield: m.sh, turbo: m.tu, imm: m.im, warp: m.w });
    } else if (m.t === 'shot') {
      const s = m.s, late = clamp(this.t - s.t, 0, 0.5);
      if (s.k !== 'missil') s.y += s.v * late;
      this.addShot(s);
    } else if (m.t === 'hit') {
      this.shots = this.shots.filter(s => s.id !== m.id);
      this.on(m.b ? 'bloqueio' : 'dano', r, m.k);
    } else if (m.t === 'gone') {
      const e = this.track.ents.find(e => e.id === m.e); if (e) this.smash(e, m.id);
    } else if (m.t === 'fin') { r.fin = m.at; this.on('meta', r); }
  }
  state(p) {
    const f = x => Math.round(Math.max(0, x) * 100) / 100;
    return { t: 's', n: this.seq++, at: this.t, y: Math.round(p.y * 10) / 10, o: Math.round(p.o * 10) / 10, v: Math.round(p.v),
      sp: f(p.spin), sh: f(p.shield), tu: f(p.turbo), im: f(p.imm), w: f(p.warp) };
  }

  step(dt) {
    this.t += dt;
    for (const p of this.players) p.local ? this.drive(p, dt) : this.follow(p, dt);
    this.moveShots(dt);
  }

  follow(p, dt) {
    const m = p.net; if (!m) return;
    const ahead = clamp(this.t - m.at, 0, 0.4), ty = m.y + m.v * ahead, d = ty - p.y;
    if (Math.abs(d) > 500) p.y = ty; else p.y += m.v * dt + d * Math.min(1, dt * 9);
    const po = p.o; p.o += (m.o - p.o) * Math.min(1, dt * 14);
    p.vo = (p.o - po) / dt; p.v = m.v;
    for (const k of ['spin', 'shield', 'turbo', 'imm', 'warp']) p[k] = Math.max(0, p[k] - dt);
  }

  drive(p, dt) {
    for (const k of ['spin', 'stun', 'imm', 'turbo', 'shield', 'cd', 'warp']) p[k] = Math.max(0, p[k] - dt);
    p.shake = Math.max(0, p.shake - dt * 3);
    p.ammo = Math.min(AMMO, p.ammo + dt / 0.9);
    if (this.t < 0) { p.o = p.ot = clamp(p.ot, -100, 100); return; }
    const T = this.track, rivals = this.rivals(p), racing = p.fin === null;
    if (p.bot && racing) this.think(p, dt);

    // Quem vai atrás anda um bocadinho mais, para a corrida ser renhida.
    const gap = rivals.length ? Math.max(...rivals.map(q => q.y)) - p.y : 0;
    let max = MAX_V * (1 + clamp(gap / 6000, 0, 0.14)) * (p.bot || 1);
    const grass = Math.abs(p.o) > T.hw(p.y) + 4;
    if (p.turbo > 0) max = 840; else if (grass) max = 270;
    if (p.spin > 0) max = 130; else if (p.stun > 0) max *= 0.6;
    if (!racing) max = 0;
    p.v += (max - p.v) * Math.min(1, dt * (p.turbo > 0 ? 6 : !racing ? 1.4 : grass ? 4 : 1.7));

    // Nas curvas o carro foge para fora.
    const slide = clamp(-T.bend(p.y) * p.v * p.v * 0.75, -70, 70) * dt;
    p.ot = clamp(p.ot + slide, -215, 215);
    const po = p.o, lim = 620 * dt;
    p.o += clamp((p.ot - p.o) * Math.min(1, dt * 15), -lim, lim);
    p.vo = (p.o - po) / dt;
    p.y += p.v * dt;

    if (racing && p.y >= LEN) {
      p.fin = this.t - (p.y - LEN) / Math.max(1, p.v);
      this.send({ t: 'fin', at: p.fin }); this.on('meta', p); return;
    }
    if (!racing) return;

    const q = rivals.find(q => q.fin === null && Math.abs(q.y - p.y) < 62 && Math.abs(q.o - p.o) < 34);
    if (q) {
      const s = p.o === q.o ? (p.id < q.id ? -1 : 1) : Math.sign(p.o - q.o);
      p.ot = clamp(p.o + s * 26, -215, 215);
      if (!p.bump) this.on('toque', p); p.bump = 1;
    } else p.bump = 0;

    for (const e of T.ents) {
      const dy = entY(e, this.t) - p.y;
      if (Math.abs(dy) > 60 || this.isGone(e)) continue;
      const dx = Math.abs(e.o - p.o);
      if (e.k === 'premio') {
        if (Math.abs(dy) < 42 && dx < 36 && !p.item) {
          this.gone.set(e.id, this.t + 1.5);
          // Quem vai atrás recebe coisas melhores para apanhar o outro.
          const bag = gap > 150 ? ['missil', 'missil', 'turbo', 'turbo', 'escudo'] : ['mina', 'mina', 'escudo', 'missil', 'turbo'];
          p.item = bag[Math.floor(Math.random() * bag.length)];
          this.on('premio', p);
        }
      } else if (e.k === 'seta') {
        if (Math.abs(dy) < 40 && dx < 36 && p.turbo < 0.5) { p.turbo = 0.9; this.on('turbo', p); }
      } else if (e.k === 'portal') {
        if (Math.abs(dy) < 34 && dx < 42 && p.warp <= 0) {
          this.on('portal', p); p.y += WARP; p.warp = 0.7; p.imm = Math.max(p.imm, 1); this.on('portal', p); return;
        }
      } else if (e.k !== 'saida' && p.imm <= 0 && p.spin <= 0) {
        const car = e.k === 'transito';
        if (Math.abs(dy) < (car ? 58 : 42) && dx < 33) {
          this.hurt(p, e.k);
          if (e.k !== 'rocha') { this.smash(e); this.send({ t: 'gone', e: e.id }); }
        }
      }
    }
  }

  moveShots(dt) {
    const keep = [];
    for (const s of this.shots) {
      const age = this.t - s.born, aim = s.to && this.players.find(p => p.id === s.to && p.fin === null);
      if (aim) {
        const d = aim.y - s.y; s.dir = Math.sign(d) || 1;
        s.y += s.dir * Math.min(Math.abs(d), s.v * dt);
        s.o += clamp(aim.o - s.o, -260 * dt, 260 * dt);
      } else s.y += s.v * dt;
      if (age > (s.k === 'laser' ? 0.85 : s.k === 'missil' ? 5 : 40)) continue;
      let dead = false;
      const foe = this.players.find(p => p.id !== s.own && p.local && p.fin === null && p.imm <= 0 && p.warp <= 0 &&
        Math.abs(p.y - s.y) < 44 && Math.abs(p.o - s.o) < 30);
      if (foe) {
        const b = foe.shield > 0;
        this.hurt(foe, s.k); this.send({ t: 'hit', id: s.id, k: s.k, b }); dead = true;
      }
      const own = this.players.find(p => p.id === s.own);
      if (!dead && s.k === 'laser' && own?.local) for (const e of this.track.ents) {
        if (!['caixote', 'transito', 'rocha'].includes(e.k) || this.isGone(e)) continue;
        if (Math.abs(entY(e, this.t) - s.y) < 36 && Math.abs(e.o - s.o) < 30) {
          dead = true;
          if (e.k !== 'rocha') { this.smash(e); this.send({ t: 'gone', e: e.id, id: s.id }); }
          break;
        }
      }
      if (!dead) keep.push(s);
    }
    this.shots = keep;
  }

  think(p, dt) {
    if ((p.think -= dt) < 0) {
      p.think = 0.16;
      let best = p.aim ?? 0, cost = Infinity;
      for (const o of [-92, -46, 0, 46, 92]) {
        let c = Math.abs(o - p.o) * 0.012 + Math.abs(o) * 0.003;
        for (const e of this.track.ents) {
          const d = entY(e, this.t) - p.y;
          if (d < -20 || d > 420 || this.isGone(e)) continue;
          const near = Math.abs(e.o - o) < 42; if (!near) continue;
          if (['rocha', 'transito', 'caixote'].includes(e.k)) c += 6 * (1 - d / 520);
          else if (e.k === 'seta' || e.k === 'portal') c -= 2;
          else if (e.k === 'premio' && !p.item) c -= 1.5;
        }
        for (const s of this.shots) if (s.k === 'mina' && s.own !== p.id && s.y > p.y && s.y - p.y < 380 && Math.abs(s.o - o) < 42) c += 5;
        if (c < cost) { cost = c; best = o; }
      }
      p.aim = best;
      const q = this.target(p), d = q ? q.y - p.y : 0;
      if (Math.random() < 0.07 && (p.item === 'turbo' || p.item === 'escudo' || (p.item === 'mina' && d < 0) || (p.item === 'missil' && Math.abs(d) < 2500))) this.fire(p);
      else if (!p.item && Math.random() < 0.12 && d > 40 && d < 650 && Math.abs(q.o - p.o) < 40) this.fire(p);
    }
    if (p.spin <= 0) p.ot += clamp(p.aim - p.ot, -260 * dt, 260 * dt);
  }

  get done() {
    const f = this.players.filter(p => p.fin !== null).map(p => p.fin);
    return f.length > 0 && (f.length === this.players.length || this.t > Math.min(...f) + 10);
  }
  ranking() {
    const s = p => p.fin ?? 1e6 - p.y;
    return [...this.players].sort((a, b) => s(a) - s(b));
  }
}
