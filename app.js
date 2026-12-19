'use strict';

let aba = 'hoje';          // hoje | registrar | cardapio | evolucao | medalhas | resumos | ajustes | perfil
let dia = iso();           // dia que está na tela (dá para voltar e corrigir)
let hojeVisto = iso();
let modoReg = 'itens';     // itens | combos | colar
let refEscolhida = null;   // refeição escolhida na mão; null = pela hora
let lugarFiltro = '';
let busca = '';

const refAtual = () => refEscolhida || refeicaoDaHora();
const opcoesRef = (v) => Object.entries(REFEICOES).map(([k, r]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${r.ico} ${r.nome}</option>`).join('');
const nomeDia = (d) => (d === iso() ? 'hoje' : d === somaDias(iso(), -1) ? 'ontem' : `${DIAS[diaSemana(d)].toLowerCase()}, ${dataBR(d).slice(0, 5)}`);
const resumoMacros = (t) => `${fmt(t.kcal)} kcal · <b>${fmt(t.p)} g</b> prot.`;

/* ============================================================
   TELA 1: HOJE
   ============================================================ */
const larguras = {}; // última largura de cada barra, para ela encher com animação
function barraMeta(k, nome, v, meta, un) {
  const pct = (v / meta) * 100, passado = dia < iso();
  // calorias: boas a ±10% da meta. Proteína: boa quando chega na meta.
  const cor = k === 'kcal' && pct > 110 ? 'ruim' : pct >= (k === 'kcal' ? 90 : 100) ? 'bom' : passado && pct < 70 ? 'ruim' : 'atencao';
  return `<div class="meta ${cor}"><div><span>${nome}</span><p><b>${fmt(v)}</b> / ${fmt(meta)} ${un}</p></div>
    <div class="barra" role="progressbar" aria-label="${nome}" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="${meta}"><i data-larg="${k}" data-v="${limita(pct, 0, 100)}" style="width:${larguras[k] || 0}%"></i></div></div>`;
}

// Itens do campus que melhor completam o que falta
function sugestoes(faltaK, faltaP) {
  const cafe = refAtual() === 'cafe';
  const pontos = (e) => (faltaP > 0
    ? (Math.min(e.p, faltaP) / faltaP) * 100 - Math.max(0, e.kcal - Math.max(faltaK, 0)) / 8 - e.g * 0.4
    : -Math.abs(faltaK - e.kcal) / 5 - e.g) + (qualidade(e)?.n ?? 0) * 5;
  const cand = todosItens().filter((e) => e.quando === 'sempre' || (e.quando === 'cafe') === cafe)
    .filter((e) => (faltaP > 0 ? e.p >= Math.min(8, faltaP) : e.kcal >= 60 && e.kcal <= faltaK + 100))
    .map((e) => ({ e, n: pontos(e) })).sort((a, b) => b.n - a.n).map((x) => x.e);
  // um por lugar primeiro, e sempre uma opção de qualquer hora (achocolatado, iogurte)
  const r = [];
  for (const e of cand) if (r.length < 3 && !r.some((x) => x.lugar === e.lugar)) r.push(e);
  const facil = cand.find((e) => e.quando === 'sempre' && !r.includes(e));
  if (facil) r.push(facil);
  for (const e of cand) if (r.length < 4 && !r.includes(e)) r.push(e);
  return r;
}

function cartaoFalta(t, m) {
  const fk = Math.round(m.kcal - t.kcal), fp = Math.round(m.prot - t.p);
  if (dia !== iso()) return '';
  if (fp <= 0 && fk <= m.kcal * 0.1) {
    return fk < -m.kcal * 0.1
      ? `<section class="card ruim"><h2>🚨 Passou ${fmt(-fk)} kcal da meta</h2><p class="suave">Proteína fechada. Daqui para a frente, só água e fruta.</p></section>`
      : '<section class="card bom"><h2>🎉 Dia fechado!</h2><p class="suave">Calorias e proteína na meta. Mandou bem.</p></section>';
  }
  const passou = fk < -m.kcal * 0.1;
  const s = sugestoes(fk, fp);
  return `<section class="card ${passou ? 'alerta' : ''}"><h2>🎯 Quanto falta</h2>
    <div class="faltas"><div><b>${fk > 0 ? fmt(fk) : '✓'}</b><span>${fk > 0 ? 'kcal' : 'kcal na meta'}</span></div><div><b>${fp > 0 ? fmt(fp) : '✓'}</b><span>${fp > 0 ? 'g de proteína' : 'proteína batida'}</span></div></div>
    ${passou ? '<p class="suave">As calorias já passaram: prefira proteína magra.</p>' : ''}
    ${s.length ? `<p class="suave" style="margin:12px 0 4px">${fp > 0 ? 'Boas opções de proteína' : 'Para completar as calorias'}</p>${s.map((e) => linhaItem(e, true)).join('')}` : ''}</section>`;
}

function telaHoje() {
  const regs = registrosDe(dia), t = somar(regs), m = metaDe(dia), hoje = dia === iso(), x = somarExtras(regs);
  const peso = hoje && pesoTreino(), prox = refAtual(), rapidos = hoje ? D.combos.filter((c) => c.ref === prox).slice(0, 3) : [];
  return `<header class="topo dia-cab"><button data-a="dia" data-v="-1" aria-label="Dia anterior">‹</button>
      <div><h1>${hoje ? `Hoje: ${esc(textoTreino(dia))}` : DIAS[diaSemana(dia)]}</h1><p class="suave">${hoje ? DIAS[diaSemana(dia)] + ', ' : ''}${dataBR(dia)}${hoje ? '' : ` · ${esc(textoTreino(dia))}`}${treinoDe(dia).prova ? ' · 📚 prova' : ''}</p></div>
      <button data-a="dia" data-v="1" aria-label="Próximo dia" ${hoje ? 'disabled' : ''}>›</button></header>
    ${hoje ? '' : '<button class="btn azul" data-a="dia" data-v="0" style="margin-bottom:14px">Voltar para hoje</button>'}
    <section class="card painel">${barraMeta('p', '🍗 Proteína', t.p, m.prot, 'g')}${barraMeta('kcal', '🔥 Calorias', t.kcal, m.kcal, 'kcal')}
      <p class="suave">Carbo ${fmt(t.c)} g · Gordura ${fmt(t.g)} g${regs.length ? `<br>Fibra ${fmt(x.f.v)} g · Açúcar ad. ${fmt(x.aa.v)} g · Sódio ${fmt(x.na.v)} mg` : ''}${peso ? `<br>⚖️ <b>${fmt(peso.kg, 1)} kg</b>${peso.sinal ? ` · ${peso.sinal}` : ''} · <span class="t-${peso.c}">${peso.t}</span>` : ''}</p></section>${placarDia()}${cartaoAgua()}
    ${hoje ? cartaoHojeTem() : ''}${cartaoFalta(t, m)}${hoje ? cartaoFome() : ''}
    ${rapidos.length ? `<section class="card"><h2>⚡ ${REFEICOES[prox].nome} com 1 toque</h2>${rapidos.map((c) => `<button class="btn lado" data-a="usar-combo" data-v="${esc(c.id)}"><span>${esc(c.nome)}</span><small>${resumoMacros(somar(c.itens.map(parteCombo)))}</small></button>`).join('')}</section>` : ''}
    ${Object.entries(REFEICOES).map(([k, r]) => {
    const l = regs.filter((x) => x.ref === k);
    if (!l.length && k === 'livre') return '';
    return `<section class="card refeicao"><div class="ref-cab"><span class="ico">${r.ico}</span><div><h2>${r.nome}</h2>${l.length ? `<p class="suave">${resumoMacros(somar(l))}</p>` : '<p class="suave">Nada ainda</p>'}</div>
      <button class="mais" data-a="add-ref" data-v="${k}" aria-label="Adicionar em ${r.nome}">+</button></div>
      ${l.map((x) => `<button class="reg" data-a="editar-reg" data-v="${esc(x.id)}"><span>${x.qtd === 1 ? '' : `<b>${fmtQtd(x.qtd)}×</b> `}${selo(x)}${esc(x.nome)}<small>${[x.lugar, x.nota].filter(Boolean).map(esc).join(' · ')}</small></span><em>${fmt(x.kcal * x.qtd)} kcal<small>${fmt(x.p * x.qtd)} g</small></em></button>`).join('')}
      ${l.length && k !== 'lanche' ? escalaFome(dia, k) : ''}${l.length > 1 ? `<button class="btn fino" data-a="virar-combo" data-v="${k}">💾 Salvar como combo</button>` : ''}</section>`;
  }).join('')}`;
}

// Editar ou apagar algo que já foi registrado
async function editarReg(id) {
  const r = D.registros.find((x) => x.id === id), tags = tagsDe(r), ex = extrasDe(r);
  const v = await abrirDialogo(`<h2>${selo(r)}${esc(r.nome)}</h2>${r.nota ? `<p>${esc(r.nota)}</p>` : ''}
    ${campoQtd(r.qtd)}<label>Refeição<select id="f-ref">${opcoesRef(r.ref)}</select></label>
    <details><summary>Corrigir os números</summary>${camposMacros(r, 'Valores de 1 porção')}</details>${camposExtras(ex)}${campoTags(tags)}
    <button class="btn forte centro" data-r="salvar">Salvar</button><button class="btn perigo centro" data-r="apagar">Apagar</button><button class="btn centro" data-r="">Cancelar</button>`,
  (x) => x !== 'salvar' || (lerQtd() !== null && lerMacros() !== null && lerExtras() !== null));
  if (!v) return;
  if (v === 'apagar') {
    const i = D.registros.indexOf(r);
    D.registros.splice(i, 1); salvar(); desenhar();
    return avisar('Apagado.', '', () => { D.registros.splice(i, 0, r); salvar(); desenhar(); });
  }
  const novas = lerTags(), nx = lerExtras();
  if (!mesmasTags(novas, tags)) r.tags = novas;
  if (!mesmosExtras(nx, ex)) r.x = nx;
  Object.assign(r, { qtd: lerQtd(), ref: $('#f-ref').value, ...lerMacros() });
  salvar(); desenhar(); avisar('Salvo!', 'bom');
}

/* ============================================================
   TELA 2: REGISTRAR (itens, combos e colar)
   ============================================================ */
function telaRegistrar() {
  const abas = { itens: '🍽️ Itens', combos: '⚡ Combos', colar: '📸 Colar' };
  return `<header class="topo"><h1>Registrar</h1><p class="suave">Vai para ${nomeDia(dia)}${modoReg === 'itens' ? `, no ${REFEICOES[refAtual()].nome.toLowerCase()}` : ''}.</p></header>
    <div class="abas tres-abas">${Object.entries(abas).map(([k, n]) => `<button data-a="modo-reg" data-v="${k}" aria-pressed="${k === modoReg}">${n}</button>`).join('')}</div>
    ${modoReg === 'itens' ? telaItens() : modoReg === 'combos' ? telaCombos() : telaColar()}`;
}

function telaItens() {
  const lugares = ['', ...LUGARES, ...(D.itens.some((e) => !LUGARES.includes(e.lugar)) ? [LUGAR_MEU] : [])];
  return `<div class="chips" role="group" aria-label="Refeição">${Object.entries(REFEICOES).map(([k, r]) => `<button data-a="ref" data-v="${k}" aria-pressed="${k === refAtual()}">${r.ico} ${r.nome}</button>`).join('')}</div>
    <input type="search" data-c="busca" placeholder="Buscar item" aria-label="Buscar item" value="${esc(busca)}">
    <div class="chips lug" role="group" aria-label="Lugar">${lugares.map((l) => `<button data-a="lugar" data-v="${l}" aria-pressed="${l === lugarFiltro}">${l || 'Todos'}</button>`).join('')}</div>
    <div id="lista">${listaItens()}</div>
    <button class="btn" data-a="novo-item">➕ Criar item novo</button>`;
}

function linhaItem(e, comLugar) {
  return `<div class="item"><button data-a="abrir-item" data-v="${esc(e.id)}"><b>${selo(e)}${esc(e.nome)}</b><small>${comLugar ? esc(e.lugar) + ' · ' : ''}${resumoMacros(e)}</small></button>
    <button class="mais" data-a="add-item" data-v="${esc(e.id)}" aria-label="Registrar 1 ${esc(e.nome)}">+</button></div>`;
}
// Os nomes do campus são em inglês: a busca também entende português
const TRADUCAO = { aveia: 'oat', azeite: 'oil', castanha: 'nuts', cogumelo: 'mushroom', camarao: 'shrimp', peixe: 'fish', salmao: 'salmon', atum: 'tuna', queijo: 'cheese', cebola: 'onion', tomate: 'tomato', cenoura: 'carrot', salada: 'salad', sopa: 'soup', maca: 'apple', laranja: 'orange', abacaxi: 'pineapple', morango: 'strawberr', azeitona: 'olive', pepino: 'cucumber', abacate: 'avocado', couve: 'kale', milho: 'corn', frango: 'chicken', iogurte: 'yogurt', arroz: 'rice', batata: 'potato', pure: 'mashed', brocolis: 'broccoli', pao: 'roll', peru: 'turkey', porco: 'pork', feijao: 'beans', linguica: 'sausage', salsicha: 'sausage', carne: 'beef', almondega: 'meatball', macarrao: 'spaghetti', espaguete: 'spaghetti', molho: 'marinara', vagem: 'green beans', sanduiche: 'sandwich', leite: 'achocolatado', chocolate: 'achocolatado' };
const acha = (nome, p) => nome.includes(p) || (p.length > 2 && Object.entries(TRADUCAO).some(([pt, en]) => pt.startsWith(p) && nome.includes(en)));
function listaItens() {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean), cafe = refAtual() === 'cafe';
  const l = todosItens().filter((e) => (!lugarFiltro || (lugarFiltro === LUGAR_MEU ? !LUGARES.includes(e.lugar) : e.lugar === lugarFiltro))
    && palavras.every((p) => acha(semAcento(`${e.nome} ${e.lugar}`), p)));
  if (!l.length) return '<section class="card"><p>Nenhum item encontrado. Você pode criar um abaixo.</p></section>';
  // no café, os itens de café vêm primeiro; nas outras refeições, por último
  const peso = (e) => (e.quando === 'sempre' ? 1 : (e.quando === 'cafe') === cafe ? 0 : 2);
  const grupos = [...new Set(l.map((e) => e.lugar))];
  return grupos.map((g) => `<section class="card"><h2>${esc(g)}</h2>${l.filter((e) => e.lugar === g).sort((a, b) => peso(a) - peso(b)).map((e) => linhaItem(e)).join('')}</section>`).join('');
}

/* ---------- Pedaços de formulário ---------- */
const campoQtd = (q) => `<div class="qtd-rapida" role="group" aria-label="Quantidade">${[0.5, 1, 2, 3].map((x) => `<button data-a="qtd" data-v="${x}" aria-pressed="${x === q}">${fmtQtd(x)}</button>`).join('')}</div>
  <div class="passo"><span>Quantidade</span><div><button data-a="qtd-mais" data-v="-0.5" aria-label="Diminuir">−</button><input id="f-qtd" type="text" inputmode="decimal" maxlength="4" value="${String(q).replace('.', ',')}" data-c="qtd" aria-label="Quantidade"><button data-a="qtd-mais" data-v="0.5" aria-label="Aumentar">+</button></div></div><p id="f-conta" class="conta"></p>`;
function lerQtd() {
  const q = num($('#f-qtd').value);
  if (q !== null && q >= 0.1 && q <= 20) return q;
  avisar('A quantidade vai de 0,1 a 20.', 'ruim');
  return null;
}
function mudarQtd(q) {
  $('#f-qtd').value = String(limita(r1(q), 0.5, 20)).replace('.', ',');
  mostrarQtd();
}
let porcaoAberta = null; // item da janela de quantidade, para a conta ao vivo
function mostrarQtd() {
  const q = num($('#f-qtd').value);
  document.querySelectorAll('.qtd-rapida button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === q));
  if (porcaoAberta) $('#f-conta').innerHTML = q ? resumoMacros(somar([{ ...porcaoAberta, qtd: q }])) : '';
}

const NOMES_MACROS = { kcal: 'kcal', p: 'Prot. (g)', c: 'Carbo (g)', g: 'Gord. (g)' };
const camposMacros = (e, titulo) => `<p class="suave" style="margin:10px 0 0">${titulo}</p><div class="grade quatro">${MACROS.map((k) => `<label>${NOMES_MACROS[k]}<input id="f-${k}" type="text" inputmode="decimal" maxlength="6" value="${e ? String(r1(e[k])).replace('.', ',') : ''}"></label>`).join('')}</div>`;
function lerMacros() {
  const r = {};
  for (const k of MACROS) {
    const t = $(`#f-${k}`).value.trim(), v = t ? num(t) : k === 'kcal' ? null : 0;
    if (v === null || v > (k === 'kcal' ? 9999 : 999)) { avisar(`Confira o campo ${NOMES_MACROS[k]}.`, 'ruim'); return null; }
    r[k] = v;
  }
  return r;
}

