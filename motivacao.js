'use strict';

/* ============================================================
   CONEXÃO COM O APP DE TREINO (só leitura)
   Sem ela, vale o padrão: segunda a sexta treino, fim de semana descanso.
   ============================================================ */
const TIPOS_DIA = ['treino', 'corrida', 'treino+corrida', 'descanso'];
let S = null; // o que o Dario Bombado deixou salvo em dario_shared
function lerTreino() {
  S = null;
  try { const s = JSON.parse(localStorage.getItem('dario_shared')); if (s && typeof s === 'object') S = s; } catch (e) { /* usa o padrão */ }
}
lerTreino();
function treinoDe(data) {
  const x = S?.dias?.[data] || (S && iso(new Date(S.ultimaAtualizacao)) === data ? { tipo: S.hojeTipo, nome: S.hojeNome, prova: S.modoProva } : null);
  if (x && TIPOS_DIA.includes(x.tipo)) return { tipo: x.tipo, nome: String(x.nome || ''), prova: !!x.prova };
  const treino = diaSemana(data) >= 1 && diaSemana(data) <= 5;
  return { tipo: treino ? 'treino' : 'descanso', nome: '', prova: false };
}
const diaDeTreino = (data) => treinoDe(data).tipo !== 'descanso';
function textoTreino(data) {
  const x = treinoDe(data);
  return x.tipo === 'descanso' ? 'descanso 😴' : `${x.nome || 'treino'} ${x.tipo === 'corrida' ? '🏃' : '💪'}`;
}
// Peso atual e se o ganho está no ritmo (0,5 a 1 kg por mês)
function pesoTreino() {
  const kg = S?.pesoAtualKg;
  if (typeof kg !== 'number' || !(kg >= 30 && kg <= 300)) return null;
  const r = typeof S.ritmoKgMes === 'number' && isFinite(S.ritmoKgMes) ? S.ritmoKgMes : null;
  const sinal = r === null ? '' : `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmt(Math.abs(r), 1)} kg/mês`;
  const [c, t, dica] = r === null ? ['', 'ritmo em breve', 'Com pesagens separadas por 2 semanas no Dario Bombado, eu avalio seu ritmo.']
    : r < 0 ? ['ruim', 'perdendo peso', 'Para ganhar músculo, coma um pouco mais: uns 200 kcal por dia.']
      : r < 0.5 ? ['atencao', 'subindo devagar', 'A meta é 0,5 a 1 kg por mês. Some uns 150 kcal por dia.']
        : r <= 1 ? ['bom', 'no ritmo ✓', 'Ganho no ritmo certo, sem exagero.']
          : ['atencao', 'subindo rápido', 'Passou de 1 kg por mês: tire uns 150 kcal por dia e olhe a cintura.'];
  return { kg, sinal, c, t, dica, data: dataValida(S.pesoData) ? S.pesoData : '' };
}

/* ============================================================
   NOTA DO DIA, SEQUÊNCIA DE PROTEÍNA E REFEIÇÕES LIVRES
   Nada disso é salvo: é sempre calculado dos registros.
   ============================================================ */
const PROT_STREAK = 140;   // gramas para o dia contar na sequência
const LIVRES_SEMANA = 3;
const PRINCIPAIS = ['cafe', 'almoco', 'jantar'];
const segundaDe = (s) => somaDias(s, -((diaSemana(s) + 6) % 7));
const temLivre = (regs) => regs.some((r) => r.ref === 'livre');
// a refeição livre entra no lugar de uma das três principais
const refeicoesFeitas = (regs) => Math.min(3, PRINCIPAIS.filter((k) => regs.some((r) => r.ref === k)).length + (temLivre(regs) ? 1 : 0));
const diaFechado = (data, regs) => data < iso() || regs.some((r) => r.ref === 'jantar') || refeicoesFeitas(regs) === 3;

// 50 de proteína + 30 de calorias + 20 de refeições. null se não registrou nada.
function notaDo(data, regs = registrosDe(data)) {
  if (!regs.length) return null;
  const t = somar(regs), m = metaDe(data), desvio = Math.abs(t.kcal / m.kcal - 1);
  const prot = 50 * Math.min(1, t.p / m.prot);
  const kcal = 30 * (desvio <= 0.1 + 1e-9 ? 1 : Math.max(0, 1 - (desvio - 0.1) / 0.4)); // cheia até ±10%, zero a ±50%
  const refs = (20 * refeicoesFeitas(regs)) / 3;
  return { total: Math.round(prot + kcal + refs), prot, kcal, refs };
}
const corNota = (n) => (n >= 80 ? 'bom' : n >= 60 ? 'atencao' : 'ruim');

