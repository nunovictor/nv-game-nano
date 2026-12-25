import { World } from './world.js?v=7';
import { SURFACE, WORLDS } from './worlds.js?v=7';
import { LAPS, LAYOUTS } from './track.js?v=7';
import { COLORS, NAMES, FX, padAt, drawView } from './draw.js?v=7';
import { Net, cleanCode } from './net.js?v=7';
import { VERSION, log, report, runTests } from './diag.js?v=7';
import { relayTest } from './relay.js?v=7';
import { sfx, unlock, mute, isMuted, music, stopTune, engine, pause } from './sound.js?v=7';

const fingers = new Map(), keys = new Set();
const $ = id => document.getElementById(id);
const cv = $('c'), g = cv.getContext('2d');
let W = 0, H = 0, world, fx, mode = 'demo', views = [], net = null, ended = false, startAt = 0;
let score = {}, room = [], myId = 'a', lastSend = 0, lastBeep = 4;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privado */ } } };
let myColor = COLORS.includes(store.get('cor')) ? store.get('cor') : COLORS[0];
const others = c => COLORS.filter(x => x !== c);
const nameOf = c => NAMES[COLORS.indexOf(c)];

// ---------- ecrãs ----------
function show(id) {
  for (const s of document.querySelectorAll('.tela')) s.hidden = s.id !== id;
  $('sair').hidden = mode === 'demo' || !!id;
}
function toast(t) { $('aviso').textContent = t; $('aviso').hidden = !t; }

let quality = 1, slow = 0;
function layout() {
  const d = Math.min(2, devicePixelRatio || 1) * quality;
  W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  const cs = getComputedStyle($('margens')), safe = parseFloat(cs.paddingBottom) || 0, top = parseFloat(cs.paddingTop) || 0;
  if (!world) return;
  const [a, b] = world.players;
  if (mode === 'mesmo') {
    const h = H / 2;
    views = [{ p: a, x: 0, y: h, w: W, h, safe, top: 0, split: true }, { p: b, x: 0, y: 0, w: W, h, safe: top, top: 0, split: true, flip: true }];
  } else views = [{ p: mode === 'rede' ? world.players.find(p => p.id === myId) : a, x: 0, y: 0, w: W, h: H, safe, top }];
  document.body.classList.toggle('dividido', mode === 'mesmo');
}
addEventListener('resize', layout);

// ---------- corrida ----------
const near = q => views.some(v => Math.hypot(v.p.x - q.x, v.p.z - q.z) < 1100);
const FLAME = ['#ff8a1f', '#ffd23f', '#f0433a', '#fff'];
function onEvent(k, x, d) {
  const at = c => fx.burst(x.x, x.z, c);
  if (k === 'tiro') { if (near(x)) play(x.k); return; }
  if (k === 'dano') { at(FLAME); if (x.local && !x.bot && mode !== 'demo') navigator.vibrate?.(d === 'laser' ? 40 : 120); }
  if (k === 'partiu') at(['#c78a50', '#8a5a34', '#e7b680']);
  if (k === 'volta') { if (views.some(v => v.p === x)) play('volta'); return; }
  if (k === 'aterra') fx.burst(x.x, x.z, [WORLDS[world.track.theme].dust, '#fff'], 12, 220);
  if (k === 'queda') at([WORLDS[world.track.theme].pit2, '#fff']);
  if (k === 'portal') at(['#24d6c5', '#bafff4', '#fff']);
  if (k === 'fora') { if (views.some(v => v.p === x)) play('perdeu'); return; }
  if (k === 'bloqueio') at(['#7fe3ff', '#fff']);
  if (k === 'premio') at(['#ffd23f', '#fff']);
  if (k === 'meta') { fx.burst(...world.track.xy(60), COLORS, 60, 500); if (x.local && !x.bot) play('ganhou'); return; }
  const mine = views.some(v => v.p === x);
  if (k === 'dano' && d === 'fogo' && mine) play('fogo');
  if (k === 'piso') { if (mine) play(d); return; }
  if ((['salto', 'aterra', 'queda', 'loop', 'premio', 'vazio', 'turbo', 'escudo', 'toque'].includes(k) && !mine) || !near(x)) return;
  play(k);
}
const play = k => mode !== 'demo' && sfx[k]?.();