async function abrirItem(id) {
  const e = porcaoAberta = acharItem(id), troca = sugerirTroca(e, refAtual()), tags = tagsDe(e);
  const p = abrirDialogo(`<h2>${selo(e)}${esc(e.nome)}</h2><p>${esc(e.lugar)} · carbo ${fmt(e.c, 1)} g · gordura ${fmt(e.g, 1)} g${textoExtras(e)}${tags.length ? `\n🏷️ ${tags.map((t) => ETIQUETAS[t]).join(', ')}` : ''}</p>${dicaTroca(troca)}${campoQtd(1)}
    <label>Refeição<select id="f-ref">${opcoesRef(refAtual())}</select></label>
    <button class="btn forte centro" data-r="ok">Registrar</button><button class="btn centro" data-r="editar">✏️ Editar item</button><button class="btn centro" data-r="">Cancelar</button>`,
  (x) => x !== 'ok' || lerQtd() !== null);
  mostrarQtd();
  const v = await p;
  porcaoAberta = null;
  if (v === 'editar') return formItem(e);
  if (v === 'troca') return abrirTroca(troca, refAtual());
  if (v === 'ok') adicionar([{ ...e, qtd: lerQtd() }], $('#f-ref').value, 'item', e.nome);
}

function adicionar(lista, ref, fonte, nome) {
  const ids = registrar(lista, { data: dia, ref, fonte });
  if (ids) depoisDeRegistrar(ids, `${nome} no ${REFEICOES[ref].nome.toLowerCase()}`);
}
function depoisDeRegistrar(ids, txt) {
  if (modoReg === 'colar' && aba === 'registrar') aba = 'hoje';
  desenhar();
  navigator.vibrate?.(35);
  const meus = D.registros.filter((r) => ids.includes(r.id)), medalhas = { ...D.medalhas }, p = somar(registrosDe(dia)).p, meta = metaDe(dia).prot;
  const bateu = dia === iso() && p >= meta && p - somar(meus).p < meta;
  const livres = temLivre(meus) ? livresDaSemana(segundaDe(dia)) : 0;
  const volta = () => { D.registros = D.registros.filter((r) => !ids.includes(r.id)); D.medalhas = medalhas; salvar(); desenhar(); };
  // item C ou D: oferece algo melhor do mesmo lugar
  const antigo = meus.length === 1 && meus[0].fonte !== 'analise' ? meus[0] : null, melhor = antigo && sugerirTroca(antigo, antigo.ref);
  if (melhor && !bateu) {
    const trocar = () => {
      const novo = registrar([{ ...paraRegistro(melhor), qtd: 1 }], { data: antigo.data, ref: antigo.ref, fonte: melhor.cadastrado ? 'item' : 'cardapio' });
      if (!novo) return;
      D.registros = D.registros.filter((r) => r !== antigo && r.id !== antigo.id);
      salvar(); desenhar();
      avisar(`Trocado por ${nomePrato(melhor)}!`, 'bom', () => { D.registros = D.registros.filter((r) => !novo.includes(r.id)); D.registros.push(antigo); salvar(); desenhar(); });
    };
    avisar(`Registrado. 💡 Melhor: ${nomePrato(melhor)}`, '', volta, trocar);
  } else if (livres > LIVRES_SEMANA) avisar(`${livres}ª refeição livre da semana. O limite é ${LIVRES_SEMANA}.`, 'ruim', volta);
  else avisar(bateu ? '🍗 Proteína do dia batida!' : txt, 'bom', volta);
  if (bateu) { confete(innerWidth / 2, innerHeight / 3, 60, 240); navigator.vibrate?.([60, 60, 120]); }
  festaMedalhas();
}

