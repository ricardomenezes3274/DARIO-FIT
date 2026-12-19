'use strict';

/* ============================================================
   CARDÁPIO DO VT
   O site do VT não atende servidores de nuvem, então o computador
   busca o cardápio (computador/buscar.ps1) e deixa um arquivo por
   dia no GitHub. O app só lê esse arquivo.
   ============================================================ */
const FONTE = 'https://raw.githubusercontent.com/ricardomenezes3274/DARIO-FIT/dados/';
const LOCAIS = { D2: 15, Owens: 39, 'Turner Place': 14, 'West End': 16 };
const CHAVE_CARD = 'dario-fit-cardapio'; // separado dos seus dados: pode ser apagado sem perder nada
const VALE = 3600e3;                     // depois de 1 h confere se há versão nova

/* ---------- Guardar no celular ---------- */
// C = { data, hora (da busca no VT), lido, menus, nutri }
// menus[lugar] = { refs: [[nome da refeição, [posições]]], pratos: [{ id, porcao, un, nome, secao, desc }] }
// nutri["id*porcao"] = [kcal, proteína, carbo, gordura, fibra, açúcar adicionado, sódio, ferro, vitamina C, vitamina D], ou 0 quando o VT não informa
let C = { data: '', hora: 0, lido: 0, menus: {}, nutri: {} };
try {
  const c = JSON.parse(localStorage.getItem(CHAVE_CARD));
  if (c && c.data && c.menus && c.nutri) C = c;
} catch (e) { /* começa vazio */ }
const menuDe = (lugar) => (C.data === iso() ? C.menus[lugar] || null : null);

/* ---------- Buscar ---------- */
let estadoCard = ''; // '' | 'buscando' | 'ok' | 'falta' (o computador não buscou hoje) | 'erro'
async function buscarDia(forcar) {
  if (estadoCard === 'buscando') return;
  const data = iso();
  if (!forcar && C.data === data && Date.now() - C.lido < VALE) { estadoCard = 'ok'; return; }
  estadoCard = 'buscando';
  try {
    const r = await fetch(`${FONTE}${data}.json`, { cache: 'no-cache', signal: AbortSignal.timeout(20000) });
    if (r.status === 404) estadoCard = 'falta';
    else {
      if (!r.ok) throw new Error('resposta ' + r.status);
      const j = await r.json();
      if (j?.data !== data || !j.nutri || !Object.keys(LOCAIS).every((l) => Array.isArray(j.lugares?.[l]?.refs) && Array.isArray(j.lugares[l].pratos))) throw new Error('arquivo estranho');
      C = { data, hora: +j.hora || 0, lido: Date.now(), menus: j.lugares, nutri: j.nutri };
      try { localStorage.setItem(CHAVE_CARD, JSON.stringify(C)); } catch (e) { localStorage.removeItem(CHAVE_CARD); }
      estadoCard = 'ok';
    }
  } catch (e) { estadoCard = 'erro'; }
  if ((aba === 'hoje' || aba === 'cardapio') && !$('#dialogo').open) desenhar();
}
// "1/2" -> 0.5, "1 1/2" -> 1.5
const valorPorcao = (t) => t.split(/\s+/).reduce((s, p) => { const [a, b] = p.split('/'); return s + (b ? a / b : +a); }, 0);
const chaveNutri = (p) => `${p.id}*${p.porcao}`;
/* ---------- Entender os pratos ---------- */
const REF_VT = { breakfast: 'cafe', brunch: 'cafe almoco', lunch: 'almoco', dinner: 'jantar', 'late night': 'jantar lanche' };
const refsDoNome = (nome) => Object.entries(REF_VT).filter(([k]) => nome.toLowerCase().includes(k)).flatMap(([, v]) => v.split(' '));
// Pratos de um lugar numa refeição, já com os números (kcal null = o VT não informou)
function pratosDe(lugar, ref) {
  const m = menuDe(lugar);
  if (!m) return [];
  const todas = ref === 'lanche' || ref === 'livre', pos = new Set();
  for (const [nome, l] of m.refs) { const r = refsDoNome(nome); if (todas || !r.length || r.includes(ref)) l.forEach((i) => pos.add(i)); }
  return [...pos].map((i) => {
    const p = m.pratos[i], n = C.nutri[chaveNutri(p)];
    return { ...p, i, lugar, kcal: n ? n[0] : null, p: n ? n[1] : 0, c: n ? n[2] : 0, g: n ? n[3] : 0, ...(n && n.length > 4 ? { x: extrasDaLista(n.slice(4)) || undefined } : {}) };
  });
}
const porcaoTxt = (p) => `${p.porcao} ${p.un.toLowerCase().replace('ounces', 'oz').replace('ozl', 'oz')}`;