// Cada mensagem leva a corrida a que pertence: as que chegam atrasadas da anterior são ignoradas.
const tell = x => net?.send({ ...x, r: world.track.seed });
function begin(m, seed, players) {
  fingers.clear(); mode = m; ended = false; lastBeep = 4; fx = new FX();
  world = new World(seed, players, { on: onEvent, send: tell });
  layout(); toast('');
  if (m === 'demo') world.t = 0; else { show(null); wakeLock(); }
}
let lastTrack = -1;
/** Sorteia a corrida, sem repetir o circuito anterior. */
const seed = () => { let s; do s = Math.floor(Math.random() * 1e9); while (s % LAYOUTS.length === lastTrack); lastTrack = s % LAYOUTS.length; return s; };
const bots = () => [0.9, 0.86, 0.81].map((b, i) => ({ id: 'bcd'[i], local: true, bot: b, color: others(myColor)[i] }));
function demo() { begin('demo', seed(), [{ id: 'a', local: true, bot: 0.95, color: myColor }, ...bots()]); }
function local(m) {
  begin(m, seed(), [{ id: 'a', local: true, color: myColor }, ...(m === 'cpu' ? bots() : [{ id: 'b', local: true, color: others(myColor)[0] }])]);
}
function online(m) {
  startAt = m.at; score = { ...m.pts };
  begin('rede', m.s, m.ps.map(p => ({ id: p.id, local: p.id === myId, color: p.c })));
}
function hostStart() {
  for (const p of [...room]) if (p.id !== 'a' && net.quiet(p.id) > 8000) net.drop(p.id);
  if (room.length < 2) return hostLobby();
  const m = { t: 'start', s: seed(), at: Date.now() + 4000, ps: room, pts: score };
  net.send(m); online(m);
}
async function wakeLock() { try { await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } }

const el = (tag, txt, cls) => { const e = document.createElement(tag); e.textContent = txt; if (cls) e.className = cls; return e; };
function finish() {
  ended = true;
  const order = world.ranking(), first = order[0], tie = first.fin !== null && first.fin === order[1]?.fin;
  if (!tie) score[first.id] = (score[first.id] || 0) + 1;
  const me = views[0].p, won = first === me, place = order.indexOf(me) + 1;
  $('rTitulo').textContent = tie ? 'Empate!' : mode === 'mesmo' ? `Ganhou o de ${won ? 'baixo' : 'cima'}!` : won ? 'Ganhaste!' : `Ficaste em ${place}.º`;
  $('rPlacar').replaceChildren(...order.map((p, i) => {
    const li = el('li', ''), n = score[p.id] || 0;
    li.style.background = p.color;
    li.append(el('b', i + 1 + '.º'), el('span', mode === 'mesmo' ? (p.id === 'a' ? 'Baixo' : 'Cima') : p === me ? 'Tu' : nameOf(p.color)),
      el('small', p.fin === null ? 'não acabou' : p.fin.toFixed(2).replace('.', ',') + ' s'), el('em', n === 1 ? '1 vitória' : n + ' vitórias'));
    return li;
  }));
  const guest = mode === 'rede' && !net.isHost;
  $('outra').disabled = guest; $('outra').textContent = guest ? 'À espera da próxima…' : 'Outra corrida';
  toast(''); play(won || mode === 'mesmo' ? 'ganhou' : 'perdeu'); show('resultado');
}
$('outra').onclick = () => mode === 'rede' ? hostStart() : local(mode);

// ---------- sala ----------
function drawRoom() {
  for (const ul of document.querySelectorAll('.lugares')) ul.replaceChildren(...[0, 1, 2, 3].map(i => {
    const p = room[i], li = el('li', p ? (p.id === myId ? 'Tu' : nameOf(p.c)) : 'Livre', p ? '' : 'livre');
    if (p) li.style.setProperty('--cor', p.c);
    return li;
  }));
  $('comecar').disabled = room.length < 2;
  $('comecar').textContent = room.length < 2 ? 'À espera de jogadores…' : `Começar com ${room.length}`;
}
function hostLobby() { demo(); drawRoom(); show('convite'); }
function guestLobby(inside, racing) {
  $('aTitulo').textContent = inside ? 'Estás na sala!' : 'A ligar…';
  $('aTexto').textContent = !inside ? 'À procura da sala.' : racing ? 'Há uma corrida a decorrer. Entras na próxima.' : 'A corrida começa quando quem criou a sala carregar em Começar.';
  $('aLugares').hidden = !inside;
}
$('comecar').onclick = () => { unlock(); hostStart(); };
/** Só quem criou a sala: diz a todos quem está. */
function tellRoom() { drawRoom(); for (const p of room) if (p.id !== 'a') net.send({ t: 'sala', tu: p.id, ps: room, r: mode === 'rede' && !ended }, p.id); }

