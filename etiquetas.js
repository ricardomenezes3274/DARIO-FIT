'use strict';

/* ============================================================
   ETIQUETAS DOS ALIMENTOS (vocabulário fixo)
   ============================================================ */
const ETIQUETAS = {
  azeite: 'azeite', abacate: 'abacate', castanhas: 'castanhas', peixe: 'peixe', aveia: 'aveia', leguminosa: 'leguminosa', legume: 'legume',
  folhas_verdes: 'folhas verdes', fruta: 'fruta', fruta_vitc: 'vitamina C', integral: 'integral', laticinio_magro: 'laticínio magro', ave: 'ave', grelhado: 'grelhado',
  carne_vermelha: 'carne vermelha', frutos_do_mar: 'frutos do mar', refinado: 'refinado', laticinio_integral: 'laticínio integral', queijo: 'queijo',
  frito: 'frito', processado: 'processado', gordura_saturada: 'gordura saturada', acucar_adicionado: 'açúcar adicionado', refrigerante: 'refrigerante', alcool: 'álcool', doce: 'doce',
};
const GRUPOS_TAGS = [
  ['Boas', 'boa', ['azeite', 'abacate', 'castanhas', 'peixe', 'aveia', 'leguminosa', 'legume', 'folhas_verdes', 'fruta', 'fruta_vitc', 'integral', 'laticinio_magro', 'ave', 'grelhado']],
  ['Atenção', 'meio', ['carne_vermelha', 'frutos_do_mar', 'refinado', 'laticinio_integral', 'queijo']],
  ['Ruins', 'ma', ['frito', 'processado', 'gordura_saturada', 'acucar_adicionado', 'refrigerante', 'alcool', 'doce']],
];
const limparTags = (l) => [...new Set(l.filter((t) => Object.hasOwn(ETIQUETAS, t)))];

// Nutrientes extras: f fibra (g) · aa açúcar adicionado (g) · na sódio (mg) · fe ferro (mg) · vc vitamina C (mg) · vd vitamina D (mcg)
// Nutriente que não aparece = não informado (diferente de zero).
const EXTRAS = ['f', 'aa', 'na', 'fe', 'vc', 'vd'];
function limparExtras(x) {
  const r = {};
  for (const k of EXTRAS) if (typeof x?.[k] === 'number' && isFinite(x[k]) && x[k] >= 0) r[k] = Math.min(x[k], 99999);
  return Object.keys(r).length ? r : null;
}
// Lista do VT, na ordem de EXTRAS, com null onde o VT não informa
const extrasDaLista = (l) => limparExtras(Object.fromEntries(EXTRAS.map((k, i) => [k, l[i]])));

