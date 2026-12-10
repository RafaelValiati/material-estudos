# MnemoWorld / MnemoDuel V3.4

Continuação da V3.3, com foco em legibilidade do combate e animações.

- **Mana legível:** cartas na mão cujo custo é menor ou igual à mana atual recebem uma moldura verde e discreto brilho. Cartas sem mana suficiente permanecem com as bordas normais, sem escurecer toda a arte. Ao gastar mana, o estado é recalculado.
- **Topo reorganizado:** cartas ocultas do inimigo e sua quantidade no centro; comandante e pontos de vida à direita, clicáveis para ataque e magias. O nome do oponente fica à esquerda.
- **Efeitos visuais:** conjuração, trajetória até o alvo, projéteis, impacto, partículas e números flutuantes para dano/cura. O alvo sorteado aparece identificado nas magias aleatórias. Magias de compra continuam com animação de carta chegando à mão; buffs recebem efeitos de brilho.
- **Preservado:** 10 posições por lado, frente protegendo o herói, retaguarda podendo atacar criaturas mas não heróis, compra no começo do turno ou por habilidade, FSRS no app React, coleção permanente de cartas e seleção de até 30 flashcards pendentes.

## Arquivos

- `MnemoDuel_Arena_Demo.html`: abrir no navegador para testar sem instalar, com flashcards de simulação. O agendamento da demo é simulado.
- `INICIAR_WINDOWS.bat`: inicia o aplicativo React no Windows quando as dependências npm estão disponíveis. A versão React usa as avaliações reais da biblioteca.
- `PREVIA_DUELO.html`: mesma demo HTML atualizada.

## Validações

- Chromium: posicionamento central da mão inimiga, herói/vida à direita, contorno verde dependente de mana, dano dirigido, cura no herói, sequência de animação e ausência de erros JavaScript.
- Testes Node: motor de duelo, habilidades e alvos, biblioteca de 101 flashcards, coleção permanente, floresta e guardiões.
- Arquivos TS/TSX: checagem sintática com TypeScript.

**Limitação:** o build integral Vite/React não foi executado neste ambiente; a instalação npm falhou por indisponibilidade de acesso ao registro de pacotes.