// ---------- rede ----------
function leave(back = 'inicio') {
  net?.close(); net = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  demo(); show(back);
}
function connect() {
  unlock(); net?.close(); score = {}; room = [];
  const n = net = new Net({
    code(code) {
      const url = location.href.split('#')[0] + '#' + code;
      $('codigo').textContent = code; $('codigo').dataset.url = url;
      const q = qrcode(0, 'M'); q.addData(url); q.make();
      $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
      $('partilhar').disabled = false;
    },
    planB() { if (net === n) $('aTexto').textContent = 'A rede não deixa ligar diretamente. A tentar o plano B…'; },
    open() {
      // Repete-se até a sala responder, para o caso de alguma mensagem se perder.
      const hello = () => { if (net !== n || n.isHost || room.length) return; n.send({ t: 'ola', c: myColor }); setTimeout(hello, 2000); };
      hello();
    },
    msg(m, id) {
      if (net !== n) return;
      if (m.t === 'ola' && n.isHost) {
        // Cada um fica com a cor que escolheu, ou com a primeira livre.
        room = room.filter(p => p.id !== id);
        const free = COLORS.filter(c => !room.some(p => p.c === c));
        room.push({ id, c: free.includes(m.c) ? m.c : free[0] }); room.sort((a, b) => a.id < b.id ? -1 : 1);
        tellRoom(); play('premio');
      } else if (m.t === 'sala' && !n.isHost) {
        myId = m.tu; room = m.ps; drawRoom();
        if (mode !== 'rede') { guestLobby(true, m.r); show('aligar'); }
      } else if (m.t === 'start' && !n.isHost) online(m);
      else if (m.t === 'saiu' && !n.isHost) { if (mode === 'rede') world.remove(m.id); }
      else if (m.t === 'cheia') fail('A sala já está cheia: jogam 4 no máximo.');
      else if (mode === 'rede' && m.r === world.track.seed) world.recv(m);
    },
    close(id) {
      if (net !== n) return;
      if (!n.isHost) return fail('A ligação à sala caiu, ou quem a criou saiu do jogo.');
      room = room.filter(p => p.id !== id); delete score[id];
      n.send({ t: 'saiu', id });
      if (mode === 'rede') world.remove(id);
      tellRoom();
      if (mode === 'rede' && room.length < 2) { hostLobby(); toast('Não ficou mais ninguém na sala'); setTimeout(() => mode === 'demo' && toast(''), 3000); }
    },
    error(k) {
      if (net === n) fail({
        sala: 'Não encontrei essa sala. Confirma o código e vê se o outro telemóvel ainda tem o jogo aberto.',
        tempo: 'Os telemóveis não se conseguiram ligar, nem diretamente nem pelo plano B. Atualizem a página nos dois e tentem de novo, ou usem o hotspot de um deles.',
        rede: 'Não consegui ligar à Internet. Verifica a ligação e tenta de novo.',
      }[k]);
    },
  });
  return n;
}
function fail(t) { log('mensagem:', t); leave('erro'); $('eTexto').textContent = t; }

