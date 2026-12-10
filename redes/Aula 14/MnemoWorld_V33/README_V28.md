# MnemoWorld V2.8 · Uma pergunta, uma carta permanente

## Conceito

- **Não existe mais duelo clássico separado**: a antiga Arena vira o MnemoDuel principal.
- Cada **flashcard original** possui **exatamente uma carta de jogo própria**, identificada pelo ID do flashcard e reutilizada em toda biblioteca e subbaralhos.
- Para cada pergunta ainda sem carta, a Oficina mostra **três ofertas aleatórias prontas** de lacaios e magias. O jogador escolhe uma; essa escolha persiste.
- A cada intervalo aleatório de **5 a 10 novas criações** há um evento com três possibilidades de bônus. O jogador escolhe qual carta já criada vai receber a melhoria. O bônus é persistente e não altera pergunta, resposta ou agendamento FSRS.
- **Sem 10×2:** cada criação produz **uma única carta física no deck**. A coleção não tem teto de 10. Uma coleção de 33 perguntas criadas produz 33 cartas físicas.
- Para permitir simulações rapidamente, **depois de 10 cartas forjadas** o duelo pode começar; a coleção pode continuar crescendo no futuro. Para baralhos com menos de dez flashcards, o mínimo corresponde à quantidade existente.
- Novos flashcards adicionados à biblioteca são incorporados à Oficina sem redefinir as cartas já atribuídas.
- A coleção já forjada na V2.7 é migrada e preservada; cada par de cópias antigo vira uma carta única, mantendo a carta base escolhida.

## Persistência

`src/arenaDraft.ts`: armazenamento `mnemoworld.arena.decks.v3` com escopos, opções de sorteio não escolhidas e agenda de eventos; catálogo canônico global `mnemoworld.arena.question.cards.v1` vinculado ao ID do flashcard. A migração lê os dados anteriores `v2` e `v1`. Os métodos `ensureArenaDraft` e `reconcileArenaDrafts` preservam associações e sincronizam os baralhos.

## Mecânicas preservadas

- Mesa full-screen, 5 posições de invocação, arraste das cartas e lacaios para atacar.
- Mana 1 por primeiro turno, aumentando até 8.
- Magias de dano com alvo aleatório baratas ou escolhido custando +1 mana.
- Verso virável para conferir pergunta (resposta escondida).
- Pilhas físicas laterais, cartas ocultas do inimigo e animação de compra saindo do monte para a mão.
- Biblioteca TRT com SIP, RTP/RTCP, QoS e Segurança; FSRS e jogo da floresta intactos.

## Testes feitos

- `node tests/test-v28.cjs`: 101 flashcards, 33 cartas escolhidas, 4 eventos de bônus, migração, sem duplicações.
- `node tests/test-v28-global.cjs`: sincronização de carta e de bônus por ID da pergunta entre dois baralhos.
- `python tests/test-v28-browser.py`: montagem, bônus, coleção, giro, compra animada, duelo com 13 cartas e arraste para posição 5.
- Testes da floresta e do motor permanecem disponíveis.
- **A compilação React completa requer** `npm install` e `npm run build`. No ambiente de testes faltam pacotes npm, então o bundle final React não foi validado.

## Arquivos para o usuário

- `MnemoDuel_Arena_Demo.html`: demo independente e interativa com 121 flashcards de exemplo e das revisões históricas.
- `INICIAR_WINDOWS.bat`: instala as dependências npm no primeiro uso e inicia Vite.
- `src/reviewedStudyCards.ts`: importação inicial não destrutiva de 101 flashcards dos estudos realizados.
