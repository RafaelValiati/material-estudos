# MnemoWorld V3.0 | Biblioteca de flashcards como entrada da Arena

## O que mudou

A escolha de perguntas para a batalha agora ocorre na própria página **Flashcards** do aplicativo, usando suas coleções, subcoleções, baralhos, navegação em pastas e cartões originais. A Arena não mantém uma biblioteca separada.

- No menu **MnemoDuel**, use **Escolher flashcards da batalha**. A aplicação abre a biblioteca normal em modo de seleção.
- Navegue pelas coleções e pelos baralhos, como já fazia para estudar e organizar os cartões.
- Marque individualmente os flashcards pendentes ou use **Selecionar próximos 30**. É possível misturar perguntas de diferentes baralhos; o limite é 30 por batalha.
- O aplicativo mostra uma pergunta sem sua resposta. Flashcards sem carta personalizada têm o aviso **Criar carta**, não podem entrar na batalha até passarem pela Oficina.
- Ao iniciar, as cartas conservam os mesmos poderes/aparências que você escolheu permanentemente na Oficina. O mesmo ID do flashcard continua vinculado à carta.
- Ao avaliar cada pergunta, Errei/Difícil/Bom/Fácil passam pelo sistema FSRS existente; o custo extra de 1 mana aplica-se somente a Errei.
- Ao concluir as perguntas selecionadas, **Próximos 30** volta à biblioteca e pré-seleciona os próximos cartões pendentes. Nesta sequência, IDs já respondidos não são repetidos, mesmo se você marcou Errei. Em outra sessão podem voltar conforme a programação FSRS.
- Se a batalha terminar por vitória ou derrota antes da conclusão de todos os flashcards, use **Continuar com os pendentes** para escolher a próxima leva.

### Demo HTML independente

`MnemoDuel_Arena_Demo.html` abre uma biblioteca demonstrativa com coleções e baralhos SIP, RTP, QoS e Segurança. Para testar várias levas sem forjar manualmente dezenas de cartas, use **⚡ Criar 90 cartas só para simulação** dentro da biblioteca da demo. Esse atalho não existe na aplicação real e não altera os flashcards originais.

A demo tem agendamento local simplificado; a aplicação completa utiliza o FSRS.

## Limitações da validação

Foram verificados os arquivos TSX com o parser TypeScript e os testes dos motores do duelo e da floresta. A demo foi testada com Chromium real (navegação pelas pastas, seleção de 30, mudança de baralho, início de duelo, registro de avaliação e avanço para nova leva). O build React completo com `npm install && npm run build` não foi realizado neste ambiente porque as dependências npm não estão instaladas.

## Backup

Antes de substituir a versão local, exporte backup no aplicativo. As alterações são incrementais e preservam biblioteca, FSRS, cartas criadas e progresso da floresta. Não exclua os dados locais antigos.