function porDia() {
  const m = new Map();
  for (const r of D.registros) { if (!m.has(r.data)) m.set(r.data, []); m.get(r.data).push(r); }
  return m;
}
// Dias seguidos com 140 g ou mais. Dia com refeição livre não quebra (nem soma se ficou abaixo).
function sequenciaProt(ate = iso(), m = porDia()) {
  const r = { atual: 0, recorde: 0 }, ini = [...m.keys()].sort()[0];
  if (ini) for (let d = ini; d <= ate; d = somaDias(d, 1)) {
    const regs = m.get(d) || [];
    if (somar(regs).p >= PROT_STREAK) r.recorde = Math.max(r.recorde, ++r.atual);
    else if (!temLivre(regs) && d !== iso()) r.atual = 0; // hoje ainda dá tempo
  }
  return r;
}
// Itens livres registrados com menos de 90 min entre eles são a mesma refeição
function livresDaSemana(seg) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const min = registrosDe(somaDias(seg, i)).filter((r) => r.ref === 'livre').map((r) => +r.hora.slice(0, 2) * 60 + +r.hora.slice(3)).sort((a, b) => a - b);
    min.forEach((x, j) => { if (!j || x - min[j - 1] > 90) n++; });
  }
  return n;
}

// Três quadrinhos no topo da tela Hoje
function placarDia() {
  const regs = registrosDe(dia), n = notaDo(dia, regs), s = sequenciaProt(dia), l = livresDaSemana(segundaDe(dia)), aberto = !diaFechado(dia, regs);
  const cor = !n ? '' : aberto && n.total < 60 ? '' : corNota(n.total); // no meio do dia, nota baixa é normal
  return `<section class="placar3">
    <button data-a="ver-nota" class="${cor}" ${n ? '' : 'disabled'}><b>${n ? n.total : '–'}</b><span>${aberto ? 'nota até agora' : 'nota do dia'}</span></button>
    <button data-a="aba" data-v="medalhas" class="${s.atual ? 'fogo-on' : ''}"><b>🍗 ${s.atual}</b><span>${s.atual === 1 ? 'dia' : 'dias'} com ${PROT_STREAK} g</span></button>
    <button data-a="livre" class="${l > LIVRES_SEMANA ? 'ruim' : l === LIVRES_SEMANA ? 'atencao' : ''}"><b>🍔 ${l}/${LIVRES_SEMANA}</b><span>livres usadas</span></button></section>
    ${l > LIVRES_SEMANA ? `<section class="card ruim"><h2>🚨 ${l} refeições livres nesta semana</h2><p class="suave">O limite é ${LIVRES_SEMANA}. Até domingo, volte para o básico: frango, arroz e legume.</p></section>` : ''}`;
}
function verNota() {
  const n = notaDo(dia), linha = (nome, v, max) => `<div class="linha-nota"><span>${nome}</span><b>${fmt(v)}/${max}</b><div class="barra"><i style="width:${(v / max) * 100}%"></i></div></div>`;
  return abrirDialogo(`<h2>Nota do dia: ${n.total}</h2>${linha('🍗 Proteína', n.prot, 50)}${linha('🔥 Calorias (cheia até 10% da meta)', n.kcal, 30)}${linha('🍽️ Café, almoço e jantar', n.refs, 20)}
    <p style="margin-top:14px">80 ou mais é verde, de 60 a 79 amarelo, abaixo disso vermelho.</p><button class="btn centro" data-r="">Fechar</button>`);
}
async function formLivre() {
  const l = livresDaSemana(segundaDe(dia));
  const v = await abrirDialogo(`<h2>🍔 Refeição livre</h2><p>${l >= LIVRES_SEMANA ? `Você já usou as ${LIVRES_SEMANA} desta semana. Esta passa do limite.` : `${l} de ${LIVRES_SEMANA} usadas nesta semana. Ela não quebra sua sequência de proteína.`}</p>
    <label>O que foi<input id="f-nome" type="text" maxlength="60" placeholder="ex.: Hambúrguer e batata"></label>
    ${camposMacros({ kcal: 1000, p: 35, c: 110, g: 45 }, 'Estimativa, ajuste se souber')}
    <button class="btn forte centro" data-r="ok">Registrar</button><button class="btn centro" data-r="">Cancelar</button>`, (x) => x !== 'ok' || lerMacros() !== null);
  if (v === 'ok') adicionar([{ nome: $('#f-nome').value.trim() || 'Refeição livre', ...lerMacros() }], 'livre', 'item', 'Refeição livre');
}

