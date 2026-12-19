'use strict';

// Endereço do seu projeto no Firebase. Estes dois valores são públicos por natureza:
// quem protege os dados é o seu login, junto com as regras do banco.
// Vazio = sincronização desligada.
const NUVEM = { projeto: 'dario-apps-daf0b', chave: 'AIzaSyBx_gF8eLXoqD8bF3-4QpHI_EMjqnAo9Hw' };

// Como os dados deste app viram registros na nuvem (usado por sync.js)
const MOLDE = {
  nome: 'fit',
  chave: 'dario-fit-dados',   // o mesmo valor de CHAVE
  outro: ['../DARIO-BOMBADO/', '../treino/'],
  listas: { registros: 'id' },
  mapas: ['dias', 'fome', 'medalhas', 'agua', 'tagsPratos'],
  conjuntos: ['itensApagados'],
  campos: ['metas', 'itens', 'combos', 'favoritos', 'naoComo', 'resumoVisto'],
  // Busca o treino do dia e o peso que o Dario Bombado mandou de outro celular
  depois: async (uid, token) => {
    let r;
    try { r = lerDoc((await pedir(`${URL_BANCO()}/dados/${uid}/treino/comum`, null, token)).fields); } catch (e) { if (e.status === 404) return; throw e; }
    const aqui = lerJson('dario_shared');
    if (!r.v || (aqui && !(r.t > Date.parse(aqui.ultimaAtualizacao)))) return;
    localStorage.setItem('dario_shared', JSON.stringify({ ...r.v, ultimaAtualizacao: new Date(r.t).toISOString() }));
    lerTreino();
    if (!ocupado()) desenhar();
  },
};