async function formItem(e) {
  const lugares = [...LUGARES, LUGAR_MEU], lug = e ? e.lugar : lugarFiltro || LUGAR_MEU, tags = e ? tagsDe(e) : [], ex = e ? extrasDe(e) : {};
  if (!lugares.includes(lug)) lugares.push(lug);
  const quando = { sempre: 'Qualquer hora', cafe: 'Café', refeicao: 'Almoço e jantar' };
  const v = await abrirDialogo(`<h2>${e ? 'Editar item' : 'Item novo'}</h2>
    <label>Nome<input id="f-nome" type="text" maxlength="60" value="${esc(e?.nome || '')}" placeholder="ex.: Sanduíche de frango"></label>
    <div class="grade dois"><label>Lugar<select id="f-lugar">${lugares.map((l) => `<option ${l === lug ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label>Quando sugerir<select id="f-quando">${Object.entries(quando).map(([k, n]) => `<option value="${k}" ${k === (e?.quando || 'sempre') ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    ${camposMacros(e, 'Valores de 1 porção')}${camposExtras(ex)}${campoTags(tags)}${e ? '' : '<p class="suave">Sem escolher etiquetas, o app tenta adivinhar pelo nome.</p>'}
    <button class="btn forte centro" data-r="ok">Salvar</button>${e ? '<button class="btn perigo centro" data-r="apagar">Apagar item</button>' : ''}<button class="btn centro" data-r="">Cancelar</button>`,
  (x) => {
    if (x !== 'ok') return true;
    if (!$('#f-nome').value.trim()) { avisar('Dê um nome para o item.', 'ruim'); return false; }
    return lerMacros() !== null && lerExtras() !== null;
  });
  if (!v) return;
  if (v === 'apagar') {
    if (!(await perguntar('Apagar item?', `${e.nome} sai da lista. O que você já registrou e os seus combos continuam iguais.`, 'Apagar'))) return;
    for (const c of D.combos) c.itens = c.itens.map((x) => (x.item === e.id ? soNumeros({ ...e, tags, x: ex, qtd: x.qtd }) : x));
    D.itens = D.itens.filter((x) => x !== e);
    if (ITENS_NOVOS.some((x) => x.id === e.id)) D.itensApagados.push(e.id);
    salvar(); desenhar(); return avisar('Item apagado.');
  }
  const novo = { nome: $('#f-nome').value.trim(), lugar: $('#f-lugar').value, quando: $('#f-quando').value, ...lerMacros() };
  const novas = lerTags(), nx = lerExtras();
  if (!mesmasTags(novas, tags)) novo.tags = novas;
  if (!mesmosExtras(nx, ex) || (e && novo.kcal !== e.kcal && Object.keys(nx).length)) novo.x = nx;
  if (e) editarItem(e, novo); else D.itens.push({ id: novoId(), ...novo });
  if (!e) { busca = ''; lugarFiltro = novo.lugar; }
  salvar(); desenhar(); avisar('Item salvo!', 'bom');
}
const soNumeros = ({ nome, lugar, kcal, p, c, g, qtd, tags, x }) => ({ nome, lugar, kcal, p, c, g, qtd, ...(tags ? { tags } : {}), ...(x ? { x } : {}) });

/* ---------- Combos ---------- */
function telaCombos() {
  return `${D.combos.map((c) => {
    const l = c.itens.map(parteCombo);
    return `<section class="card"><div class="ref-cab"><span class="ico">${REFEICOES[c.ref].ico}</span><div><h2>${esc(c.nome)}</h2><p class="suave">${resumoMacros(somar(l))}</p></div>
      <button class="mais lapis" data-a="editar-combo" data-v="${esc(c.id)}" aria-label="Editar ${esc(c.nome)}">✏️</button></div>
      <p class="partes">${l.map((x) => `${x.qtd === 1 ? '' : fmtQtd(x.qtd) + '× '}${esc(x.nome)}`).join(' + ')}</p>
      <button class="btn forte" data-a="usar-combo" data-v="${esc(c.id)}">Registrar</button></section>`;
  }).join('') || '<section class="card"><p>Nenhum combo ainda. Crie um abaixo.</p></section>'}
    <button class="btn" data-a="novo-combo">➕ Criar combo</button>`;
}

let rascCombo = null; // combo sendo editado
function pedacosCombo() {
  return `${rascCombo.itens.map((x, i) => `<div class="passo"><span>${esc(parteCombo(x).nome)}</span><div><button data-a="combo-qtd" data-i="${i}" data-v="-0.5" aria-label="Diminuir">−</button><b>${fmtQtd(x.qtd)}</b><button data-a="combo-qtd" data-i="${i}" data-v="0.5" aria-label="Aumentar">+</button></div></div>`).join('')}
    <p class="conta">${rascCombo.itens.length ? resumoMacros(somar(rascCombo.itens.map(parteCombo))) : 'Escolha os itens abaixo'}</p>`;
}
async function formCombo(c, novo) {
  rascCombo = { ...c, itens: c.itens.map((x) => ({ ...x })) };
  const v = await abrirDialogo(`<h2>${novo ? 'Combo novo' : 'Editar combo'}</h2>
    <label>Nome<input id="f-nome" type="text" maxlength="60" value="${esc(c.nome)}" placeholder="ex.: Almoço rápido"></label>
    <label>Refeição<select id="f-ref">${opcoesRef(c.ref)}</select></label>
    <div id="pedacos">${pedacosCombo()}</div>
    <label>Adicionar item<select data-c="combo-add"><option value="">Escolher...</option>${[...new Set(todosItens().map((e) => e.lugar))].map((l) => `<optgroup label="${esc(l)}">${todosItens().filter((e) => e.lugar === l).map((e) => `<option value="${esc(e.id)}">${esc(e.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <button class="btn forte centro" data-r="ok">Salvar combo</button>${novo ? '' : '<button class="btn perigo centro" data-r="apagar">Apagar combo</button>'}<button class="btn centro" data-r="">Cancelar</button>`,
  (x) => {
    if (x !== 'ok') return true;
    if (!$('#f-nome').value.trim()) { avisar('Dê um nome para o combo.', 'ruim'); return false; }
    if (!rascCombo.itens.length) { avisar('Adicione pelo menos um item.', 'ruim'); return false; }
    return true;
  });
  if (!v) return;
  if (v === 'apagar') {
    const i = D.combos.indexOf(c);
    D.combos.splice(i, 1); salvar(); desenhar();
    return avisar('Combo apagado.', '', () => { D.combos.splice(i, 0, c); salvar(); desenhar(); });
  }
  Object.assign(c, { nome: $('#f-nome').value.trim(), ref: $('#f-ref').value, itens: rascCombo.itens });
  if (novo) D.combos.push(c);
  salvar(); desenhar(); avisar('Combo salvo!', 'bom');
}
function usarCombo(id) {
  const c = D.combos.find((x) => x.id === id);
  adicionar(c.itens.map(parteCombo), c.ref, 'combo', c.nome);
}
// Transforma o que você comeu numa refeição em combo
function virarCombo(ref) {
  const itens = registrosDe(dia).filter((r) => r.ref === ref).map((r) => {
    const e = acharItem(r.item);
    return e && MACROS.every((k) => e[k] === r[k]) ? { item: r.item, qtd: r.qtd } : soNumeros(r);
  });
  formCombo({ id: novoId(), nome: '', ref, itens }, true);
}

/* ============================================================
   TELA 3: AJUSTES
   ============================================================ */
function telaAjustes() {
  const campo = (k, nome) => `<label>${nome}<input type="text" inputmode="numeric" maxlength="4" data-c="meta" data-k="${k}" value="${D.metas[k]}"></label>`;
  return `<header class="topo"><h1>Ajustes</h1></header>
    <button class="btn" data-a="aba" data-v="perfil" style="margin-bottom:14px">❤️ Meu perfil de saúde</button>
    <section class="card"><h2>🎯 Metas do dia</h2><p class="suave">Mudar aqui vale de hoje em diante. Os dias passados não mudam.<br>${S ? '🔗 Ligado ao Dario Bombado: o treino do dia escolhe a meta.' : 'Sem dados do Dario Bombado ainda: de segunda a sexta vale a meta de treino. Abra o app de treino uma vez para ligar os dois.'}</p>
      <div class="grade">${campo('treino', 'kcal com treino')}${campo('descanso', 'kcal descanso')}${campo('prot', 'Proteína (g)')}</div></section>
    ${cartoesCardapio()}${cartaoConta()}<section class="card"><h2>💾 Backup</h2>
      <p class="suave" style="margin:6px 0 14px">${syncLigado() && lerConta() ? 'Com a conta conectada, seus dados já ficam na nuvem. O backup é uma segurança extra.' : 'Seus dados ficam só neste celular. Exporte uma vez por semana e guarde no Google Drive.'}</p>
      <p style="margin-bottom:12px">Último backup: ${D.ultimoBackup ? dataBR(D.ultimoBackup) : 'nunca'}</p>
      <button class="btn forte" data-a="exportar">Exportar dados</button><button class="btn" data-a="importar">Importar backup</button>
      <input id="arquivo" type="file" accept=".json,application/json" hidden></section>
    <section class="card"><h2>📲 Instalar no celular</h2>${instalado() ? '<p class="suave">O app já está instalado neste aparelho.</p>'
    : pedidoInstalar ? '<button class="btn forte" data-a="instalar" style="margin-top:12px">Instalar app</button>'
      : TEXTO_INSTALAR}</section>
    <p class="suave" style="text-align:center;margin-bottom:10px">Dario Fit, versão ${self.VERSAO}</p><button class="btn" data-a="procurar-versao">🔄 Procurar atualização</button>`;
}

let pedidoInstalar = null;
const instalado = () => matchMedia('(display-mode: standalone)').matches;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; if (aba === 'ajustes') desenhar(); });
addEventListener('appinstalled', () => { pedidoInstalar = null; avisar('App instalado!', 'bom'); if (aba === 'ajustes') desenhar(); });

function exportar() {
  D.ultimoBackup = iso();
  salvar();
  guardarArquivo(`dario-fit-${iso()}.json`, JSON.stringify(D, null, 2));
  desenhar();
  avisar('Backup baixado. Guarde no Google Drive!', 'bom');
}
async function importar(arquivo) {
  let novo;
  try {
    novo = conferir(JSON.parse(await arquivo.text()));
  } catch (e) {
    return avisar('Este arquivo não é um backup do Dario Fit. Nada foi alterado.', 'ruim');
  }
  if (!(await perguntar('Substituir seus dados?', `O backup tem ${novo.registros.length} registros, ${novo.itens.length} itens e ${novo.combos.length} combos.\nTudo que está no app agora será trocado por ele${syncLigado() && lerConta() ? ', também nos seus outros celulares' : ''}.`, 'Importar'))) return;
  const antes = D;
  D = novo;
  if (!salvar()) { D = antes; return; }
  desenhar(true);
  avisar('Backup importado!', 'bom');
  festaMedalhas();
}

/* ============================================================
   AVISOS, JANELAS E DESENHO DA TELA
   ============================================================ */
let relogioAviso, desfazer = null, trocarPor = null;
// tipo: '' | bom | ruim. Com a função volta, aparece o botão Desfazer; com troca, o botão Trocar.
function avisar(txt, tipo = '', volta = null, troca = null) {
  const a = $('#aviso');
  desfazer = volta; trocarPor = troca;
  a.innerHTML = `<span>${esc(txt)}</span>${troca ? '<button class="sim" data-a="trocar">Trocar</button>' : ''}${volta ? '<button data-a="desfazer">Desfazer</button>' : ''}`;
  a.className = `ver ${tipo} ${volta ? 'acao' : ''}`;
  // dentro da janela aberta, senão ele ficaria escondido atrás dela
  ($('#dialogo').open ? $('#dialogo') : document.body).append(a);
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { a.className = ''; }, troca ? 9000 : volta ? 5000 : 2800);
}

// Abre uma janela e devolve o valor do botão tocado ('' se cancelar).
// pode(valor) devolvendo false mantém a janela aberta (campo errado).
function abrirDialogo(html, pode = () => true) {
  const d = $('#dialogo');
  document.body.append($('#aviso'));
  d.innerHTML = html;
  d.showModal();
  d.scrollTop = 0;
  return new Promise((ok) => {
    const responder = (v) => { if (!pode(v)) return; document.body.append($('#aviso')); if (d.open) d.close(); ok(v); };
    d.onclick = (e) => {
      const b = e.target.closest('button[data-r]');
      if (b) responder(b.dataset.r);
      else if (e.target === d) responder('');
    };
    d.oncancel = () => { document.body.append($('#aviso')); ok(''); }; // botão "voltar" do Android
  });
}
const perguntar = async (titulo, texto, sim) => (await abrirDialogo(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
  <button class="btn forte centro" data-r="sim">${esc(sim)}</button><button class="btn centro" data-r="">Cancelar</button>`)) === 'sim';

const TELAS = { hoje: telaHoje, registrar: telaRegistrar, cardapio: telaCardapio, evolucao: telaEvolucao, medalhas: telaMedalhas, resumos: telaResumos, ajustes: telaAjustes, perfil: telaPerfil };
const ABA_MAE = { medalhas: 'evolucao', resumos: 'evolucao', perfil: 'ajustes' }; // telas sem botão próprio
function desenhar(proTopo) {
  const y = scrollY;
  $('#app').innerHTML = TELAS[aba]();
  document.querySelectorAll('#nav button').forEach((b) => {
    if (b.dataset.v === (ABA_MAE[aba] || aba)) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  setTimeout(() => document.querySelectorAll('[data-larg]').forEach((i) => { i.style.width = i.dataset.v + '%'; larguras[i.dataset.larg] = i.dataset.v; }), 30);
  scrollTo(0, proTopo ? 0 : y);
}

/* ============================================================
   O QUE CADA BOTÃO FAZ (data-a="...")
   ============================================================ */
const ACOES = {
  aba: (d) => { if (trocarPor) $('#aviso').className = ''; if (d.v === 'registrar') refEscolhida = null; if (d.v === 'cardapio') refCard = null; if (d.v === 'evolucao') semanaEv = null; aba = d.v; desenhar(true); },
  dia: (d) => { const n = +d.v ? somaDias(dia, +d.v) : iso(); if (n <= iso()) { dia = n; desenhar(true); } },
  'add-ref': (d) => { refEscolhida = d.v; aba = 'registrar'; if (modoReg === 'colar') modoReg = 'itens'; desenhar(true); },
  'ver-nota': verNota,
  agua: (d) => beber(+d.v),
  trocar: () => { const f = trocarPor; trocarPor = desfazer = null; f?.(); },
  tag: (d, b) => {
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    b.closest('.editor-tags').querySelector('summary small').textContent = lerTags().map((t) => ETIQUETAS[t]).join(', ') || 'nenhuma';
  },
  'tag-previa': (d, b) => {
    const x = previa[d.i], liga = !x.tags.includes(d.v);
    x.tags = liga ? [...x.tags, d.v] : x.tags.filter((t) => t !== d.v);
    b.setAttribute('aria-pressed', liga);
    b.closest('.editor-tags').querySelector('summary small').textContent = x.tags.map((t) => ETIQUETAS[t]).join(', ') || 'nenhuma';
  },
  livre: formLivre,
  fome: (d) => {
    const x = (D.fome[dia] ||= {}), v = +d.v;
    if (x[d.k] === v) delete x[d.k]; else x[d.k] = v;
    if (!Object.keys(x).length) delete D.fome[dia];
    salvar(); desenhar();
  },
  semana: (d) => { const s = somaDias(semanaEv || segundaDe(iso()), +d.v); if (s <= segundaDe(iso())) { semanaEv = s; desenhar(); } },
  'ver-dia': (d) => { dia = d.v; aba = 'hoje'; desenhar(true); },
  'abrir-resumo': (d) => abrirResumo(d.v),
  'fechar-resumo': () => $('#resumo').close(),
  'proxima-tela': proximaTela,
  'editar-reg': (d) => editarReg(d.v),
  'virar-combo': (d) => virarCombo(d.v),
  'modo-reg': (d) => { modoReg = d.v; desenhar(true); },
  ref: (d) => { refEscolhida = d.v; desenhar(); },
  lugar: (d) => { lugarFiltro = d.v; desenhar(); },
  'add-item': (d) => { const e = acharItem(d.v); adicionar([e], refAtual(), 'item', e.nome); },
  'abrir-item': (d) => abrirItem(d.v),
  'novo-item': () => formItem(null),
  qtd: (d) => mudarQtd(+d.v),
  'qtd-mais': (d) => mudarQtd((num($('#f-qtd').value) ?? 1) + +d.v),
  'usar-combo': (d) => usarCombo(d.v),
  'editar-combo': (d) => formCombo(D.combos.find((c) => c.id === d.v)),
  'novo-combo': () => formCombo({ id: novoId(), nome: '', ref: refAtual(), itens: [] }, true),
  'combo-qtd': (d) => {
    const x = rascCombo.itens[d.i], q = r1(x.qtd + +d.v);
    if (q <= 0) rascCombo.itens.splice(d.i, 1); else x.qtd = Math.min(q, 20);
    $('#pedacos').innerHTML = pedacosCombo();
  },
  'modo-card': (d) => { modoCard = d.v; desenhar(); },
  'lugar-card': (d) => { lugarCard = d.v; tudoCard = false; desenhar(); },
  'ref-card': (d) => { refCard = d.v; tudoCard = false; desenhar(); },
  'tudo-card': () => { tudoCard = true; desenhar(); },
  'recarregar-card': () => { buscarDia(true); desenhar(); },
  'ver-fav': (d) => { lugarCard = d.v; refCard = d.k; modoCard = 'lista'; tudoCard = false; buscaCard = ''; aba = 'cardapio'; desenhar(true); },
  'add-prato': (d) => { const p = pratosNaTela[d.i]; registrarPratos([p], refCardAtual(), nomePrato(p)); },
  'abrir-prato': (d) => abrirPrato(pratosNaTela[d.i]),
  'usar-opcao': (d) => registrarPratos(opcoesCard[d.i].l, refCardAtual(), 'Refeição registrada'),
  'tirar-lista': (d) => {
    const i = +d.i, [x] = D[d.k].splice(i, 1);
    salvar(); desenhar();
    avisar(`${x} saiu da lista.`, '', () => { D[d.k].splice(i, 0, x); salvar(); desenhar(); });
  },
  'por-lista': (d) => {
    const v = $(`#novo-${d.k}`).value.trim();
    if (!v) return avisar('Escreva o nome primeiro.');
    if (!D[d.k].some((x) => limpo(x) === limpo(v))) D[d.k].push(v);
    salvar(); desenhar(); avisar('Salvo!', 'bom');
  },
  'colar-area': async () => {
    try { textoColado = await navigator.clipboard.readText(); } catch (e) { return avisar('Segure o dedo no campo e toque em Colar.'); }
    $('#colado').value = textoColado;
    lerColado();
  },
  'ler-analise': lerColado,
  'copiar-formato': copiarFormato,
  'tirar-previa': (d) => { previa.splice(d.i, 1); if (!previa.length) previa = null; desenhar(); },
  'confirmar-previa': confirmarPrevia,
  'cancelar-previa': () => { previa = null; desenhar(true); },
  desfazer: () => { const f = desfazer; desfazer = null; f?.(); avisar('Desfeito.'); },
  'sync-agora': () => sincronizar(),
  'sair-conta': sairConta,
  exportar,
  importar: () => $('#arquivo').click(),
  instalar: async () => { const p = pedidoInstalar; pedidoInstalar = null; await p?.prompt(); desenhar(); },
  'procurar-versao': procurarVersao,
  'trocar-versao': () => registro?.waiting?.postMessage('trocar'),
};
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-a]');
  if (b) ACOES[b.dataset.a](b.dataset, b);
});
document.addEventListener('focusin', (ev) => { if (ev.target.matches('input[inputmode]')) ev.target.select(); });
document.addEventListener('input', (ev) => {
  const c = ev.target, t = c.dataset.c;
  if (t === 'busca') { busca = c.value; $('#lista').innerHTML = listaItens(); }
  else if (t === 'busca-card') { buscaCard = c.value; $('#pratos').innerHTML = listaPratos(menuDe(lugarCard) ? pratosDe(lugarCard, refCardAtual()) : reserva(lugarCard, refCardAtual())); }
  else if (t === 'colado') textoColado = c.value;
  else if (t === 'previa') mudarPrevia(c);
  else if (t === 'qtd') mostrarQtd();
});
document.addEventListener('change', (ev) => {
  const c = ev.target, t = c.dataset.c;
  if (c.id === 'arquivo') { const f = c.files[0]; c.value = ''; if (f) importar(f); return; }
  if (t === 'combo-add' && c.value) {
    const ja = rascCombo.itens.find((x) => x.item === c.value);
    if (ja) ja.qtd = Math.min(ja.qtd + 1, 20); else rascCombo.itens.push({ item: c.value, qtd: 1 });
    c.value = '';
    $('#pedacos').innerHTML = pedacosCombo();
  } else if (t === 'meta') {
    const k = c.dataset.k, v = num(c.value), [a, b] = k === 'prot' ? [30, 500] : [1000, 8000];
    if (v === null || v < a || v > b) avisar(`Use um número de ${fmt(a)} a ${fmt(b)}.`, 'ruim');
    else { D.metas[k] = Math.round(v); salvar(); avisar('Meta salva!', 'bom'); }
    c.value = D.metas[k];
  }
});

