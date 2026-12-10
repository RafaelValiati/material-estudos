# Prisma 2 — atualização

Leia primeiro **ATUALIZACAO_V2.md** para as novidades e instruções atuais.

# Prisma — probabilidades de BTC e SOL

Aplicação Streamlit funcional, exclusivamente analítica, em português. Não exige chave de API. Não executa ordens.

## Executar em 3 passos

1. Instale Python **3.12**, extraia este ZIP e abra a pasta `crypto_prob`.
2. No terminal dessa pasta, execute `python -m pip install -r requirements.txt`.
3. Execute `python -m streamlit run app.py`. O navegador abrirá a aplicação.

No Windows, também é possível dar dois cliques em **start.bat** depois de instalar Python (marque “Add Python to PATH” na instalação). O script seleciona Python 3.12 explicitamente pelo Launcher, cria `.venv312`, instala dependências e inicia a interface. Internet necessária. A primeira execução baixa dados e treina modelos; aguarde.

## Usar pelo navegador sem instalar localmente

Projeto preparado para **Streamlit Community Cloud**, mas **não publicado** nesta entrega:

1. Entre no GitHub e crie um repositório. Envie o conteúdo desta pasta (incluindo as subpastas), sem cache e sem `.venv`.
2. Entre em https://share.streamlit.io/ e conecte o repositório.
3. Escolha `app.py` como arquivo principal e Python 3.12 nas opções avançadas.
4. Faça o deploy. A plataforma fornecerá o link público.

Não há segredos para cadastrar. A disponibilidade e os limites do plano gratuito são definidos pelo provedor. A API Binance pode bloquear certas regiões de hospedagem; a aplicação informa erro e não inventa dados nem contorna bloqueios. Recursos de 24.000 candles e SOL exigem mais memória/CPU; comece com 6.000 e 1h. Publicar exige acesso à sua conta, não realizado aqui.

## O que está implementado

- BTC/USDT e SOL/USDT; candles 15m, 1h, 4h, 1d; horizontes 4h, 12h, 24h, 48h, 7d.
- Horizonte convertido por teto: 4h em candles diários vira **24h**, com aviso. Nunca fingimos resolução intradiária com candle diário.
- RSI(14), MACD(12,26,9), histograma, distância das EMAs 20/50/200, Bollinger(20,2), posição/largura, ATR(14), ADX(14), volume e relativo(20), momentum(10), ROC(12), volatilidade dos log-retornos(24), retornos 1/4/12/24/48 candles. EMAs e bandas aparecem no gráfico; medidas de preço usadas no modelo são normalizadas.
- Logistic Regression e Random Forest; probabilidades individuais e consenso; duas ou três classes.
- Quatro janelas walk-forward, baseline, accuracy, balanced accuracy, precision/recall/F1 macro, ROC-AUC, Brier, log loss, ECE alta, matriz de confusão, gráfico de calibração e contagem por faixa.
- Candlesticks, volume, indicadores, probabilidades e Brier móvel fora da amostra; exportação CSV das previsões avaliadas.
- Coeficientes padronizados da regressão e importância por impureza da floresta.
- SOL com/sem features BTC nos mesmos timestamps/splits: retornos BTC 1h/4h/24h, RSI, volatilidade, distância das EMAs, correlação móvel 48 candles.
- Range experimental com máximas e mínimas durante todo o horizonte, amostra, Wilson e comparação entre metades do histórico.
- Cache incremental de candles em disco; cache de dados (5 min), cotação (1 min), treinamento (30 min) na sessão Streamlit.

XGBoost/LightGBM e SHAP foram deixados para uma versão posterior: são opcionais e não necessários para validar o MVP. Não há promessa de poder preditivo ou de lucros.

## Metodologia auditável

### Dados e instante de previsão

Fonte: API pública somente de mercado `https://data-api.binance.vision`, endpoints GET `/api/v3/klines`, `/api/v3/time`, `/api/v3/ticker/price`. Paginação até 1.000 candles por pedido; retries com backoff e respeito a Retry-After; validação de continuidade e consistência OHLCV. Candles abertos são descartados pelo relógio do servidor. O cache não substitui silenciosamente uma API indisponível por números antigos. Valores cotados em USDT, não dólar bancário.

A probabilidade parte do **último fechamento**, exibido com timestamp UTC; a cotação consultada é informação separada. O target só existe se todo o horizonte já terminou. Nenhuma linha sem target é tratada como queda. As primeiras linhas incompletas dos indicadores são descartadas. Dados de BTC são alinhados por candle fechado; retornos em horas vêm de uma série de 1h e alinhamento para trás, nunca backfill. O limite de 60.000 candles horários pode reduzir a janela comum no timeframe diário; a interface informa o histórico e N de teste. Não há download do universo de moedas nem correção de survivorship bias.

### Target

Limiar 0: alta se retorno > 0; queda se retorno ≤ 0.
Limiar θ > 0: queda se retorno < −θ, alta se retorno > θ, lateral se −θ ≤ retorno ≤ θ. P de todas as classes soma 1. Os limites usam aritmética de ponto flutuante.

### Treino, calibração e teste

Dados ordenados; aproximadamente primeira metade reservada para a primeira janela de treino. Quatro blocos seguintes são testes consecutivos, com treino expansivo. Antes de cada teste é removido **um horizonte** do final dos dados elegíveis para treinamento: o resultado de cada alvo de treino termina estritamente antes da primeira previsão do teste.