// O que você não come (em português) -> como aparece no cardápio
const NAO_EN = { ovo: 'eggs?|omelett?e?s?|frittatas?|quiches?', ovos: 'eggs?|omelett?e?s?|frittatas?|quiches?', bagel: 'bagels?', banana: 'bananas?', 'pasta de amendoim': 'peanut butter|pb j|pbj', amendoim: 'peanuts?' };
function naoComo(p) {
  const t = limpo(`${p.nome} ${p.desc || ''}`);
  return D.naoComo.some((x) => {
    const l = limpo(x);
    return l && new RegExp(`\\b(${NAO_EN[l] || [l, TRADUCAO[l]].filter(Boolean).map((y) => y + '(s|es|y|ies)?').join('|')})\\b`).test(t);
  });
}
const combina = (nome, fav) => { const n = limpo(nome), f = limpo(fav); return !!f && f.split(' ').every((x) => acha(n, x)); };
const ehFavorito = (nome) => D.favoritos.some((f) => combina(nome, f));

/* ---------- Hoje tem 🔥 ---------- */
const FIM_REF = { cafe: 10.5, almoco: 15, jantar: 21.5 };
function hojeTem() {
  const agora = new Date().getHours() + new Date().getMinutes() / 60, r = [];
  for (const f of D.favoritos) for (const lugar in LOCAIS) {
    const m = menuDe(lugar);
    if (!m) continue;
    const refs = new Set();
    for (const [nome, l] of m.refs) if (l.some((i) => combina(m.pratos[i].nome, f) && !naoComo(m.pratos[i]))) refsDoNome(nome).forEach((x) => refs.add(x));
    const ainda = Object.keys(FIM_REF).filter((x) => refs.has(x) && FIM_REF[x] > agora);
    if (ainda.length) r.push({ f, lugar, refs: ainda });
  }
  return r;
}
function cartaoHojeTem() {
  const l = hojeTem();
  return l.length ? `<section class="card tem"><h2>Hoje tem 🔥</h2>${l.map((x) => `<button data-a="ver-fav" data-v="${x.lugar}" data-k="${x.refs[0]}"><b>${esc(x.f)}</b><span>${x.lugar} · ${x.refs.map((r) => REFEICOES[r].nome.toLowerCase()).join(' e ')}</span></button>`).join('')}</section>` : '';
}

/* ============================================================
   O QUE EU COMO AGORA?
   ============================================================ */
const FORA = /cookie|cake(?!s? ?\w*pan)|brownie|mousse|\bpie\b|cobbler|muffin|donut|danish|crepe|gelato|sorbet|ice cream|candy|crispy treat|syrup|honey$|jelly|raisin|cranberr|granola|cereal|chex|pebbles|chips|gravy|sauce|dressing|mayonnaise|\bbutter$|cream cheese|queso|crumbles|\bbits\b|crouton|shredded|crumbled|parmesan cheese$|tortilla(?!.*soup)|\bbun\b/;
const FORA_SECAO = /condiment|dressing|topping|sauce|cake|cookie|brownie|cobbler|dessert|gelato|grab n go|sweets|crepe|cereal|yogurt bar|pastries|cheeses|bread options|gluten free breakfast|cold items|noodle bowl/;
const VEG = /broccoli|carrot|green bean|asparagus|cabbage|okra|brussel|bok choy|vegetable|spinach|cauliflower|zucchini|squash|kale|collard|root veg/;
const FRUTA = /apple(?! juice)|orange(?! juice)|pineapple|grape(?! jelly)|melon|cantaloupe|honeydew|strawberr|blueberr|peach/;
const PAO = /\broll\b|\brolls\b|bread|breadstick|baguette|ciabatta|challah|boule|biscuit|toast/;