/* ============================================================
   FOME DEPOIS DE COMER (1 = ainda com fome, 5 = cheio demais)
   ============================================================ */
const FOMES = ['', 'ainda com fome', 'um pouco de fome', 'na medida', 'satisfeito', 'cheio demais'];
const CARAS = ['', '😫', '😕', '😋', '😌', '🥵'];
const escalaFome = (data, ref) => `<div class="fome" role="group" aria-label="Como ficou a fome depois?"><span>Fome depois?</span>${[1, 2, 3, 4, 5].map((n) => `<button data-a="fome" data-k="${ref}" data-v="${n}" aria-pressed="${D.fome[data]?.[ref] === n}" aria-label="${n}, ${FOMES[n]}">${CARAS[n]}<small>${n}</small></button>`).join('')}</div>`;
function mediaFome(ini, fim) {
  const r = {};
  for (const k of PRINCIPAIS) {
    const v = Object.entries(D.fome).filter(([d, x]) => d >= ini && d <= fim && x[k] && registrosDe(d).some((y) => y.ref === k)).map(([, x]) => x[k]);
    if (v.length) r[k] = { n: v.length, m: v.reduce((a, b) => a + b, 0) / v.length };
  }
  return r;
}
// Nos últimos 7 dias, alguma refeição deixou fome?
function cartaoFome() {
  const l = Object.entries(mediaFome(somaDias(iso(), -6), iso())).filter(([, x]) => x.n >= 2 && x.m <= 2);
  return l.map(([k, x]) => {
    const e = D.itens.filter((i) => (i.quando === 'sempre' || (i.quando === 'cafe') === (k === 'cafe')) && i.kcal <= 320 && i.p >= 8).sort((a, b) => b.p - a.p)[0];
    return `<section class="card alerta"><h2>😕 Seu ${REFEICOES[k].nome.toLowerCase()} está deixando fome</h2><p class="suave">Média ${fmt(x.m, 1)} de 5 nos últimos 7 dias. Aumente essa refeição${e ? `, por exemplo com ${esc(e.nome)} (${fmt(e.kcal)} kcal, ${fmt(e.p)} g)` : ''}.</p></section>`;
  }).join('');
}

/* ============================================================
   MEDALHAS
   O progresso vem dos registros; a data da conquista fica salva.
   ============================================================ */