// Itens pré-cadastrados: id | etiquetas | fibra,açúcar adicionado,sódio,ferro,vitamina C,vitamina D
// Valores do VT (laranja e maçã: tabela do USDA). "-" = não informado.
const FICHAS = {};
`
biscuit|refinado,gordura_saturada|1,3,838,2.22,-,0
achoco|laticinio_magro,acucar_adicionado|0,-,504,0.73,0,0
turkey|processado,ave|0,1.3,409,1.32,0,0
patties|processado,gordura_saturada|0,-,740,0.64,0,-
bacon|processado,gordura_saturada|0,0,175,0,-,0
iogurte|laticinio_magro|0,11,50,0.1,-,2.3
laranja|fruta,fruta_vitc|4.8,0,0,0.2,106,0
maca|fruta|2.9,0,1,0.15,5.6,0
abacaxi|fruta,fruta_vitc|1.9,0,1,0.4,65,0
lemonherb|ave|0.4,0.2,1383,1.72,2.7,0
periperi|ave|3.1,0.2,604,2.71,31.3,0
ranch|ave|-,-,-,-,-,-
tenders|ave,frito|1.4,0,3772,3.03,0,0.41
pork|carne_vermelha|1,0.4,791,1.43,6,0.51
pilaf|integral|1.9,0,90,0.94,1.5,0
chinese|refinado|0.7,0,3,2.22,0,0
brocd2|legume,fruta_vitc|2.7,0,33,0.54,52.4,0
zaatar|ave|0.1,0.1,236,2.71,0.1,0
mashed||1.3,0,705,0.24,5.2,0.23
multigrain|integral|5.1,2.2,468,2.03,2.3,0
ancho|ave|0.1,0.1,236,0.6,0.1,0.1
cilantro|refinado|0.2,0,48,0.95,0.4,0
charro|leguminosa|1.8,0,167,0.71,1.7,0
mediterr|ave|0.1,0.1,254,0.74,0.1,0.11
turmeric|refinado|0.2,0,75,0.19,0.1,0
spaghetti|refinado|3.1,0,2,2.18,0,0
meatballs|carne_vermelha|0,0,398,0.47,-,0
marinara|legume|1.9,0,292,1.11,7.3,0
parmesan|ave,queijo|-,-,-,-,-,-
turkeybr|ave|0,0,592,0,-,0
bbq|ave,grelhado|0.3,7.1,796,2.56,0.2,0.45
piripiri|ave|1.4,0,597,3.21,16.2,0
garlic||2.2,0,337,1.2,0.3,0.23
honey|refinado|3,-,259,1.43,0,0
greenb|legume|1.4,0,1080,1.21,1,0
cajun|ave,grelhado|0.2,0.2,219,1.38,2.1,0.13
chililime|ave,grelhado|0.1,0,1029,1.54,0,0.13
wild|integral|0.6,0.6,346,1.22,0,0
redskin||3,0,871,0.52,21.8,0
brocwe|legume,fruta_vitc|3.1,0,210,0.63,40.9,0
fajita|ave,refinado|4.9,0,1473,5.77,7.8,0.17
sandwich|ave,grelhado,refinado|1,2,818,3.42,0.2,1.13
oleovin|azeite|0,0,1,0.03,0,0
guacamole|abacate|0.5,0,57,0,-,0
overnight|aveia,integral|3,5.5,83,1.04,0,1.03
oatmeal|aveia,integral|2.5,0,247,1.35,0,0`.trim().split('\n').forEach((l) => {
  const [id, tags, x] = l.split('|');
  FICHAS[id] = { tags: tags ? tags.split(',') : [], x: extrasDaLista(x.split(',').map((v) => (v === '-' ? null : +v))) };
});

// Itens que chegaram na versão 1.2. Ficam fora da sua lista salva até você editar um deles:
// assim a atualização não conta como mudança e não atropela o que o outro celular fez.
const ITENS_NOVOS = [
  { id: 'oleovin', nome: 'Salad Oil & Vinegar 1 oz', lugar: 'D2', quando: 'refeicao', kcal: 111, p: 0, c: 0, g: 13 },
  { id: 'guacamole', nome: 'Guacamole ½ oz', lugar: 'D2', quando: 'refeicao', kcal: 33, p: 0, c: 1, g: 3 },
  { id: 'overnight', nome: 'Overnight Oats 4 oz', lugar: 'D2', quando: 'cafe', kcal: 148, p: 4, c: 25, g: 3 },
  { id: 'oatmeal', nome: 'Oatmeal 5 oz', lugar: 'D2', quando: 'cafe', kcal: 106, p: 4, c: 18, g: 2 },
];
const todosItens = (d = D) => [...d.itens, ...ITENS_NOVOS.filter((n) => !d.itensApagados.includes(n.id) && !d.itens.some((e) => e.id === n.id))];

/* ============================================================
   ETIQUETAS AUTOMÁTICAS (pelo nome e pela descrição do prato)
   ============================================================ */
