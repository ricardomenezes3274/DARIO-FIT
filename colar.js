'use strict';

/* ============================================================
   COLAR ANÁLISE
   Lê as linhas DF no meio de qualquer texto, nas 3 versões:
   DF|refeição|lugar|kcal|proteína|carbo|gordura|nota
   DF|refeição|lugar|kcal|proteína|carbo|gordura|fibra|açúcar|nota
   DF|refeição|lugar|kcal|proteína|carbo|gordura|fibra|açúcar|nota|etiquetas
   ============================================================ */

// "45g", "~650 kcal", "1.250", "45,5" e "600-700" (usa o meio). null se não tiver número.
function numeroSolto(txt, milhar) {
  const t = String(txt ?? '').replace(/\s+/g, ' ').trim();
  const um = (s) => {
    if (milhar && /^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, ''); // 1.250 kcal = mil duzentos e cinquenta
    if (/[.,]\d+[.,]/.test(s)) s = s.replace(/[.,](?=.*[.,])/g, '');               // 1.250,5
    return parseFloat(s.replace(',', '.'));
  };
  const m = /^[^\d\p{L}]*(\d[\d.,]*)(?:\s*(?:kcal|cal|g)?\s*(?:-|–|a)\s*(\d[\d.,]*))?/iu.exec(t);
  if (!m) return null;
  const limpa = (s) => s.replace(/[.,]+$/, '');
  const a = um(limpa(m[1])), b = m[2] ? um(limpa(m[2])) : a;
  return isFinite(a) && isFinite(b) ? r1((a + b) / 2) : null;
}

function lerRefeicao(txt) {
  const t = semAcento(txt);
  return /livre/.test(t) ? 'livre' : /cafe|breakfast/.test(t) ? 'cafe' : /almoco|lunch/.test(t) ? 'almoco'
    : /jant|dinner/.test(t) ? 'jantar' : /lanche|snack/.test(t) ? 'lanche' : null;
}
function lerLugar(txt) {
  const t = semAcento(txt);
  return /\bd2\b|dietrick/.test(t) ? 'D2' : /owens/.test(t) ? 'Owens' : /turner/.test(t) ? 'Turner Place' : /west ?end|\bjp'?s?\b/.test(t) ? 'West End' : txt.trim();
}

// "fruta_vitc, Frito" -> etiquetas conhecidas e o que não foi entendido.
// Compara sem "_" nem acento, porque copiar de um chat às vezes come esses sinais.
const TAG_LIMPA = (s) => semAcento(s).replace(/[^a-z0-9]/g, '');
const TAGS_POR_NOME = Object.fromEntries(Object.entries(ETIQUETAS).flatMap(([k, n]) => [[k.replace(/_/g, ''), k], [n.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase(), k]]));
function lerEtiquetas(txt) {
  const r = { tags: [], estranhas: [] };
  for (const p of String(txt).split(/[,;]/)) {
    const t = TAG_LIMPA(p);
    if (!t || /^(nenhuma|sem|na|etiquetas)$/.test(t)) continue;
    if (Object.hasOwn(TAGS_POR_NOME, t)) r.tags.push(TAGS_POR_NOME[t]); else r.estranhas.push(p.trim().slice(0, 30));
  }
  r.tags = limparTags(r.tags);
  return r;
}

