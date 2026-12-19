'use strict';

/* ============================================================
   ÁGUA
   Cada celular guarda a própria soma do dia ("data|aparelho"), então
   beber e anotar nos dois nunca apaga um ao outro.
   ============================================================ */
const APARELHO = (() => {
  let a = localStorage.getItem('dario-fit-aparelho');
  if (!/^[a-z0-9]{4,8}$/.test(a || '')) { a = Math.random().toString(36).slice(2, 8).padEnd(4, '0'); try { localStorage.setItem('dario-fit-aparelho', a); } catch (e) { /* usa só agora */ } }
  return a;
})();
const aguaDe = (data) => Object.entries(D.agua).reduce((s, [k, v]) => (k.startsWith(data + '|') ? s + v : s), 0);
function metaAgua(data) {
  if (data < iso() && D.dias[data]?.agua) return D.dias[data].agua;
  return metaDe(data).agua || PERFIL_SAUDE.metas.agua;
}
function somarAgua(data, ml) {
  const meu = `${data}|${APARELHO}`;
  if (ml > 0) D.agua[meu] = Math.min((D.agua[meu] || 0) + ml, 20000);
  else {
    let falta = -ml;
    for (const k of [meu, ...Object.keys(D.agua).filter((x) => x !== meu && x.startsWith(data + '|'))]) {
      const tira = Math.min(falta, D.agua[k] || 0);
      if (!tira) continue;
      D.agua[k] -= tira; falta -= tira;
      if (!D.agua[k]) delete D.agua[k];
    }
  }
  salvar();
}
function beber(ml) {
  const antes = aguaDe(dia), meta = metaAgua(dia), d = dia;
  if (ml < 0 && !antes) return;
  somarAgua(d, ml); desenhar(); navigator.vibrate?.(25);
  if (ml < 0) return avisar('Água corrigida.');
  const bateu = antes < meta && aguaDe(d) >= meta;
  avisar(bateu ? '💧 Meta de água batida!' : `+${ml} ml de água`, 'bom', () => { somarAgua(d, -ml); desenhar(); });
  if (bateu) confete(innerWidth / 2, innerHeight / 3, 40, 200);
}
function cartaoAgua() {
  if (dia < NOTA_NOVA_DESDE) return '';
  const v = aguaDe(dia), m = metaAgua(dia), pct = limita((v / m) * 100, 0, 100);
  return `<section class="card agua"><div class="op-cab"><h2>💧 Água</h2><p><b>${fmt(v / 1000, 2)}</b> / ${fmt(m / 1000, 1)} L</p></div>
    <div class="barra" role="progressbar" aria-label="Água" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${m}"><i data-larg="agua" data-v="${pct}" style="width:${larguras.agua || 0}%"></i></div>
    <div class="agua-bt"><button data-a="agua" data-v="250">🥛 Copo<small>250 ml</small></button><button data-a="agua" data-v="500">🧴 Garrafa<small>500 ml</small></button><button class="menos" data-a="agua" data-v="-250" aria-label="Tirar 250 ml" ${v ? '' : 'disabled'}>−</button></div>
    ${m > PERFIL_SAUDE.metas.agua ? '<p class="suave" style="margin-top:10px">Hoje tem treino e corrida: a meta sobe.</p>'.replace('Hoje', dia === iso() ? 'Hoje' : 'Neste dia') : ''}</section>`;
}

/* ============================================================
   NUTRIENTES EXTRAS
   ============================================================ */