const VEGETAL = /\b(vegan|vegetarian|veggie|plant based|impossible|beyond|meatless|tofu|chikn|soy)\b/;
const SOBREMESA = /\b(cookies?|brownies?|blondies?|cakes?|cupcakes?|pies?|cheesecakes?|apple crisp|cobblers?|mousse|gelato|sorbet(to)?|ice cream|ice milk|donuts?|doughnuts?|danish|muffins?|tarts?|cannoli|candy|crispy treats?|fritters?|verrine|cinnamon rolls?|dirt cup|gelatin|chocolate chips?|shaved chocolate|chocolate sauce|chocolate hazelnut croissant|syrup|marshmallows?|vanilla pudding|banana foster|(sweet|chocolate) crepes?|bolos?|sorvetes?|doces?|chocolate quente|hot chocolate)\b/;
const REGRAS_AUTO = [
  // [etiquetas, o que procurar no nome, o que impede, onde: 'nd' = nome e descrição]
  ['frito', /\b(fried|breaded|breading|fries|tenders|nuggets|deep fried|battered|onion rings|mozzarella (cheese )?sticks|wings|tater tots?|frito|frita|empanad[oa])\b/, /\b(stir fried|refried)\b/, 'nd'],
  ['grelhado', /\b(grilled|grelhad[oa])\b/, /grilled (cheese|pork sausage)/, 'nd'],
  ['peixe', /\b(salmon|tuna|catfish|tilapia|cod|trout|mahi|flounder|haddock|pollock|swordfish|sardines?|fish|peixe|salmao|atum|tilapia|sardinha)\b/, /fish sauce|goldfish/, 'n'],
  ['processado', /\b(bacon|sausages?|hot dogs?|pepperoni|ham|salami|chorizo|corn dogs?|bratwurst|kielbasa|prosciutto|deli meat|linguica|salsicha|presunto|mortadela|salame)\b/, null, 'n'],
  ['processado', /\b(bacon|sausages?|hot dogs?|pepperoni)\b/, null, 'd'],
  ['gordura_saturada', /\b(bacon|pork sausages?|sausage patt(y|ies)|alfredo|quesadillas?|butter|cream sauce|queso|ranch|caesar dressing|mayonnaise|mayo|biscuits?|croissants?|maionese|manteiga)\b/, /peanut butter|butter (beans|lettuce)|butternut|ranch (chicken|rotisserie)|roasted ranch|turkey bacon/, 'n'],
  ['ave', /\b(chicken|turkey|poultry|wings|tenders|frango|peru)\b/, /chicken fried|chicken (broth|gravy)/, 'n'],
  ['carne_vermelha', /\b(beef|steaks?|pork|porkloin|meatballs?|brisket|(ham|cheese)?burgers?|meat ?loaf|meat sauce|meat marinara|sloppy joes?|gyro meat|philly cheesesteak|london broil|lamb|veal|ribs|carne|porco|hamburguer|almondegas?)\b/, /turkey|chicken|salmon|bean burger|steak fries/, 'n'],
  ['frutos_do_mar', /\b(shrimps?|crabs?|lobsters?|clams?|mussels?|oysters?|scallops?|calamari|squid|seafood|camarao|camaroes)\b/, /oyster (sauce|crackers?)/, 'n'],
  ['leguminosa', /\b(beans?|lentils?|chickpeas?|garbanzos?|hummus|edamame|falafel|black eyed peas|feijao|lentilha|grao de bico)\b/, /green beans?|bean sprouts|jelly bean|coffee bean|vanilla bean/, 'n'],
  ['legume', /\b(broccoli|carrots?|green beans?|asparagus|cabbage|okra|brussels?( sprouts?)?|bok choy|vegetables?|veggies|spinach|cauliflower|zucchini|squash|kale|collards?|peppers|cucumbers?|tomato(es)?|onions?|mushrooms?|beets?|marinara|eggplant|peas|brocolis|cenoura|vagem|legumes?|abobrinha|tomate|pepino)\b/, /(?<!stir )fried|gravy|soup|pizza|burger|sandwich|wrap|rings|cream|chips|ketchup|chicken|beef|steak|pork|meat|sausage|calzone|sub\b/, 'n'],
  ['folhas_verdes', /\b(spinach|kale|collards?|romaine|lettuce|mixed greens|salad greens|spring mix|arugula|greens|salad mix|(garden|greek|caesar|american)( side)? salad|caesar side salad|alface|couve|espinafre|rucula)\b/, /wrap|sandwich|burger|dressing|fruit/, 'n'],
  ['fruta', /\b(apples?|oranges?|pineapple|grapes?|melon|watermelon|cantaloupe|honeydew|strawberr(y|ies)|blueberr(y|ies)|raspberr(y|ies)|peach(es)?|mangos?|mangoes|kiwis?|grapefruit|bananas?|pears?|fruit|laranja|maca|abacaxi|morangos?|uvas?|manga|melancia|mamao)\b/, /juice|jelly|jam|yogurt|parfait|gelato|salsa|chicken|beef|pork|salmon|sauce|glaze|dressing|toast|pancake|waffle|cereal|loops|chutney|cream|vinaigrette|salad(?! bar)|tomato|grapeseed|peppers/, 'n'],
  ['fruta_vitc', /\b(oranges?|strawberr(y|ies)|pineapple|kiwis?|grapefruit|mangos?|mangoes|cantaloupe|laranja|abacaxi|morangos?|mamao|broccoli|brussels?( sprouts?)?|brocolis)\b/, /juice|jelly|jam|yogurt|parfait|gelato|salsa|chicken|beef|pork|salmon|sauce|glaze|dressing|toast|pancake|waffle|chutney|cream|vinaigrette|soup|pizza/, 'n'],
  ['integral', /\b(brown rice|wild rice|quinoa|multi ?grain|whole (wheat|grain)|wheat berry|farro|barley|bulgur|oatmeal|overnight oats|arroz integral|pao integral|integral|aveia)\b/, /cookie/, 'n'],
  ['aveia', /\b(oatmeal|overnight oats|oats|steel cut|aveia)\b/, /cookie/, 'n'],
  ['refinado', /\b(rice|spaghetti|pasta|penne|ziti|linguine|fettuccine|macaroni|mac|noodles?|lo mein|ravioli|lasagna|pizza|biscuits?|bagels?|rolls?|bread|baguette|toast|pancakes?|waffles?|quesadillas?|wraps?|burritos?|sandwich|sub|croissants?|crackers?|arroz|macarrao|pao|tapioca)\b/, /brown rice|wild rice|quinoa|multi ?grain|whole (wheat|grain)|integral|rice (milk|vinegar)|spring rolls|sushi|salmon|tuna|chicken noodle soup/, 'n'],
  ['queijo', /\b(cheese|cheddar|mozzarella|parmesan|quesadillas?|provolone|feta|queso|ricotta|pizza|mac|queijo|mussarela)\b/, null, 'n'],
  ['laticinio_integral', /\b(alfredo|whole milk|milk whole|full fat yogurt|heavy cream|sour cream|cream cheese|half half|leite integral|requeijao)\b/, null, 'n'],
  ['laticinio_magro', /\b(greek yogurt|skim|nonfat|low ?fat (\w+ )?(milk|yogurt)|2 milk|milk chocolate|chocolate milk|cottage cheese|iogurte grego|leite desnatado|achocolatado)\b/, /chips|candy|cookie|cake|brownie|soy|gelato/, 'n'],
  ['azeite', /\b(olive oil|oil (and )?vinegar|azeite)\b/, null, 'n'],
  ['abacate', /\b(guacamole|avocados?|abacate)\b/, /ranch|dressing/, 'n'],
  ['castanhas', /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|mixed nuts|nuts|peanuts?|castanhas?|nozes|amendoas?|amendoim)\b/, /cookie|cake|brownie|pie|gelato|candy|milk|peanut butter cup/, 'n'],
  ['refrigerante', /\b(soda|coke|coca cola|pepsi|sprite|fanta|dr pepper|mountain dew|root beer|ginger ale|lemonade|sweet tea|fruit punch|refrigerante|refri|guarana)\b/, /baking|diet|zero|bread/, 'n'],
  ['alcool', /\b(beers?|wine|vodka|whiskey|tequila|rum|gin|cerveja|vinho|chopp|caipirinha|drink alcoolico)\b/, /root beer|ginger beer|vinegar|beer batter(ed)?|beer cheese|wine sauce/, 'n'],
  ['acucar_adicionado', /\b(milk chocolate|chocolate milk|achocolatado|frosted|syrup|honey|jelly|jam|sweetened|teriyaki|bbq sauce|barbecue sauce|fruity pebbles|froot loops|mel|geleia)\b/, /honey wheat|honeydew|soy/, 'n'],
];
function tagsAuto(nome, desc) {
  const n = limpo(nome), d = limpo(desc || ''), r = new Set();
  for (const [tag, acha, menos, onde] of REGRAS_AUTO) {
    for (const t of [onde !== 'd' && n, onde !== 'n' && d]) if (t && acha.test(t) && !(menos && menos.test(t))) r.add(tag);
  }
  if (VEGETAL.test(n) || /\b(vegan|plant based)\b/.test(d)) for (const t of ['ave', 'carne_vermelha', 'peixe', 'frutos_do_mar', 'processado']) r.delete(t);
  if (SOBREMESA.test(n) && !/crab cakes?|salmon cakes?|fish cakes?|rice cakes?|pot pie|shepherds? pie|corn ?bread|potato(es)? pancake/.test(n)) {
    for (const t of ['fruta', 'fruta_vitc', 'legume', 'castanhas', 'refinado', 'laticinio_magro', 'aveia', 'integral', 'abacate', 'queijo', 'frito']) r.delete(t);
    r.add('doce').add('acucar_adicionado');
  }
  if (r.has('laticinio_integral')) r.delete('laticinio_magro');
  return Object.keys(ETIQUETAS).filter((t) => r.has(t));
}

