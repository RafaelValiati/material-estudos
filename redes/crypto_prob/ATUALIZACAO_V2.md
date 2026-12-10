# Prisma 2 — foco diário, semanal e mensal

## Para atualizar no seu Windows

1. Feche o terminal do aplicativo anterior.
2. Extraia este ZIP em uma nova pasta (por exemplo, `Prisma2`).
3. Entre em `crypto_prob` e abra `start.bat`.
4. Aguarde a instalação. Se solicitado email pelo Streamlit, deixe vazio e pressione Enter.

O iniciador agora seleciona explicitamente **Python 3.12** usando o Launcher e cria `.venv312`. Interrompe se a instalação falhar. Não desinstale mais nada. O Python 3.12 deve estar instalado com o Launcher.

## Escolhas da nova versão

- **Longo prazo** é o modo padrão, com **6 meses ≈ 180 dias** e gráfico **semanal**.
- Gráficos **diário, semanal e mensal**, apenas períodos completos.
- Modelo diário com indicadores diários + RSI semanal, retornos de 13/26 semanas, EMA20 semanal, retornos de 3/6 meses e EMA6 mensal. Features semanais/mensais só ficam disponíveis no fechamento do período correspondente.
- Modelar diariamente não torna os horizontes de 180 dias independentes: as métricas usam uma previsão a cada 180 dias. Essa contagem pequena aparece em destaque, com aviso.
- Escala do gráfico não altera o target. Um horizonte de 180 dias não é exatamente seis meses de calendário.
- Cartões de alta verdes, queda vermelhos, lateral âmbar, com percentuais e barras proporcionais. As cores representam direção, não recomendação.
- O modo curto prazo continua disponível.

## Fontes on-chain prontas

**Coin Metrics Community / BTC**, sem chave:

- `CapMVRVCur`: MVRV.
- `AdrActCnt`: endereços ativos (não equivale a usuários únicos).
- `TxCnt`: número de transações.
- `FeeTotNtv`: taxas em BTC por dia.
- `HashRate`: hash rate estimado.

**DeFiLlama / SOL**, sem chave:

- TVL em USD dos protocolos DeFi na Solana; não representa toda a atividade da rede e também varia com preços dos tokens.

Os indicadores de BTC entram como contexto de mercado em SOL e têm prefixo `ON_BTC_`. A TVL de Solana tem prefixo `ON_SOL_`. Não apresentamos MVRV de BTC como se fosse MVRV de SOL. A cobertura pública Coin Metrics verificada nesta entrega não disponibilizou as mesmas métricas nativas para SOL.

MVRV entra em nível; outras séries usam log(1+x) e razão entre médias 30/90 dias, sem padronização global. O scaler é ajustado somente no bloco de treino. A aba **On-chain** exibe fonte, cobertura, valor, data e gráfico das features efetivamente usadas. Dados em cache por seis horas; botão Atualizar limpa os caches dessas fontes.

### Disponibilidade temporal e revisões

Um registro com data D só é usado a partir de D + 48h. Não há backfill e o preenchimento para frente expira após 3 dias da data de disponibilidade assumida. Esse atraso é uma hipótese conservadora, não a comprovação do instante real de publicação. A fonte é excluída com aviso se seus dados atuais não estiverem utilizáveis; não há substituição fictícia.

As APIs retornam **históricos revisáveis**, não todas as versões históricas que estavam publicadas em cada instante. O backtest com on-chain é por isso **exploratório** e pode conter viés de revisão. Defasagem de 48h não resolve revisão retrospectiva. Fluxos e saldos de exchanges reclassificados retrospectivamente foram excluídos desta versão. Para validação rigorosa futura, seria necessário arquivar snapshots desde agora ou obter dados históricos de publicação/vintage.

### Comparação com/sem on-chain

Na aba On-chain, clique **Medir ganho com on-chain**. O sistema roda as mesmas janelas, alvos e timestamps com e sem essas features. Mostra Brier, log loss e accuracy; delta Brier negativo favorece a inclusão no período medido. Isso não é teste formal de significância nem prova de que a precisão futura melhorará. A cobertura on-chain pode reduzir a amostra comum.

Se faltar uma classe no bloco temporal de calibração, o modelo usa probabilidades brutas naquela janela e mostra aviso. Isso vale igualmente na comparação sem on-chain. Não se usa o teste para decidir calibrar nem se move a fronteira para buscar uma classe. Treino com uma única classe ainda impede a análise.

Quatro folds mantidos; o mínimo de extensão total de teste foi alterado para dois horizontes (antes quatro), com contagem real em destaque. Essa permissão serve para exploração com pouco histórico, não para afirmar validação forte. AUC pode ser indefinida em amostras pequenas.

## Fontes oficiais

- https://docs.coinmetrics.io/api/v4/
- https://docs.coinmetrics.io/network-data/network-data-overview/economics/valuation
- https://github.com/coinmetrics/product-docs
- https://github.com/DefiLlama/api-sdk
- https://defillama.com/methodology

Não foi criada recomendação de investimento nem promessa de melhora de precisão.
