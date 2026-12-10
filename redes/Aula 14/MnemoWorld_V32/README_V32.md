# MnemoWorld V3.2 · MnemoDuel: Alvos, efeitos e criaturas maiores

Esta versão evolui **a V3.1** e preserva a Oficina permanente (uma carta por flashcard), os bônus, a seleção de até 30 flashcards pendentes pelo navegador de pastas/baralhos, a floresta e o registro FSRS das notas no aplicativo React.

## Mudanças de combate

- **Cartas do campo maiores:** ajuste de distribuição vertical das quatro fileiras (frente e retaguarda de ambos os lados); arte, nomes, ataque e vida ficaram maiores. A interface reduz o conteúdo em telas de baixa altura sem perder as 10 posições por time.
- **Escolha de alvo explícita:** ao jogar magia de **cura**, o jogo destaca **seu herói e seus lacaios** e permite escolher qual receberá a cura; na magia de **dano direcionado**, destaca **unidades inimigas e o herói inimigo**. Efeitos de entrada de lacaios que causam dano ou curam também pedem a escolha do alvo, após a escolha do espaço de invocação.
- **Efeitos aleatórios:** cartas que dizem **inimigo aleatório** escolhem automaticamente uma criatura inimiga (ou o herói, se não há criaturas). Um efeito aleatório não mostra escolha manual. Magias com alvo escolhido conservam seu custo de mana superior conforme atribuído à carta na Oficina.
- **Animações:** projeção de energia para dano e cura, número de PV perdidos ou recuperados, brilho de alvos selecionáveis e texto de efeito. Os ataques físicos e a compra de cartas continuam animados.
- **Heróis:** apenas lacaios **na linha de frente** podem atacar diretamente o herói adversário, e só se a linha de frente daquele adversário estiver vazia. Um lacaio da retaguarda nunca ataca diretamente o herói; pode atacar qualquer criatura inimiga em qualquer linha. A regra vale para os dois jogadores e para a IA. **Magias direcionadas** usam as regras de alvo explícitas da própria magia, independentemente do posicionamento do conjurador.
- **Compra de cartas:** não há mais compra automática após responder **Bom, Fácil, Difícil ou Errei**. A carta só é comprada **no início da partida, a cada novo turno do jogador ou por efeitos específicos de compra de cartas**. Errei devolve a carta ao fundo do deck e retira 1 mana, sem comprar substituta.
- **Clique e arraste:** clique num lacaio pronto e depois no inimigo para atacar, ou arraste para o alvo. Clique numa carta da mão para iniciar seu uso, ou arraste até o espaço exato. A escolha de posição é mantida mesmo quando um lacaio tem habilidade que pede alvo ao entrar.

## FSRS e biblioteca

O React chama a mesma função `onAnswer` usada na biblioteca. As quatro avaliações continuam registradas no sistema de estudos, com intervalos calculados pelo `ts-fsrs` para flashcards pendentes. A demo HTML usa uma simulação de avaliação em `localStorage` e não acessa o FSRS real. A biblioteca de demonstração continua com flashcards de SIP/RTP/QoS/Segurança.

## Instruções

- **Jogar sem instalar:** abra `MnemoDuel_Arena_Demo.html` ou `PREVIA_DUELO.html` num navegador recente. Vá à Oficina, crie cartas ou use o botão de gerar cartas de teste (somente na demo), escolha flashcards na biblioteca e comece.
- **App React completo:** instale dependências npm e execute `INICIAR_WINDOWS.bat`; dados e progresso dependem de acessar a mesma origem local onde foram salvos. Faça backup de sua biblioteca antes de trocar a versão.

## Testes

- Motor: compra sem reposição por acerto/erro, compra por magia, cura específica de aliado, dano dirigido, grito de guerra com alvo, ataque de linha de frente ao herói, ataque livre a lacaios, mãos iniciais simétricas.
- Chromium: 30 cartas de demo, seleção de alvo de cura e dano via clique, projeções animadas, seleção de alvo de habilidade ao invocar, clique num lacaio seguido do herói, bloqueio da retaguarda, compra apenas por magia.
- Regressão: bônus, vinculação permanente de cartas, 101 flashcards, importação idempotente, floresta/guardiões e testes sintáticos JavaScript/TypeScript.
- A **compilação integral React/Vite não pôde ser executada neste ambiente** por falta das dependências npm; os módulos TypeScript sem dependências externas foram checados pelo compilador.
