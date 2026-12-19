'use strict';

/* ============================================================
   CONTAS DA SEMANA (segunda a domingo)
   ============================================================ */
let semanaEv = null; // segunda-feira da semana na tela; null = a atual
const intervaloSemana = (seg) => `${dataBR(seg).slice(0, 5)} a ${dataBR(somaDias(seg, 6)).slice(0, 5)}`;
const mediaDe = (l, f) => (l.length ? l.reduce((s, x) => s + f(x), 0) / l.length : 0);

function dadosSemana(seg) {
  const fim = somaDias(seg, 6);
  const dias = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const data = somaDias(seg, i), regs = registrosDe(data);
    return { data, regs, t: somar(regs), m: metaDe(data), nota: notaDo(data, regs)?.total ?? null, fechado: diaFechado(data, regs) };
  });
  const com = dias.filter((x) => x.regs.length), prontos = com.filter((x) => x.fechado), base = prontos.length ? prontos : com; // dia pela metade não entra na média
  const lugares = {};
  for (const x of com) for (const l of new Set(x.regs.filter((r) => r.lugar && r.lugar !== LUGAR_MEU).map((r) => `${r.ref}|${r.lugar}`))) { const n = l.slice(l.indexOf('|') + 1); lugares[n] = (lugares[n] || 0) + 1; }
  return {
    seg, fim, dias, base, n: com.length, kcal: mediaDe(base, (x) => x.t.kcal), p: mediaDe(base, (x) => x.t.p), nota: Math.round(mediaDe(base, (x) => x.nota)),
    melhor: [...base].sort((a, b) => b.nota - a.nota || b.t.p - a.t.p)[0] || null,
    lugar: Object.entries(lugares).sort((a, b) => b[1] - a[1])[0] || null,
    livres: livresDaSemana(seg), seq: sequenciaProt(fim < iso() ? fim : iso()).atual,
    medalhas: MEDALHAS.filter((m) => D.medalhas[m.id] >= seg && D.medalhas[m.id] <= fim),
  };
}

/* ============================================================
   TELA EVOLUÇÃO
   ============================================================ */
const COR_BARRA = { bom: '#22d07a', atencao: '#ffc531', ruim: '#ff5a67', andando: '#9b7bff' };
// Um gráfico por medida: barra do dia e risco branco na meta daquele dia
function graficoSemana(titulo, dias, v, meta, cor, un) {
  const L = 322, A = 168, B = 142, passo = 46, w = 40, max = Math.max(...dias.map((x) => Math.max(v(x), meta(x)))) * 1.06;
  const y = (n) => B - (n / max) * (B - 8);
  return `<h3>${titulo}</h3><svg class="graf" viewBox="0 0 ${L} ${A}" role="group" aria-label="${titulo} por dia">${dias.map((x, i) => {
    const px = i * passo + 3, n = v(x), topo = y(n), h = B - topo, hoje = x.data === iso(), futuro = x.data > iso();
    const c = x.fechado ? cor(x) : 'andando';
    return `<g ${futuro ? '' : `data-a="ver-dia" data-v="${x.data}" role="button" tabindex="0"`} aria-label="${DIAS[diaSemana(x.data)]}: ${x.regs.length ? `${fmt(n)} ${un}, meta ${fmt(meta(x))}` : 'sem registro'}">
      <rect x="${px - 3}" y="0" width="${passo}" height="${A}" fill="transparent"/>
      ${x.regs.length ? `<path d="M${px} ${B}V${topo + Math.min(5, h)}q0-${Math.min(5, h)} 5-${Math.min(5, h)}h${w - 10}q5 0 5 ${Math.min(5, h)}V${B}z" fill="${COR_BARRA[c]}"/>
      <text x="${px + w / 2}" y="${h > 22 ? B - 8 : topo - 6}" class="${h > 22 ? 'dentro' : ''}">${fmt(n)}</text>` : futuro ? '' : `<text x="${px + w / 2}" y="${B - 8}" class="vazio">–</text>`}
      <line x1="${px - 2}" x2="${px + w + 2}" y1="${y(meta(x))}" y2="${y(meta(x))}" class="meta-l"/>
      <text x="${px + w / 2}" y="${A - 8}" class="${hoje ? 'hoje' : 'eixo'}">${'DSTQQSS'[diaSemana(x.data)]}</text></g>`;
  }).join('')}<line x1="0" x2="${L}" y1="${B}" y2="${B}" class="base"/></svg>`;
}