// Voltou para o app: se virou o dia, a tela vai para o dia novo
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  lerTreino(); // pode ter mudado no app de treino
  if (hojeVisto !== iso()) { if (dia === hojeVisto) dia = iso(); hojeVisto = iso(); refEscolhida = refCard = null; if (!$('#dialogo').open) { desenhar(true); resumoAutomatico(); } } else if (aba === 'hoje' && !document.querySelector('dialog[open]')) desenhar();
  buscarDia();
  registro?.update().catch(() => {});
});

/* ============================================================
   VERSÃO NOVA DO APP (seus dados não são tocados)
   ============================================================ */
let registro = null;
const mostrarVersaoNova = () => { $('#nova').hidden = false; };
function acompanhar(w) {
  w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) mostrarVersaoNova(); });
}
async function procurarVersao() {
  if (!registro) return avisar('Abra o app pelo endereço dele para atualizar.');
  avisar('Procurando...');
  try { await registro.update(); } catch (e) { return avisar('Sem internet agora. Tente de novo depois.'); }
  if (registro.waiting) return mostrarVersaoNova();
  avisar(registro.installing ? 'Baixando a versão nova...' : `Você já está na mais nova (${self.VERSAO}).`, 'bom');
}
desenhar(true);
buscarDia();
festaMedalhas().then(resumoAutomatico);
navigator.storage?.persist?.().catch(() => {}); // pede ao Android para não apagar os dados sozinho
if ('serviceWorker' in navigator) {
  let tinha = !!navigator.serviceWorker.controller;
  let recarregando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha) { tinha = true; return; } // primeira instalação: nada para trocar
    if (recarregando) return;
    recarregando = true;
    const d = document.querySelector('dialog[open]');
    if (d) d.addEventListener('close', () => location.reload(), { once: true });
    else location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
    registro = r;
    if (r.waiting) r.waiting.postMessage('trocar');
    acompanhar(r.installing);
    r.addEventListener('updatefound', () => acompanhar(r.installing));
  }).catch(() => {});
}
