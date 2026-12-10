# MnemoWorld V2.7 · Cartas físicas e reversíveis

Base: V2.6 com 101 flashcards TRT (SIP, RTP/RTCP, QoS, criptografia). Mantém os recursos da V2.5: oficina de 10 cartas únicas com duas cópias (20 cartas no deck), mana 1 a 8, 5 posições escolhidas manualmente e magias direcionadas custando +1 de mana. Sem classes e sem sistemas roguelike.

## Novidades

- As cartas da mão possuem botão **↻ Pergunta**. A frente mostra criatura/magia e atributos; o verso mostra a pergunta vinculada (lacunas mascaradas, sem revelar a resposta). Clique novamente em **↻ Arte** para voltar. Funciona mesmo com mana insuficiente.
- A coleção da Oficina também tem botão **↻ Ver pergunta / Ver arte**, em cada carta forjada.
- Os dois decks ficam nas laterais da mesa com 7 camadas gráficas de papel e cartas empilhadas, sombra, bordas físicas e hover sutil. As skins das costas continuam isoladas no tema `md25-card-back` e na futura camada de skin.
- A compra de cartas passa por uma animação saindo **da localização real do deck aliado** até o lugar da carta na mão. Inclui a mão inicial e compras ao fim de turno ou por magia, com respeito a redução de movimento.
- Você arrasta lacaios até qualquer uma das cinco posições vagas. Acertando o flashcard, o lacaio aparece no mesmo slot e os outros permanecem no lugar.

## Arquivos principais

- `MnemoDuel_Arena_Demo.html`: demo jogável autônoma; basta abrir no navegador.
- `PREVIA_DUELO.html`: mesma demo atualizada.
- `src/MemoryDuel.tsx`, `src/memoryDuel.css`, `src/ArenaDraftScreen.tsx`: integração React com as mesmas alterações.
- `src/reviewedStudyCards.ts`: importação idempotente de 101 flashcards históricos (já existente desde a V2.6).

## Observação

Os dados locais existentes não são apagados. O HTML demonstra a coleção própria; a importação real de flashcards ocorre no app React. A demo foi testada no Chromium. A compilação completa do React requer `npm install` e `npm run build`, ainda não validada neste ambiente por falta de dependências npm disponíveis.
