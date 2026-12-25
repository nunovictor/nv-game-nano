// Diagnóstico da ligação: registo do que aconteceu e testes passo a passo.
// O relatório é para ser partilhado, por isso nunca guarda endereços IP nem o código da sala.
export const VERSION = 3;
const t0 = Date.now(), lines = [];
export function log(...a) {
  lines.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + a.join(' '));
  if (lines.length > 80) lines.shift();
}
addEventListener('error', e => log('ERRO', e.message, (e.filename || '').split('/').pop() + ':' + e.lineno));
addEventListener('unhandledrejection', e => log('ERRO', e.reason?.message || e.reason));
for (const k of ['online', 'offline']) addEventListener(k, () => log('rede:', k));
document.addEventListener('visibilitychange', () => log(document.hidden ? 'página escondida' : 'página visível'));

const kind = c => c.type || / typ (\w+)/.exec(c.candidate)?.[1];
/** Regista a vida de uma ligação entre telemóveis. */
export function watch(pc, name) {
  if (!pc) return;
  const seen = {};
  pc.addEventListener('icecandidate', e => { const k = e.candidate?.candidate && kind(e.candidate); if (k) seen[k] = (seen[k] || 0) + 1; });
  pc.addEventListener('iceconnectionstatechange', async () => {
    const s = pc.iceConnectionState;
    log(name, 'ICE', s, s === 'checking' ? '' : 'meus=' + JSON.stringify(seen));
    if (!['connected', 'failed'].includes(s)) return;
    try {
      const all = [...(await pc.getStats()).values()], by = id => all.find(r => r.id === id), other = {};
      for (const r of all) if (r.type === 'remote-candidate') other[r.candidateType] = (other[r.candidateType] || 0) + 1;
      const p = all.find(r => r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected));
      log(name, 'do outro=' + JSON.stringify(other), p ? `caminho ${by(p.localCandidateId)?.candidateType}->${by(p.remoteCandidateId)?.candidateType} ${Math.round((p.currentRoundTripTime || 0) * 1000)}ms` : 'sem caminho');
    } catch { /* browser antigo */ }
  });
}

const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('sem resposta em ' + ms / 1000 + ' s')), ms))]);
const inApp = () => /FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|musical_ly|; wv\)/.test(navigator.userAgent);
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return String(h % 900 + 100); };

async function site() {
  const t = Date.now(), r = await within(fetch('index.html?t=' + t, { cache: 'no-store' }), 8000);
  if (!r.ok) throw Error('resposta ' + r.status);
  const v = +/main\.js\?v=(\d+)/.exec(await r.text())?.[1];
  return { ms: Date.now() - t, old: v > VERSION };
}
function service(opts) {
  const t = Date.now(); let p;
  return within(new Promise((ok, no) => { p = new Peer(opts); p.on('open', () => ok(Date.now() - t)); p.on('error', e => no(Error(e.type))); }), 10000).finally(() => p?.destroy());
}
/** Liga o telemóvel a si próprio: prova que o browser deixa. */
async function loop() {
  const a = new RTCPeerConnection(), b = new RTCPeerConnection();
  try {
    a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate).catch(() => {});
    b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate).catch(() => {});
    const d = a.createDataChannel('t'), open = new Promise(ok => { d.onopen = ok; });
    await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription);
    await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription(b.localDescription);
    await within(open, 8000);
  } finally { a.close(); b.close(); }
}
/** Que caminhos até ao exterior este telemóvel consegue abrir. */
async function paths(iceServers) {
  const pc = new RTCPeerConnection({ iceServers }), out = { types: new Set(), net: '' };
  try {
    pc.createDataChannel('t');
    const end = new Promise(ok => {
      pc.onicecandidate = e => {
        if (!e.candidate) return ok();
        if (!e.candidate.candidate) return;
        const k = kind(e.candidate), ip = e.candidate.candidate.split(' ')[4]; out.types.add(k);
        if (k === 'srflx' && /^\d+(\.\d+){3}$/.test(ip)) out.net = hash(ip);
        if (out.types.has('relay') && out.net) ok();
      };
    });
    pc.addEventListener('icecandidateerror', e => log('servidor', (e.url || '').split('?')[0], 'erro', e.errorCode, e.errorText || ''));
    await pc.setLocalDescription(await pc.createOffer());
    await Promise.race([end, new Promise(r => setTimeout(r, 9000))]);
  } finally { pc.close(); }
  return out;
}