const MEDALHAS = [
  { id: 'prot7', ico: '🍗', nome: '7 dias de proteína', det: `${PROT_STREAK} g ou mais, em sequência`, meta: 7, un: 'dias', v: (n) => n.prot, cor: '#b4602a' },
  { id: 'prot30', ico: '🍗', nome: '30 dias de proteína', det: `${PROT_STREAK} g ou mais, em sequência`, meta: 30, un: 'dias', v: (n) => n.prot, cor: '#6b7a99' },
  { id: 'prot100', ico: '🍗', nome: '100 dias de proteína', det: `${PROT_STREAK} g ou mais, em sequência`, meta: 100, un: 'dias', v: (n) => n.prot, cor: '#b07a00' },
  { id: 'semana80', ico: '⭐', nome: 'Semana nota 80', det: 'Semana completa com média 80 ou mais', meta: 1, un: 'semana', v: (n) => n.semana, cor: '#1877d8' },
  { id: 'analise1', ico: '📸', nome: 'Primeira análise', det: 'Colar uma análise do Claude', meta: 1, un: 'análise', v: (n) => n.analise, cor: '#c02d72' },
  { id: 'tudo30', ico: '🏆', nome: '30 dias completos', det: 'Café, almoço e jantar registrados', meta: 30, un: 'dias', v: (n) => n.tudo, cor: '#0f7d4c' },
  { id: 'dia100', ico: '💯', nome: 'Dia perfeito', det: 'Fechar um dia com nota 100', meta: 1, un: 'dia', v: (n) => n.cem, cor: '#6a3fd4' },
];
function numerosMedalhas() {
  const m = porDia(), semanas = {}, n = { prot: sequenciaProt(iso(), m).recorde, analise: 0, tudo: 0, cem: 0, semana: 0 };
  for (const [d, regs] of m) {
    const nota = notaDo(d, regs).total;
    if (regs.some((r) => r.fonte === 'analise')) n.analise++;
    if (refeicoesFeitas(regs) === 3) n.tudo++;
    if (nota === 100 && diaFechado(d, regs)) n.cem++;
    if (somaDias(segundaDe(d), 6) < iso()) (semanas[segundaDe(d)] ||= []).push(nota);
  }
  n.semana = Object.values(semanas).filter((l) => l.length >= 5 && l.reduce((a, b) => a + b, 0) / l.length >= 80).length; // pelo menos 5 dias registrados
  return n;
}
const discoMedalha = (m, ganha) => `<div class="medalha ${ganha ? 'ganha' : ''}" style="--cor:${m.cor}"><span aria-hidden="true">${m.ico}</span></div>`;

async function festaMedalhas() {
  const n = numerosMedalhas(), novas = MEDALHAS.filter((m) => !D.medalhas[m.id] && m.v(n) >= m.meta);
  if (!novas.length || $('#dialogo').open) return;
  for (const m of novas) D.medalhas[m.id] = iso();
  salvar(); desenhar();
  const p = abrirDialogo(`<div class="festa"><h2>${novas.length === 1 ? 'Medalha desbloqueada!' : `${novas.length} medalhas desbloqueadas!`}</h2>
    <div class="medalhas-novas">${novas.map((m, i) => `<div style="animation-delay:${i * 0.15}s">${discoMedalha(m, true)}<b>${m.nome}</b></div>`).join('')}</div>
    <button class="btn forte centro" data-r="ok">Boa!</button></div>`);
  navigator.vibrate?.([80, 60, 80, 60, 200]);
  confete(innerWidth / 2, innerHeight / 2, 70, 260, $('#dialogo'));
  await p;
}
function telaMedalhas() {
  const n = numerosMedalhas(), s = sequenciaProt();
  return `<header class="topo"><h1>🏅 Medalhas</h1><p class="suave">${MEDALHAS.filter((m) => D.medalhas[m.id]).length} de ${MEDALHAS.length} conquistadas · sequência de proteína: ${s.atual}, recorde ${s.recorde}</p></header>
    <button class="btn" data-a="aba" data-v="evolucao" style="margin-bottom:14px">Voltar</button>
    <div class="estante">${MEDALHAS.map((m) => {
    const g = D.medalhas[m.id], v = Math.min(m.v(n), m.meta);
    return `<section class="card ${g ? '' : 'presa'}">${discoMedalha(m, g)}<b>${m.nome}</b><small>${m.det}</small>
      ${g ? `<small class="quando">${dataBR(g)}</small>` : `<div class="barra"><i style="width:${(v / m.meta) * 100}%"></i></div><small>${v}/${m.meta} ${m.un}</small>`}</section>`;
  }).join('')}</div>`;
}

/* ---------- Festa ---------- */
const semAnimacao = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function confete(x, y, quantos, forca, dentro = document.body) {
  if (semAnimacao()) return;
  const cores = ['#22d07a', '#ff8a1f', '#38a9ff', '#ec4899', '#ffd23f', '#9b7bff'];
  for (let i = 0; i < quantos; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, f = forca * (0.4 + Math.random() * 0.6);
    p.className = 'papel';
    p.style.cssText = `left:${x}px;top:${y}px;background:${cores[i % cores.length]}`;
    dentro.append(p);
    const dx = Math.cos(a) * f, dy = Math.sin(a) * f;
    p.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) rotate(${f * 2}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx * 1.15}px,${dy + forca * 0.7}px) rotate(${f * 4}deg)`, opacity: 0 },
    ], { duration: 500 + forca * 4, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => p.remove();
  }
}
