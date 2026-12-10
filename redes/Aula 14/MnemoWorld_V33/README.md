# MnemoWorld V3.3

Atualização de interface baseada na V3.2: seu herói fica visível em um retrato lateral sem ocupar casas do tabuleiro e as cartas da mão têm tipografia ampliada e painel lateral de inspeção mais legível. Consulte `README_V33.md` para detalhes.

# MnemoWorld V3.1

Aplicativo de estudos com flashcards, agendamento FSRS, coleções hierárquicas, resumos, floresta e MnemoDuel.

**Novidade V3.1:** frente e retaguarda (cinco posições em cada linha para cada time), heróis protegidos enquanto houver defensores na frente, mão inicial simétrica, botão visível de virar todas as cartas e histórico FSRS real conectado às avaliações do duelo.

A Arena é o único modo de duelo: cada flashcard tem uma carta permanente, escolhida entre três ofertas aleatórias, com bônus ocasionais. A seleção de até 30 perguntas acontece na mesma biblioteca de estudos do aplicativo. Veja [README_V31.md](README_V31.md) para detalhes e regras.

## Executar no Windows

1. Extraia o ZIP em uma pasta local.
2. Instale Node.js LTS (se ainda não tiver) e execute `INICIAR_WINDOWS.bat`.
3. Acesse o endereço local indicado no terminal (normalmente http://localhost:5173).

## Experimentar sem instalar

Abra `MnemoDuel_Arena_Demo.html` no navegador. Na demo, use o atalho de gerar cartas de simulação; **seu progresso FSRS real só é atualizado no aplicativo completo**, na mesma biblioteca dos estudos.

**Nota de validação:** os testes do motor, do HTML e da floresta passaram. O build final React/Vite exige instalação das dependências npm no computador e não pôde ser concluído aqui.


## Atualização MnemoDuel V3.2

Veja [README_V32.md](README_V32.md) para os detalhes: cartas maiores, seleção de alvos e efeitos animados, ataques ao herói só pela linha de frente e compra de cartas apenas por turno/magia.
