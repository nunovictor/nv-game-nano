// Ligação direta entre dois telemóveis (WebRTC). O servidor público do PeerJS só serve para se encontrarem.
const PREFIX = 'nv-wormhole-', ABC = 'BCDFGHJKLMNPRSTVXZ';
const opts = () => window.__peerOptions || {};
export const newCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export class Net {
  /** on: {code, open, msg, close, error} */
  constructor(on) {
    this.on = on; this.offset = 0; this.rtt = Infinity; this.dead = false; this.lastSeen = 0;
    this.wake = () => { if (!document.hidden && this.peer?.disconnected && !this.peer.destroyed) this.peer.reconnect(); };
    document.addEventListener('visibilitychange', this.wake);
  }
  now() { return Date.now() + this.offset; } // relógio de quem criou a sala

  host(code = newCode(), again = 0) {
    this.isHost = true;
    let opened = again > 0;
    const p = this.peer = new Peer(PREFIX + code, opts());
    p.on('open', () => { opened = true; this.on.code(code); });
    p.on('connection', c => {
      if (this.conn?.open && Date.now() - this.lastSeen < 4000) { c.on('open', () => c.close()); return; }
      this.use(c);
    });
    p.on('disconnected', () => setTimeout(() => { if (!this.dead && !p.destroyed && p.disconnected) p.reconnect(); }, 1000));
    p.on('error', e => {
      if (this.dead) return;
      if (e.type === 'unavailable-id' && !this.conn?.open) {
        p.destroy();
        // Se já era nossa, o servidor ainda não reparou que caímos: insistir no mesmo código.
        if (opened && again < 8) setTimeout(() => this.dead || this.host(code, again + 1), 2000);
        else this.host();
      } else if (!this.conn?.open && !opened) this.on.error('rede');
    });
  }

  join(code) {
    this.isHost = false;
    let tries = 0;
    const p = this.peer = new Peer(opts());
    const go = () => { if (!this.dead && !this.conn?.open) this.use(p.connect(PREFIX + code, { serialization: 'json', reliable: false })); };
    p.on('open', go);
    p.on('error', e => {
      if (this.dead || this.conn?.open) return;
      if (e.type === 'peer-unavailable' && ++tries < 3) setTimeout(go, 1800);
      else this.on.error(e.type === 'peer-unavailable' ? 'sala' : 'rede');
    });
    this.timer = setTimeout(() => { if (!this.dead && !this.conn?.open) this.on.error(tries ? 'sala' : 'tempo'); }, 20000);
  }

  use(c) {
    this.conn = c;
    c.on('open', async () => {
      clearTimeout(this.timer); this.lastSeen = Date.now();
      if (!this.isHost) for (let i = 0; i < 6; i++) { this.send({ t: 'ping', c: Date.now() }); await new Promise(r => setTimeout(r, 70)); }
      if (!this.dead && this.conn === c) this.on.open();
    });
    c.on('data', m => {
      if (this.conn !== c || !m) return;
      this.lastSeen = Date.now();
      if (m.t === 'ping') this.send({ t: 'pong', c: m.c, h: Date.now() });
      else if (m.t === 'pong') {
        const rtt = Date.now() - m.c;
        if (rtt < this.rtt) { this.rtt = rtt; this.offset = m.h + rtt / 2 - Date.now(); }
      } else this.on.msg(m);
    });
    c.on('close', () => { if (!this.dead && this.conn === c) { this.conn = null; this.on.close(); } });
  }
  send(m) { if (this.conn?.open) this.conn.send(m); }
  close() {
    this.dead = true; clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    this.conn?.close(); setTimeout(() => this.peer?.destroy(), 150);
  }
}
