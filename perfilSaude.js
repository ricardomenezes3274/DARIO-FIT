'use strict';

/* ============================================================
   PERFIL DE SAÚDE
   Trocar este arquivo muda toda a pontuação do app.
   ATENÇÃO: este arquivo é PÚBLICO no GitHub. Aqui ficam só os
   alertas ligados ou desligados. Nunca coloque resultados nem
   datas de exames.
   ============================================================ */
const PERFIL_SAUDE = {
  alertas: {
    hdl_baixo: {
      ativo: true, nome: 'HDL baixo', ico: '🫒',
      efeito: 'Azeite, abacate, castanhas e peixe valem 1,5 vez mais na nota e melhoram o selo.',
    },
    ldl_alto: {
      ativo: true, nome: 'LDL / colesterol alto', ico: '🥓',
      efeito: 'Aveia e leguminosas valem 1,5 vez mais. Fritura, embutidos e doces tiram 1,5 vez mais. Gordura saturada baixa o selo do item.',
    },
    acido_urico_alto: {
      ativo: true, nome: 'Ácido úrico alto', ico: '💧',
      efeito: 'Refrigerante, álcool e excesso de frutos do mar ou carne vermelha tiram 1,5 vez mais. Bater a meta de água dá 2 pontos extras. Laticínio magro melhora o selo.',
    },
    ferro_investigar: {
      ativo: true, nome: 'Ferro a investigar', ico: '🍊',
      efeito: 'Ganha 2 pontos quando a mesma refeição junta uma fonte de ferro (feijão, carne vermelha ou folhas verdes) com fruta ou legume rico em vitamina C.',
    },
    vitamina_d: {
      ativo: true, nome: 'Vitamina D: só acompanhar', ico: '☀️',
      efeito: 'Não muda a nota. A vitamina D da comida aparece no painel da semana, na tela Evolução.',
    },
  },

  // Quanto um alerta ativo multiplica os pontos ligados a ele
  fator: 1.5,

  metas: {
    fibra: 35, acucar: 50, acucarZera: 100, sodio: 2300, ferro: 11, vitC: 90, vitD: 15, // g, g, g, mg, mg, mg, mcg
    agua: 3000, aguaTreinoCorrida: 3500, // ml
  },

  // Máximo de cada parte da nota (soma 100)
  pesos: { proteina: 30, calorias: 15, fibra: 10, acucar: 10, saude: 25, agua: 5, refeicoes: 5 },
  saudeInicio: 15,
  tetoAcucar: 60, // nota máxima quando o açúcar adicionado passa de acucarZera

  // Regras da parte "saúde personalizada".
  // por: dia (conta 1 vez) · porcao · item (cada item diferente da refeição) · unidade · excesso (acima de 1 porção no dia)
  //      juntos (na mesma refeição) · sodio · agua
  // alerta: multiplica por "fator" quando ativo · exige: só existe com o alerta ativo
  regras: [
    { nome: 'Azeite', tags: ['azeite'], pts: 3, por: 'dia', alerta: 'hdl_baixo' },
    { nome: 'Abacate', tags: ['abacate'], pts: 3, por: 'dia', alerta: 'hdl_baixo' },
    { nome: 'Castanhas', tags: ['castanhas'], pts: 3, por: 'dia', alerta: 'hdl_baixo' },
    { nome: 'Peixe', tags: ['peixe'], pts: 3, por: 'dia', alerta: 'hdl_baixo' },
    { nome: 'Aveia', tags: ['aveia'], pts: 2, por: 'dia', alerta: 'ldl_alto' },
    { nome: 'Feijão e outras leguminosas', tags: ['leguminosa'], pts: 2, por: 'dia', alerta: 'ldl_alto' },
    { nome: 'Legumes, folhas e frutas', grupos: [['legume', 'folhas_verdes'], ['fruta']], pts: 1, por: 'porcao', max: 5 },
    { nome: 'Ferro + vitamina C na mesma refeição', juntos: [['leguminosa', 'carne_vermelha', 'folhas_verdes'], ['fruta_vitc']], pts: 2, por: 'juntos', exige: 'ferro_investigar' },
    { nome: 'Meta de água batida', pts: 2, por: 'agua', exige: 'acido_urico_alto' },
    { nome: 'Fritura', tags: ['frito'], pts: -3, por: 'item', alerta: 'ldl_alto' },
    { nome: 'Processado ou embutido', tags: ['processado'], pts: -3, por: 'item', alerta: 'ldl_alto' },
    { nome: 'Doce', tags: ['doce'], pts: -2, por: 'item', alerta: 'ldl_alto' },
    { nome: 'Refrigerante', tags: ['refrigerante'], pts: -4, por: 'unidade', alerta: 'acido_urico_alto' },
    { nome: 'Álcool', tags: ['alcool'], pts: -5, por: 'unidade', alerta: 'acido_urico_alto' },
    { nome: 'Carne vermelha ou frutos do mar além de 1 porção', tags: ['carne_vermelha', 'frutos_do_mar'], pts: -2, por: 'excesso', alerta: 'acido_urico_alto' },
    { nome: 'Sódio acima do limite', pts: -2, por: 'sodio' },
  ],

  // Selo A/B/C/D: quanto cada etiqueta soma. [pontos, alerta que multiplica]
  selo: {
    peixe: [2, 'hdl_baixo'], azeite: [1.5, 'hdl_baixo'], abacate: [1.5, 'hdl_baixo'], castanhas: [1.5, 'hdl_baixo'],
    aveia: [1.5, 'ldl_alto'], leguminosa: [1.5, 'ldl_alto'], legume: [2], folhas_verdes: [2], fruta: [2], fruta_vitc: [0.5, 'ferro_investigar'],
    integral: [1, 'ldl_alto'], laticinio_magro: [1, 'acido_urico_alto'], ave: [0.5], grelhado: [0.5],
    refinado: [-0.5], queijo: [-0.5], laticinio_integral: [-1], carne_vermelha: [-0.5, 'acido_urico_alto'], frutos_do_mar: [-0.5, 'acido_urico_alto'],
    frito: [-2, 'ldl_alto'], processado: [-2, 'ldl_alto'], gordura_saturada: [-1.5, 'ldl_alto'], doce: [-2, 'ldl_alto'],
    acucar_adicionado: [-1], refrigerante: [-4, 'acido_urico_alto'], alcool: [-4, 'acido_urico_alto'],
  },
  cortes: { A: 3, B: 1, C: -1.5 }, // daí para baixo é D
};

const alertaAtivo = (a) => !!PERFIL_SAUDE.alertas[a]?.ativo;
const pesoAlerta = (a) => (a && alertaAtivo(a) ? PERFIL_SAUDE.fator : 1);