function lerAnalise(texto) {
  const achadas = [];
  for (const crua of String(texto).replace(/\u00a0/g, ' ').replace(/[｜│]/g, '|').split(/\r?\n/)) {
    // tira enfeites do começo: ``` ** > - 1. |
    const linha = crua.replace(/^(?:[\s`*_>•|~-]|\d+[.)]\s)+/, '');
    if (!/^DF[\s*`]*\|/i.test(linha)) continue;
    // se a cópia juntou duas linhas em uma, separa de novo
    for (const parte of linha.split(/(?=(?<![\p{L}\p{N}])DF\s*\|)/iu)) {
      const c = parte.split('|').slice(1).map((x) => x.replace(/[`\\]+/g, '').replace(/^[\s*_]+|[\s*_]+$/g, ''));
      const kcal = numeroSolto(c[2], true), p = numeroSolto(c[3]);
      if (kcal === null && p === null) continue; // ex.: a linha que só explica o formato
      // carbo, gordura e nota podem faltar: o primeiro campo que não é número já é a nota
      let i = 4;
      const extras = [], ate = c.length >= 9 ? 8 : 6; // linha nova tem fibra e açúcar antes da nota
      while (i < ate && i < c.length && /^([-–?]?|[~≈]?\s*\d[\d.,]*\s*(g|gr|gramas?)?(\s*(-|–|a)\s*\d[\d.,]*\s*(g|gr|gramas?)?)?)$/i.test(c[i])) extras.push(numeroSolto(c[i++]));
      // só um dos dois números a mais: era a nota começando com número, não a linha nova
      if (extras.length === 3) { extras.pop(); i--; }
      let resto = c.slice(i), et = { tags: [], estranhas: [] };
      if (extras.length === 4 && resto.length >= 2) {
        const u = lerEtiquetas(resto.at(-1));
        // 11 campos: o último é sempre etiquetas. Com mais, só se parecer uma lista delas (a nota pode ter "|")
        if (resto.length === 2 || u.tags.length) { et = u; resto = resto.slice(0, -1); }
      }
      achadas.push({
        ref: lerRefeicao(c[0]), lugar: lerLugar(c[1] || ''), kcal, p, c: extras[0] ?? 0, g: extras[1] ?? 0,
        f: extras[2] ?? undefined, aa: extras[3] ?? undefined, ...et,
        nota: resto.filter(Boolean).join(' | '),
      });
    }
  }
  return achadas;
}

const pedidoPronto = () => `Analise a foto do meu prato. No final, escreva uma linha exatamente neste formato, com números sem unidade:
DF|refeição|lugar|kcal|proteína|carbo|gordura|fibra|açúcar|nota|etiquetas
Refeição: Café, Almoço, Jantar, Lanche ou Livre. Açúcar é só o adicionado. Nota é uma frase curta.
Etiquetas separadas por vírgula, só desta lista: ${Object.keys(ETIQUETAS).join(', ')}`;
async function copiarFormato() {
  try { await navigator.clipboard.writeText(pedidoPronto()); avisar('Copiado! Cole na conversa com o Claude.', 'bom'); } catch (e) { avisar('Não consegui copiar. Segure o dedo no texto para copiar.', 'ruim'); }
}

/* ---------- Tela ---------- */
let textoColado = '', previa = null; // previa: lista lida, esperando você confirmar

function telaColar() {
  if (previa) return telaPrevia();
  return `<section class="card"><h2>📸 Colar análise</h2>
    <p class="suave">Copie a resposta do Claude inteira e cole aqui. O app acha sozinho as linhas que começam com DF|.</p>
    <textarea id="colado" data-c="colado" rows="7" placeholder="DF|Almoço|Owens|650|45|60|20|8|2|Bom prato|ave,legume">${esc(textoColado)}</textarea>
    <button class="btn azul" data-a="colar-area">📋 Colar do celular</button>
    <button class="btn forte" data-a="ler-analise">Ler análise</button>
    <div id="erro-colar" role="alert"></div></section>
    <section class="card"><details><summary><span>🏷️ Formato para pedir ao Claude</span></summary><p class="suave" style="margin-bottom:10px">Peça uma linha assim no final da análise. As linhas antigas, sem fibra ou sem etiquetas, continuam valendo.</p>
      <code>DF|refeição|lugar|kcal|proteína|carbo|gordura|fibra|açúcar|nota|etiquetas</code>
      <p class="suave" style="margin:10px 0 6px">Etiquetas aceitas, separadas por vírgula:</p><code>${Object.keys(ETIQUETAS).join(', ')}</code>
      <button class="btn" data-a="copiar-formato">📋 Copiar pedido pronto</button></details></section>`;
}

function lerColado() {
  const l = lerAnalise(textoColado);
  if (!l.length) {
    $('#erro-colar').innerHTML = `<div class="erro"><b>${textoColado.trim() ? 'Não achei nenhuma linha DF válida.' : 'O campo está vazio.'}</b><p>${textoColado.trim()
      ? 'Ela precisa ter pelo menos refeição, lugar, kcal e proteína, assim:<br><code>DF|Almoço|Owens|650|45</code><br>Peça ao Claude para repetir a linha DF no final.' : 'Cole a resposta do Claude e tente de novo.'}</p></div>`;
    return;
  }
  previa = l.map((x) => ({ ...x, adivinhada: !x.ref, ref: x.ref || refeicaoDaHora() }));
  desenhar(true);
}

function telaPrevia() {
  const n = previa.length;
  return `<section class="card alerta"><h2>Confira antes de salvar</h2><p class="suave">${n === 1 ? 'Achei 1 refeição' : `Achei ${n} refeições`}. Vai para ${nomeDia(dia)}. Toque em qualquer campo para corrigir.</p></section>
    ${previa.map((x, i) => {
    const repetida = registrosDe(dia).some((r) => r.fonte === 'analise' && r.ref === x.ref && r.kcal === x.kcal && r.p === x.p);
    const campo = (k, nome) => `<label>${nome}<input type="text" inputmode="decimal" maxlength="6" data-c="previa" data-i="${i}" data-k="${k}" class="${x[k] === null ? 'falta' : ''}" value="${x[k] === null || x[k] === undefined ? '' : String(x[k]).replace('.', ',')}"></label>`;
    return `<section class="card">
      ${repetida ? '<p class="faixa-aviso">⚠️ Uma igual já está registrada neste dia.</p>' : ''}${x.adivinhada ? '<p class="faixa-aviso">⚠️ Não entendi a refeição. Confira abaixo.</p>' : ''}${x.estranhas.length ? `<p class="faixa-aviso">⚠️ Etiqueta que não conheço, ignorei: ${esc(x.estranhas.join(', '))}</p>` : ''}
      <div class="grade dois"><label>Refeição<select data-c="previa" data-i="${i}" data-k="ref">${opcoesRef(x.ref)}</select></label>
        <label>Lugar<input type="text" maxlength="40" data-c="previa" data-i="${i}" data-k="lugar" value="${esc(x.lugar)}"></label></div>
      <div class="grade quatro">${campo('kcal', 'kcal')}${campo('p', 'Prot. (g)')}${campo('c', 'Carbo (g)')}${campo('g', 'Gord. (g)')}${campo('f', 'Fibra (g)')}${campo('aa', 'Açúcar ad. (g)')}</div>
      <details class="editor-tags"><summary><span>🏷️ Etiquetas</span><small>${x.tags.map((t) => ETIQUETAS[t]).join(', ') || 'nenhuma'}</small></summary>${chipsTags(x.tags, 'tag-previa', `data-i="${i}"`)}</details>
      <label style="margin-top:12px">Nota<input type="text" maxlength="300" data-c="previa" data-i="${i}" data-k="nota" value="${esc(x.nota)}"></label>
      <button class="btn perigo" data-a="tirar-previa" data-i="${i}">Não registrar esta</button></section>`;
  }).join('')}
    <button class="btn forte ok" data-a="confirmar-previa">Confirmar${n > 1 ? ` as ${n}` : ''}</button>
    <button class="btn" data-a="cancelar-previa">Voltar</button>`;
}

function mudarPrevia(c) {
  const x = previa[c.dataset.i], k = c.dataset.k;
  if (k === 'f' || k === 'aa') { // vazio = não sei
    x[k] = c.value.trim() === '' ? undefined : num(c.value);
    c.classList.toggle('falta', x[k] === null);
  } else if (MACROS.includes(k)) {
    x[k] = c.value.trim() === '' && (k === 'c' || k === 'g') ? 0 : num(c.value);
    c.classList.toggle('falta', x[k] === null);
  } else x[k] = c.value;
}

function confirmarPrevia() {
  if (previa.some((x) => [...MACROS, 'f', 'aa'].some((k) => x[k] === null))) return avisar('Preencha os campos em vermelho com números.', 'ruim');
  if (previa.some((x) => x.kcal > 9999 || x.p > 999 || x.c > 999 || x.g > 999 || x.f > 999 || x.aa > 999)) return avisar('Tem um número alto demais. Confira.', 'ruim');
  const ids = registrar(previa.map((x) => ({ ...x, x: limparExtras(x) || undefined, nome: 'Prato analisado', nota: x.nota.trim(), lugar: x.lugar.trim() })), { data: dia, fonte: 'analise' });
  if (!ids) return;
  previa = null; textoColado = '';
  depoisDeRegistrar(ids, ids.length === 1 ? 'Análise registrada!' : `${ids.length} análises registradas!`);
}
