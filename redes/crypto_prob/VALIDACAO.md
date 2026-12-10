# Validação Prisma 2

Execução em 03/10/2026, Python 3.12. Dependências do requirements.txt.

## Testes automatizados

8 testes aprovados:

- Causalidade de indicadores diários.
- Alvos sem futuro disponível permanecem ausentes.
- Purga temporal de treino/calibração/teste e probabilidades normalizadas.
- Range considera máximas intrahorizonte, não apenas fechamento.
- Alinhamento causal das features de BTC.
- Features semanais/mensais não acessam períodos futuros ou ainda abertos.
- On-chain respeita atraso assumido de 48h e expiração de preenchimento.
- Probabilidades exatamente zero/um não produzem log infinito na calibração (clipping numérico 1e-9, seguido de renormalização).

## Integração com dados reais — Streamlit AppTest

- BTC, 180 dias, fontes on-chain ativas: interface completa, sem exceção.
- Comparação BTC com/sem on-chain: executada.
- Gráfico mensal: executado.
- SOL, 180 dias, BTC on-chain e TVL Solana: interface completa, sem exceção.
- Comparação SOL com/sem on-chain: executada.
- Regressão do modo curto prazo: BTC e SOL 1h/24h sem on-chain, comparação com/sem BTC e limiar de 1% (três classes): executados sem erro.
- Compilação dos módulos após ajustes finais de texto e apresentação: aprovada.

Na execução de longo prazo, BTC teve **9** observações de teste sem sobreposição; SOL teve **4** na janela comum com on-chain. Contagens ilustram a evidência escassa para horizontes de 180 dias. A implementação não transforma essas contagens em milhares de observações independentes.

## Limitações da validação

AppTest verifica execução dos componentes, não é teste visual em um navegador Windows. O arquivo .bat foi revisado para escolher Python 3.12 e parar em caso de erro; não foi executado em Windows neste ambiente Linux. APIs públicas responderam durante os testes, mas podem apresentar bloqueios regionais, indisponibilidade ou revisões posteriores. Não há validação de precisão futura, significância estatística do ganho on-chain, nem reconstrução point-in-time dos históricos revisáveis.

Nenhuma publicação pública foi realizada. O projeto continua preparado para Streamlit Community Cloud.