function cartaoSemana() {
  const atual = segundaDe(iso()), seg = semanaEv || atual, s = dadosSemana(seg);
  const corK = (x) => { const r = x.t.kcal / x.m.kcal; return Math.abs(r - 1) <= 0.1 + 1e-9 ? 'bom' : r > 1.1 || r < 0.7 ? 'ruim' : 'atencao'; };
  const corP = (x) => { const r = x.t.p / x.m.prot; return r >= 1 ? 'bom' : r >= 0.7 ? 'atencao' : 'ruim'; };
  const andando = s.dias.some((x) => x.regs.length && !x.fechado);
  return `<section class="card"><div class="dia-cab sem-cab"><button data-a="semana" data-v="-7" aria-label="Semana anterior">‹</button><div><h2>${seg === atual ? 'Esta semana' : intervaloSemana(seg)}</h2><p class="suave">${seg === atual ? intervaloSemana(seg) : seg.slice(0, 4)}</p></div><button data-a="semana" data-v="7" aria-label="Próxima semana" ${seg === atual ? 'disabled' : ''}>›</button></div>
    ${s.n ? `<div class="faltas tres"><div><b>${fmt(s.kcal)}</b><span>kcal por dia</span></div><div><b>${fmt(s.p)}</b><span>g de proteína</span></div><div class="${corNota(s.nota)}"><b>${s.nota}</b><span>nota média</span></div></div>
    ${graficoSemana('🍗 Proteína (g)', s.dias, (x) => x.t.p, (x) => x.m.prot, corP, 'g')}
    ${graficoSemana('🔥 Calorias (kcal)', s.dias, (x) => x.t.kcal, (x) => x.m.kcal, corK, 'kcal')}
    <p class="suave legenda"><i class="risco"></i> meta do dia${andando ? ' · <i class="roxo"></i> hoje, em andamento (fora da média)' : ''} · toque num dia para abrir</p>` : '<p style="margin-top:14px">Nada registrado nesta semana.</p>'}</section>`;
}

