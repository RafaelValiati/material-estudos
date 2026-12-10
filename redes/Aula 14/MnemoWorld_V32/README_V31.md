# MnemoWorld V3.1 | Frente, Retaguarda e FSRS no duelo

## O que mudou

- Botão **↻ Virar todas** visível na barra do duelo em tela cheia. Use para exibir as perguntas de todas as cartas da mão e clique novamente para voltar à arte. O botão direito segurado continua mostrando a pergunta de uma carta só.
- **Mão inicial simétrica:** o inimigo começa com a mesma quantidade de cartas que o jogador (até quatro). A mão inimiga mostra o número de cartas viradas para baixo.
- **Duas linhas para cada time:** cinco espaços de **Frente** (0..4) e cinco espaços de **Retaguarda** (5..9). Arraste uma carta até qualquer espaço livre de uma das duas linhas ou selecione por clique. Até dez lacaios por lado.
- **Proteção de heróis:** ataques diretos e magias de dano com alvo escolhido não podem atingir um herói enquanto houver um defensor em qualquer posição da linha de Frente daquele time. Criaturas em ambas as linhas podem ser atacadas livremente, sem bloqueio. O motor impede ataques ilegais mesmo se tentados por interação direta.
- **Revisão FSRS:** ao avaliar um flashcard pendente com Errei/Difícil/Bom/Fácil no duelo do aplicativo completo, a avaliação passa por `onAnswer` em `App.tsx`, chama `reviewCard` em `srs.ts` com o agendador `ts-fsrs` e atualiza `cards.srs`, `activities`, `reviewRecords`, métricas e resumos relacionados. O progresso 🧠 FSRS aparece no duelo.
- **Errei:** devolve a carta ao final do monte e causa −1 de mana de penalidade. **Difícil, Bom e Fácil:** jogam a carta e consomem somente o custo normal de mana.

## Limites

- Os flashcards devem estar **pendentes** e possuir carta permanente criada para participar dos lotes de até 30 da biblioteca.
- Na **demo HTML**, os agendamentos são somente uma simulação armazenada no navegador (não é uma conta real do MnemoWorld). No **aplicativo React**, o FSRS é o da biblioteca real, compartilhado com o modo de estudo normal.
- Revisões feitas antes do próximo vencimento não são contabilizadas novamente no FSRS (condição `isDue`), evitando adiantamentos indevidos. Os cartões escolhidos inicialmente para a batalha são pendentes.
- A IA usa mão e deck como contadores, não cria uma coleção permanente própria.
- Para iniciar a aplicação React no Windows, extraia o ZIP e execute `INICIAR_WINDOWS.bat`. O HTML de demonstração funciona independentemente.

## Validação

Teste de motor (proteção frontal nos dois lados, ataque livre aos lacaios, mão simétrica, mana, penalidades, vitória), testes de regressão da floresta, scripts de teste no Chromium e análise sintática dos arquivos TypeScript/TSX. O build completo Vite/React depende de instalação das dependências npm e não foi validado neste ambiente.
