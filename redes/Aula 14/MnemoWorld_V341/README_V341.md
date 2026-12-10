# MnemoWorld V3.4.1 • Correção de estabilidade

Esta atualização corrige erros da V3.4 sem alterar o conteúdo de estudo ou o formato da Arena.

## Correções verificadas

- Conectados os cliques que faltavam nos botões de virar uma carta, virar toda a mão, virar uma carta da coleção e virar a coleção inteira.
- Removidas definições repetidas da Oficina e eventos de bônus duplicados na demo.
- `Esc` cancela seleção de alvo, posição e pergunta aberta sem consumir mana nem registrar resposta.
- Sair do duelo ou iniciar outro remove rastros visuais, projéteis e arrastes pendentes.
- Ao responder, a carta deixa de ficar presa no modo de verso ou no hover.
- Encerrar turno fica temporariamente indisponível durante uma pergunta, arraste ou seleção de alvo.
- Corrigido o teste antigo de compras para a regra atual: erro devolve a carta ao monte, sem compra automática; somente turnos e habilidades compram.
- Mantidas as regras de frente/retaguarda, magias com alvo, contorno verde por mana, 30 flashcards e avaliações FSRS.

## Como executar

Abra `MnemoDuel_Arena_Demo.html` para testar em qualquer navegador moderno; no Windows, use `INICIAR_WINDOWS.bat` para o aplicativo completo.

**A demo HTML não compartilha dados com a biblioteca do aplicativo React.** No aplicativo, use o mesmo navegador/perfil e endereço local para preservar os dados existentes. Não apague o armazenamento local e faça backup antes de substituir a versão.

## Validação

Navegador Chromium: manipulação da coleção, giro de mão e individual, botão direito, ESC, escolha de alvos, ataques, avaliações e vários turnos. Node: motor, FSRS/testes da biblioteca, Oficina, alvos, floresta, regeneração e guardiões.

### Revisão de integração

O ataque ao herói depende da coluna do atacante. Qualquer inimigo nessa coluna bloqueia o caminho. Para atacar da retaguarda, o espaço aliado à frente também precisa estar livre. O comandante inimigo começa com 26 PV e a mão comporta seis cartas.

A demo aceita seleções entre baralhos e aplica o fortalecimento de entrada a outro aliado. O aplicativo completo corrige lacunas preenchidas fora de ordem e encerra a sessão ao voltar ao menu. Novos backups JSON incluem escolhas, ofertas e bônus da Oficina. Backups antigos continuam aceitos e preservam a Oficina que já existe no navegador.

A compilação de produção do aplicativo completo foi validada com npm run build.
