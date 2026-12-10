# MnemoWorld · Oficina estratégica

Abra `MnemoDuel_Arena_Demo.html` para jogar a demo. Para estudar com o FSRS, abra o aplicativo com `INICIAR_WINDOWS.bat` no navegador e endereço que já usa.

Na primeira abertura da Oficina, as associações, ofertas e melhorias da coleção de combate anterior são zeradas. Os flashcards, suas revisões, métricas e a floresta continuam na base de estudos. Backups anteriores ainda podem restaurar os estudos. Os novos backups incluem a Oficina estratégica.

Cada flashcard oferece três cartas. A primeira segue os pesos de custo 1–8 de 20%, 20%, 20%, 15%, 10%, 7%, 5% e 3%. A segunda garante um lacaio de custo 1 na primeira criação e ajusta os pesos por faixa a partir de cinco escolhas. A terceira oferece outra faixa de mana e outra função. Depois de quatro rodadas sem oferecer custo 6–8, a próxima inclui uma carta pesada.

A curva mostra, em cada coluna, a quantidade de cartas acima e o custo abaixo. Na Oficina ela representa a coleção do baralho aberto. Na seleção da batalha, representa as perguntas marcadas em todos os baralhos.

Um lacaio tem 2 × custo + 1 pontos para distribuir entre ataque, vida e habilidade. Cura de 2 PV custa um ponto. Dano direcionado de 1 ou fortalecimento de outro aliado em +1/+1 custam dois. Comprar uma carta custa três. Os acabamentos de ouro, luar e jade são cosméticos.

O oponente monta um deck do tamanho do lote, com quantidades por custo arredondadas a partir dos mesmos pesos, e compra da pilha embaralhada. Um dos lacaios de custo 1 faz a abertura quando essa faixa está presente. Nos turnos seguintes, o oponente compra, paga mana pelas jogadas e resolve as habilidades. Criaturas recém-invocadas aguardam para atacar.

## Histórico da V3.4.1

Leia [README_V341.md](README_V341.md) para detalhes.

# MnemoWorld V3.4

Aplicativo de estudos com flashcards, revisões FSRS, biblioteca em coleções, floresta e MnemoDuel.

**Nesta versão:** brilho verde para cartas com mana suficiente; mão do adversário centralizada; vida do comandante à direita; animações de cura e dano com conjuração, trajetória e impacto. Mantidos os lotes de até 30 flashcards, uma carta permanente por pergunta e a mecânica de duas linhas.

- `MnemoDuel_Arena_Demo.html` ou `PREVIA_DUELO.html`: demo independente para abrir em navegador, sem instalar.
- `INICIAR_WINDOWS.bat`: inicializador do aplicativo React no Windows (requer Node.js e instalação das dependências).
- `README_V34.md`: detalhes e limitações da versão.

Ao atualizar, faça backup dos dados armazenados pelo navegador antes de alterar seu ambiente. Não apague o armazenamento local se quiser preservar seus dados e revisões.
