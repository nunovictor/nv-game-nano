// Simulação da corrida. Não toca no ecrã nem na rede: recebe comandos, emite eventos.
// Condução livre no plano (x, z), com o ângulo `a`. A posição na pista serve para contar voltas e classificar:
// y = distância percorrida desde a partida, o = desvio do centro da estrada.
// Em rede, cada telemóvel manda no seu próprio carro e decide se foi atingido.
import { LAPS, LOOP_GO, LOOP_R, WARP, makeTrack } from './track.js?v=7';

export const LAST_CALL = 30;  // segundos para acabar depois do primeiro
const MAX_V = 670, TURN = 3.5, AMMO = 3, HELP = 2, LOST = 190, G = 2500, CAR = 46;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const TIMERS = ['spin', 'imm', 'turbo', 'shield', 'cd', 'warp', 'lost', 'slick', 'burn'];
/** Jato de fogo: 1,5 s ligado, 1,5 s desligado, com o relógio da corrida (igual em todos). */
export const jetOn = (e, t) => ((t + e.p) % 3 + 3) % 3 < 1.5;

/** Ponto do loop para u de 0 a 1: [distância, desvio, altura]. */
export function loopAt(u, s, o = -48) {
  const th = u * Math.PI * 2, k = Math.min(1, u * 4);
  return [s + LOOP_GO * u + LOOP_R * Math.sin(th), o * (1 - k) + (-52 + 104 * u) * k, LOOP_R * (1 - Math.cos(th))];
}

export class World {
  /** players: [{id, local, bot, color}] */
  constructor(seed, players, { send = () => {}, on = () => {} } = {}) {
    const T = this.track = makeTrack(seed), n = players.length;
    this.send = send; this.on = on;
    this.t = -3.5; this.gone = new Map(); this.shots = []; this.nShot = 0; this.seq = 0;
    this.players = players.map((p, i) => {
      const y = -80, o = (i - (n - 1) / 2) * 58, [x, z, a] = T.pos(y, o);
      return { ...p, x, z, a, vx: 0, vz: 0, v: 0, slip: 0, y, o, best: y, lap: 1, steer: 0, gas: 0, spin: 0, imm: 0, turbo: 0, shield: 0,
        cd: 0, warp: 0, lost: 0, slick: 0, burn: 0, h: 0, vh: 0, loop: null, th: 0, fall: 0, ground: '', shake: 0, bump: 0, wrong: 0, wheel: 0, item: null, ammo: AMMO, fin: null, think: 0, aim: 0, net: null, lastSeq: -1 };
    });
  }
  rivals(p) { return this.players.filter(q => q !== p); }
  remove(id) { this.players = this.players.filter(p => p.id !== id); }
  isGone(e) { const u = this.gone.get(e.id); return u !== undefined && this.t < u; }
  /** Alvo do míssil: o mais próximo à frente ou, para quem vai em primeiro, o mais próximo atrás. */
  target(p) {
    const r = this.rivals(p).filter(q => q.fin === null), d = q => Math.abs(q.y - p.y), front = r.filter(q => q.y >= p.y);
    return (front.length ? front : r).sort((a, b) => d(a) - d(b))[0];
  }

  /** steer: -1 roda para a esquerda, 1 para a direita. gas: 1 avança, -1 trava e recua. */
  control(p, steer, gas) { p.steer = clamp(steer, -1, 1); p.gas = clamp(gas, -1, 1); }

  fire(p) {
    if (this.t < 0 || p.fin !== null || p.spin > 0 || p.cd > 0 || p.loop || p.fall > 0) return;
    const k = p.item;
    if (k === 'turbo') { p.turbo = 1.6; this.on('turbo', p); }
    else if (k === 'escudo') { p.shield = 9; this.on('escudo', p); }
    else {
      if (!k) { if (p.ammo < 1) return this.on('vazio', p); p.ammo--; }
      const kind = k || 'laser', d = kind === 'mina' ? -62 : 50;
      const s = { id: p.id + this.nShot++, own: p.id, k: kind, t: this.t, a: p.a, x: p.x + Math.cos(p.a) * d, z: p.z + Math.sin(p.a) * d,
        v: kind === 'mina' ? 0 : kind === 'missil' ? 950 : Math.max(0, p.v) + 900 };
      if (kind === 'missil') s.to = this.target(p)?.id;
      this.addShot(s); this.send({ t: 'shot', s });
    }
    p.item = null; p.cd = 0.28;
  }
  addShot(s) { this.shots.push({ ...s, born: this.t }); this.on('tiro', s); }