const GOSTA = /milk chocolate|chocolate milk|biscuit|sausage(?! gravy)|rotisserie/; // ganham um empurrãozinho
function papel(p, ref) {
  const n = limpo(p.nome), s = limpo(p.secao);
  if (p.kcal === null || naoComo(p)) return null;
  if (/^(milk|.*\bmilk\b)/.test(n) && p.kcal >= 80 && p.p >= 6) return 'bebida';
  if (/yogurt/.test(n) && !/sauce|granola|parfait/.test(n)) return 'iogurte';
  if (ref !== 'cafe' && /waffle|pancake|oatmeal|overnight oats/.test(n)) return null;
  if (/pot pie/.test(n)) return 'principal';
  if (FORA.test(n) || FORA_SECAO.test(s) || /beverage/.test(s)) return null;
  if (VEG.test(n) && !/rice|soup|ragu|chicken|beef|pork|tofu/.test(n) && p.kcal >= 15 && p.kcal <= 180) return 'verdura';
  if (FRUTA.test(n) && p.kcal >= 40 && p.kcal <= 140) return 'fruta';
  if (!PAO.test(n) && (p.p >= 12 || (p.p >= 3 && p.kcal > 0 && (p.p * 4) / p.kcal >= 0.28))) return 'principal';
  if (p.kcal >= 60 && p.kcal <= 450 && (p.c * 4) / p.kcal >= 0.35 && p.p < 12 && !/burger|hot dog|corn dog|salad/.test(n)) return 'acompanha';
  return null;
}

// Quanto esta refeição deveria cobrir do que falta: divide com as refeições que ainda vêm
function alvoDaRefeicao(ref) {
  const hoje = iso(), regs = registrosDe(hoje), t = somar(regs), m = metaDe(hoje);
  const fk = m.kcal - t.kcal, fp = m.prot - t.p, peso = { cafe: 0.28, almoco: 0.36, jantar: 0.36 };
  const ordem = Object.keys(peso), feita = (r) => regs.some((x) => x.ref === r);
  let parte;
  if (peso[ref]) {
    const depois = ordem.slice(ordem.indexOf(ref) + 1).filter((r) => !feita(r));
    parte = peso[ref] / (peso[ref] + depois.reduce((s, r) => s + peso[r], 0));
  } else parte = refeicaoDaHora() !== 'lanche' || !feita('jantar') ? 0.2 : 1; // lanche antes do jantar é pequeno
  return { fk, fp, k: limita(fk * parte, 250, 1100), p: limita(fp * parte, 10, 75) };
}

