// Diagnóstico da ligação: registo do que aconteceu e testes passo a passo.
// O relatório é para ser partilhado, por isso nunca guarda endereços IP nem o código da sala.
export const VERSION = 4;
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
      };
    });
    pc.addEventListener('icecandidateerror', e => log('servidor', (e.url || '').split('?')[0], 'erro', e.errorCode, e.errorText || ''));
    await pc.setLocalDescription(await pc.createOffer());
    await Promise.race([end, new Promise(r => setTimeout(r, 5000))]);
  } finally { pc.close(); }
  return out;
}

/** Corre tudo. row(id, estado, texto) atualiza o ecrã; devolve {verdict, net}. */
export async function runTests(row, relayTest, peerOpts = {}) {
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
    relayTest().then(ms => set('ajuda', 'ok', ms + ' ms'), e => set('ajuda', 'mau', 'Falhou: ' + e.message)),
    !rtc ? set('fora', 'mau', 'Não testado') :
      paths(peerOpts.config?.iceServers || window.peerjs.util.defaultConfig.iceServers).then(r => {
        net = r.net; log('caminhos:', [...r.types].join(',') || 'nenhum');
        const srflx = r.types.has('srflx') || r.types.has('relay');
        set('fora', srflx ? 'ok' : 'aviso', srflx ? 'Aberto' : 'Bloqueado');
      }, e => set('fora', 'mau', e.message)),
  ]);
  const b = !bad.ajuda;
  const verdict =
    bad.net === 'mau' ? 'Este telemóvel não está a chegar à Internet. Confirma o Wi-Fi.' :
    old ? 'Esta página está desatualizada. Atualiza-a e tenta outra vez.' :
    !rtc ? 'Este browser não deixa ligar telemóveis. Abre o jogo no Safari ou no Chrome atualizados. No iPhone, vê também se o Modo de Bloqueio está ligado.' :
    bad.servico && !b ? 'A Internet funciona, mas os serviços que juntam os jogadores não respondem. Desliga VPN, bloqueador de anúncios e controlo parental, ou experimenta outra rede.' :
    bad.servico ? 'O serviço das salas não responde, mas o plano B funciona. Dá para jogar, só demora mais a entrar.' :
    b && (bad.direto || bad.fora) ? 'As ligações diretas estão limitadas, mas o plano B funciona. Dá para jogar, talvez com um pouco mais de atraso.' :
    bad.direto ? 'O browser está a bloquear ligações diretas. Desliga a VPN e as extensões de privacidade, ou usa outro browser.' :
    b ? 'Este telemóvel está pronto a jogar em qualquer rede. Se não entrar numa sala, atualizem a página em todos os telemóveis e façam este teste no que criou a sala.' :
    bad.browser ? 'O jogo está aberto dentro de outra app. Copia o link e abre-o no Safari ou no Chrome.' :
    'Só dá para jogar por ligação direta, porque o plano B está bloqueado nesta rede. Fiquem todos no mesmo Wi-Fi e comparem o código da rede. Se for igual e não ligar, usem o hotspot de um deles.';
  log('veredito:', verdict.split('.')[0], '| rede', net || '?');
  return { verdict, net };
}
export function report() {
  const c = navigator.connection;
  return [`Wormhole v${VERSION}`, navigator.userAgent, `ecrã ${innerWidth}x${innerHeight} · online=${navigator.onLine}` + (c?.type ? ' · ' + c.type : ''), '', ...lines].join('\n');
}
