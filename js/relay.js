// Plano B: quando a rede não deixa ligar os telemóveis diretamente, o jogo passa por servidores MQTT públicos.
// O canal é público: por aqui só podem passar dados do jogo (posições, tiros, cores).
import { log } from './diag.js?v=6';

const brokers = () => window.__brokers || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const rid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
const short = u => u.replace(/^wss?:\/\//, '').split(/[:/]/)[0];

let lib;
const load = () => lib ||= new Promise((ok, no) => {
  if (window.Paho?.Client) return ok();
  const s = document.createElement('script'); s.src = 'vendor/paho-mqtt.min.js'; s.onload = ok;
  s.onerror = () => { lib = null; no(Error('biblioteca')); }; document.head.append(s);
});

/** Um servidor: insiste em ligar até ser fechado. */
class Line {
  constructor(url, topics, on) {
    Object.assign(this, { url, topics, on, dead: false });
    load().then(() => this.open(), e => log('plano B:', e.message));
  }
  open() {
    if (this.dead) return;
    const c = this.c = new window.Paho.Client(this.url, 'nvw' + rid());
    const again = why => {
      if (this.dead || this.c !== c) return;
      this.up = false; this.c = null; if (this.why !== why) log('plano B', short(this.url), why); this.why = why;
      setTimeout(() => this.open(), 2500);
    };
    c.onConnectionLost = r => again('caiu ' + r.errorCode);
    c.onMessageArrived = m => { let d; try { d = JSON.parse(m.payloadString); } catch { return; } if (!this.dead && d) this.on.msg(d, this); };
    try {
      c.connect({
        timeout: 8, keepAliveInterval: 20, cleanSession: true, onFailure: e => again('falhou ' + e.errorCode),
        onSuccess: () => {
          let n = this.topics.length;
          for (const t of this.topics) c.subscribe(t, { qos: 0, onFailure: () => again('recusou'), onSuccess: () => { if (--n || this.dead) return; this.up = true; this.why = ''; log('plano B', short(this.url), 'pronto'); this.on.up?.(this); } });
        },
      });
    } catch (e) { again('erro ' + e.message); }
  }
  pub(topic, d) { if (this.up) try { this.c.send(topic, JSON.stringify(d), 0, false); } catch { /* a religar */ } }
  close() { this.dead = true; const c = this.c; if (c) setTimeout(() => { try { c.disconnect(); } catch { /* já caiu */ } }, 100); }
}

/** Imita uma ligação do PeerJS. Junta as mensagens para não abusar do servidor e só guarda a posição mais recente. */
class RelayConn {
  constructor(put, pace) {
    Object.assign(this, { put, open: true, relay: true, q: [], h: {} });
    const tick = () => { if (!this.open) return; this.flush(); this.timer = setTimeout(tick, pace()); }; tick();
  }
  on(k, f) { this.h[k] = f; }
  send(m) {
    if (!this.open) return;
    if (m.t === 's') this.q = this.q.filter(x => x.t !== 's' || x.f !== m.f);
    this.q.push(m); if (m.t === 'ping' || m.t === 'pong') this.flush();
  }
  flush() { if (this.q.length) { this.put(this.q); this.q = []; } }
  got(list) {
    for (const m of Array.isArray(list) ? list : []) { if (m?.t === '_fim') return this.end(); if (m) this.h.data?.(m); }
  }
  end() { if (!this.open) return; this.open = false; clearTimeout(this.timer); this.h.close?.(); }
  close() { if (!this.open) return; this.flush(); this.put([{ t: '_fim' }]); this.end(); }
}
const base = code => 'nv-wormhole6/' + code;

/** Quem cria a sala fica à escuta em todos os servidores. accept(conn) por cada convidado. */
export function relayHost(code, accept, up) {
  const conns = new Map(), gone = new Set(), pace = () => [...conns.values()].filter(c => c.open).length > 1 ? 100 : 66;
  const lines = brokers().map(u => new Line(u, [base(code) + '/h'], {
    up,
    msg({ g, m }, line) {
      if (typeof g !== 'string' || !/^\w{6,20}$/.test(g)) return;
      const to = base(code) + '/' + g;
      if (m === 'oi') return line.pub(to, { m: 'ola' });
      let c = conns.get(g);
      if (!c) {
        if (gone.has(g) || !Array.isArray(m)) return;
        c = new RelayConn(list => line.pub(to, { m: list }), pace); conns.set(g, c);
        log('convidado pelo plano B');
        const end = c.end; c.end = () => { conns.delete(g); gone.add(g); end.call(c); };
        accept(c);
      }
      c.got(m);
    },
  }));
  return { get ready() { return lines.some(l => l.up); }, close() { for (const c of [...conns.values()]) c.close(); lines.forEach(l => l.close()); } };
}

/** Quem entra chama por todos os servidores e fica com o primeiro que responder. */
export function relayJoin(code, opened) {
  const g = rid(), h = base(code) + '/h'; let conn, dead = false;
  const lines = brokers().map(u => new Line(u, [base(code) + '/' + g], {
    msg({ m }, line) {
      if (m === 'ola' && !conn && !dead) {
        log('plano B respondeu:', short(u)); lines.forEach(l => l !== line && l.close());
        conn = new RelayConn(list => line.pub(h, { g, m: list }), () => 66); opened(conn);
      } else if (conn && m !== 'ola') conn.got(m);
    },
  }));
  const call = setInterval(() => { if (conn || dead) clearInterval(call); else lines.forEach(l => l.pub(h, { g, m: 'oi' })); }, 500);
  return { get ready() { return lines.some(l => l.up); }, close() { dead = true; clearInterval(call); conn?.close(); lines.forEach(l => l.close()); } };
}

/** Teste: uma mensagem de ida e volta. Devolve os ms do mais rápido. */
export function relayTest() {
  const top = base('teste') + '/' + rid(); let lines = [];
  return new Promise((ok, no) => {
    lines = brokers().map(u => new Line(u, [top], { up: l => l.pub(top, { t: Date.now() }), msg: d => { log('plano B', short(u), Date.now() - d.t, 'ms'); ok(Date.now() - d.t); } }));
    setTimeout(() => no(Error('sem resposta')), 9000);
  }).finally(() => setTimeout(() => lines.forEach(l => l.close()), 300));
}