function montarPratos(pratos, alvo, lugar, ref) {
  const g = { principal: [], acompanha: [], verdura: [], fruta: [], bebida: [], iogurte: [] };
  for (const p of pratos) {
    const x = papel(p, ref), n = limpo(p.nome);
    // marca aqui o que a conta usa milhares de vezes
    if (x) g[x].push({ ...p, n, verde: x === 'verdura' || x === 'fruta', q: limita(qualidade(p)?.n ?? 0, -5, 5), bonus: (ehFavorito(p.nome) ? 5 : 0) + (GOSTA.test(n) ? 4 : 0), balcao: limpo(p.secao).split(' ')[0] });
  }
  const usar = (p, q) => ({ ...p, qtd: q });
  // quantas porções faz sentido pegar: pedaços de até 2 oz podem repetir
  const pequeno = (p) => /oz/i.test(p.un) && valorPorcao(p.porcao) <= 2 && !/bacon/.test(p.n);
  const qtds = (p) => (pequeno(p) ? (p.p <= 6 ? [2, 3, 4] : [1, 2, 3, 4]) : p.p <= 45 && p.kcal <= 450 ? [1, 2] : [1]);
  const bom = (p) => p.p * 4 - Math.max(0, p.g * 9 - p.kcal * 0.4) + p.bonus * 15 + p.q * 12;
  const principais = g.principal.sort((a, b) => bom(b) - bom(a)).slice(0, 18).flatMap((p) => qtds(p).map((q) => usar(p, q)));
  const lados = g.acompanha.sort((a, b) => a.g / a.kcal - a.bonus / 10 - (b.g / b.kcal - b.bonus / 10)).slice(0, 10).flatMap((p) => (p.kcal <= 320 ? [1, 2] : [1]).map((q) => usar(p, q)));
  const duplas = [[]];
  lados.forEach((a, i) => { duplas.push([a]); lados.slice(i + 1).forEach((b) => { if (b.id !== a.id && a.qtd === 1 && b.qtd === 1) duplas.push([a, b]); }); });
  const extras = [];
  const verdes = [[], ...g.verdura.slice(0, 4).map((p) => [usar(p, 1)]), ...g.fruta.slice(0, 2).map((p) => [usar(p, 1)])];
  const bebidas = [[], ...g.bebida.filter((p) => /chocolate|whole|skim/.test(p.n) && !/soy/.test(p.n)).map((p) => [usar(p, 1)]),
    ...g.iogurte.filter((p) => /greek/.test(p.n)).map((p) => [usar(p, valorPorcao(p.porcao) <= 1 && /oz/i.test(p.un) ? 6 : 1)])];
  for (const v of verdes) for (const b of bebidas) extras.push([...v, ...b]);

  const nota = (l) => {
    let k = 0, pr = 0, gd = 0, verde = 0, bonus = 0, repete = 0, qual = 0;
    for (const x of l) { k += x.kcal * x.qtd; pr += x.p * x.qtd; gd += x.g * x.qtd; if (x.verde) verde = 6; bonus += x.bonus; qual += x.q * x.kcal * x.qtd; if (x.qtd > 2 && !/yogurt/.test(x.n)) repete += 3; }
    let balcoes = 1; // fora do D2, cada balcão é uma fila
    if (lugar !== 'D2') for (let i = 1; i < l.length; i++) if (l[i].balcao !== l[0].balcao) balcoes++;
    return 100 - (Math.abs(k - alvo.k) / alvo.k) * (k > alvo.k ? 85 : 60) - (Math.max(0, alvo.p - pr) / alvo.p) * 70
      - (Math.max(0, pr - alvo.p * 1.5) / alvo.p) * 15 - Math.max(0, (gd * 9) / (k || 1) - 0.35) * 50
      + verde + (qual / (k || 1)) * 5 + Math.min(12, bonus) - (balcoes - 1) * 7 - l.length * 1.5 - repete;
  };
  const melhores = new Map(); // principal + 1º acompanhamento -> melhor combinação
  for (const pr of principais.length ? principais : [null]) {
    const completo = pr && pr.kcal >= 400 && pr.c >= 25; // sanduíche, wrap, massa: no máximo 1 acompanhamento
    for (const d of duplas) {
      if (completo && d.length > 1) continue;
      for (const e of extras) {
        const l = pr ? [pr, ...d, ...e] : [...d, ...e];
        if (!l.length) continue;
        const n = nota(l), k = (pr ? pr.n : '') + '|' + (d[0]?.n || '');
        if (!(melhores.get(k)?.n >= n)) melhores.set(k, { n, l, pr: pr?.n });
      }
    }
  }
  const ordem = [...melhores.values()].sort((a, b) => b.n - a.n), r = [];
  for (const o of ordem) if (r.length < 3 && !r.some((x) => x.pr === o.pr)) r.push(o); // principais diferentes primeiro
  for (const o of ordem) if (r.length < 3 && !r.includes(o) && o.n > 30) r.push(o);
  return r.sort((a, b) => b.n - a.n).map((o) => ({ ...o, t: somar(o.l) }));
}
/* ============================================================
   TELA CARDÁPIO
   ============================================================ */
