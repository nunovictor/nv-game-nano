// Simulação da corrida. Não toca no ecrã nem na rede: recebe comandos, emite eventos.
// Tudo é guardado como (y = distância percorrida desde a partida, o = desvio do centro da estrada).
// Em rede, cada telemóvel manda no seu próprio carro e decide se foi atingido.

import { HW, LAPS, WARP, makeTrack } from './track.js?v=5';

export const ITEMS = ['missil', 'mina', 'turbo', 'escudo'];
export const LAST_CALL = 15;  // segundos para acabar depois do primeiro
const MAX_V = 620, AMMO = 3, EDGE = HW + 70;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class World {
  /** players: [{id, local, bot, color}] */
  constructor(seed, players, { send = () => {}, on = () => {} } = {}) {
    this.track = makeTrack(seed);
    this.send = send; this.on = on;
    this.t = -3.5; this.gone = new Map(); this.shots = []; this.nShot = 0; this.seq = 0;
    const grid = i => players.length > 2 ? (i - (players.length - 1) / 2) * 54 : i ? 50 : -50;
    this.players = players.map((p, i) => ({
      ...p, y: -80, o: grid(i), ot: grid(i), v: 0, vo: 0, spin: 0, stun: 0, imm: 0, turbo: 0,
      shield: 0, item: null, ammo: AMMO, cd: 0, fin: null, warp: 0, shake: 0, think: 0, sv: 0, lap: 1, net: null, lastSeq: -1,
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
  steer(p, d) { if (!p.fin && p.spin <= 0) p.ot = clamp(p.ot + d, -EDGE, EDGE); }

  fire(p) {
    if (this.t < 0 || p.fin !== null || p.spin > 0 || p.cd > 0) return;
    const k = p.item;
    if (k === 'turbo') { p.turbo = 1.8; this.on('turbo', p); }
    else if (k === 'escudo') { p.shield = 9; this.on('escudo', p); }
    else {
      if (!k) { if (p.ammo < 1) return this.on('vazio', p); p.ammo--; }
      const kind = k || 'laser';
      const s = { id: p.id + this.nShot++, own: p.id, k: kind, o: p.o, t: this.t,
        y: p.y + (kind === 'mina' ? -55 : 45), v: kind === 'mina' ? 0 : kind === 'missil' ? 1250 : p.v + 1000 };
      if (kind === 'missil') s.to = this.target(p)?.id;
      this.addShot(s); this.send({ t: 'shot', s });
    }
    p.item = null; p.cd = 0.28;
  }
  addShot(s) { this.shots.push({ ...s, born: this.t }); this.on('tiro', s); }

  hurt(p, k) {
    if (p.shield > 0) { p.shield = 0; p.imm = 0.8; this.on('bloqueio', p); return; }
    p.turbo = 0; p.shake = 1;
    if (k === 'laser') { p.v *= 0.72; p.stun = 0.2; p.imm = 2.5; }
    else if (k === 'caixote') { p.v *= 0.7; p.imm = 0.5; }
    else { p.v *= 0.35; p.spin = 0.8; p.imm = 3; p.ot = p.o; }
    this.on('dano', p, k);
  }
  smash(e, sid) {
    if (this.isGone(e)) return;
    this.gone.set(e.id, this.t + 14); // volta a aparecer para a volta seguinte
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
    return { t: 's', n: this.seq++, at: this.t, y: Math.round(p.y * 10) / 10, o: Math.round(p.o * 10) / 10, v: Math.round(p.sv),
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
    p.ammo = Math.min(AMMO, p.ammo + dt / 2);
    if (this.t < 0) { p.o = p.ot = clamp(p.ot, -90, 90); return; }
    const T = this.track, rivals = this.rivals(p), racing = p.fin === null;
    if (p.bot && racing) this.think(p, dt);

    // Quem vai atrás anda um bocadinho mais, para a corrida ser renhida.
    const K = T.bend(p.y), gap = rivals.length ? Math.max(...rivals.map(q => q.y)) - p.y : 0;
    let max = MAX_V * (1 + clamp(gap / 6000, 0, 0.14)) * (p.bot || 1);
    const grass = Math.abs(p.o) > HW + 8;
    // Nas curvas apertadas o carro abranda sozinho; com turbo não, e foge mais.
    if (p.turbo > 0) max = 930; else max *= 1 - Math.min(0.28, Math.abs(K) * 85);
    if (grass) max = Math.min(max, 340);
    if (p.spin > 0) max = 180; else if (p.stun > 0) max *= 0.75;
    if (!racing) max = 0;
    p.v += (max - p.v) * Math.min(1, dt * (p.turbo > 0 ? 5 : !racing ? 1.4 : grass ? 3 : 2));

    // Nas curvas o carro foge para fora, tanto mais quanto mais depressa for.
    const slide = clamp(-K * p.v * p.v * 0.17, -230, 230) * dt;
    p.ot = clamp(p.ot + slide, -EDGE, EDGE);
    const po = p.o, lim = 620 * dt;
    p.o += clamp((p.ot - p.o) * Math.min(1, dt * 15), -lim, lim);
    p.vo = (p.o - po) / dt;
    // Por dentro da curva o caminho é mais curto: compensa escolher a trajetória.
    p.sv = p.v / (1 - K * clamp(p.o, -HW, HW) * 0.6);
    p.y += p.sv * dt;
    const lap = clamp(Math.floor(p.y / T.lap) + 1, 1, LAPS);
    if (lap > p.lap) { p.lap = lap; this.on('volta', p); }

    if (racing && p.y >= T.len) {
      p.fin = this.t - (p.y - T.len) / Math.max(1, p.v);
      this.send({ t: 'fin', at: p.fin }); this.on('meta', p); return;
    }
    if (!racing) return;

    const q = rivals.find(q => q.fin === null && Math.abs(T.rel(q.y, p.y)) < 66 && Math.abs(q.o - p.o) < 38);
    if (q) {
      const s = p.o === q.o ? (p.id < q.id ? -1 : 1) : Math.sign(p.o - q.o);
      p.ot = clamp(p.o + s * 26, -EDGE, EDGE);
      if (this.t > (p.bump || 0)) this.on('toque', p);
      p.bump = this.t + 0.4;
    }

    for (const e of T.ents) {
      const dy = T.rel(e.y, p.y);
      if (Math.abs(dy) > 60 || this.isGone(e)) continue;
      const dx = Math.abs(e.o - p.o);
      if (e.k === 'premio') {
        if (Math.abs(dy) < 42 && dx < 36 && !p.item) {
          this.gone.set(e.id, this.t + 3);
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
      } else if (e.k === 'caixote' && p.imm <= 0 && p.spin <= 0) {
        if (Math.abs(dy) < 44 && dx < 36) { this.hurt(p, e.k); this.smash(e); this.send({ t: 'gone', e: e.id }); }
      }
    }
  }

  moveShots(dt) {
    const keep = [], T = this.track;
    for (const s of this.shots) {
      const age = this.t - s.born, aim = s.to && this.players.find(p => p.id === s.to && p.fin === null);
      if (aim) {
        const d = aim.y - s.y; s.dir = Math.sign(d) || 1;
        s.y += s.dir * Math.min(Math.abs(d), s.v * dt);
        s.o += clamp(aim.o - s.o, -260 * dt, 260 * dt);
      } else s.y += s.v * dt;
      if (age > (s.k === 'laser' ? 0.55 : s.k === 'missil' ? 5 : 40)) continue;
      let dead = false;
      const foe = this.players.find(p => p.id !== s.own && p.local && p.fin === null && p.imm <= 0 && p.warp <= 0 &&
        Math.abs(T.rel(p.y, s.y)) < 46 && Math.abs(p.o - s.o) < 34);
      if (foe) {
        const b = foe.shield > 0;
        this.hurt(foe, s.k); this.send({ t: 'hit', id: s.id, k: s.k, b }); dead = true;
      }
      const own = this.players.find(p => p.id === s.own);
      if (!dead && s.k === 'laser' && own?.local) for (const e of T.ents) {
        if (e.k !== 'caixote' || this.isGone(e)) continue;
        if (Math.abs(T.rel(e.y, s.y)) < 36 && Math.abs(e.o - s.o) < 34) {
          dead = true; this.smash(e); this.send({ t: 'gone', e: e.id, id: s.id });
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
      // Procura o lado de dentro da próxima curva e desvia-se do que está à frente.
      const T = this.track, line = clamp((T.bend(p.y + 60) + T.bend(p.y + 260)) * 14000, -62, 62);
      let best = p.aim ?? 0, cost = Infinity;
      for (const o of [-72, -36, 0, 36, 72]) {
        let c = Math.abs(o - p.o) * 0.008 + Math.abs(o - line) * 0.03;
        for (const e of T.ents) {
          const d = T.rel(e.y, p.y);
          if (d < -20 || d > 460 || this.isGone(e) || Math.abs(e.o - o) > 46) continue;
          if (e.k === 'caixote') c += 6 * (1 - d / 560);
          else if (e.k === 'seta' || e.k === 'portal') c -= 2.5;
          else if (e.k === 'premio' && !p.item) c -= 2;
        }
        for (const s of this.shots) { const d = T.rel(s.y, p.y); if (s.k === 'mina' && s.own !== p.id && d > 0 && d < 420 && Math.abs(s.o - o) < 46) c += 5; }
        for (const q of this.rivals(p)) { const d = T.rel(q.y, p.y); if (d > -80 && d < 170 && Math.abs(q.o - o) < 44) c += 2.2; }
        if (c < cost) { cost = c; best = o; }
      }
      p.aim = best;
      const q = this.target(p), d = q ? q.y - p.y : 0;
      if (Math.random() < 0.07 && (p.item === 'turbo' || p.item === 'escudo' || (p.item === 'mina' && d < 0) || (p.item === 'missil' && Math.abs(d) < 2500))) this.fire(p);
      else if (!p.item && Math.random() < 0.05 && d > 40 && d < 600 && Math.abs(q.o - p.o) < 40) this.fire(p);
    }
    if (p.spin <= 0) p.ot += clamp(p.aim - p.ot, -330 * dt, 330 * dt);
  }

  get done() {
    const f = this.players.filter(p => p.fin !== null).map(p => p.fin);
    return f.length > 0 && (f.length === this.players.length || this.t > Math.min(...f) + LAST_CALL);
  }
  ranking() {
    const s = p => p.fin ?? 1e6 - p.y;
    return [...this.players].sort((a, b) => s(a) - s(b));
  }
}