// Soma cada nutriente e diz quanto das calorias tem esse dado (cob, de 0 a 1)
function somarExtras(regs) {
  const r = {}, total = somar(regs).kcal;
  for (const k of EXTRAS) {
    let v = 0, com = 0, algum = false;
    for (const x of regs) { const e = extrasDe(x)[k]; if (e !== undefined) { v += e * x.qtd; com += x.kcal * x.qtd; algum = true; } }
    r[k] = { v, cob: total ? com / total : algum ? 1 : 0 };
  }
  return r;
}
const PAINEL = [ // tipo: meta (chegar) · limite (não passar) · ver (só mostrar)
  { k: 'f', nome: '🌾 Fibra', alvo: 'fibra', un: 'g', tipo: 'meta' },
  { k: 'aa', nome: '🍬 Açúcar adicionado', alvo: 'acucar', un: 'g', tipo: 'limite' },
  { k: 'na', nome: '🧂 Sódio', alvo: 'sodio', un: 'mg', tipo: 'limite' },
  { k: 'fe', nome: '🩸 Ferro', alvo: 'ferro', un: 'mg', tipo: 'meta' },
  { k: 'vc', nome: '🍊 Vitamina C', alvo: 'vitC', un: 'mg', tipo: 'meta' },
  { k: 'vd', nome: '☀️ Vitamina D', alvo: 'vitD', un: 'mcg', tipo: 'ver' },
];
// Com pouco dado, só dá para afirmar o que já passou ou já chegou
function corMicro(tipo, v, alvo, cob) {
  const r = v / alvo;
  if (tipo === 'ver') return '';
  if (tipo === 'limite') return r > 1.25 ? 'ruim' : r > 1 ? 'atencao' : cob < 0.6 ? '' : 'bom';
  return r >= 1 ? 'bom' : cob < 0.6 ? '' : r >= 0.7 ? 'atencao' : 'ruim';
}
const PALAVRA_MICRO = { meta: { bom: '✓ na meta', atencao: '! quase lá', ruim: '✕ baixo' }, limite: { bom: '✓ dentro', atencao: '! passou um pouco', ruim: '✕ alto' } };
function cartaoMicros() {
  const s = dadosSemana(semanaEv || segundaDe(iso()));
  if (!s.n) return '';
  const dias = s.base.map((x) => ({ kcal: x.t.kcal, x: somarExtras(x.regs) }));
  const linhas = PAINEL.map((p) => {
    const com = dias.filter((d) => d.x[p.k].cob > 0), alvo = PERFIL_SAUDE.metas[p.alvo];
    const kcal = dias.reduce((a, d) => a + d.kcal, 0), cob = kcal ? dias.reduce((a, d) => a + d.x[p.k].cob * d.kcal, 0) / kcal : 0;
    if (!com.length) return `<div class="linha-nota micro"><span>${p.nome}</span><b class="suave">sem dados</b></div>`;
    const v = mediaDe(com, (d) => d.x[p.k].v), c = corMicro(p.tipo, v, alvo, cob), casas = v < 20 ? 1 : 0;
    return `<div class="linha-nota micro ${c}"><span>${p.nome} <small>${c ? PALAVRA_MICRO[p.tipo][c] : p.tipo === 'ver' ? 'só acompanhar' : 'poucos dados'}</small></span><b>${fmt(v, casas)} <small>${p.tipo === 'limite' ? 'até' : 'de'} ${fmt(alvo)} ${p.un}</small></b>
      <div class="barra"><i style="width:${limita((v / alvo) * 100, 0, 100)}%"></i></div>${cob < 0.95 ? `<small class="cob">${fmt(cob * 100)}% das calorias têm este dado</small>` : ''}</div>`;
  }).join('');
  return `<section class="card"><h2>🔬 Micronutrientes</h2><p class="suave">Média por dia da semana acima. O que falta de dado não entra na soma.</p>${linhas}${RODAPE_MEDICO}</section>`;
}
const RODAPE_MEDICO = '<p class="rodape">Não substitui orientação médica.</p>';

/* ============================================================
   NOTA DO DIA (0 a 100)
   Nada disso é salvo: é sempre calculado dos registros.
   Pesos, metas e regras vêm de perfilSaude.js.
   ============================================================ */
const NOTA_NOVA_DESDE = '2026-12-19'; // dias antes disso continuam com a nota antiga: não tinham água, fibra nem etiquetas

function notaDo(data, regs = registrosDe(data)) {
  if (!regs.length) return null;
  return data < NOTA_NOVA_DESDE ? notaAntiga(data, regs) : notaNova(data, regs);
}
// Cheia até 10% de distância da meta, zero a 50%
const parteKcal = (kcal, meta) => { const d = Math.abs(kcal / meta - 1); return d <= 0.1 + 1e-9 ? 1 : Math.max(0, 1 - (d - 0.1) / 0.4); };

function notaAntiga(data, regs) {
  const t = somar(regs), m = metaDe(data);
  const partes = [
    { nome: '🍗 Proteína', v: 50 * Math.min(1, t.p / m.prot), max: 50 },
    { nome: '🔥 Calorias', v: 30 * parteKcal(t.kcal, m.kcal), max: 30 },
    { nome: '🍽️ Café, almoço e jantar', v: (20 * refeicoesFeitas(regs)) / 3, max: 20 },
  ];
  return { total: Math.round(partes.reduce((s, p) => s + p.v, 0)), partes, antiga: true };
}

