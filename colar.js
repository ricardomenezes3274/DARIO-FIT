'use strict';

/* ============================================================
   COLAR ANÁLISE
   Lê as linhas  DF|refeição|lugar|kcal|proteína|carbo|gordura|nota
   no meio de qualquer texto.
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

function lerAnalise(texto) {
  const achadas = [];
  for (const crua of String(texto).replace(/\u00a0/g, ' ').replace(/[｜│]/g, '|').split(/\r?\n/)) {
    // tira enfeites do começo: ``` ** > - 1. |
    const linha = crua.replace(/^(?:[\s`*_>•|~-]|\d+[.)]\s)+/, '');
    if (!/^DF[\s*`]*\|/i.test(linha)) continue;
    // se a cópia juntou duas linhas em uma, separa de novo
    for (const parte of linha.split(/(?=(?<![\p{L}\p{N}])DF\s*\|)/iu)) {
      const c = parte.split('|').slice(1).map((x) => x.replace(/[`]+/g, '').replace(/^[\s*_]+|[\s*_]+$/g, ''));
      const kcal = numeroSolto(c[2], true), p = numeroSolto(c[3]);
      if (kcal === null && p === null) continue; // ex.: a linha que só explica o formato
      // carbo, gordura e nota podem faltar: o primeiro campo que não é número já é a nota
      let i = 4;
      const extras = [];
      while (i < 6 && i < c.length && /^([-–?]?|[~≈]?\s*\d[\d.,]*\s*(g|gr|gramas?)?(\s*(-|–|a)\s*\d[\d.,]*\s*(g|gr|gramas?)?)?)$/i.test(c[i])) extras.push(numeroSolto(c[i++]));
      achadas.push({
        ref: lerRefeicao(c[0]), lugar: lerLugar(c[1] || ''), kcal, p, c: extras[0] ?? 0, g: extras[1] ?? 0,
        nota: c.slice(i).filter(Boolean).join(' | '),
      });
    }
  }
  return achadas;
}

/* ---------- Tela ---------- */
let textoColado = '', previa = null; // previa: lista lida, esperando você confirmar

function telaColar() {
  if (previa) return telaPrevia();
  return `<section class="card"><h2>📸 Colar análise</h2>
    <p class="suave">Copie a resposta do Claude inteira e cole aqui. O app acha sozinho as linhas que começam com DF|.</p>
    <textarea id="colado" data-c="colado" rows="7" placeholder="DF|Almoço|Owens|650|45|60|20|Bom prato, faltou legume">${esc(textoColado)}</textarea>
    <button class="btn azul" data-a="colar-area">📋 Colar do celular</button>
    <button class="btn forte" data-a="ler-analise">Ler análise</button>
    <div id="erro-colar" role="alert"></div></section>`;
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
    const campo = (k, nome) => `<label>${nome}<input type="text" inputmode="decimal" maxlength="6" data-c="previa" data-i="${i}" data-k="${k}" class="${x[k] === null ? 'falta' : ''}" value="${x[k] === null ? '' : String(x[k]).replace('.', ',')}"></label>`;
    return `<section class="card">
      ${repetida ? '<p class="faixa-aviso">⚠️ Uma igual já está registrada neste dia.</p>' : ''}${x.adivinhada ? '<p class="faixa-aviso">⚠️ Não entendi a refeição. Confira abaixo.</p>' : ''}
      <div class="grade dois"><label>Refeição<select data-c="previa" data-i="${i}" data-k="ref">${opcoesRef(x.ref)}</select></label>
        <label>Lugar<input type="text" maxlength="40" data-c="previa" data-i="${i}" data-k="lugar" value="${esc(x.lugar)}"></label></div>
      <div class="grade quatro">${campo('kcal', 'kcal')}${campo('p', 'Prot. (g)')}${campo('c', 'Carbo (g)')}${campo('g', 'Gord. (g)')}</div>
      <label style="margin-top:12px">Nota<input type="text" maxlength="300" data-c="previa" data-i="${i}" data-k="nota" value="${esc(x.nota)}"></label>
      <button class="btn perigo" data-a="tirar-previa" data-i="${i}">Não registrar esta</button></section>`;
  }).join('')}
    <button class="btn forte ok" data-a="confirmar-previa">Confirmar${n > 1 ? ` as ${n}` : ''}</button>
    <button class="btn" data-a="cancelar-previa">Voltar</button>`;
}

function mudarPrevia(c) {
  const x = previa[c.dataset.i], k = c.dataset.k;
  if (MACROS.includes(k)) {
    x[k] = c.value.trim() === '' && (k === 'c' || k === 'g') ? 0 : num(c.value);
    c.classList.toggle('falta', x[k] === null);
  } else x[k] = c.value;
}

function confirmarPrevia() {
  if (previa.some((x) => MACROS.some((k) => x[k] === null))) return avisar('Preencha os campos em vermelho com números.', 'ruim');
  if (previa.some((x) => x.kcal > 9999 || x.p > 999 || x.c > 999 || x.g > 999)) return avisar('Tem um número alto demais. Confira.', 'ruim');
  const ids = registrar(previa.map((x) => ({ ...x, nome: 'Prato analisado', nota: x.nota.trim(), lugar: x.lugar.trim() })), { data: dia, fonte: 'analise' });
  if (!ids) return;
  previa = null; textoColado = '';
  depoisDeRegistrar(ids, ids.length === 1 ? 'Análise registrada!' : `${ids.length} análises registradas!`);
}