Dentro dos dados de treino de cada janela, os últimos 20% são reservados à calibração. Há nova purga de um horizonte entre ajuste do modelo e calibração. StandardScaler só vê o bloco de ajuste. A calibração é regressão logística sobre log-probabilidades, ajustada exclusivamente no bloco reservado; é uma extensão logística multiclasse, não alegamos equivalência exata ao Platt escalar clássico. A opção desativada entrega probabilidades brutas, mantendo o mesmo bloco de ajuste para comparação coerente. Não há seleção de hiperparâmetros pelo teste.

O modelo final repete esse procedimento em todos os alvos historicamente concluídos e prevê o último candle fechado. Há consequentemente um atraso entre o bloco de ajuste e o presente devido ao horizonte e à calibração. Os modelos são reestimados quando o histórico muda, não a cada tick.

Regressão: C=0,1, padronização. Floresta: 120 árvores, profundidade máxima 6, mínimo 35 amostras por folha, max_features=0,7, duas threads, seed 42. Sem ponderação artificial de classes. Ausência de classes no treino impede a análise; na calibração, mantém probabilidades brutas com aviso explícito por janela, sem alterar as fronteiras temporais.

### Avaliação

Previsões existem em todos os candles de teste, mas as métricas, curvas e CSV usam uma fase fixa de amostras espaçadas por **h candles** para que os horizontes não se sobreponham. Ainda pode haver autocorrelação de regime: não afirmamos independência plena. O N exibido é contagem, não tamanho efetivo garantido. Menos de 100 observações dispara alerta.

Baseline: frequências de classe no passado disponível em cada split, com suavização aditiva de 1. Consenso: média aritmética com pesos iguais da regressão e floresta, avaliada como previsão separada. Não interpretamos concordância como certeza.

Brier binário usa (P(alta) − y)²; multiclasse usa soma dos erros quadráticos das classes por observação. Escalas [0,1] e [0,2], respectivamente. ECE da alta usa dez faixas fixas de largura 0,1. AUC fica indefinida se faltarem classes no teste. Precision/recall/F1 são macro; métricas não medem rentabilidade.

### Indicadores isolados

Histórico rotulado espaçado por h antes de comparar condições; até cinco faixas equiprováveis, definidas somente nesse histórico. Exibimos a frequência na faixa do valor atual, N e Wilson 95% para alta. Quantis empatados são consolidados. Valores fora do suporte histórico são sinalizados; N < 30 é marcado insuficiente. Não há precisão artificial de milhares de bins, nem média ingênua dessas probabilidades para construir o consenso.

São **estatísticas condicionais descritivas**, sem backtest individual próprio. Intervalos Wilson são aproximações binomiais e não corrigem autocorrelação residual, seleção de indicador ou múltiplas comparações. Não são prova de habilidade preditiva.

### Range

Reescala cada trajetória histórica pelo fechamento inicial. Aplica os limites atuais como distâncias relativas ao último fechamento. Conta sucesso apenas quando todas as máximas dos próximos h candles são ≤ limite superior e todas as mínimas ≥ inferior. As trajetórias iniciam após 200 candles e são espaçadas por h. Se o fechamento atual já estiver fora do range, a aplicação recusa o cálculo.

Estimativa **incondicional histórica**, não condicionada ao regime atual. Não usa apenas preço terminal. Compara primeira e segunda metade para expor instabilidade, sem afirmar que isso constitui validação preditiva. Não inclui taxas de pool, impermanent loss, reposicionamento, liquidez ou slippage.

### Limitações práticas e estatísticas

Histórico pode cobrir poucos regimes. BTC e SOL são ativos sobreviventes selecionados; resultados não representam todas as criptomoedas. Autocorrelação residual, desequilíbrio, overfitting e má calibração continuam possíveis. Testar várias configurações e escolher a melhor após ver o teste invalida a interpretação desse teste como confirmação independente; não há correção formal de múltiplos testes. Reserve dados futuros intocados para validar hipóteses. Importância de feature não implica causalidade. Ganho com BTC é descritivo out-of-sample, sem teste de significância. Nenhuma probabilidade vira confiável apenas por ter sido produzida por um modelo.

## Estrutura e testes

`app.py` interface; `data/market.py` API/cache; `features/technical.py` indicadores/alvos; `models/engine.py` treino/calibração/métricas; `backtest/empirical.py` frequências/range; `tests/` testes causais e integração.

Na pasta do projeto:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest tests/test_validity.py -q
python tests/smoke_real.py
```

O teste integrado requer internet e verifica BTC, SOL, ablação BTC e três classes via Streamlit AppTest. Os testes unitários usam séries sintéticas apenas como fixtures de validação; **a aplicação nunca as apresenta como mercado real**.

## Documentação oficial consultada

- API somente mercado: https://github.com/binance/binance-spot-api-docs/blob/master/faqs/market_data_only.md
- OHLCV: https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints
- Separação temporal e gap: https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html
- Calibração: https://scikit-learn.org/stable/modules/calibration.html
- Cache: https://docs.streamlit.io/develop/api-reference/caching-and-state/st.cache_data
- Hospedagem: https://docs.streamlit.io/deploy/streamlit-community-cloud

A versão 2 acrescenta fontes on-chain com históricos revisáveis: o backtest on-chain é exploratório e sujeito a viés de revisão; veja ATUALIZACAO_V2.md.

Dependências fixadas nas versões verificadas no ambiente de execução; Python 3.12.