let lugarCard = 'D2', refCard = null, modoCard = 'lista', buscaCard = '', tudoCard = false, opcoesCard = [];
const refCardAtual = () => refCard || refeicaoDaHora();

// Itens pré-cadastrados no mesmo formato, para quando não há cardápio do dia
const reserva = (lugar, ref) => todosItens().filter((e) => e.lugar === lugar && (e.quando === 'sempre' || (e.quando === 'cafe') === (ref === 'cafe')))
  .map((e) => ({ ...e, desc: '', secao: e.lugar, porcao: '1', un: 'porção', cadastrado: true, nome: e.id === 'achoco' ? 'Milk, Chocolate' : e.nome, mostra: e.nome }));
const nomePrato = (p) => p.mostra || p.nome;
const nomeRegistro = (p) => (p.cadastrado ? p.mostra : `${p.nome} (${porcaoTxt(p)})`);

function telaCardapio() {
  const ref = refCardAtual(), m = menuDe(lugarCard), st = estadoCard;
  const buscando = st === 'buscando';
  let aviso = '', pratos = pratosDe(lugarCard, ref);
  const usaReserva = !m && !buscando;
  if (usaReserva) pratos = reserva(lugarCard, ref);
  if (st === 'erro' || st === 'falta') aviso = `<section class="card alerta"><h2>${st === 'erro' ? '⚠️ Sem conexão com o cardápio' : '💻 Cardápio de hoje ainda não chegou'}</h2><p class="suave">${st === 'falta' ? 'Ligue seu computador: ele busca o cardápio sozinho. ' : ''}${m ? 'Mostrando o que já estava guardado hoje.' : 'Mostrando os itens já cadastrados.'}</p><button class="btn" data-a="recarregar-card">Tentar de novo</button></section>`;
  let corpo;
  if (buscando && (!m || pratos.every((p) => p.kcal === null))) corpo = '<section class="card carregando"><span>🍽️</span><p>Buscando o cardápio...</p></section>';
  else if (m && !m.pratos.length) corpo = `<section class="card"><h2>😴 ${lugarCard} sem cardápio hoje</h2><p class="suave">O VT não publicou nada para este dia. Deve estar fechado.</p></section>`;
  else if (!pratos.length) corpo = `<section class="card"><h2>Nada de ${REFEICOES[ref].nome.toLowerCase()} aqui hoje</h2><p class="suave">${m ? `Neste lugar hoje tem: ${[...new Set(m.refs.flatMap(([n, l]) => (l.length ? refsDoNome(n) : [])))].map((r) => REFEICOES[r].nome.toLowerCase()).join(', ') || 'outra refeição'}.` : 'Nenhum item cadastrado para esta refeição.'}</p></section>`;
  else corpo = modoCard === 'lista' ? `<input type="search" data-c="busca-card" placeholder="Buscar prato" aria-label="Buscar prato" value="${esc(buscaCard)}"><div id="pratos">${listaPratos(pratos)}</div>` : telaAgora(pratos, ref);

  return `<header class="topo"><h1>Cardápio de hoje</h1><p class="suave">${DIAS[diaSemana(iso())]}, ${dataBR(iso())}${m ? ` · atualizado às ${new Date(C.hora).toTimeString().slice(0, 5)}` : ''}</p></header>
    <div class="abas tres-abas"><button data-a="modo-card" data-v="lista" aria-pressed="${modoCard === 'lista'}">📋 Pratos</button><button data-a="modo-card" data-v="agora" aria-pressed="${modoCard === 'agora'}">🤔 O que eu como?</button></div>
    <div class="chips lug linha" role="group" aria-label="Lugar">${Object.keys(LOCAIS).map((l) => `<button data-a="lugar-card" data-v="${l}" aria-pressed="${l === lugarCard}">${l}</button>`).join('')}</div>
    <div class="chips linha" role="group" aria-label="Refeição">${['cafe', 'almoco', 'jantar', 'lanche'].map((k) => `<button data-a="ref-card" data-v="${k}" aria-pressed="${k === ref}">${REFEICOES[k].ico} ${REFEICOES[k].nome}</button>`).join('')}</div>
    ${aviso}${corpo}`;
}