/* ---------- Etiquetas e extras de qualquer coisa: item, prato do cardápio ou registro ---------- */
const chavePrato = (nome) => limpo(String(nome).replace(/\s*\([^)]*\)\s*$/, '')).slice(0, 80); // sem a porção "(4 oz)"
// Prato do cardápio com o mesmo nome de um item cadastrado usa as etiquetas do item
let TAGS_POR_PRATO = null;
function tagsDoCadastro(chave) {
  TAGS_POR_PRATO ||= Object.fromEntries([...dadosPadrao().itens, ...ITENS_NOVOS].map((i) => [chavePrato(i.nome).replace(/( \d+)? oz$/, ''), FICHAS[i.id].tags]));
  return Object.hasOwn(TAGS_POR_PRATO, chave) ? TAGS_POR_PRATO[chave] : null;
}
function tagsDe(e) {
  if (Array.isArray(e.tags)) return e.tags;
  if (e.fonte === 'analise') return [];
  const id = e.item || e.id, meu = e.item && acharItem(e.item);
  if (meu && Array.isArray(meu.tags)) return meu.tags;
  if (Object.hasOwn(FICHAS, id)) return FICHAS[id].tags;
  const chave = chavePrato(e.nome);
  return (Object.hasOwn(D.tagsPratos, chave) && D.tagsPratos[chave]) || tagsDoCadastro(chave) || tagsAuto(e.nome, e.desc);
}
let PADRAO_KCAL = null; // kcal original de cada item: se você mudou os números, a ficha do VT não vale mais
function extrasDe(e) {
  if (e.x) return e.x;
  const id = e.item || e.id;
  if (!Object.hasOwn(FICHAS, id)) return {};
  PADRAO_KCAL ||= Object.fromEntries([...dadosPadrao().itens, ...ITENS_NOVOS].map((i) => [i.id, i.kcal]));
  return (PADRAO_KCAL[id] === e.kcal && FICHAS[id].x) || {};
}

