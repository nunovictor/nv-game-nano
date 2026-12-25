import { World, LEN } from './world.js';
import { COLORS, FX, button, drawView } from './draw.js';
import { Net, cleanCode } from './net.js';
import { sfx, unlock, mute, isMuted } from './sound.js';

const $ = id => document.getElementById(id);
const cv = $('c'), g = cv.getContext('2d');
let W = 0, H = 0, world, fx, mode = 'demo', views = [], net = null, ended = false, startAt = 0;
let score = [0, 0], wantAgain = [false, false], foeColor = COLORS[1], lastSend = 0, lastBeep = 4;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privado */ } } };
let myColor = COLORS.includes(store.get('cor')) ? store.get('cor') : COLORS[0];
const otherColor = c => COLORS.find(x => x !== c);

// ---------- ecrãs ----------
function show(id) {
  for (const s of document.querySelectorAll('.tela')) s.hidden = s.id !== id;
  $('sair').hidden = mode === 'demo';
}
function toast(t) { $('aviso').textContent = t; $('aviso').hidden = !t; }

function layout() {
  const d = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
  const cs = getComputedStyle($('margens')), safe = parseFloat(cs.paddingBottom) || 0, top = parseFloat(cs.paddingTop) || 0;
  if (!world) return;
  const [a, b] = world.players;
  if (mode === 'mesmo') {
    const h = H / 2;
    views = [{ p: a, x: 0, y: h, w: W, h, safe, top: 0, split: true }, { p: b, x: 0, y: 0, w: W, h, safe: top, top: 0, split: true, flip: true }];
  } else views = [{ p: mode === 'rede' && !net?.isHost ? b : a, x: 0, y: 0, w: W, h: H, safe, top }];
  document.body.classList.toggle('dividido', mode === 'mesmo');
}
addEventListener('resize', layout);

// ---------- corrida ----------
const near = q => views.some(v => Math.abs(v.p.y - q.y) < 900);
const FLAME = ['#ff8a1f', '#ffd23f', '#f0433a', '#fff'];
function onEvent(k, x, d) {
  const at = c => fx.burst(x.y, x.o, c);
  if (k === 'tiro') { if (near(x)) play(x.k); return; }
  if (k === 'dano') { at(FLAME); if (x.local && !x.bot && mode !== 'demo') navigator.vibrate?.(d === 'laser' ? 40 : 120); }
  if (k === 'partiu') { x = { ...x, y: views[0] ? nearestY(x) : x.y }; fx.burst(x.y, x.o, x.k === 'transito' ? FLAME : ['#c78a50', '#8a5a34', '#e7b680']); }
  if (k === 'portal') at(['#24d6c5', '#bafff4', '#fff']);
  if (k === 'bloqueio') at(['#7fe3ff', '#fff']);
  if (k === 'premio') at(['#ffd23f', '#fff']);
  if (k === 'meta') { fx.burst(LEN, 0, COLORS, 60, 500); if (x.local && !x.bot) play('ganhou'); return; }
  const mine = views.some(v => v.p === x);
  if ((['premio', 'vazio', 'turbo', 'escudo', 'toque'].includes(k) && !mine) || !near(x)) return;
  play(k);
}
const nearestY = e => e.k === 'transito' ? e.y + 170 * (world.t - e.y / 500) : e.y;
const play = k => mode !== 'demo' && sfx[k]?.();

function begin(m, seed, players) {
  mode = m; ended = false; lastBeep = 4; fx = new FX(); wantAgain = [false, false];
  world = new World(seed, players, { on: onEvent, send: x => net?.send(x) });
  layout(); toast('');
  if (m === 'demo') world.t = 0; else { show(null); wakeLock(); }
}
const seed = () => Math.floor(Math.random() * 1e9);
function demo() {
  score = [0, 0];
  begin('demo', seed(), [{ id: 'a', local: true, bot: 0.95, color: myColor }, { id: 'b', local: true, bot: 0.98, color: otherColor(myColor) }]);
}
function local(m) {
  begin(m, seed(), [{ id: 'a', local: true, color: myColor }, { id: 'b', local: true, bot: m === 'cpu' ? 0.95 : 0, color: otherColor(myColor) }]);
}
function online(s, at) {
  const h = net.isHost, foe = foeColor === myColor ? otherColor(myColor) : foeColor;
  startAt = at;
  begin('rede', s, [{ id: 'a', local: h, color: h ? myColor : foe }, { id: 'b', local: !h, color: h ? foe : myColor }]);
}
function hostStart() {
  const s = seed(), at = Date.now() + 4000;
  net.send({ t: 'start', s, at }); online(s, at);
}
async function wakeLock() { try { await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } }

function finish() {
  ended = true;
  const [first, second] = world.ranking(), tie = first.fin !== null && first.fin === second.fin;
  if (!tie) score[world.players.indexOf(first)]++;
  const me = views[0].p, i = world.players.indexOf(me), won = first === me;
  const names = { mesmo: ['Baixo', 'Cima'], cpu: ['Tu', 'Robô'], rede: i ? ['Outro', 'Tu'] : ['Tu', 'Outro'] }[mode];
  $('rTitulo').textContent = tie ? 'Empate!' : mode === 'mesmo' ? `Ganhou o de ${won ? 'baixo' : 'cima'}!` : won ? 'Ganhaste!' : 'Quase! Outra?';
  const order = mode === 'rede' && i ? [1, 0] : [0, 1];
  $('rPlacar').replaceChildren(...order.map(n => {
    const p = world.players[n], d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'), t = document.createElement('small');
    d.style.background = p.color; b.textContent = score[n]; s.textContent = names[n];
    t.textContent = p.fin === null ? 'não acabou' : p.fin.toFixed(2).replace('.', ',') + ' s';
    d.append(s, b, t); return d;
  }));
  $('outra').disabled = false; $('outra').textContent = 'Outra corrida';
  play(won || mode === 'mesmo' ? 'ganhou' : 'perdeu'); show('resultado');
}
$('outra').onclick = () => {
  if (mode !== 'rede') return local(mode);
  net.send({ t: 'again' }); wantAgain[0] = true;
  $('outra').disabled = true; $('outra').textContent = 'À espera do outro…';
  tryAgain();
};
const tryAgain = () => { if (net?.isHost && wantAgain[0] && wantAgain[1]) hostStart(); };

// ---------- rede ----------
function leave(back = 'inicio') {
  net?.close(); net = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  demo(); show(back);
}
function connect() {
  unlock(); net?.close(); score = [0, 0];
  const n = net = new Net({
    code(code) {
      const url = location.href.split('#')[0] + '#' + code;
      $('codigo').textContent = code; $('codigo').dataset.url = url;
      const q = qrcode(0, 'M'); q.addData(url); q.make();
      $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
      $('partilhar').disabled = false;
    },
    open() { if (net === n) n.send({ t: 'ola', c: myColor }); },
    msg(m) {
      if (net !== n) return;
      if (m.t === 'ola') {
        if (COLORS.includes(m.c)) foeColor = m.c;
        // Quem cria a sala responde e dá a partida; quem entra só guarda a cor.
        if (n.isHost) { n.send({ t: 'ola', c: myColor }); score = [0, 0]; hostStart(); }
      } else if (m.t === 'start') online(m.s, m.at);
      else if (m.t === 'again') { wantAgain[1] = true; if (!wantAgain[0]) $('outra').textContent = 'O outro quer desforra!'; tryAgain(); }
      else if (mode === 'rede') world.recv(m);
    },
    close() { if (net === n) fail('O outro telemóvel saiu do jogo.'); },
    error(k) {
      if (net === n) fail({
        sala: 'Não encontrei essa sala. Confirma o código e vê se o outro telemóvel ainda está no ecrã do convite.',
        tempo: 'Os telemóveis não se conseguiram ligar. Liguem os dois ao mesmo Wi-Fi e tentem de novo, ou joguem no mesmo telemóvel.',
        rede: 'Não consegui ligar à Internet. Verifica a ligação e tenta de novo.',
      }[k]);
    },
  });
  return n;
}
function fail(t) { leave('erro'); $('eTexto').textContent = t; }

$('criar').onclick = () => {
  $('codigo').textContent = '····'; $('qr').innerHTML = ''; $('partilhar').disabled = true; $('partilhar').textContent = 'Enviar convite';
  show('convite'); connect().host();
};
$('partilhar').onclick = async () => {
  const url = $('codigo').dataset.url;
  try {
    if (navigator.share) await navigator.share({ title: 'Wormhole', text: 'Anda correr comigo!', url });
    else { await navigator.clipboard.writeText(url); $('partilhar').textContent = 'Link copiado'; }
  } catch { /* cancelou */ }
};
$('entrar').onclick = () => { $('campo').value = ''; $('ir').disabled = true; show('entrada'); $('campo').focus(); };
$('campo').oninput = e => { e.target.value = cleanCode(e.target.value); $('ir').disabled = e.target.value.length < 4; };
$('fCodigo').onsubmit = e => {
  e.preventDefault(); const c = cleanCode($('campo').value); if (c.length < 4) return;
  $('campo').blur(); show('aligar'); connect().join(c);
};
$('mesmo').onclick = () => { unlock(); score = [0, 0]; local('mesmo'); };
$('cpu').onclick = () => { unlock(); score = [0, 0]; local('cpu'); };
$('sair').onclick = () => leave();
for (const b of document.querySelectorAll('[data-volta]')) b.onclick = () => leave();
$('som').onclick = () => { mute(!isMuted()); $('som').textContent = isMuted() ? 'Som desligado' : 'Som ligado'; $('som').setAttribute('aria-pressed', !isMuted()); };

