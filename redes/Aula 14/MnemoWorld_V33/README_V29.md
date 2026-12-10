# MnemoWorld V2.9 · MnemoDuel: seleção de pendentes, hover estável e quatro notas

Atualização construída sobre a V2.8, preservando a Oficina Permanente, o jogo da floresta e o pacote de 101 flashcards de estudos TRT (SIP, RTP, QoS e Segurança).

## MnemoDuel

- Uma pergunta mantém uma carta permanente, escolhida entre três sugestões, e recebe bônus eventuais entre 5 e 10 criações.
- **Preparar batalha**: depois de forjar ao menos 10 cartas, abra a tela de seleção. Ela lista somente os flashcards com carta criada cuja revisão está **pendente** (`isDue`) no FSRS. Marque até 30. Se houver mais de 30, é possível decidir quais entram.
- O baralho da partida contém precisamente as cartas selecionadas, uma cópia por flashcard, máximo 30. Não modifica os baralhos de estudo originais.
- O leque da mão tem hover por proximidade horizontal, não por eventos de entrada e saída de cada carta sobreposta. Isso reduz a troca frenética de carta destacada.
- **Segure botão direito** sobre uma carta para ver temporariamente o verso/pergunta. Solte para voltar ao estado anterior. Clique em ↻ para virar de forma persistente. **Ver todos os versos** está disponível na mão e na coleção.
- Após revelar ou conferir o flashcard, escolha **Errei, Difícil, Bom ou Fácil**. Na aplicação React, a nota é enviada ao FSRS para atualizar a revisão pendente. As respostas objetivas avaliadas como erradas só permitem Errei.
- Somente **Errei** causa a penalidade extra de 1 mana e devolve a carta ao fim do monte. As demais notas jogam a carta normalmente, consumindo apenas a mana impressa nela.
- Permanecem: mana 1 a 8, compra animada a partir do maço, drag-and-drop nos cinco espaços, cartões viráveis, pilhas laterais e mão inimiga oculta.

## Demo HTML

Abra `MnemoDuel_Arena_Demo.html` (ou `PREVIA_DUELO.html`) em navegador Chromium.
Ela inclui 121 perguntas de demonstração, a maioria baseada no pacote de TRT; o usuário cria a carta para cada pergunta na Oficina. Após criar pelo menos 10, vá a **Escolher flashcards pendentes**.
As notas da demo gravam um registro isolado no armazenamento local do navegador, com intervalos ilustrativos; **não** são a implementação real do FSRS nem alteram o aplicativo. Limpar os dados do site reinicia este histórico da demo.

## Projeto completo

No Windows, extraia o ZIP e execute `INICIAR_WINDOWS.bat` conforme `INSTRUCOES_WINDOWS.txt`. Faça backup antes de substituir a instalação anterior. Dados salvos no navegador preservam a biblioteca, revisões e cartas quando a aplicação abre sob a mesma origem local.

## Testes realizados

- Chromium/Playwright: forja 31 cartas, bônus, virar todos os cartões da coleção, seleção de 30 pendentes, alteração de seleção, compra de cartas, hover sem classes simultâneas, pressionar/soltar botão direito, virar todos os cartões da mão, Difícil sem ferroada, Errei com 1 de mana perdido e carta devolvida, revisão pendente atualizada na demo.
- Testes Node: motor do duelo, coleção permanente, bônus, migração global, regeneração da floresta, guardiões, pacote de flashcards e importação idempotente.
- Verificação sintática TSX/TS e JS passou. A compilação completa do React via npm não foi executada neste ambiente porque as dependências não estão instaladas e a instalação por rede não foi concluída.