/* ============================================================
   SELO DE QUALIDADE A / B / C / D
   ============================================================ */
function qualidade(e) {
  const tags = tagsDe(e), x = extrasDe(e), P = PERFIL_SAUDE;
  if (!tags.length && !(e.kcal > 0)) return null; // sem nada para avaliar
  if (e.fonte === 'analise' && !Array.isArray(e.tags)) return null; // análise antiga, sem etiquetas
  let n = 0;
  for (const t of tags) { const [p, a] = P.selo[t] || [0]; n += p * pesoAlerta(a); }
  if (e.kcal > 0) {
    const prot = (e.p * 4) / e.kcal, gord = (e.g * 9) / e.kcal, boa = tags.some((t) => ['azeite', 'abacate', 'castanhas', 'peixe'].includes(t));
    n += prot >= 0.4 ? 2 : prot >= 0.25 ? 1 : 0;
    if (gord > 0.5 && !boa && e.kcal >= 40) n -= 1;
    if (x.f !== undefined) { const f = (x.f / e.kcal) * 100; n += f >= 3 ? 1.5 : f >= 1.5 ? 1 : 0; }
    if (x.aa > 15 && !tags.includes('acucar_adicionado')) n -= 1;
    if (x.na > 1000) n -= 1;
  }
  return { n, letra: Object.keys(P.cortes).find((l) => n >= P.cortes[l]) || 'D' };
}
const selo = (e) => { const q = qualidade(e); return q ? `<i class="selo s-${q.letra}" role="img" aria-label="qualidade ${q.letra}">${q.letra}</i>` : ''; };

