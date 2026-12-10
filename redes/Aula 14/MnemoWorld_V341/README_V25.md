# MnemoWorld / MnemoDuel V2.5: Mesa e Versos

Atualização da Oficina V2.4, preservando a base de combate V2.2 (sem classes de herói nem campanha roguelike).

## O que mudou

- Mana do jogador: primeiro turno **1/1**, depois **2/2**, **3/3**, até **8/8**; a partir daí, o limite permanece 8. Se não houver carta acessível por 1 mana na mão, pode-se encerrar o turno e aguardar a próxima rodada.
- Cinco posições estáveis: cada lacaio entra em **um slot livre escolhido**. Clique na carta e depois no slot, ou arraste a carta diretamente até um slot vago. Acertar a pergunta invoca naquela posição; errar devolve a carta para o fim do baralho. Não reposiciona lacaios sobreviventes ao remover outros.
- Montes laterais com um verso original ornamentado, contagem grande, animação no hover e tooltip.
- Cartas ocultas do oponente reutilizam esse verso, numa variante de paleta.
- Nova estrutura de skins: `DUEL_BACK_SKIN` em `src/MemoryDuel.tsx` e estilos CSS `.md25-card-back`, `.md25-skin-arcane`. Para novas skins, crie outras classes `.md25-skin-*` e altere a seleção em código. Na demo HTML há `V25_BACK_SKIN` e os mesmos nomes CSS. Ainda **não** existe uma tela de escolha de skins.

## Teste rápido

1. Abra o arquivo `MnemoDuel_Arena_Demo.html` no navegador para testar sem instalar nada.
2. Selecione `Criar Arena`, faça as dez criações e finalize para jogar com 20 cópias físicas.
3. A partida começa com **1 de mana**. Passe o turno para aumentar o limite em um ponto, até 8.
4. Arraste um lacaio da mão para o **slot desejado**. O desafio de flashcard abre. Se acertar, aparece exatamente naquele espaço.
5. Passe o mouse sobre o deck lateral e as cartas ocultas do inimigo.

Para abrir o aplicativo React completo, use `INICIAR_WINDOWS.bat`. Não sobrescreva arquivos da V2.4 sem fazer backup de seu progresso local primeiro.

## Validação

Testes `tests/test-v25.cjs` e `tests/test-v25-browser.py`: custo de mana, limite 8, slot ocupado, preservação de posição, baralho com 20 cartas e drag até o quinto slot. A demo passou com Playwright/Chromium sem erros de JavaScript. Verificação sintática de TypeScript passou. Compilação integral com dependências npm não foi executada neste ambiente.
