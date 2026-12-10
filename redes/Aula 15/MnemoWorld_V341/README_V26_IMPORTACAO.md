# MnemoWorld V2.6 | Flashcards que já revisamos juntos

Esta versão inclui **101 flashcards reais**, reconstruídos a partir de nossas revisões anteriores, prontos para a Oficina Arena.

## Baralhos

- SIP • Sinalização VoIP: 20 perguntas
- RTP, RTCP, RTSP e VoIP: 28 perguntas
- QoS • IntServ, DiffServ e Baldes: 22 perguntas
- Criptografia e Segurança: 31 perguntas

Todos estão em uma pasta raiz chamada **TRT • Flashcards que já revisamos**. Cada baralho tem mais de 10 perguntas para a Oficina.

## Como importar para a sua biblioteca

1. Na versão anterior, use **Exportar backup**, por segurança.
2. Extraia este ZIP em outra pasta.
3. Execute `INICIAR_WINDOWS.bat` e abra a página do aplicativo **no mesmo endereço que usava antes**, geralmente `http://localhost:5173`.
4. Ao abrir a V2.6, a biblioteca existente recebe os quatro baralhos e 101 cartões automaticamente, **uma única vez**; suas revisões, metas, resumos e floresta permanecem.
5. Vá a **Flashcards → TRT • Flashcards que já revisamos**. Você também pode clicar em **Abrir / importar nossa coleção**.
6. Em **MnemoDuel → Montar Arena**, selecione um desses quatro baralhos e crie 10 cartas, com 2 cópias cada (20 na partida).

Não há acesso remoto à conta ou ao armazenamento local do computador: para importar, você precisa abrir a versão atualizada. O processo é uma mesclagem, **não uma restauração de backup**, e não sobrescreve os cartões existentes.

## Demo imediata

Abra `MnemoDuel_Arena_Demo.html`, escolha um dos novos baralhos e clique em **Criar Arena**. A demo inclui as mesmas 101 perguntas, sem precisar instalar dependências ou acessar conta. As escolhas da Arena são armazenadas no navegador.

## Arquivos opcionais

Os arquivos `FLASHCARDS_*_PERGUNTA_RESPOSTA.txt` trazem pergunta;resposta por linha para importar manualmente em outros aplicativos ou versões antigas.

## Testes

- Importação: 101 cards, quatro baralhos; sem duplicatas em segunda inicialização.
- Migração de dados anteriores: cartões, progresso e baralhos preservados.
- Arena no Chromium: seleção do baralho RTP, criação das 10 cartas e começo da partida com 20 unidades físicas (4 na mão e 16 no monte).
- Motor: mana inicia em 1, máximo 8; duas cópias; escolha de posição e erro devolvendo carta ao baralho.
- Verificação sintática dos arquivos TypeScript e JavaScript passou. **A compilação React completa com dependências npm não foi executada** neste ambiente.
