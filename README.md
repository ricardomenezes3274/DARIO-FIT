# Dario Fit

App de dieta que funciona no celular, instala como aplicativo e abre sem internet.

**Endereço:** https://ricardomenezes3274.github.io/DARIO-FIT/

## Instalar no Android

1. Abra o endereço acima no **Chrome**.
2. Toque nos três pontinhos e em **Adicionar à tela inicial** (ou **Instalar app**).
3. Abra pelo ícone.

Sem entrar na conta, seus registros ficam só no celular. Com a conta, ficam também na sua nuvem privada.
De vez em quando, exporte um backup em Ajustes, por segurança.



## Ligação com o Dario Bombado

Os dois apps ficam no mesmo endereço (`ricardomenezes3274.github.io`), então dividem o armazenamento do Chrome.
O app de treino grava a chave `dario_shared`, e este app só lê: treino do dia, modo prova, peso e ritmo.
Sem ela, de segunda a sexta vale a meta de treino.

## Cardápio da Virginia Tech

Um programa no computador busca o cardápio a cada 3 horas e grava na branch `dados`. Não apague essa branch.

## Atualizar o app

1. Aumente o número em `versao.js`. Sem isso o celular não baixa a versão nova.
2. Envie os arquivos mudados em **Add file > Upload files**.

| Arquivo | O que faz |
|---|---|
| `dados.js` | metas, itens, combos, salvar e carregar |
| `motivacao.js` | conexão com o treino, nota, sequência, livres, fome, medalhas |
| `evolucao.js` | gráficos, ranking, resumo semanal |
| `cardapio.js` | cardápio do dia |
| `colar.js` | leitura das linhas `DF\|` |
| `nuvem.js` | endereço da nuvem e o que é sincronizado |
| `sync.js` | sincronização entre celulares (igual nos dois apps) |
| `app.js` | telas e botões |