COLORS.forEach((c, i) => {
  const b = document.createElement('button');
  b.style.background = c; b.setAttribute('aria-label', 'Cor do carro: ' + ['vermelho', 'azul', 'amarelo', 'verde', 'rosa'][i]);
  b.onclick = () => { myColor = c; store.set('cor', c); mark(); if (mode === 'demo') { world.players[0].color = c; world.players[1].color = otherColor(c); } };
  $('cores').append(b);
});
const mark = () => [...$('cores').children].forEach((b, i) => b.setAttribute('aria-pressed', COLORS[i] === myColor));
mark();

// ---------- comandos ----------
const fingers = new Map();
const local2 = (v, e) => { const x = e.clientX - v.x, y = e.clientY - v.y; return v.flip ? [v.w - x, v.h - y] : [x, y]; };
cv.addEventListener('pointerdown', e => {
  if (mode === 'demo' || ended) return;
  e.preventDefault(); unlock();
  const v = views.find(v => e.clientY >= v.y && e.clientY < v.y + v.h); if (!v) return;
  const [x, y] = local2(v, e), b = button(v);
  if (Math.hypot(x - b.x, y - b.y) < b.r + 22) world.fire(v.p);
  else { fingers.set(e.pointerId, { v, x }); try { cv.setPointerCapture(e.pointerId); } catch { /* já saiu */ } }
});
cv.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return;
  const [x] = local2(f.v, e); world.steer(f.v.p, (x - f.x) * 1.45 / (f.v.scale || 1)); f.x = x;
});
for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => fingers.delete(e.pointerId));
for (const k of ['touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(k, e => { if (mode !== 'demo' || k !== 'touchmove') e.preventDefault(); }, { passive: false });
const keys = new Set();
addEventListener('keydown', e => {
  if (mode === 'demo' || ended) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (!e.repeat) { if (e.code === 'Space') world.fire(views[0].p); if (e.code === 'KeyW' && views[1]) world.fire(views[1].p); }
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); fingers.clear(); });

// ---------- ciclo ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (dt <= 0) return;
  if (mode !== 'demo') {
    const a = (keys.has('ArrowRight') - keys.has('ArrowLeft')) * 340 * dt; if (a) world.steer(views[0].p, a);
    if (views[1]) { const b = (keys.has('KeyD') - keys.has('KeyA')) * 340 * dt; if (b) world.steer(views[1].p, b); }
  }
  // Em rede os dois seguem o mesmo relógio, para verem o mesmo trânsito e a mesma partida.
  if (mode === 'rede') world.t = (net.now() - startAt) / 1000 - dt;
  const n = Math.ceil(dt / 0.0167); for (let i = 0; i < n; i++) world.step(dt / n);
  for (const p of world.players) {
    if (p.turbo > 0) fx.puff(p.y - 45, p.o, '#ffb11a', 8);
    else if (p.v > 80 && Math.abs(p.o) > world.track.hw(p.y) + 4) fx.puff(p.y - 30, p.o, 'rgba(255,255,255,.7)', 7);
  }
  for (const s of world.shots) if (s.k === 'missil') fx.puff(s.y - 20 * (s.dir || 1), s.o, '#fff', 6);
  fx.step(dt);
  if (mode !== 'demo' && world.t < 1) {
    const c = Math.ceil(-world.t); if (c < lastBeep && c >= 0) { lastBeep = c; play(c ? 'bip' : 'partida'); }
  }
  if (mode === 'rede') {
    if (now - lastSend > 33) { lastSend = now; net.send(world.state(views[0].p)); }
    const quiet = Date.now() - net.lastSeen;
    if (quiet > 15000) return fail('A ligação ao outro telemóvel caiu.');
    if (!ended) toast(quiet > 2000 ? 'À espera do outro telemóvel…' : '');
  }
  for (const v of views) drawView(g, world, v.p, v, fx, { hud: mode !== 'demo' });
  if (mode === 'mesmo') { g.fillStyle = '#1d2233'; g.fillRect(0, H / 2 - 3, W, 6); }
  if (world.done && !ended) { if (mode === 'demo') demo(); else finish(); }
}

demo(); layout();
const invited = cleanCode(location.hash.slice(1));
if (invited.length === 4) { $('campo').value = invited; $('ir').disabled = false; $('ir').textContent = 'Entrar na corrida'; show('entrada'); } else show('inicio');
requestAnimationFrame(frame);
window.__jogo = { get world() { return world; }, get mode() { return mode; } };