/** Corre tudo. row(id, estado, texto) atualiza o ecrã; devolve {verdict, net}. */
export async function runTests(row, peerOpts = {}) {
  const bad = {}, set = (id, s, txt) => { row(id, s, txt); if (s !== 'corre') { log('teste', id, s, txt); if (s !== 'ok') bad[id] = s; } };
  log('--- teste ---');
  for (const id of ['browser', 'net', 'servico', 'direto', 'fora', 'ajuda']) row(id, 'corre', 'A testar…');
  const rtc = typeof RTCPeerConnection === 'function';
  if (!rtc) set('browser', 'mau', 'Não permite ligar telemóveis');
  else if (inApp()) set('browser', 'aviso', 'Aberto dentro de outra app');
  else set('browser', 'ok', 'Compatível');

  let old = false, net = '';
  await Promise.all([
    site().then(r => { old = r.old; set('net', old ? 'aviso' : 'ok', old ? 'Há uma versão mais nova' : r.ms + ' ms'); }, e => set('net', 'mau', 'Falhou: ' + e.message)),
    !rtc ? set('servico', 'mau', 'Não testado') : service(peerOpts).then(ms => set('servico', 'ok', ms + ' ms'), e => set('servico', 'mau', 'Falhou: ' + e.message)),
    !rtc ? set('direto', 'mau', 'Não testado') : loop().then(() => set('direto', 'ok', 'Permitida'), e => set('direto', 'mau', 'Bloqueada: ' + e.message)),
    !rtc ? (set('fora', 'mau', 'Não testado'), set('ajuda', 'mau', 'Não testado')) :
      paths(peerOpts.config?.iceServers || window.peerjs.util.defaultConfig.iceServers).then(r => {
        net = r.net; log('caminhos:', [...r.types].join(',') || 'nenhum');
        const srflx = r.types.has('srflx') || r.types.has('relay');
        set('fora', srflx ? 'ok' : 'aviso', srflx ? 'Aberto' : 'Bloqueado');
        set('ajuda', r.types.has('relay') ? 'ok' : 'aviso', r.types.has('relay') ? 'Disponível' : 'Indisponível');
      }, e => { set('fora', 'mau', e.message); set('ajuda', 'mau', 'Não testado'); }),
  ]);
  const verdict =
    !rtc ? 'Este browser não deixa ligar telemóveis. Abre o jogo no Safari ou no Chrome atualizados. No iPhone, vê também se o Modo de Bloqueio está ligado.' :
    bad.net === 'mau' ? 'Este telemóvel não está a chegar à Internet. Confirma o Wi-Fi.' :
    old ? 'Esta página está desatualizada. Atualiza-a e tenta outra vez.' :
    bad.servico ? 'A Internet funciona, mas o serviço que junta os jogadores não responde. Desliga VPN, bloqueador de anúncios e controlo parental, ou experimenta outra rede. Se falhar em todos os telemóveis, o serviço está em baixo.' :
    bad.direto ? 'O browser está a bloquear ligações diretas. Desliga a VPN e as extensões de privacidade, ou usa outro browser.' :
    bad.browser ? 'O jogo está aberto dentro de outra app. Copia o link e abre-o no Safari ou no Chrome.' :
    bad.fora ? 'Esta rede só deixa jogar com quem estiver no mesmo Wi-Fi. Vejam se estão todos na mesma rede e sem VPN.' :
    'Este telemóvel está bem. Faz o teste nos outros e compara o código da rede.' + (bad.ajuda ? ' Têm de estar todos no mesmo Wi-Fi.' : '') + ' Se for igual em todos e não ligar, o router está a separar os telemóveis: usem o hotspot de um deles.';
  log('veredito:', verdict.split('.')[0], '| rede', net || '?');
  return { verdict, net };
}
export function report() {
  const c = navigator.connection;
  return [`Wormhole v${VERSION}`, navigator.userAgent, `ecrã ${innerWidth}x${innerHeight} · online=${navigator.onLine}` + (c?.type ? ' · ' + c.type : ''), '', ...lines].join('\n');
}