let pratosNaTela = [];
function listaPratos(pratos) {
  const palavras = limpo(buscaCard).split(' ').filter(Boolean);
  const l = pratos.filter((p) => palavras.every((x) => acha(limpo(`${nomePrato(p)} ${p.secao}`), x))).sort((a, b) => (b.kcal !== null) - (a.kcal !== null) || b.p - a.p);
  const ver = tudoCard || palavras.length ? l : l.slice(0, 30);
  pratosNaTela = ver;
  return `<section class="card">${ver.map((p, i) => `<div class="item ${naoComo(p) ? 'nao' : ''}"><button data-a="abrir-prato" data-i="${i}"><b>${selo(p)}${ehFavorito(nomePrato(p)) ? '⭐ ' : ''}${esc(nomePrato(p))}</b><small>${p.cadastrado ? '' : `${esc(porcaoTxt(p))} · `}${p.kcal === null ? 'sem dados de nutrição' : resumoMacros(p)}${naoComo(p) ? ' · 🚫 não como' : ''}</small></button>
    ${p.kcal === null ? '' : `<button class="mais" data-a="add-prato" data-i="${i}" aria-label="Registrar 1 ${esc(nomePrato(p))}">+</button>`}</div>`).join('') || '<p>Nenhum prato com esse nome.</p>'}</section>
    ${l.length > ver.length ? `<button class="btn" data-a="tudo-card">Mostrar todos os ${l.length}</button>` : ''}`;
}

function telaAgora(pratos, ref) {
  const a = alvoDaRefeicao(ref);
  opcoesCard = montarPratos(pratos, a, lugarCard, ref);
  const fraco = !opcoesCard.length || (opcoesCard[0].t.p < a.p * 0.4 && opcoesCard[0].t.kcal < a.k * 0.5);
  return `<section class="card"><h2>🎯 Alvo deste ${REFEICOES[ref].nome.toLowerCase()}</h2><div class="faltas"><div><b>${fmt(a.k)}</b><span>kcal</span></div><div><b>${fmt(a.p)}</b><span>g de proteína</span></div></div>
      <p class="suave">${a.fk < 150 ? 'Você já está perto da meta de calorias: opções mais leves.' : `No dia ainda faltam ${fmt(a.fk)} kcal e ${fmt(Math.max(0, a.fp))} g. Divido entre as refeições que ainda vêm.`}</p></section>
    ${fraco ? `<section class="card alerta"><h2>Pouca opção no ${lugarCard}</h2><p class="suave">O que tem aqui hoje não completa esta refeição. Tente outro lugar.</p></section>` : ''}${opcoesCard.map((o, i) => {
    const fp = a.fp - o.t.p, fk = a.fk - o.t.kcal;
    return `<section class="card ${i || fraco ? '' : 'bom'}"><div class="op-cab"><h2>${i || fraco ? `Opção ${i + 1}` : '👑 Melhor opção'}</h2><p class="suave">${resumoMacros(o.t)}</p></div>
      ${o.l.map((p) => `<div class="linha-op"><span>${p.qtd === 1 ? '' : `<b>${fmtQtd(p.qtd)}×</b> `}${selo(p)}${ehFavorito(nomePrato(p)) ? '⭐ ' : ''}${esc(nomePrato(p))}<small>${p.cadastrado ? '' : `${esc(porcaoTxt(p))} · ${esc(p.secao)}`}</small></span><em>${fmt(p.p * p.qtd)} g</em></div>`).join('')}
      <p class="suave" style="margin:10px 0">Depois: ${fp > 0.5 ? `faltam ${fmt(fp)} g` : 'proteína batida ✓'} e ${fk > 0 ? `${fmt(fk)} kcal` : 'calorias na meta ✓'}.</p>
      <button class="btn ${i ? '' : 'forte ok'}" data-a="usar-opcao" data-i="${i}">Registrar esta</button></section>`;
  }).join('')}`;
}