$('criar').onclick = () => {
  $('codigo').textContent = '····'; $('qr').innerHTML = ''; $('partilhar').disabled = true; $('partilhar').textContent = 'Enviar link';
  connect().host(); myId = 'a'; room = [{ id: 'a', c: myColor }]; drawRoom(); show('convite');
};
$('partilhar').onclick = async () => {
  const url = $('codigo').dataset.url;
  try {
    if (navigator.share) await navigator.share({ title: 'Wormhole', text: 'Anda correr comigo!', url });
    else { await navigator.clipboard.writeText(url); $('partilhar').textContent = 'Link copiado'; }
  } catch { /* cancelou */ }
};
// ---------- teste da ligação ----------
const MARK = { ok: '✓', mau: '✕', aviso: '!', corre: '…' };
let testing = false;
async function test() {
  if (testing) return; testing = true;
  if (mode !== 'demo' || net) leave();
  show('teste'); $('tVeredito').textContent = 'A testar. Demora uns 10 segundos.'; $('tRede').hidden = true; $('repetir').disabled = true; $('copiar').textContent = 'Enviar relatório'; $('tRelatorio').textContent = '';
  const { verdict, net: code } = await runTests((id, s, t) => {
    const li = $('t-' + id); li.dataset.s = s; li.querySelector('i').textContent = MARK[s]; li.querySelector('small').textContent = t;
  }, relayTest, window.__peerOptions);
  $('tVeredito').textContent = verdict; $('tRede').hidden = !code; $('tCodigo').textContent = code;
  $('tRelatorio').textContent = report(); $('repetir').disabled = false; testing = false;
}
for (const b of document.querySelectorAll('[data-teste]')) b.onclick = test;
$('repetir').onclick = test;
$('tVersao').textContent = 'versão ' + VERSION;
$('copiar').onclick = async () => {
  const text = report(); $('tRelatorio').textContent = text;
  try {
    if (navigator.share) return await navigator.share({ title: 'Relatório Wormhole', text });
    await navigator.clipboard.writeText(text); $('copiar').textContent = 'Relatório copiado';
  } catch (e) { if (e.name !== 'AbortError') $('copiar').closest('.cartao').querySelector('details').open = true; }
};

$('entrar').onclick = () => { $('campo').value = ''; $('ir').disabled = true; show('entrada'); $('campo').focus(); };
$('campo').oninput = e => { e.target.value = cleanCode(e.target.value); $('ir').disabled = e.target.value.length < 4; };
$('fCodigo').onsubmit = e => {
  e.preventDefault(); const c = cleanCode($('campo').value); if (c.length < 4) return;
  $('campo').blur(); guestLobby(false); show('aligar'); connect().join(c);
};
$('mesmo').onclick = () => { unlock(); score = {}; local('mesmo'); };
$('cpu').onclick = () => { unlock(); score = {}; local('cpu'); };
$('sair').onclick = () => leave();
for (const b of document.querySelectorAll('[data-volta]')) b.onclick = () => leave();
$('som').onclick = () => { mute(!isMuted()); $('som').textContent = isMuted() ? 'Som desligado' : 'Som ligado'; $('som').setAttribute('aria-pressed', !isMuted()); };

COLORS.forEach((c, i) => {
  const b = document.createElement('button');
  b.style.background = c; b.setAttribute('aria-label', 'Cor do carro: ' + NAMES[i]);
  b.onclick = () => { myColor = c; store.set('cor', c); mark(); if (mode === 'demo') world.players.forEach((p, i) => { p.color = i ? others(c)[i - 1] : c; }); };
  $('cores').append(b);
});
const mark = () => [...$('cores').children].forEach((b, i) => b.setAttribute('aria-pressed', COLORS[i] === myColor));
mark();