function notaNova(data, regs) {
  const P = PERFIL_SAUDE, w = P.pesos, M = P.metas, t = somar(regs), m = metaDe(data), agua = aguaDe(data), mAgua = metaAgua(data);
  const semLivre = regs.filter((r) => r.ref !== 'livre'); // a refeição livre não conta nas penalidades
  const x = somarExtras(regs), xs = somarExtras(semLivre), aa = xs.aa.v;
  const saude = pontosSaude(semLivre, regs, xs.na.v, agua >= mAgua);
  const feitas = refeicoesFeitas(regs);
  const aviso = (k) => (x[k].cob < 0.95 ? ` Só ${fmt(x[k].cob * 100)}% das calorias do dia têm esse dado.` : '');
  const partes = [
    { nome: '🍗 Proteína', v: w.proteina * Math.min(1, t.p / m.prot), max: w.proteina, det: `${fmt(t.p)} de ${fmt(m.prot)} g.` },
    { nome: '🔥 Calorias', v: w.calorias * parteKcal(t.kcal, m.kcal), max: w.calorias, det: `${fmt(t.kcal)} de ${fmt(m.kcal)} kcal. Cheio até 10% de distância da meta.` },
    { nome: '🌾 Fibra', v: w.fibra * Math.min(1, x.f.v / M.fibra), max: w.fibra, det: `${fmt(x.f.v, 1)} de ${M.fibra} g.${aviso('f')}` },
    { nome: '🍬 Açúcar adicionado', v: w.acucar * limita((M.acucarZera - aa) / (M.acucarZera - M.acucar), 0, 1), max: w.acucar, det: `${fmt(aa, 1)} g${xs.aa.v !== x.aa.v ? ' fora da refeição livre' : ''}. Cheio até ${M.acucar} g, zera em ${M.acucarZera} g.${aviso('aa')}` },
    { nome: '❤️ Saúde personalizada', v: saude.v, max: w.saude, linhas: saude.linhas },
    { nome: '💧 Água', v: w.agua * Math.min(1, agua / mAgua), max: w.agua, det: `${fmt(agua / 1000, 2)} de ${fmt(mAgua / 1000, 1)} L.` },
    { nome: '🍽️ Café, almoço e jantar', v: (w.refeicoes * feitas) / 3, max: w.refeicoes, det: `${feitas} de 3 registradas.` },
  ];
  const soma = Math.round(partes.reduce((s, p) => s + p.v, 0)), teto = aa > M.acucarZera && soma > P.tetoAcucar;
  return { total: teto ? P.tetoAcucar : soma, partes, teto };
}

function pontosSaude(semLivre, regs, sodio, aguaOk) {
  const P = PERFIL_SAUDE, linhas = [{ nome: 'Ponto de partida', pts: P.saudeInicio }];
  const tem = (r, tags) => tagsDe(r).some((t) => tags.includes(t)), porc = (l) => l.reduce((s, r) => s + r.qtd, 0);
  const nomes = (l) => { const n = [...new Set(l.map((r) => r.nome))]; return n.slice(0, 3).join(', ') + (n.length > 3 ? ` e mais ${n.length - 3}` : ''); };
  for (const g of P.regras) {
    if (g.exige && !alertaAtivo(g.exige)) continue;
    const l = g.pts < 0 ? semLivre : regs, com = g.tags ? l.filter((r) => tem(r, g.tags)) : [];
    let n = 0, quem = com, det = '';
    if (g.por === 'dia') n = com.length ? 1 : 0;
    else if (g.por === 'porcao') { quem = l.filter((r) => g.grupos.some((x) => tem(r, x))); n = Math.min(g.max / g.pts, g.grupos.reduce((s, x) => s + porc(l.filter((r) => tem(r, x))), 0)); }
    else if (g.por === 'item') n = new Set(com.map((r) => `${r.ref}|${r.fonte === 'analise' ? r.id : r.nome}`)).size;
    else if (g.por === 'unidade') n = com.reduce((s, r) => s + Math.max(1, Math.round(r.qtd)), 0);
    else if (g.por === 'excesso') n = Math.max(0, porc(com) - 1);
    else if (g.por === 'juntos') {
      const ref = Object.keys(REFEICOES).find((k) => g.juntos.every((x) => l.some((r) => r.ref === k && tem(r, x))));
      n = ref ? 1 : 0; det = ref ? `no ${REFEICOES[ref].nome.toLowerCase()}` : '';
    } else if (g.por === 'sodio') { n = sodio > P.metas.sodio ? 1 : 0; det = `${fmt(sodio)} mg, limite ${fmt(P.metas.sodio)}`; }
    else if (g.por === 'agua') n = aguaOk ? 1 : 0;
    if (!n) continue;
    const a = g.alerta && alertaAtivo(g.alerta);
    linhas.push({ nome: g.nome, pts: g.pts * n * pesoAlerta(g.alerta), det: [det || nomes(quem), a ? `vale ${fmt(P.fator, 1)}× por ${P.alertas[g.alerta].nome}` : ''].filter(Boolean).join(' · ') });
  }
  const soma = linhas.reduce((s, x) => s + x.pts, 0), v = limita(soma, 0, P.pesos.saude);
  if (v !== soma) linhas.push({ nome: soma > v ? `Limite de ${P.pesos.saude} pontos` : 'Não fica abaixo de zero', pts: v - soma });
  return { v, linhas };
}

