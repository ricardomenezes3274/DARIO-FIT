'use strict';

/* ============================================================
   FERRAMENTAS
   ============================================================ */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const novoId = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const limpo = (s) => semAcento(s).replace(/['’`´]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const limita = (n, a, b) => Math.min(b, Math.max(a, n));
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n, casas = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas });

// aceita "82,5" e "82.5"; devolve null se não for número
function num(v) {
  const t = String(v ?? '').trim().replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? parseFloat(t) : null;
}
// 0.5 -> ½, 1.5 -> 1½
function fmtQtd(q) {
  const i = Math.floor(q), r = r1(q - i);
  return r === 0.5 ? (i || '') + '½' : fmt(q, 2);
}

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
function iso(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const meioDia = (s) => new Date(s + 'T12:00:00');
const somaDias = (s, n) => { const d = meioDia(s); d.setDate(d.getDate() + n); return iso(d); };
const diaSemana = (s) => meioDia(s).getDay();
const dataBR = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(meioDia(s)) && iso(meioDia(s)) === s;

/* ============================================================
   DADOS PADRÃO
   ============================================================ */
const CHAVE = 'dario-fit-dados'; // diferente da chave do app de treino: os dois moram no mesmo endereço

const REFEICOES = {
  cafe: { nome: 'Café', ico: '☕' },
  almoco: { nome: 'Almoço', ico: '🍽️' },
  jantar: { nome: 'Jantar', ico: '🌙' },
  lanche: { nome: 'Lanche', ico: '🥤' },
  livre: { nome: 'Livre', ico: '🍔' },
};
const MEDALHAS_IDS = ['prot7', 'prot30', 'prot100', 'semana80', 'analise1', 'tudo30', 'dia100']; // os nomes ficam em motivacao.js
const LUGARES = ['D2', 'Owens', 'Turner Place', 'West End'];
const LUGAR_MEU = 'Outros';

// id | nome | lugar | quando | kcal | proteína | carbo | gordura
// quando: cafe = só no café; refeicao = almoço e jantar; sempre = qualquer hora
const ITENS_PADRAO = `
biscuit|Biscuit|D2|cafe|263|5|35|11
achoco|Achocolatado 16 oz|D2|sempre|302|16|46|5
turkey|Diced Turkey Sausage 2 oz|D2|cafe|105|11|1|7
patties|Sausage Patties (2)|D2|cafe|400|14|4|36
bacon|Bacon (1 fatia)|D2|cafe|50|2|0|5
iogurte|Vanilla Greek Yogurt 6 oz|D2|sempre|132|12|18|0
laranja|Laranja|D2|sempre|94|2|24|0
maca|Maçã|D2|sempre|63|0|17|0
abacaxi|Abacaxi (porção)|D2|sempre|68|1|18|0
lemonherb|Lemon Herb Rotisserie Chicken ¼|D2|refeicao|286|34|1|15
periperi|Peri Peri Rotisserie Chicken ¼|D2|refeicao|376|33|11|23
ranch|Ranch Rotisserie Chicken ¼|D2|refeicao|322|35|2|19
tenders|Fresh Chicken Tenders (3)|D2|refeicao|443|41|46|10
pork|Roasted Pork Loin 4 oz|D2|refeicao|244|35|3|9
pilaf|Brown Rice & Quinoa Pilaf 6 oz|D2|refeicao|179|4|21|9
chinese|Chinese Rice 4 oz|D2|refeicao|188|4|41|0
brocd2|Steamed Broccoli 3 oz|D2|refeicao|28|2|6|0
zaatar|Za'atar Roasted Chicken (1 peça)|Owens|refeicao|493|59|0|27
mashed|Mashed Potatoes 3 oz|Owens|refeicao|133|2|14|8
multigrain|Multigrain Roll|Owens|refeicao|203|7|35|5
ancho|Ancho Lime Chicken 2 oz|Owens|refeicao|113|13|1|6
cilantro|Cilantro Lime Rice 3 oz|Owens|refeicao|91|2|18|1
charro|Charro Beans 2 oz|Owens|refeicao|45|2|8|0
mediterr|Mediterranean Chicken 2 oz|Owens|refeicao|113|13|0|6
turmeric|Turmeric Basmati Rice 3 oz|Owens|refeicao|61|1|13|0
spaghetti|Spaghetti 6 oz|Owens|refeicao|277|10|52|2
meatballs|Beef Meatballs (2)|Owens|refeicao|128|9|3|9
marinara|Marinara 3 oz|Owens|refeicao|48|2|7|2
parmesan|Chicken Parmesan|Owens|refeicao|421|22|19|29
turkeybr|Sliced Turkey Breast 3 oz|Owens|refeicao|76|17|0|2
bbq|Grilled BBQ Chicken 8 oz|Turner Place|refeicao|606|52|9|40
piripiri|Piri Piri / Lemon Chicken (1 peça)|Turner Place|refeicao|519|56|5|29
garlic|Garlic Mashed Potatoes 4 oz|Turner Place|refeicao|184|3|19|11
honey|Honey Wheat Roll|Turner Place|refeicao|149|5|28|2
greenb|Country Green Beans 5 oz|Turner Place|refeicao|43|3|5|1
cajun|Grilled Cajun Chicken Breast|West End|refeicao|240|40|1|7
chililime|Chili Lime Grilled Chicken|West End|refeicao|231|40|1|7
wild|Wild Rice 4 oz|West End|refeicao|122|3|26|0
redskin|Roasted Ranch Red Skin Potatoes 4 oz|West End|refeicao|206|3|34|7
brocwe|Seasoned Roasted Broccoli 4 oz|West End|refeicao|29|3|6|0
fajita|Chicken Fajita Wrap|West End|refeicao|684|30|72|31
sandwich|Grilled Chicken Sandwich|West End|refeicao|442|47|25|16`;

function dadosPadrao() {
  const combo = (id, nome, ref, ...itens) => ({ id, nome, ref, itens: itens.map(([item, qtd]) => ({ item, qtd })) });
  return {
    versao: 1,
    metas: { treino: 2950, descanso: 2700, prot: 150 },
    itens: ITENS_PADRAO.trim().split('\n').map((l) => {
      const [id, nome, lugar, quando, kcal, p, c, g] = l.split('|');
      return { id, nome, lugar, quando, kcal: +kcal, p: +p, c: +c, g: +g };
    }),
    combos: [
      combo('c1', 'Café D2 (turkey sausage)', 'cafe', ['biscuit', 2], ['turkey', 2], ['achoco', 1]),
      combo('c2', 'Café D2 (patties)', 'cafe', ['biscuit', 1], ['patties', 1], ['achoco', 1]),
      combo('c3', 'Café D2 (iogurte)', 'cafe', ['biscuit', 2], ['iogurte', 1], ['achoco', 1]),
      combo('c4', "Almoço Owens Za'atar", 'almoco', ['zaatar', 1], ['mashed', 1], ['multigrain', 1]),
      combo('c5', "Jantar JP's", 'jantar', ['cajun', 1], ['wild', 1], ['redskin', 1], ['brocwe', 1]),
      combo('c6', 'Jantar D2', 'jantar', ['lemonherb', 1], ['pilaf', 1], ['brocd2', 1]),
    ],
    registros: [], // o que você comeu: { id, data, hora, ref, lugar, nome, qtd, kcal, p, c, g, nota, fonte, item, tags?, x? }
    dias: {},      // meta que valia em cada dia, para não mudar o passado quando você editar as metas
    favoritos: ["Za'atar Chicken", 'Rotisserie Chicken', 'Turkey Sausage', 'Cajun Chicken'], // avisa no Hoje
    naoComo: ['ovo', 'banana', 'bagel', 'pasta de amendoim'],
    agua: {},        // água bebida, em ml: { 'data|aparelho': 1500 }
    tagsPratos: {},  // etiquetas que você mudou em pratos do cardápio: { nome: [etiquetas] }
    itensApagados: [], // itens novos (etiquetas.js) que você apagou
    fome: {},        // fome depois de cada refeição: { data: { cafe: 1 a 5 } }
    medalhas: {},    // medalha: data em que foi conquistada
    resumoVisto: '', // última semana cujo resumo abriu sozinho
    ultimoBackup: '',
  };
}

/* ============================================================
   SALVAR E CARREGAR
   ============================================================ */
// Confere e limpa os dados (usado ao abrir o app e ao importar um backup).
// Campo novo precisa entrar em dadosPadrao() E aqui, senão se perde.
function conferir(d) {
  if (!d || typeof d !== 'object' || !d.metas || !Array.isArray(d.itens) || !Array.isArray(d.combos) || !Array.isArray(d.registros)) {
    throw new Error('Este arquivo não é um backup do Dario Fit.');
  }
  const p = dadosPadrao();
  const n = (v, a, b, pad) => (typeof v === 'number' && isFinite(v) ? limita(v, a, b) : pad);
  const lista = (x) => x.filter((e) => e && typeof e === 'object');
  const macros = (e) => ({ kcal: n(e.kcal, 0, 9999, 0), p: n(e.p, 0, 999, 0), c: n(e.c, 0, 999, 0), g: n(e.g, 0, 999, 0) });
  // etiquetas e nutrientes extras só aparecem quando existem: registro antigo continua idêntico e não conta como mudança
  const extra = (e) => { const x = limparExtras(e.x); return { ...(Array.isArray(e.tags) ? { tags: limparTags(e.tags) } : {}), ...(x ? { x } : {}) }; };
  const qtd = (v) => n(v, 0.1, 20, 1);
  const ref = (v) => (Object.hasOwn(REFEICOES, v) ? v : 'lanche');

  p.metas = { treino: n(d.metas.treino, 1000, 8000, 2950), descanso: n(d.metas.descanso, 1000, 8000, 2700), prot: n(d.metas.prot, 30, 500, 150) };
  p.itens = lista(d.itens).map((e) => ({
    id: String(e.id || novoId()), nome: String(e.nome || 'Item'), lugar: String(e.lugar || LUGAR_MEU),
    quando: ['cafe', 'refeicao'].includes(e.quando) ? e.quando : 'sempre', ...macros(e), ...extra(e),
  }));
  if (Array.isArray(d.itensApagados)) p.itensApagados = [...new Set(d.itensApagados.map(String))].filter((id) => ITENS_NOVOS.some((e) => e.id === id));
  const ids = new Set(todosItens(p).map((e) => e.id));
  p.combos = lista(d.combos).map((c) => ({
    id: String(c.id || novoId()), nome: String(c.nome || 'Combo'), ref: ref(c.ref),
    itens: lista(Array.isArray(c.itens) ? c.itens : []).filter((x) => ids.has(x.item) || x.nome)
      .map((x) => (ids.has(x.item) ? { item: x.item, qtd: qtd(x.qtd) } : { nome: String(x.nome), lugar: String(x.lugar || LUGAR_MEU), ...macros(x), ...extra(x), qtd: qtd(x.qtd) })),
  })).filter((c) => c.itens.length);
  p.registros = lista(d.registros).filter((r) => dataValida(r.data)).map((r) => ({
    id: String(r.id || novoId()), data: r.data, hora: /^\d{2}:\d{2}$/.test(r.hora) ? r.hora : '12:00', ref: ref(r.ref),
    lugar: String(r.lugar || ''), nome: String(r.nome || 'Refeição'), qtd: qtd(r.qtd), ...macros(r),
    nota: String(r.nota || ''), fonte: ['item', 'combo', 'analise', 'cardapio'].includes(r.fonte) ? r.fonte : 'item', item: String(r.item || ''), ...extra(r),
  }));
  for (const k in d.dias || {}) if (dataValida(k) && d.dias[k]) p.dias[k] = { kcal: n(d.dias[k].kcal, 1000, 8000, 2950), prot: n(d.dias[k].prot, 30, 500, 150), ...(d.dias[k].agua > 0 ? { agua: n(d.dias[k].agua, 500, 10000, 3000) } : {}) };
  for (const k in d.agua || {}) if (/^\d{4}-\d{2}-\d{2}\|[a-z0-9]{1,12}$/.test(k) && dataValida(k.slice(0, 10)) && n(d.agua[k], 0, 20000, 0) > 0) p.agua[k] = n(d.agua[k], 0, 20000, 0);
  for (const k in d.tagsPratos || {}) if (Array.isArray(d.tagsPratos[k]) && k === limpo(k) && k) p.tagsPratos[k] = limparTags(d.tagsPratos[k]);
  for (const k of ['favoritos', 'naoComo']) if (Array.isArray(d[k])) p[k] = d[k].map((x) => String(x).trim().slice(0, 60)).filter(Boolean);
  for (const k in d.fome || {}) {
    if (!dataValida(k) || !d.fome[k]) continue;
    const x = Object.fromEntries(Object.entries(d.fome[k]).filter(([r, v]) => Object.hasOwn(REFEICOES, r) && [1, 2, 3, 4, 5].includes(v)));
    if (Object.keys(x).length) p.fome[k] = x;
  }
  for (const m of MEDALHAS_IDS) if (dataValida(d.medalhas?.[m])) p.medalhas[m] = d.medalhas[m];
  p.resumoVisto = dataValida(d.resumoVisto) ? d.resumoVisto : '';
  p.ultimoBackup = dataValida(d.ultimoBackup) ? d.ultimoBackup : '';
  return p;
}

// Quem vem da 1.1 baixa a nuvem inteira mais uma vez: a versão antiga jogava fora
// fibra e etiquetas dos registros que chegavam do outro celular. Nada daqui é apagado.
function receberDeNovo() {
  try {
    if (localStorage.getItem(CHAVE + '-formato') === '2') return;
    const n = JSON.parse(localStorage.getItem(CHAVE + '-sync'));
    if (n?.itens) { n.cursor = null; localStorage.setItem(CHAVE + '-sync', JSON.stringify(n)); }
    localStorage.setItem(CHAVE + '-formato', '2');
  } catch (e) { /* segue com o que tem */ }
}
receberDeNovo();

function carregar() {
  const txt = localStorage.getItem(CHAVE);
  if (!txt) return dadosPadrao();
  try {
    return conferir(JSON.parse(txt));
  } catch (e) {
    localStorage.setItem(CHAVE + '-com-erro', txt); // não joga fora o que não conseguiu ler
    localStorage.removeItem(CHAVE); localStorage.removeItem(CHAVE + '-sync'); // com a conta conectada, baixa tudo da nuvem de novo
    return dadosPadrao();
  }
}
function salvar() {
  if (D.dias[iso()]) D.dias[iso()] = metaDe(iso()); // a meta de hoje acompanha o treino e os ajustes
  try {
    localStorage.setItem(CHAVE, JSON.stringify(D));
    depoisDeSalvar();
    return true;
  } catch (e) {
    avisar('Não consegui salvar! Exporte um backup em Ajustes.', 'ruim');
    return false;
  }
}
let D = carregar();

/* ============================================================
   CONTAS
   ============================================================ */
const MACROS = ['kcal', 'p', 'c', 'g'];
// Soma registros ou itens, já multiplicando pela quantidade
const somar = (lista) => lista.reduce((t, r) => { for (const k of MACROS) t[k] += r[k] * (r.qtd ?? 1); return t; }, { kcal: 0, p: 0, c: 0, g: 0 });
const registrosDe = (data) => D.registros.filter((r) => r.data === data);
const acharItem = (id) => todosItens().find((e) => e.id === id);
// Um pedaço do combo aponta para um item da lista, ou traz os próprios números
const parteCombo = (x) => ({ ...(x.item ? acharItem(x.item) : x), qtd: x.qtd });

// diaDeTreino() fica em motivacao.js: vem do app de treino, ou do dia da semana
function metaDe(data) {
  if (data < iso() && D.dias[data]) return D.dias[data];
  return { kcal: diaDeTreino(data) ? D.metas.treino : D.metas.descanso, prot: D.metas.prot, agua: treinoDe(data).tipo === 'treino+corrida' ? PERFIL_SAUDE.metas.aguaTreinoCorrida : PERFIL_SAUDE.metas.agua };
}
// Refeição mais provável pela hora
function refeicaoDaHora(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  return h >= 4 && h < 10.5 ? 'cafe' : h >= 10.5 && h < 15 ? 'almoco' : h >= 17 && h < 21.5 ? 'jantar' : 'lanche';
}

function registrar(lista, { data, ref, fonte }) {
  const agora = new Date(), hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  const novos = lista.map((x) => ({ // etiquetas e extras ficam copiados: mudar o item depois não muda o passado
    id: novoId(), data, hora, ref: x.ref || ref, lugar: x.lugar || '', nome: x.nome, qtd: x.qtd ?? 1,
    kcal: x.kcal, p: x.p, c: x.c, g: x.g, nota: x.nota || '', fonte, item: fonte === 'analise' ? '' : x.id || '',
    tags: [...tagsDe(x)], ...(Object.keys(extrasDe(x)).length ? { x: { ...extrasDe(x) } } : {}),
  }));
  D.registros.push(...novos);
  D.dias[data] = metaDe(data);
  if (salvar()) return novos.map((r) => r.id);
  D.registros.splice(-novos.length);
  return null;
}
