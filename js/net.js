// Ligação direta entre telemóveis (WebRTC), em estrela: quem cria a sala é o 'a' e retransmite o que os outros mandam.
// O servidor público do PeerJS só serve para se encontrarem.
import { log, watch } from './diag.js?v=7';
import { relayHost, relayJoin } from './relay.js?v=7';

const PREFIX = 'nv-wormhole5-', ABC = 'BCDFGHJKLMNPRSTVXZ';
const GAME = ['s', 'shot', 'hit', 'gone', 'fin'];
export const IDS = ['a', 'b', 'c', 'd'];
const opts = () => window.__peerOptions || {};
export const newCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
export const cleanCode = s => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export class Net {
  /** on: {code(c), planB(), open(id), msg(m, id), close(id), error(k)}. Para quem entra, id é sempre 'a'. */
  constructor(on) {
    this.on = on; this.offset = 0; this.rtt = Infinity; this.dead = false;
    this.links = new Map(); // id -> {c, seen}
    this.wake = () => { if (!document.hidden && this.peer?.disconnected && !this.peer.destroyed) this.peer.reconnect(); };
    document.addEventListener('visibilitychange', this.wake);
    this.bye = () => this.close(); addEventListener('pagehide', this.bye);
    this.beat = setInterval(() => this.send({ t: 'vivo' }), 1000);
  }
  now() { return Date.now() + this.offset; } // relógio de quem criou a sala
  quiet(id) { const l = this.links.get(id); return l ? Date.now() - l.seen : Infinity; }

  host(code = newCode(), again = 0) {
    this.isHost = true;
    let opened = again > 0;
    const accept = c => {
      let id = IDS.slice(1).find(i => !this.links.has(i));
      if (!id) { // cheia: só há lugar se alguém tiver caído sem avisar
        id = IDS.slice(1).find(i => this.quiet(i) > 6000);
        if (id) this.drop(id);
      }
      if (!id || this.dead) { c.send({ t: 'cheia' }); setTimeout(() => c.close(), 500); return; }
      this.use(c, id);
    };
    // Se o serviço principal falhar, a sala abre na mesma pelo plano B.
    const viaB = () => { if (down && !opened && !this.dead && this.relay.ready) { opened = true; log('sala só no plano B'); this.on.code(code); } };
    let down = false;
    this.relay?.close(); this.relay = relayHost(code, accept, () => viaB());
    log('criar sala');
    const p = this.peer = new Peer(PREFIX + code, opts());
    p.on('open', () => { log('sala aberta'); if (!opened || again) this.on.code(code); opened = true; });
    p.on('connection', c => { log('alguém a tentar entrar'); watch(c.peerConnection, 'convidado'); c.on('open', () => accept(c)); });
    p.on('disconnected', () => { log('serviço desligou'); setTimeout(() => { if (!this.dead && !p.destroyed && p.disconnected) p.reconnect(); }, 1000); });
    p.on('error', e => {
      log('erro ao criar:', e.type);
      if (this.dead) return;
      if (e.type === 'unavailable-id' && !this.links.size) {
        p.destroy();
        // Se já era nossa, o servidor ainda não reparou que caímos: insistir no mesmo código.
        if (opened && again < 8) setTimeout(() => this.dead || this.host(code, again + 1), 2000);
        else this.host();
      } else if (!opened && !down) { down = true; viaB(); setTimeout(() => { if (!opened && !this.dead) this.on.error('rede'); }, 9000); }
    });
  }

  join(code) {
    this.isHost = false;
    let tries = 0, last = null, late = null;
    const p = this.peer = new Peer(opts()), on = () => this.links.size > 0;
    const enter = c => { if (this.dead || on()) c.close(); else { log(c.relay ? 'entrei pelo plano B' : 'entrei diretamente'); this.use(c, 'a'); } };
    const planB = () => { if (this.dead || on() || this.relay) return; log('a tentar o plano B'); this.on.planB?.(); this.relay = relayJoin(code, enter); };
    const giveUp = () => {
      if (this.dead || on()) return;
      log('desisti: ICE', last?.iceConnectionState || 'nem começou', '| sinal', last?.signalingState || '-', '| resposta', last?.remoteDescription ? 'sim' : 'não', '| plano B', this.relay?.ready ? 'ligado, sem resposta da sala' : 'sem ligação');
      this.on.error(last?.remoteDescription ? 'tempo' : tries || this.relay?.ready ? 'sala' : 'rede');
    };
    const go = () => {
      if (this.dead || on()) return;
      const c = p.connect(PREFIX + code, { serialization: 'json', reliable: false });
      last = c?.peerConnection; watch(last, 'sala');
      c?.on('open', () => enter(c));
    };
    log('entrar numa sala');
    p.on('open', () => { log('serviço ligado, à procura da sala'); go(); });
    p.on('error', e => {
      log('erro ao entrar:', e.type);
      if (this.dead || on()) return;
      planB();
      if (e.type === 'peer-unavailable') { if (++tries < 2) setTimeout(go, 1200); else late ||= setTimeout(giveUp, 1500); }
    });
    // A ligação direta costuma abrir em menos de um segundo.
    setTimeout(planB, 4000);
    this.timer = setTimeout(giveUp, 22000);
  }

  async use(c, id) {
    clearTimeout(this.timer);
    const l = { c, seen: Date.now() }; this.links.set(id, l); log('ligado a', id);
    c.on('data', m => {
      if (this.links.get(id) !== l || !m) return;
      l.seen = Date.now();
      if (m.t === 'ping') this.send({ t: 'pong', c: m.c, h: Date.now() }, id);
      else if (m.t === 'pong') {
        const rtt = Date.now() - m.c;
        if (rtt < this.rtt) { this.rtt = rtt; this.offset = m.h + rtt / 2 - Date.now(); }
      } else if (m.t !== 'vivo') {
        if (this.isHost && GAME.includes(m.t)) { m.f = id; for (const k of this.links.keys()) if (k !== id) this.send(m, k); }
        this.on.msg(m, id);
      }
    });
    c.on('close', () => this.drop(id, l));
    if (!this.isHost) for (let i = 0; i < 6; i++) { this.send({ t: 'ping', c: Date.now() }); await new Promise(r => setTimeout(r, 70)); }
    if (!this.dead && this.links.get(id) === l) this.on.open(id);
  }
  drop(id, l = this.links.get(id)) {
    if (this.dead || !l || this.links.get(id) !== l) return;
    this.links.delete(id); log('perdi', id, 'calado há', Date.now() - l.seen, 'ms'); l.c.close(); this.on.close(id);
  }
  /** Quem cria a sala manda a todos, ou só a `to`. */
  send(m, to) {
    if (this.isHost && GAME.includes(m.t) && !m.f) m = { ...m, f: 'a' };
    for (const [id, l] of this.links) if ((!to || to === id) && l.c.open) l.c.send(m);
  }
  close() {
    this.dead = true; clearTimeout(this.timer); clearInterval(this.beat);
    document.removeEventListener('visibilitychange', this.wake); removeEventListener('pagehide', this.bye);
    for (const l of this.links.values()) l.c.close();
    this.relay?.close();
    setTimeout(() => this.peer?.destroy(), 150);
  }
}