  hurt(p, k) {
    if (p.shield > 0) { p.shield = 0; p.imm = 0.8; this.on('bloqueio', p); return; }
    p.turbo = 0; p.shake = 1;
    const f = k === 'laser' ? 0.72 : k === 'caixote' || k === 'fogo' ? 0.65 : 0.35;
    p.vx *= f; p.vz *= f;
    if (k === 'laser') p.imm = 2.5; else if (k === 'caixote') p.imm = 0.4; else if (k === 'fogo') { p.imm = 1.6; p.burn = 1.3; } else { p.spin = 0.8; p.imm = 3; }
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
      Object.assign(r, { spin: m.sp, shield: m.sh, turbo: m.tu, imm: m.im, warp: m.w, lap: m.l, h: m.h, th: m.th, fall: m.fl, burn: m.b });
    } else if (m.t === 'shot') {
      const s = m.s, late = clamp(this.t - s.t, 0, 0.5);
      if (s.k !== 'missil') { s.x += Math.cos(s.a) * s.v * late; s.z += Math.sin(s.a) * s.v * late; }
      this.addShot(s);
    } else if (m.t === 'hit') {
      this.shots = this.shots.filter(s => s.id !== m.id);
      this.on(m.b ? 'bloqueio' : 'dano', r, m.k);
    } else if (m.t === 'gone') {
      const e = this.track.ents.find(e => e.id === m.e); if (e) this.smash(e, m.id);
    } else if (m.t === 'fin') { r.fin = m.at; this.on('meta', r); }
  }
  state(p) {
    const f = x => Math.round(Math.max(0, x) * 100) / 100, d = x => Math.round(x * 10) / 10;
    return { t: 's', n: this.seq++, at: this.t, x: d(p.x), z: d(p.z), a: Math.round(p.a * 1000) / 1000, vx: Math.round(p.vx), vz: Math.round(p.vz),
      y: Math.round(p.y), l: p.lap, sp: f(p.spin), sh: f(p.shield), tu: f(p.turbo), im: f(p.imm), w: f(p.warp), h: Math.round(p.h), th: f(p.th), fl: f(p.fall), b: f(p.burn) };
  }

  step(dt) {
    this.t += dt;
    for (const p of this.players) p.local ? this.drive(p, dt) : this.follow(p, dt);
    this.moveShots(dt);
  }

  /** Carro de outro telemóvel: vai para onde deve estar agora, sem saltos. */
  follow(p, dt) {
    const m = p.net; if (!m) return;
    const ahead = clamp(this.t - m.at, 0, 0.35), tx = m.x + m.vx * ahead, tz = m.z + m.vz * ahead, k = Math.min(1, dt * 11);
    if (Math.hypot(tx - p.x, tz - p.z) > 380) { p.x = tx; p.z = tz; p.a = m.a; }
    else { p.x += m.vx * dt; p.z += m.vz * dt; p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; }
    p.a += turnTo(p.a, m.a) * Math.min(1, dt * 14);
    p.vx = m.vx; p.vz = m.vz;
    const at = this.track.near(p.x, p.z, m.y); p.y = at.s; p.o = at.o;
    p.v = p.vx * Math.cos(p.a) + p.vz * Math.sin(p.a); p.slip = -p.vx * Math.sin(p.a) + p.vz * Math.cos(p.a);
    for (const k of TIMERS) p[k] = Math.max(0, p[k] - dt);
  }

  drive(p, dt) {
    for (const k of TIMERS) p[k] = Math.max(0, p[k] - dt);
    p.shake = Math.max(0, p.shake - dt * 3);
    p.ammo = Math.min(AMMO, p.ammo + dt / 2);
    if (this.t < 0) return;
    if (p.fall > 0) { p.x += p.vx * dt * 0.4; p.z += p.vz * dt * 0.4; if ((p.fall -= dt) <= 0) this.back(p); return; }
    if (p.loop) return this.looping(p, dt);
    const T = this.track, rivals = this.rivals(p), racing = p.fin === null;
    if (p.bot && racing) this.think(p, dt);
    const air = p.h > 0, free = racing && p.spin <= 0, gas = free ? p.gas : 0;

    // A direção entra aos poucos: um toque curto só corrige, carregar a fundo roda tudo.
    const want = free ? p.steer : 0;
    p.wheel += clamp(want - p.wheel, -dt * (want ? 14 : 40), dt * (want ? 14 : 40));

    // Quem vai atrás anda um bocadinho mais, para a corrida ser renhida.
    const gap = rivals.length ? Math.max(...rivals.map(q => q.y)) - p.y : 0, grass = !air && T.off(p.y, p.o), zone = air ? null : T.zoneAt(p.y, p.o), kind = zone?.k || '';
    if (kind !== p.ground) { p.ground = kind; if (kind && kind !== 'buraco' && racing) this.on('piso', p, kind); }
    if (kind === 'oleo') p.slick = 0.7;
    const ice = kind === 'gelo' || p.slick > 0;
    let max = MAX_V * (1 + clamp(gap / 6000, 0, 0.14)) * (p.bot || 1);
    if (p.turbo > 0) max = 980;
    if (grass) max = Math.min(max, 400);
    if (kind === 'agua') max = Math.min(max, 470);
    if (kind === 'mel') max = Math.min(max, 380);

    // Velocidade para a frente (f) e de lado (l), vistas do carro
    let c = Math.cos(p.a), s = Math.sin(p.a), f = p.vx * c + p.vz * s, l = -p.vx * s + p.vz * c;
    const push = p.turbo > 0 && free ? 1 : gas;
    if (air) { /* no ar segue-se com o balanço */ }
    else if (push > 0) f += (max * push - f) * Math.min(1, dt * (f < 0 ? 5 : p.turbo > 0 ? 4 : f > max ? 3 : ice ? 1.1 : 1.8));
    else if (push < 0) f = f > 0 ? Math.max(0, f - (ice ? 500 : 1300) * dt) : f + (-230 - f) * Math.min(1, dt * 3);
    else f *= Math.exp(-dt * (p.fin !== null ? 1.6 : grass ? 2.5 : 0.9));
    // Rodar: precisa de andamento, e em marcha-atrás roda ao contrário, como num carro.
    p.a += p.wheel * TURN * clamp(f / 170, -1, 1) * (air ? 0.35 : 1) * dt;
    // Ajuda: sem ninguém a rodar, o carro endireita-se devagar com a pista, se já for mais ou menos nesse sentido.
    if (free && !air && !want && f > 120) { const off = turnTo(p.a, T.dir(p.y + 90) - clamp((p.o - T.lane(p.y, p.o)) / 700, -0.3, 0.3)); if (Math.abs(off) < 0.9) p.a += clamp(off * 3, -HELP, HELP) * dt; }
    // Os pneus agarram aos poucos: é isto que faz derrapar.
    if (!air) l *= Math.exp(-dt * (p.slick > 0 ? 0.9 : ice ? 1.5 : grass ? 3 : 6));
    const c2 = Math.cos(p.a), s2 = Math.sin(p.a), vx = f * c - l * s, vz = f * s + l * c;
    p.vx = vx; p.vz = vz; p.v = vx * c2 + vz * s2; p.slip = -vx * s2 + vz * c2;
    p.x += p.vx * dt; p.z += p.vz * dt;

    // Encostos entre carros
    for (const q of rivals) {
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1;
      if (d >= CAR || q.warp > 0 || p.warp > 0 || Math.abs(q.h - p.h) > 30 || q.fall > 0) continue;
      const nx = dx / d, nz = dz / d, hit = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz;
      p.x += nx * (CAR - d) * 0.5; p.z += nz * (CAR - d) * 0.5;
      if (hit > 0) { p.vx += nx * hit * 0.55; p.vz += nz * hit * 0.55; }
      if (this.t > p.bump) this.on('toque', p);
      p.bump = this.t + 0.4;
    }

    const at = T.near(p.x, p.z, p.y); p.y = at.s; p.o = at.o;
    if (!racing) return;
    // Longe demais da pista: volta ao sítio de onde saiu. Também impede atalhos.
    if (Math.abs(p.o) > T.hw(p.y) + LOST) return this.back(p);
    if (air) {
      p.vh -= G * dt; p.h += p.vh * dt;
      if (p.h <= 0) { p.h = p.vh = 0; p.shake = 0.5; this.on('aterra', p); }
    }
    const face = Math.cos(turnTo(T.dir(p.y), p.a));
    p.wrong = face < -0.35 && p.v > 60 ? p.wrong + dt : 0;

    p.best = Math.max(p.best, p.y);
    const lap = clamp(Math.floor(p.best / T.lap) + 1, 1, LAPS);
    if (lap > p.lap) { p.lap = lap; this.on('volta', p); }
    if (p.y >= T.len) {
      p.fin = this.t - (p.y - T.len) / Math.max(100, Math.hypot(p.vx, p.vz));
      this.send({ t: 'fin', at: p.fin }); this.on('meta', p); return;
    }

    if (p.h > 0) return;
    if (T.within(T.gaps, p.y) || T.zoneAt(p.y, p.o)?.k === 'buraco') { p.fall = 0.75; p.turbo = 0; this.on('queda', p); return; }
    if (T.zoneAt(p.y, p.o)?.k === 'fogo' && p.imm <= 0) this.hurt(p, 'fogo');
    if (face > 0.3 && p.v > 60) {
      for (const r of T.ramps) if (T.wrap(p.y - r.s - 60) < 34 && Math.abs(p.o - (r.o || 0)) < r.w) {
        const v = Math.hypot(p.vx, p.vz), k = Math.max(1, 600 / v); p.vx *= k; p.vz *= k; p.h = 1; p.vh = 950; this.on('salto', p); return;
      }
      for (const l of T.loops) if (T.wrap(p.y - l.s) < 40 && !T.off(p.y, p.o)) {
        p.loop = { s: Math.floor(p.y / T.lap) * T.lap + l.s, u: 0, o: p.o, v: clamp(p.v, 480, 900) }; this.on('loop', p); return;
      }
    }

    for (const e of T.ents) {
      if (e.k === 'jato') { // cobre pouco mais de meia pista
        if (p.imm <= 0 && Math.abs(T.rel(p.y, e.y)) < 40 && p.o * e.d > -14 && jetOn(e, this.t)) this.hurt(p, 'fogo');
        continue;
      }
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d > 54 || this.isGone(e)) continue;
      if (e.k === 'premio') {
        if (d < 46 && !p.item) {
          this.gone.set(e.id, this.t + 3);
          // Quem vai atrás recebe coisas melhores para apanhar o outro.
          const bag = gap > 150 ? ['missil', 'missil', 'turbo', 'turbo', 'escudo'] : ['mina', 'mina', 'escudo', 'missil', 'turbo'];
          p.item = bag[Math.floor(Math.random() * bag.length)];
          this.on('premio', p);
        }
      } else if (e.k === 'seta') {
        if (d < 50 && p.turbo < 0.4 && face > 0.3) { p.turbo = 0.8; this.on('turbo', p); }
      } else if (e.k === 'portal') {
        if (d < 48 && p.warp <= 0) {
          this.on('portal', p);
          const v = Math.max(300, Math.hypot(p.vx, p.vz)); p.y += WARP; this.place(p, e.o);
          p.vx = Math.cos(p.a) * v; p.vz = Math.sin(p.a) * v; p.v = v; p.warp = 0.7; p.imm = Math.max(p.imm, 1); this.on('portal', p); return;
        }
      } else if (e.k === 'caixote' && p.imm <= 0 && p.spin <= 0 && d < 46) { this.hurt(p, e.k); this.smash(e); this.send({ t: 'gone', e: e.id }); }
    }
  }
  /** Loop: o carro sobe, fica de pernas para o ar e desce um pouco mais à frente. */
  looping(p, dt) {
    const L = p.loop, T = this.track; L.u = Math.min(1, L.u + dt * L.v / 780);
    const [s, o, h] = loopAt(L.u, L.s, L.o), [x, z, a] = T.pos(s, o);
    p.vx = (x - p.x) / dt; p.vz = (z - p.z) / dt; p.x = x; p.z = z; p.a = a; p.y = s; p.o = o; p.h = h; p.th = L.u * Math.PI * 2; p.v = L.v; p.slip = 0;
    if (L.u >= 1) { p.vx = Math.cos(a) * L.v; p.vz = Math.sin(a) * L.v; p.loop = null; p.h = p.vh = p.th = 0; }
  }
  place(p, o) { [p.x, p.z, p.a] = this.track.pos(p.y, o); p.o = o; }
  back(p) {
    const [s, o] = this.track.safe(p.y); p.y += this.track.rel(s, p.y); this.place(p, o); // sem perder voltas
    p.vx = p.vz = p.v = p.slip = p.h = p.vh = p.th = p.fall = p.slick = 0; p.loop = null; p.turbo = p.wrong = 0; p.imm = 2; p.lost = 1.4; this.on('fora', p);
  }

  moveShots(dt) {
    const keep = [], T = this.track;
    for (const s of this.shots) {
      const age = this.t - s.born, aim = s.to && this.players.find(p => p.id === s.to && p.fin === null);
      if (aim) s.a += clamp(turnTo(s.a, Math.atan2(aim.z - s.z, aim.x - s.x)), -(4 + age * 4) * dt, (4 + age * 4) * dt);
      s.x += Math.cos(s.a) * s.v * dt; s.z += Math.sin(s.a) * s.v * dt;
      if (age > (s.k === 'laser' ? 0.55 : s.k === 'missil' ? 4 : 40)) continue;
      let dead = false;
      const foe = this.players.find(p => p.id !== s.own && p.local && p.fin === null && p.imm <= 0 && p.warp <= 0 && p.h < 30 && p.fall <= 0 && Math.hypot(p.x - s.x, p.z - s.z) < 40);
      if (foe) {
        const b = foe.shield > 0;
        this.hurt(foe, s.k); this.send({ t: 'hit', id: s.id, k: s.k, b }); dead = true;
      }
      const own = this.players.find(p => p.id === s.own);
      if (!dead && s.k === 'laser' && own?.local) for (const e of T.ents) {
        if (e.k === 'caixote' && !this.isGone(e) && Math.hypot(e.x - s.x, e.z - s.z) < 40) {
          dead = true; this.smash(e); this.send({ t: 'gone', e: e.id, id: s.id });
          break;
        }
      }
      if (!dead) keep.push(s);
    }
    this.shots = keep;
  }

  /** Robô: escolhe um corredor da pista e conduz com os mesmos comandos de uma pessoa. */
  think(p, dt) {
    const T = this.track;
    if ((p.think -= dt) < 0) {
      p.think = 0.16;
      const line = clamp((T.bend(p.y + 130) + T.bend(p.y + 380)) * 12000, -62, 62), isle = T.isle(p.y + 330) > 4 || T.isle(p.y + 60) > 4;
      const ramp = T.gaps.some(g => T.wrap(g.ramp + 60 - p.y) < 620);
      let best = p.aim, cost = Infinity;
      for (const o of isle ? [-205, -165, 165, 205] : [-80, -40, 0, 40, 80]) {
        let c = Math.abs(o - p.o) * 0.008 + (isle ? 0 : Math.abs(o - (ramp ? 0 : line)) * (ramp ? 0.2 : 0.03));
        for (const e of T.ents) {
          const d = T.rel(e.y, p.y);
          if (d < -20 || d > 560 || this.isGone(e)) continue;
          if (e.k === 'jato') { if (o * e.d > -20 && jetOn(e, this.t + d / Math.max(200, p.v))) c += 4; continue; }
          if (Math.abs(e.o - o) > 50) continue;
          if (e.k === 'caixote') c += 6 * (1 - d / 660);
          else if (e.k === 'seta' || e.k === 'portal') c -= 2;
          else if (e.k === 'premio' && !p.item) c -= 1.6;
        }
        for (const z of T.zones) if (z.blob && T.wrap(z.s + z.len - p.y) < 620 && Math.abs(z.o - o) < z.w + 26) c += z.k === 'buraco' ? 14 : 3.5;
        for (const q of this.rivals(p)) { const d = T.rel(q.y, p.y); if (d > -80 && d < 190 && Math.abs(q.o - o) < 46) c += 2.2; }
        for (const s of this.shots) if (s.k === 'mina' && s.own !== p.id) { const [x, z] = T.pos(p.y + 220, o); if (Math.hypot(s.x - x, s.z - z) < 90) c += 5; }
        if (c < cost) { cost = c; best = o; }
      }
      p.aim = best;
      const q = this.target(p), d = q ? q.y - p.y : 0;
      const inLine = q && Math.abs(turnTo(p.a, Math.atan2(q.z - p.z, q.x - p.x))) < 0.12;
      if (Math.random() < 0.07 && (p.item === 'turbo' ? Math.abs(T.bend(p.y + 250)) < 1 / 700 : p.item === 'escudo' || (p.item === 'mina' && d < 0) || (p.item === 'missil' && Math.abs(d) < 1500))) this.fire(p);
      else if (!p.item && inLine && d > 40 && d < 600 && Math.random() < 0.1) this.fire(p);
    }
    const [x, z] = T.pos(p.y + 140 + Math.max(0, p.v) * 0.21, p.aim), d = turnTo(p.a, Math.atan2(z - p.z, x - p.x));
    this.control(p, d * 3.2, Math.abs(d) > 1 && p.v > 260 ? -0.4 : Math.abs(d) > 0.6 ? 0.55 : 1);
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