// Quem dá mais proteína por refeição neste mês
function cartaoRanking() {
  const mes = iso().slice(0, 7), g = {};
  for (const r of D.registros) if (r.data.startsWith(mes) && LUGARES.includes(r.lugar) && [...PRINCIPAIS, 'livre'].includes(r.ref)) {
    const l = (g[r.lugar] ||= {}), k = `${r.data}|${r.ref}`;
    l[k] = (l[k] || 0) + r.p * r.qtd;
  }
  const l = Object.entries(g).map(([nome, x]) => { const v = Object.values(x); return { nome, n: v.length, p: v.reduce((a, b) => a + b, 0) / v.length }; }).sort((a, b) => b.p - a.p);
  return `<section class="card"><h2>🏟️ Ranking do mês</h2><p class="suave">Proteína média por refeição em cada lugar.</p>
    ${l.map((x, i) => `<div class="linha-nota"><span>${['🥇', '🥈', '🥉', '4º'][i]} ${x.nome} <small>${x.n} ${x.n === 1 ? 'refeição' : 'refeições'}</small></span><b>${fmt(x.p)} g</b><div class="barra"><i style="width:${(x.p / (l[0].p || 1)) * 100}%"></i></div></div>`).join('') || '<p style="margin-top:12px">Registre refeições nos dining halls para montar o ranking.</p>'}</section>`;
}
function cartaoMediasFome() {
  const m = mediaFome(somaDias(iso(), -6), iso()), ks = Object.keys(m);
  return `<section class="card"><h2>😋 Fome depois de comer</h2><p class="suave">Últimos 7 dias, de 1 (ainda com fome) a 5 (cheio demais).</p>
    ${ks.map((k) => `<div class="linha-nota"><span>${REFEICOES[k].ico} ${REFEICOES[k].nome} <small>${CARAS[Math.round(m[k].m)]} ${FOMES[Math.round(m[k].m)]}</small></span><b>${fmt(m[k].m, 1)}</b></div>`).join('') || '<p style="margin-top:12px">Depois de comer, toque numa carinha na tela Hoje.</p>'}</section>`;
}
function cartaoPeso() {
  const p = pesoTreino();
  return `<section class="card ${p ? { bom: 'bom', atencao: 'alerta', ruim: 'ruim' }[p.c] || '' : ''}"><h2>⚖️ Peso</h2>${p
    ? `<p class="peso"><b>${fmt(p.kg, 1)} kg</b> ${p.sinal ? `${p.sinal} · ` : ''}${p.t}</p><p class="suave">${p.dica}${p.data ? ` Última pesagem: ${dataBR(p.data)}.` : ''}</p>`
    : '<p class="suave">Registre seu peso na aba Corpo do Dario Bombado e ele aparece aqui sozinho.</p>'}</section>`;
}
const telaEvolucao = () => `<header class="topo"><h1>Evolução</h1></header>${cartaoSemana()}${cartaoMicros()}
  <div class="grade dois atalhos"><button class="btn" data-a="aba" data-v="medalhas">🏅 Medalhas</button><button class="btn" data-a="aba" data-v="resumos">🎬 Resumos</button></div>
  ${cartaoPeso()}${cartaoRanking()}${cartaoFome()}${cartaoMediasFome()}`;

/* ============================================================
   RESUMO DE DOMINGO
   Abre sozinho uma vez, no domingo ou na segunda. Os antigos são
   montados dos registros, então todas as semanas ficam guardadas.
   ============================================================ */
