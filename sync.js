'use strict';

/* ============================================================
   SINCRONIZAÇÃO ENTRE CELULARES (arquivo igual nos dois apps)
   O app sempre salva primeiro neste aparelho. Depois, com internet e
   com a conta conectada, troca com a nuvem só o que mudou.
   Cada registro viaja sozinho; se o mesmo mudou nos dois celulares,
   vale a mudança mais recente.
   MOLDE e NUVEM ficam em nuvem.js.
   ============================================================ */
const CHAVE_CONTA = 'dario_conta';       // a mesma para os dois apps
const CHAVE_SYNC = `${MOLDE.chave}-sync`; // anotações: o que já foi enviado
const syncLigado = () => !!(NUVEM.projeto && NUVEM.chave);
const lerJson = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const lerConta = () => { const c = lerJson(CHAVE_CONTA); return c?.uid && c.refresh ? c : null; };
let syncEstado = '', sincronizando = false, syncDeNovo = false, relogioSync, relogioMarca;

/* ---------- Separar os dados em registros e juntar de volta ---------- */
// Texto com os campos em ordem fixa, para comparar sem alarme falso
const textoFixo = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((c) => [c, x[c]])) : x));
function resumoDe(v) { // número curto que muda quando o conteúdo muda
  const s = textoFixo(v);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
function separar(dados) {
  const d = conferir(JSON.parse(JSON.stringify(dados))), r = new Map();
  for (const l in MOLDE.listas) for (const x of d[l]) r.set(`${l}/${x[MOLDE.listas[l]]}`, x);
  for (const m of MOLDE.mapas) for (const k in d[m]) r.set(`${m}/${k}`, d[m][k]);
  for (const c of MOLDE.conjuntos) for (const k of d[c]) r.set(`${c}/${k}`, true);
  for (const c of MOLDE.campos) r.set(c, d[c]);
  return r;
}
// mudancas: [{ k, v, d }], com d = apagado
function juntar(dados, mudancas) {
  const d = JSON.parse(JSON.stringify(dados));
  for (const m of mudancas) {
    const i = m.k.indexOf('/'), grupo = i < 0 ? m.k : m.k.slice(0, i), id = i < 0 ? '' : m.k.slice(i + 1);
    if (Object.hasOwn(MOLDE.listas, grupo)) {
      const c = MOLDE.listas[grupo], p = d[grupo].findIndex((x) => String(x[c]) === id);
      if (m.d) { if (p >= 0) d[grupo].splice(p, 1); } else if (p >= 0) d[grupo][p] = m.v; else d[grupo].push(m.v);
    } else if (MOLDE.mapas.includes(grupo)) {
      if (m.d) delete d[grupo][id]; else d[grupo][id] = m.v;
    } else if (MOLDE.conjuntos.includes(grupo)) {
      d[grupo] = d[grupo].filter((x) => x !== id);
      if (!m.d) d[grupo].push(id);
    } else if (MOLDE.campos.includes(grupo) && !m.d) d[grupo] = m.v;
  }
  for (const l in MOLDE.listas) d[l].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  return conferir(d);
}

/* ---------- Anotar o que mudou neste aparelho ---------- */
// h: resumo do conteúdo · t: quando mudou · d: apagado · s: falta enviar · x: esta versão do app não entende
function lerNotas(uid) {
  const n = lerJson(CHAVE_SYNC);
  // sem os dados do app, as anotações não valem: senão tudo pareceria apagado
  return n?.uid === uid && n.itens && localStorage.getItem(CHAVE) ? n : null;
}
const guardarNotas = (n) => localStorage.setItem(CHAVE_SYNC, JSON.stringify(n));
// Sempre a partir do que está salvo: outra janela do app pode ter salvado depois desta
function dadosSalvos() { const t = localStorage.getItem(CHAVE); return t ? conferir(JSON.parse(t)) : D; }

function marcarMudancas() {
  clearTimeout(relogioMarca);
  const conta = syncLigado() && lerConta();
  if (!conta) return null;
  let n = lerNotas(conta.uid);
  const atual = separar(dadosSalvos());
  if (!n) { // primeira vez: o que ainda é o padrão perde para qualquer coisa que já esteja na nuvem
    const padrao = separar(dadosPadrao());
    // app recém-instalado ainda não salvou nada: salva agora, senão as anotações seriam descartadas
    if (!localStorage.getItem(CHAVE)) localStorage.setItem(CHAVE, JSON.stringify(dadosSalvos()));
    n = { uid: conta.uid, cursor: null, itens: {} };
    for (const [k, v] of atual) { const h = resumoDe(v); n.itens[k] = { h, t: padrao.has(k) && resumoDe(padrao.get(k)) === h ? 0 : 1, s: 1 }; }
  } else {
    for (const [k, v] of atual) {
      const h = resumoDe(v), x = n.itens[k];
      if (!x || x.d || x.x || x.h !== h) n.itens[k] = { h, t: Math.max(Date.now(), (x?.t || 0) + 1), s: 1 };
    }
    for (const k in n.itens) {
      const x = n.itens[k];
      if (!x.d && !x.x && !atual.has(k)) n.itens[k] = { t: Math.max(Date.now(), x.t + 1), d: 1, s: 1 };
    }
  }
  guardarNotas(n);
  return n;
}
// Chamado por salvar()
function depoisDeSalvar() {
  if (!syncLigado() || !lerConta()) return;
  clearTimeout(relogioMarca);
  relogioMarca = setTimeout(() => { try { marcarMudancas(); } catch (e) { /* tenta de novo ao sincronizar */ } }, 700);
  agendarSync(4000);
}
function agendarSync(ms) { clearTimeout(relogioSync); relogioSync = setTimeout(sincronizar, ms); }

/* ---------- Conversa com a nuvem ---------- */
class ErroNuvem extends Error { constructor(codigo, status) { super(codigo); this.status = status; } }
async function pedir(url, corpo, token, formulario) {
  const r = await fetch(url, {
    method: corpo ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout?.(20000),
    headers: { ...(corpo ? { 'Content-Type': formulario ? 'application/x-www-form-urlencoded' : 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? (formulario ? new URLSearchParams(corpo) : JSON.stringify(corpo)) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = Array.isArray(j) ? j[0]?.error : j?.error; throw new ErroNuvem(e?.message || `HTTP ${r.status}`, r.status); }
  return j;
}
const URL_LOGIN = () => `${NUVEM.login || 'https://identitytoolkit.googleapis.com'}/v1/accounts:signInWithPassword?key=${NUVEM.chave}`;
const URL_TOKEN = () => `${NUVEM.token || 'https://securetoken.googleapis.com'}/v1/token?key=${NUVEM.chave}`;
const RAIZ = () => `projects/${NUVEM.projeto}/databases/(default)/documents`;
const URL_BANCO = () => `${NUVEM.banco || 'https://firestore.googleapis.com'}/v1/${RAIZ()}`;

async function tokenValido() {
  const c = lerConta();
  if (c.id && c.vence > Date.now() + 120000) return c.id;
  let j;
  try { j = await pedir(URL_TOKEN(), { grant_type: 'refresh_token', refresh_token: c.refresh }, null, true); } catch (e) {
    if (e.status === 400 || e.status === 403) e.login = true; // senha trocada ou acesso cancelado
    throw e;
  }
  localStorage.setItem(CHAVE_CONTA, JSON.stringify({ ...c, id: j.id_token, refresh: j.refresh_token || c.refresh, vence: Date.now() + j.expires_in * 1000 }));
  return j.id_token;
}
const lerDoc = (f) => ({ k: f.k?.stringValue || '', v: f.d?.booleanValue ? null : JSON.parse(f.v?.stringValue || 'null'), t: +(f.t?.integerValue || 0), d: !!f.d?.booleanValue });

// Baixa o que entrou na nuvem depois da última vez
async function baixar(uid, token, cursor) {
  const docs = [], campo = (fieldPath) => ({ field: { fieldPath }, direction: 'ASCENDING' });
  let depois = null;
  for (;;) {
    const q = { from: [{ collectionId: MOLDE.nome }], orderBy: [campo('s'), campo('__name__')], limit: 300 };
    if (depois) q.startAt = { values: depois, before: false };
    else if (cursor) q.where = { fieldFilter: { field: { fieldPath: 's' }, op: 'GREATER_THAN', value: { timestampValue: cursor } } };
    const l = (await pedir(`${URL_BANCO()}/dados/${uid}:runQuery`, { structuredQuery: q }, token)).filter((x) => x.document).map((x) => x.document);
    docs.push(...l);
    if (l.length < 300) break;
    depois = [{ timestampValue: l.at(-1).fields.s.timestampValue }, { referenceValue: l.at(-1).name }];
  }
  return { docs: docs.map((x) => lerDoc(x.fields)), cursor: docs.at(-1)?.fields.s.timestampValue || cursor };
}
const escrita = (uid, k, v, t, d) => ({
  update: {
    name: `${RAIZ()}/dados/${uid}/${MOLDE.nome}/${encodeURIComponent(k)}`,
    fields: { k: { stringValue: k }, v: { stringValue: d ? '' : JSON.stringify(v) }, t: { integerValue: String(t) }, d: { booleanValue: !!d } },
  },
  updateTransforms: [{ fieldPath: 's', setToServerValue: 'REQUEST_TIME' }],
});

// Não troca os dados por baixo de quem está digitando ou com uma janela aberta
const ocupado = () => !!document.querySelector('dialog[open]') || !!document.activeElement?.matches('input:not([type=file]):not([type=checkbox]), textarea, select');

async function sincronizar() {
  clearTimeout(relogioSync);
  if (!syncLigado() || !lerConta()) return;
  if (sincronizando) { syncDeNovo = true; return; }
  if (!navigator.onLine) return mostrarEstado('Sem internet. Envio quando voltar.');
  sincronizando = true;
  mostrarEstado('Sincronizando...');
  try {
    // uma janela de cada vez, se o app estiver aberto em duas
    if (navigator.locks) await navigator.locks.request(CHAVE_SYNC, rodadaSync); else await rodadaSync();
  } catch (e) {
    if (e.login) { const c = lerConta(); if (c) localStorage.setItem(CHAVE_CONTA, JSON.stringify({ ...c, expirou: true })); if (aba === 'ajustes') desenhar(); }
    mostrarEstado(e.login ? 'Entre de novo para continuar sincronizando.' : e.status === 403 ? 'A nuvem recusou o acesso. Seus dados continuam neste celular.'
      : e.status === 429 ? 'Limite gratuito de hoje atingido. Tento de novo depois.' : 'Não consegui sincronizar agora. Tento de novo sozinho.');
  } finally {
    sincronizando = false;
    if (syncEstado === 'Sincronizando...') mostrarEstado(''); // a rodada parou no meio: não deixa o aviso preso
    if (syncDeNovo) { syncDeNovo = false; agendarSync(1500); }
  }
}

async function rodadaSync() {
  const conta = lerConta();
  if (!conta) return;
  const uid = conta.uid, token = await tokenValido();
  let n = marcarMudancas();
  const veio = await baixar(uid, token, n.cursor);
  if (lerConta()?.uid !== uid) return; // saiu da conta no meio do caminho
  if (veio.docs.some((r) => r.k !== 'comum') && ocupado()) { mostrarEstado('Tem novidade. Entra quando você terminar aqui.'); agendarSync(3000); return; }

  // daqui até guardar não há espera: ninguém salva no meio
  n = marcarMudancas();
  const aceitas = [];
  for (const r of veio.docs) {
    if (r.k === 'comum') { n.comum = resumoDe(r.v); continue; }
    const x = n.itens[r.k], h = r.d ? undefined : resumoDe(r.v);
    if (x && !!x.d === r.d && x.h === h) { if (r.t >= x.t) n.itens[r.k] = { h, t: r.t, ...(r.d ? { d: 1 } : {}) }; continue; }
    if (!x || r.t >= x.t) aceitas.push(r); else x.s = 1; // a daqui é mais nova: envia
  }
  if (aceitas.length) {
    const novo = juntar(dadosSalvos(), aceitas), ficou = separar(novo);
    localStorage.setItem(CHAVE, JSON.stringify(novo));
    D = novo;
    for (const r of aceitas) n.itens[r.k] = r.d ? { t: r.t, d: 1 } : ficou.has(r.k) ? { h: resumoDe(ficou.get(r.k)), t: r.t } : { t: r.t, x: 1 };
  }
  n.cursor = veio.cursor;
  guardarNotas(n);
  if (aceitas.length) desenhar();

  // envia o que falta, em pacotes
  const dados = separar(dadosSalvos()), fila = Object.entries(n.itens).filter(([k, x]) => x.s && (x.d || dados.has(k))).map(([k, x]) => ({ k, ...x }));
  for (let i = 0; i < fila.length; i += 200) {
    const p = fila.slice(i, i + 200);
    await pedir(`${URL_BANCO()}:commit`, { writes: p.map((x) => escrita(uid, x.k, dados.get(x.k), x.t, x.d)) }, token);
    const m = lerNotas(uid);
    if (!m) return;
    for (const x of p) if (m.itens[x.k]?.t === x.t) delete m.itens[x.k].s; // se mudou de novo no meio, continua na fila
    guardarNotas(m);
  }
  await MOLDE.depois?.(uid, token);
  localStorage.setItem(`${CHAVE_SYNC}-hora`, String(Date.now()));
  mostrarEstado('');
}

/* ---------- Conta ---------- */
async function entrarConta(email, senha) {
  let j;
  try { j = await pedir(URL_LOGIN(), { email, password: senha, returnSecureToken: true }); } catch (e) {
    const m = e.message;
    return avisar(/INVALID|NOT_FOUND|MISSING/.test(m) ? 'E-mail ou senha não conferem.' : /TOO_MANY/.test(m) ? 'Muitas tentativas. Espere alguns minutos.' : /DISABLED/.test(m) ? 'Essa conta está desativada.' : 'Não consegui entrar. Confira a internet.', 'ruim');
  }
  localStorage.setItem(CHAVE_CONTA, JSON.stringify({ uid: j.localId, email: j.email, id: j.idToken, refresh: j.refreshToken, vence: Date.now() + j.expiresIn * 1000 }));
  document.activeElement?.blur?.();
  desenhar();
  avisar('Conectado! Sincronizando...', 'bom');
  sincronizar();
}
async function sairConta() {
  if (!(await perguntar('Sair da conta neste celular?', 'Seus dados continuam aqui e na nuvem, mas este celular para de sincronizar os dois apps.', 'Sair'))) return;
  for (const k of Object.keys(localStorage)) if (k === CHAVE_CONTA || k.endsWith('-sync') || k.endsWith('-sync-hora')) localStorage.removeItem(k);
  desenhar();
}
function textoEstado() {
  if (syncEstado) return syncEstado;
  const h = +localStorage.getItem(`${CHAVE_SYNC}-hora`);
  if (!h) return 'Ainda não sincronizou.';
  const d = new Date(h);
  return `✅ Sincronizado ${iso(d) === iso() ? 'hoje' : `em ${dataBR(iso(d))}`} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function mostrarEstado(t) { syncEstado = t; const e = document.querySelector('#estado-sync'); if (e) e.textContent = textoEstado(); }

function cartaoConta() {
  if (!syncLigado()) return '';
  const c = lerConta();
  return c && !c.expirou
    ? `<section class="card"><h2>☁️ Sincronização</h2><p class="suave">Conta: ${esc(c.email)}. Vale para os dois apps.</p><p id="estado-sync" role="status" style="margin:10px 0 12px">${esc(textoEstado())}</p>
      <button class="btn" data-a="sync-agora">🔄 Sincronizar agora</button><button class="btn perigo" data-a="sair-conta">Sair da conta</button></section>`
    : `<section class="card ${c ? 'alerta' : ''}"><h2>☁️ Sincronização</h2><p class="suave">${c ? 'Seu acesso venceu. Entre de novo para continuar.' : 'Entre com a mesma conta nos seus celulares e tudo aparece nos dois.'}</p>
      <form id="form-conta" style="margin-top:12px"><label>E-mail<input type="email" name="email" autocomplete="username" required value="${esc(c?.email || '')}"></label>
      <label style="margin:12px 0">Senha<input type="password" name="senha" autocomplete="current-password" required></label><button class="btn forte">Entrar</button></form></section>`;
}
document.addEventListener('submit', (ev) => {
  if (ev.target.id !== 'form-conta') return;
  ev.preventDefault();
  entrarConta(ev.target.elements.email.value.trim(), ev.target.elements.senha.value);
});

/* ---------- Quando sincronizar ---------- */
function iniciarSync() {
  // o app está aberto em outra janela e ela salvou: pega a versão dela
  addEventListener('storage', (ev) => {
    if (ev.key === CHAVE && ev.newValue) { try { D = conferir(JSON.parse(ev.newValue)); if (!ocupado()) desenhar(); } catch (e) { /* fica com a daqui */ } }
  });
  if (!syncLigado()) return;
  sincronizar();
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { try { marcarMudancas(); } catch (e) { /* fica para a próxima */ } }
    sincronizar(); // saindo tenta enviar, voltando busca novidade
  });
  setInterval(() => { if (!document.hidden) sincronizar(); }, 120000);
}

/* ============================================================
   IPHONE: um ícone só para os dois apps
   ============================================================ */
const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const TEXTO_INSTALAR = ehIphone
  ? '<p class="suave">No Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Um ícone só já serve para os dois apps: troque pelo botão no topo.</p>'
  : '<p class="suave">No Chrome do Android, toque nos três pontinhos e em "Adicionar à tela inicial" ou "Instalar app".</p>';
function ligarOutroApp() {
  const a = document.querySelector('#outro-app');
  a.href = MOLDE.outro[/\/DARIO-/i.test(location.pathname) ? 0 : 1];
  a.hidden = !ehIphone && matchMedia('(display-mode: standalone)').matches; // no Android cada app tem seu ícone
}
// Guarda o backup. No iPhone abre o menu Compartilhar, que tem "Salvar em Arquivos".
function guardarArquivo(nome, texto) {
  const f = new File([texto], nome, { type: 'application/json' });
  if (ehIphone && navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
  const url = URL.createObjectURL(f), a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