const paraRegistro = (p) => ({ nome: nomeRegistro(p), lugar: p.lugar, kcal: p.kcal, p: p.p, c: p.c, g: p.g, qtd: p.qtd ?? 1, id: p.cadastrado ? p.id : '', tags: tagsDe(p), x: p.x });
function registrarPratos(lista, ref, txt) {
  dia = iso(); // o cardápio é sempre o de hoje
  const ids = registrar(lista.map(paraRegistro), { data: dia, ref, fonte: 'cardapio' });
  if (ids) depoisDeRegistrar(ids, `${txt} no ${REFEICOES[ref].nome.toLowerCase()}`);
}
async function abrirPrato(p) {
  const temNumero = p.kcal !== null, fav = ehFavorito(nomePrato(p));
  const tags = tagsDe(p), troca = temNumero ? sugerirTroca(p, refCardAtual()) : null;
  porcaoAberta = temNumero ? p : null;
  const pr = abrirDialogo(`<h2>${selo(p)}${esc(nomePrato(p))}</h2><p>${esc(p.desc || '')}${p.desc ? '\n' : ''}${esc(p.lugar)}${p.cadastrado ? '' : ` · ${esc(p.secao)} · porção: ${esc(porcaoTxt(p))}`}${temNumero ? `\nCarbo ${fmt(p.c, 1)} g · gordura ${fmt(p.g, 1)} g${textoExtras(p)}` : '\nO VT não informa a nutrição deste prato.'}</p>
    ${dicaTroca(troca)}${temNumero ? `${campoQtd(1)}<label>Refeição<select id="f-ref">${opcoesRef(refCardAtual())}</select></label><button class="btn forte centro" data-r="ok">Registrar</button>` : ''}
    ${campoTags(tags, '<button class="btn centro" data-r="tags">💾 Salvar etiquetas</button>')}${fav ? '' : '<button class="btn centro" data-r="fav">⭐ Avisar quando tiver</button>'}<button class="btn centro" data-r="">Fechar</button>`, (x) => x !== 'ok' || lerQtd() !== null);
  if (temNumero) mostrarQtd();
  const v = await pr;
  porcaoAberta = null;
  if (v === 'troca') return abrirTroca(troca, refCardAtual());
  const novas = lerTags(), mudou = !mesmasTags(novas, tags);
  if (mudou && (v === 'ok' || v === 'tags')) { guardarTagsPrato(p, novas); salvar(); }
  if (v === 'tags') { desenhar(); return avisar('Etiquetas salvas!', 'bom'); }
  if (v === 'ok') registrarPratos([{ ...p, tags: novas, qtd: lerQtd() }], $('#f-ref').value, nomePrato(p));
  if (v === 'fav') { D.favoritos.push(nomePrato(p)); salvar(); desenhar(); avisar('Favorito salvo! Aviso no Hoje quando tiver.', 'bom'); }
}

/* ---------- Pedaços da tela Ajustes ---------- */
const listaEditavel = (chave, titulo, texto, dica) => `<section class="card"><h2>${titulo}</h2><p class="suave">${texto}</p>
  <div class="etiquetas">${D[chave].map((x, i) => `<button data-a="tirar-lista" data-k="${chave}" data-i="${i}" aria-label="Tirar ${esc(x)}">${esc(x)} ✕</button>`).join('') || '<span class="suave">Lista vazia.</span>'}</div>
  <div class="com-botao"><input type="text" maxlength="50" id="novo-${chave}" placeholder="${dica}" aria-label="Adicionar em ${titulo}"><button class="mais" data-a="por-lista" data-k="${chave}" aria-label="Adicionar">+</button></div></section>`;
const cartoesCardapio = () => listaEditavel('favoritos', '⭐ Pratos favoritos', 'Quando um deles estiver no cardápio, aparece no Hoje. Pode ser só parte do nome.', "ex.: Za'atar Chicken")
  + listaEditavel('naoComo', '🚫 Não como', 'Nunca entram nas sugestões.', 'ex.: cogumelo ou mushroom');