function telasResumo(s) {
  const t = (cor, html) => `<section class="tela" style="--cor:${cor}"><div>${html}</div></section>`;
  const a = (i, html) => `<div class="entra" style="--i:${i}">${html}</div>`;
  return [
    t('#0b7a47', a(0, '<p class="mega">🍗</p>') + a(1, '<h2>Sua semana na dieta</h2>') + a(2, `<p>${intervaloSemana(s.seg)}</p>`) + a(3, '<p class="dica">Passe para o lado →</p>')),
    t('#10405c', a(0, '<h2>Sua média por dia</h2>') + a(1, `<p class="numerao">${fmt(s.p)}</p><p>gramas de proteína</p>`) + a(2, `<p class="numerao menor">${fmt(s.kcal)}</p><p>kcal</p>`)),
    t(s.nota >= 80 ? '#0b7a47' : s.nota >= 60 ? '#946200' : '#b3261e', a(0, '<h2>Nota média</h2>') + a(1, `<p class="numerao">${s.nota}</p>`) + a(2, `<p>${s.nota >= 80 ? 'Semana forte. Repete!' : s.nota >= 60 ? 'Perto do verde. Falta pouco.' : 'Semana difícil. A próxima começa do zero.'}</p>`)),
    t('#1b2347', a(0, '<h2>Sequência e livres</h2>') + a(1, `<p class="mega">🍗 ${s.seq}</p><p>${s.seq === 1 ? 'dia seguido' : 'dias seguidos'} com ${PROT_STREAK} g</p>`) + a(2, `<p class="mega">🍔 ${s.livres}/${LIVRES_SEMANA}</p><p>${s.livres > LIVRES_SEMANA ? 'livres: passou do limite' : 'refeições livres'}</p>`)),
    t('#b83a0d', a(0, '<h2>Destaques</h2>') + (s.melhor ? a(1, `<p>Melhor dia</p><p class="destaque">${DIAS[diaSemana(s.melhor.data)]}, nota ${s.melhor.nota}</p>`) : '') + a(2, s.lugar ? `<p>Lugar favorito</p><p class="destaque">${esc(s.lugar[0])}, ${s.lugar[1]}×</p>` : '<p>Nenhum dining hall nesta semana.</p>')),
    t('#946200', a(0, '<h2>Medalhas da semana</h2>') + (s.medalhas.length ? a(1, `<div class="medalhas-novas">${s.medalhas.map((m) => `<div>${discoMedalha(m, true)}<b>${m.nome}</b></div>`).join('')}</div>`) : a(1, '<p class="mega">🎯</p>') + a(2, '<p>Nenhuma desta vez. A próxima está perto.</p>'))),
    t('#b3246b', a(0, '<p class="mega">🚀</p>') + a(1, `<h2>${s.nota >= 80 ? 'Que semana!' : 'Semana nova, chance nova!'}</h2>`) + a(2, '<button class="btn claro" data-a="fechar-resumo">Fechar</button>')),
  ];
}
function abrirResumo(seg) {
  $('#resumo')?.remove();
  const d = document.createElement('dialog'), telas = telasResumo(dadosSemana(seg));
  d.id = 'resumo';
  d.setAttribute('aria-label', 'Resumo da semana');
  d.innerHTML = `<div class="pontos">${telas.map(() => '<i></i>').join('')}</div><button class="fecha" data-a="fechar-resumo" aria-label="Fechar resumo">✕</button>
    <div class="trilho" tabindex="0">${telas.join('')}</div><button class="proxima" data-a="proxima-tela" aria-label="Próxima tela">→</button>`;
  document.body.append(d);
  d.showModal();
  const trilho = d.querySelector('.trilho'), pontos = [...d.querySelectorAll('.pontos i')];
  const olho = new IntersectionObserver((vistos) => {
    for (const v of vistos) {
      v.target.classList.toggle('ativa', v.isIntersecting);
      if (!v.isIntersecting) continue;
      const n = [...trilho.children].indexOf(v.target);
      pontos.forEach((p, i) => p.classList.toggle('on', i <= n));
      d.querySelector('.proxima').hidden = n === telas.length - 1;
    }
  }, { root: trilho, threshold: 0.6 });
  [...trilho.children].forEach((x) => olho.observe(x));
  return new Promise((ok) => d.addEventListener('close', () => { olho.disconnect(); d.remove(); ok(); }));
}
function proximaTela() {
  const t = $('#resumo .trilho');
  t.scrollTo({ left: (Math.round(t.scrollLeft / t.clientWidth) + 1) * t.clientWidth, behavior: semAnimacao() ? 'auto' : 'smooth' });
}
// No domingo mostra a semana que está acabando; na segunda, a que passou
async function resumoAutomatico() {
  const hoje = iso(), d = diaSemana(hoje);
  if (d > 1 || document.querySelector('dialog[open]')) return;
  const seg = d === 0 ? segundaDe(hoje) : somaDias(hoje, -7);
  if (D.resumoVisto >= seg || !dadosSemana(seg).n) return;
  D.resumoVisto = seg;
  salvar();
  await abrirResumo(seg);
}
function telaResumos() {
  const semanas = [...new Set(D.registros.map((r) => segundaDe(r.data)))].sort().reverse();
  return `<header class="topo"><h1>🎬 Resumos</h1><p class="suave">O da semana abre sozinho no domingo ou na segunda.</p></header>
    <button class="btn" data-a="aba" data-v="evolucao" style="margin-bottom:14px">Voltar</button>
    ${semanas.map((s) => { const x = dadosSemana(s); return `<button class="card linha-sem ${x.nota >= 80 ? 'feito' : ''}" data-a="abrir-resumo" data-v="${s}"><span><b>${intervaloSemana(s)}</b><small>${s === segundaDe(iso()) ? 'semana atual, até agora' : s.slice(0, 4)} · ${fmt(x.p)} g de proteína</small></span><em>${x.nota}</em></button>`; }).join('') || '<section class="card"><p>Seu primeiro resumo aparece depois dos primeiros registros.</p></section>'}`;
}