function verNota() {
  const n = notaDo(dia);
  const sinal = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), 1)}`;
  const topo = (p) => `<span>${p.nome}</span><b>${fmt(p.v, 1)}/${p.max}</b><span class="barra"><i style="width:${(p.v / p.max) * 100}%"></i></span>`;
  return abrirDialogo(`<h2>Nota do dia: ${n.total}</h2>${n.teto ? `<p class="faixa-aviso">O açúcar adicionado passou de ${PERFIL_SAUDE.metas.acucarZera} g: a nota para em ${PERFIL_SAUDE.tetoAcucar}.</p>` : ''}
    ${n.antiga ? '<p>Este dia é de antes da nota nova, então vale a conta antiga.</p>' : '<p>Toque em cada parte para ver de onde veio.</p>'}
    ${n.partes.map((p) => (n.antiga ? `<div class="linha-nota">${topo(p).replaceAll('span class="barra"', 'div class="barra"').replace('</i></span>', '</i></div>')}</div>`
    : `<details class="parte-nota" ${p.linhas ? 'open' : ''}><summary>${topo(p)}</summary>${p.linhas
      ? `<ul>${p.linhas.map((l) => `<li><span>${l.nome}${l.det ? `<small>${esc(l.det)}</small>` : ''}</span><b class="${l.pts < 0 ? 't-ruim' : 't-bom'}">${sinal(l.pts)}</b></li>`).join('')}</ul>` : `<p>${p.det}</p>`}</details>`)).join('')}
    <p style="margin-top:14px">80 ou mais é verde, de 60 a 79 amarelo, abaixo disso vermelho.</p>${n.antiga ? '' : '<button class="btn centro" data-r="perfil">❤️ Meu perfil de saúde</button>'}<button class="btn centro" data-r="">Fechar</button>${n.antiga ? '' : RODAPE_MEDICO}`)
    .then((r) => { if (r === 'perfil') { aba = 'perfil'; desenhar(true); } });
}

/* ============================================================
   MEU PERFIL DE SAÚDE (só leitura)
   ============================================================ */
function telaPerfil() {
  const P = PERFIL_SAUDE, l = Object.values(P.alertas), M = P.metas;
  const cartao = (a) => `<section class="card"><div class="alerta-cab"><span class="ico">${a.ico}</span><h2>${a.nome}</h2><em class="${a.ativo ? 'on' : ''}">${a.ativo ? '● ativo' : '○ desligado'}</em></div><p class="suave">${a.efeito}</p></section>`;
  return `<header class="topo"><h1>❤️ Meu perfil de saúde</h1><p class="suave">Só para consulta. Para mudar, peça ao Claude depois de um exame novo.</p></header>
    <button class="btn" data-a="aba" data-v="ajustes" style="margin-bottom:14px">Voltar</button>
    ${l.map(cartao).join('')}
    <section class="card"><h2>🎯 Metas por dia</h2>${[['Fibra', `${M.fibra} g`], ['Açúcar adicionado', `até ${M.acucar} g`], ['Sódio', `até ${fmt(M.sodio)} mg`], ['Ferro', `${M.ferro} mg`], ['Vitamina C', `${M.vitC} mg`], ['Vitamina D', `${M.vitD} mcg (só acompanhar)`], ['Água', `${fmt(M.agua / 1000, 1)} L`], ['Água com treino e corrida', `${fmt(M.aguaTreinoCorrida / 1000, 1)} L`]].map(([a, b]) => `<div class="linha-op"><span>${a}</span><em>${b}</em></div>`).join('')}</section>
    <section class="card"><h2>🔒 Privacidade</h2><p class="suave">Os números e a data do exame não ficam no app, porque os arquivos dele são públicos na internet. Aqui ficam só os alertas.</p></section>${RODAPE_MEDICO}`;
}