// ---------- comandos ----------
// Cada dedo carrega no botão que tiver por baixo, e pode deslizar de um para outro.
const inside = (v, e) => { const x = e.clientX - v.x, y = e.clientY - v.y; return v.flip ? [v.w - x, v.h - y] : [x, y]; };
function press(id, v, e) {
  const b = padAt(v, ...inside(v, e)), was = fingers.get(id)?.b;
  fingers.set(id, { v, b }); if (b === 'fire' && was !== 'fire') world.fire(v.p);
}
cv.addEventListener('pointerdown', e => {
  if (mode === 'demo' || ended) return;
  e.preventDefault(); unlock();
  const v = views.find(v => e.clientY >= v.y && e.clientY < v.y + v.h); if (!v) return;
  press(e.pointerId, v, e); try { cv.setPointerCapture(e.pointerId); } catch { /* já saiu */ }
});
cv.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (f) press(e.pointerId, f.v, e); });
for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, e => fingers.delete(e.pointerId));
for (const k of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(k, e => { if (mode !== 'demo' || k !== 'touchmove') e.preventDefault(); }, { passive: false });
const KEYS = [{ left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', fire: 'Space' }, { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fire: 'KeyF' }];
addEventListener('keydown', e => {
  if (mode === 'demo' || ended) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (!e.repeat) views.forEach((v, i) => { if (e.code === KEYS[i].fire) world.fire(v.p); });
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); fingers.clear(); });
function controls() {
  views.forEach((v, i) => {
    v.held = {}; for (const f of fingers.values()) if (f.v === v && f.b) v.held[f.b] = true;
    for (const b in KEYS[i]) if (keys.has(KEYS[i][b])) v.held[b] = true;
    const h = v.held; if (!v.p.bot) world.control(v.p, !!h.right - !!h.left, h.down ? -1 : h.up ? 1 : 0);
  });
}

// ---------- ciclo ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  // Telemóvel aflito durante uns 2 segundos: desenha com menos pontos.
  slow = dt > 0.026 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 2 && quality > 0.5) { quality -= 0.25; slow = 0; layout(); }
  if (dt <= 0) return;
  if (mode !== 'demo' && !ended) controls();
  // Em rede os dois seguem o mesmo relógio, para verem o mesmo trânsito e a mesma partida.
  if (mode === 'rede') world.t = (net.now() - startAt) / 1000 - dt;
  const n = Math.ceil(dt / 0.0167); for (let i = 0; i < n; i++) world.step(dt / n);
  const look = WORLDS[world.track.theme];
  for (const p of world.players) {
    const c = Math.cos(p.a), s = Math.sin(p.a), bx = p.x - c * 45, bz = p.z - s * 45, grass = p.h <= 0 && world.track.off(p.y, p.o);
    if (p.turbo > 0) fx.puff(bx, bz, '#ffb11a', 8);
    else if (Math.abs(p.v) > 80 && grass) fx.puff(bx, bz, look.offFx, 8);
    const z = p.h > 0 || p.th > 0 ? null : world.track.zoneAt(p.y, p.o);
    if (z && z.k !== 'buraco' && Math.abs(p.v) > 90) fx.puff(p.x - s * (Math.random() - 0.5) * 50, p.z + c * (Math.random() - 0.5) * 50, SURFACE[z.k].spark, 8);
    if (!grass && p.warp <= 0 && !(p.h > 0) && (Math.abs(p.slip) > 95 || p.spin > 0)) fx.skid(p);
  }
  for (const s of world.shots) if (s.k === 'missil') fx.puff(s.x - Math.cos(s.a) * 20, s.z - Math.sin(s.a) * 20, '#fff', 6);
  fx.step(dt);
  if (mode !== 'demo' && world.t < 1) {
    const c = Math.ceil(-world.t); if (c < lastBeep && c >= 0) { lastBeep = c; play(c ? 'bip' : 'partida'); }
  }
  if (mode === 'rede') {
    if (now - lastSend > (world.players.length > 2 ? 48 : 33)) { lastSend = now; tell(world.state(views[0].p)); }
    const peers = net.isHost ? world.rivals(views[0].p).map(p => p.id) : ['a'], slow = peers.filter(id => net.quiet(id) > 2000);
    for (const id of slow) if (net?.quiet(id) > 15000) net.drop(id);
    if (mode !== 'rede') return;
    if (!ended) toast(slow.length ? 'Ligação fraca, à espera…' : '');
  }
  if (mode === 'demo' || ended) { stopTune(); engine([]); }
  else {
    music(world.track.theme, views.some(v => v.p.y > world.track.lap * (LAPS - 1)));
    engine(views.filter(v => v.p.fin === null).map(v => ({ v: v.p.v, gas: v.held?.up, slip: v.p.h > 0 ? 0 : Math.max(0, Math.abs(v.p.slip) - 90), air: v.p.h > 0 })));
  }
  for (const v of views) drawView(g, world, v.p, v, fx, { hud: mode !== 'demo', dt });
  if (mode === 'mesmo') { g.fillStyle = '#1d2233'; g.fillRect(0, H / 2 - 3, W, 6); }
  if (world.done && !ended) { if (mode === 'demo') demo(); else finish(); }
}

document.addEventListener('visibilitychange', () => pause(document.hidden));
demo(); layout();
function openInvite() {
  const c = cleanCode(location.hash.slice(1)); if (c.length < 4) return false;
  $('campo').value = c; $('ir').disabled = false; $('ir').textContent = 'Entrar na corrida'; show('entrada'); return true;
}
addEventListener('hashchange', () => { if (!net && mode === 'demo') openInvite(); });
if (!openInvite()) show('inicio');
requestAnimationFrame(frame);
window.__jogo = { get world() { return world; }, get mode() { return mode; } };