/* ============================================================
   TROCAS INTELIGENTES (sempre do mesmo lugar)
   ============================================================ */
const TROCAS = [
  [/sausage patt|^breakfast sausage|^bacon( \d.*)?$/, /turkey sausage/],
  [/tenders|fried chicken|chicken bites|nuggets/, /rotisserie|(grilled|roasted|piri).*chicken/],
  [/alfredo/, /^marinara/],
  [/ranch( salad)?( dressing| dispenser)?$|^(salad dressing |house |chipotle )ranch|caesar dressing|mayonnaise/, /oil.*vinegar/],
  [/quesadilla/, /chicken fajita wrap/],
  [/fries$/, /(roasted|red ?skin|mashed).*potato/],
];
// Que papel o item tem no prato, para trocar proteína por proteína e carbo por carbo
function grupoTroca(e) {
  const t = tagsDe(e);
  if (t.includes('doce')) return 'doce';
  if (t.includes('fruta')) return 'fruta';
  if (!(e.kcal > 0)) return null;
  if (t.includes('laticinio_magro') || (t.includes('laticinio_integral') && e.p * 4 >= e.kcal * 0.15)) return 'leite';
  return (e.p * 4) / e.kcal >= 0.22 && e.p >= 6 ? 'proteina' : (e.c * 4) / e.kcal >= 0.5 ? 'carbo' : null;
}
function sugerirTroca(e, ref) {
  const q = qualidade(e);
  if (!q || q.letra < 'C' || ref === 'livre' || !e.lugar) return null;
  const nome = chavePrato(e.nome), itens = reserva(e.lugar, ref), menu = (dia === iso() ? pratosDe(e.lugar, ref) : []).filter((p) => p.kcal !== null && !naoComo(p));
  const melhor = (l) => l.map((p) => ({ p, q: qualidade(p) })).filter((x) => x.q && x.q.n >= q.n + 0.5 && chavePrato(x.p.nome) !== nome).sort((a, b) => b.q.n - a.q.n)[0]?.p || null;
  const par = TROCAS.find(([de]) => de.test(nome));
  if (par) {
    const serve = (p) => par[1].test(limpo(p.nome)) || par[1].test(limpo(p.mostra || ''));
    const r = melhor(menu.filter(serve)) || melhor(itens.filter(serve));
    if (r) return r;
  }
  const g = grupoTroca(e);
  if (!g) return null;
  const cand = (menu.length ? menu.filter((p) => papel(p, ref)) : itens).filter((p) => {
    const l = qualidade(p)?.letra;
    if (!l || l >= q.letra || l > 'B' || naoComo(p)) return false;
    if (g === 'doce') return grupoTroca(p) === 'fruta';
    return grupoTroca(p) === g && p.kcal >= e.kcal * 0.4 && p.kcal <= e.kcal * 1.7;
  });
  return melhor(cand);
}

/* ---------- Pedaços de janela ---------- */
const textoExtras = (e) => { const x = extrasDe(e), l = [x.f !== undefined && `fibra ${fmt(x.f, 1)} g`, x.aa !== undefined && `açúcar adicionado ${fmt(x.aa, 1)} g`, x.na !== undefined && `sódio ${fmt(x.na)} mg`].filter(Boolean); return l.length ? `\n${l.join(' · ')}` : ''; };
const dicaTroca = (t) => (t ? `<button class="btn dica-troca" data-r="troca"><span>💡 Troca melhor: ${selo(t)} ${esc(nomePrato(t))}</span><small>${resumoMacros(t)}</small></button>` : '');
function abrirTroca(t, ref) {
  if (t.cadastrado) return abrirItem(t.id);
  refCard = ref;
  return abrirPrato(t);
}
const NOMES_EXTRAS = { f: 'Fibra (g)', aa: 'Açúcar ad. (g)', na: 'Sódio (mg)', fe: 'Ferro (mg)', vc: 'Vit. C (mg)', vd: 'Vit. D (mcg)' };
const camposExtras = (x) => `<details><summary><span>🔬 Fibra, açúcar, sódio...</span></summary><p class="suave">Opcional. Vazio quer dizer que você não sabe.</p><div class="grade quatro">${EXTRAS.map((k) => `<label>${NOMES_EXTRAS[k]}<input id="f-x-${k}" type="text" inputmode="decimal" maxlength="7" value="${x[k] === undefined ? '' : String(x[k]).replace('.', ',')}"></label>`).join('')}</div></details>`;
// null = tem campo errado
function lerExtras() {
  const r = {};
  for (const k of EXTRAS) {
    const t = $(`#f-x-${k}`).value.trim();
    if (!t) continue;
    const v = num(t);
    if (v === null) { avisar(`Confira o campo ${NOMES_EXTRAS[k]}.`, 'ruim'); return null; }
    r[k] = v;
  }
  return r;
}
const mesmosExtras = (a, b) => EXTRAS.every((k) => a[k] === b[k]);

/* ---------- Escolher etiquetas numa janela ---------- */
const chipsTags = (tags, acao = 'tag', extra = '') => GRUPOS_TAGS.map(([nome, c, l]) => `<p class="tag-grupo">${nome}</p><div class="tags ${c}">${l.map((t) => `<button type="button" data-a="${acao}" data-v="${t}" ${extra} aria-pressed="${tags.includes(t)}">${ETIQUETAS[t]}</button>`).join('')}</div>`).join('');
const campoTags = (tags, botao = '') => `<details class="editor-tags"><summary><span>🏷️ Etiquetas</span><small>${tags.map((t) => ETIQUETAS[t]).join(', ') || 'nenhuma'}</small></summary>${chipsTags(tags)}${botao}</details>`;
const lerTags = () => [...document.querySelectorAll('#dialogo .tags [aria-pressed=true]')].map((b) => b.dataset.v);
const mesmasTags = (a, b) => a.length === b.length && a.every((t) => b.includes(t));
// Etiqueta de prato do cardápio fica guardada pelo nome: vale sempre que ele aparecer
function guardarTagsPrato(p, tags) {
  const item = p.cadastrado && acharItem(p.id);
  if (item) editarItem(item, { tags }); else D.tagsPratos[chavePrato(p.nome)] = tags;
}
// Muda um item da lista. Se for um dos novos, passa a fazer parte da sua lista salva.
function editarItem(e, novo) {
  if (D.itens.includes(e)) Object.assign(e, novo); else D.itens.push({ ...e, ...novo });
}
