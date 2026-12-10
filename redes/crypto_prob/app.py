import math
import numpy as np
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
from plotly.subplots import make_subplots
import streamlit as st
from sklearn.metrics import confusion_matrix
from data.market import history,ticker,HOURS,SYMBOLS
from features.technical import features,with_btc,target
from models.engine import run,predict,calibration_table,metrics
from backtest.empirical import individual,range_estimate
from features.macro import candles,macro_features,daily_btc
from data.onchain import onchain
from ui.probabilities import cards
from models.timeline import pending_timeline
from ui.report import build_charts,narrative,html_report

st.set_page_config(page_title='Prisma • BTC & SOL',page_icon='◈',layout='wide')
st.markdown('<style>.block-container{max-width:1400px;padding-top:2rem} [data-testid="stMetric"]{border:1px solid #243346;border-radius:12px;padding:14px}</style>',unsafe_allow_html=True)
st.caption('PRISMA 3 / RELATÓRIO VISUAL')
st.title('Veja como as probabilidades mudam.')
st.write('Bitcoin e Solana · ciclos, atividade da rede e probabilidades para os próximos meses')

@st.cache_data(ttl=300,max_entries=12,show_spinner=False)
def load(symbol,tf,n):return history(symbol,tf,n)
@st.cache_data(ttl=60,show_spinner=False)
def quote(symbol):return ticker(symbol)
@st.cache_data(ttl=1800,max_entries=4,show_spinner=False)
def analyze(X,y,h,k,cal):return run(X,y,h,k,cal)

@st.cache_data(ttl=1800,max_entries=4,show_spinner=False)
def reconstruct(X,y,f,h,k,hours,cal):return pending_timeline(X,y,f,h,k,hours,cal)

@st.cache_data(ttl=21600,max_entries=4,show_spinner=False)
def load_chain(timestamps,asset):return onchain(pd.to_datetime(list(timestamps),utc=True),asset)

with st.sidebar:
    st.header('Configuração')
    asset=st.selectbox('Ativo',list(SYMBOLS))
    mode=st.radio('Perspectiva',['Longo prazo','Curto prazo'])
    if mode=='Longo prazo':
        chart_scale=st.selectbox('Timeframe do gráfico',['Semanal','Mensal','Diário'])
        horizon_days=st.selectbox('Horizonte da previsão',[30,90,180],index=2,format_func=lambda x:{30:'1 mês ≈ 30 dias',90:'3 meses ≈ 90 dias',180:'6 meses ≈ 180 dias'}[x])
        tf='1d';hours=horizon_days*24
        st.caption('Modelo diário + indicadores de semanas e meses encerrados. A escala do gráfico não muda o horizonte.')
    else:
        tf=st.selectbox('Timeframe',['1h','4h','15m','1d'])
        hours=st.selectbox('Horizonte (horas)',[4,12,24,48,168],index=2)
        chart_scale='Diário'
    use_chain=st.checkbox('Incluir indicadores on-chain',value=mode=='Longo prazo')
    threshold=st.number_input('Limiar de movimento (%)',0.,10.,0.,.1)/100
    n=st.select_slider('Candles históricos',options=[3000,6000,12000,24000],value=6000)
    calibrate=st.checkbox('Calibração temporal',value=True)
    st.caption('Limiar zero: alta > 0; queda ≤ 0. Limiar positivo: três classes, com limites inclusivos na lateralidade.')
    if st.button('Atualizar dados'):
        load.clear();quote.clear();analyze.clear();load_chain.clear();reconstruct.clear()
        from data.onchain import CACHE
        for cache_name in ['coinmetrics_btc.json','defillama_solana.json']:
            (CACHE/cache_name).unlink(missing_ok=True)
    st.caption('Nenhuma chave, conta ou permissão de negociação é utilizada.')

h=math.ceil(hours/HOURS[tf]);effective=h*HOURS[tf]
if effective!=hours:
    st.warning(f'O timeframe {tf} não resolve {hours}h. Horizonte efetivo: {effective:g}h ({h} candle).')
k=2 if threshold==0 else 3
labels=['Queda','Alta'] if k==2 else ['Queda','Lateral','Alta']
try:
    with st.spinner('Obtendo candles fechados e calculando indicadores…'):
        d=load(SYMBOLS[asset],tf,n)
        f=features(d)
        if mode=='Longo prazo': f=f.join(macro_features(d))
        if asset=='SOL':
            btc=load('BTCUSDT',tf,n)
            if mode=='Longo prazo':
                f=daily_btc(f,d,btc)
            else:
                hourly=load('BTCUSDT','1h',min(60000,max(1000,int(n*HOURS[tf])+48)))
                f=with_btc(f,d,btc,hourly)
        technical=f.copy()
        chain_status=pd.DataFrame();chain_snapshot=pd.DataFrame()
        if use_chain:
            chain_features,chain_status,chain_snapshot=load_chain(tuple(d.index.astype(str)),asset)
            f=f.join(chain_features)
            for _,source in chain_status.iterrows():
                if source['Features']==0: st.warning(f"On-chain indisponível — {source['Fonte']}: {source['Status']}")
            if chain_features.empty: st.warning('Nenhuma fonte on-chain utilizável; análise apenas técnica.')
        y,returns=target(d.close,h,threshold)
        complete=f.notna().all(axis=1)&y.notna()
        X,yt=f.loc[complete],y.loc[complete].astype(int)
        if f.iloc[-1].isna().any():raise ValueError('Indicadores atuais incompletos; análise indisponível.')
        # Never silently forecast an earlier candle after dropping incomplete rows.
        current=f.iloc[[-1]]
        if len(X)<1000:raise ValueError('Menos de 1000 linhas completas; aumente o histórico.')
        with st.spinner('Treinando e avaliando quatro janelas temporais…'):
            result=analyze(X,yt,h,k,calibrate)
except Exception as exc:
    st.error(f'Não foi possível executar a análise: {exc}')
    st.info('Verifique a conexão e tente novamente. A API pode ser restrita em certas regiões. Não são usados dados simulados como substituição.')
    st.stop()

st.caption(f'{asset}/USDT · fechamento de referência {d.close.iloc[-1]:,.2f} USDT · horizonte {effective/24:g} dias · {len(result["evaluation"])} períodos de teste sem sobreposição')
st.caption(f'Previsão ancorada no candle fechado em {d.index[-1]:%d/%m/%Y %H:%M:%S} UTC. Histórico: {d.index[0]:%d/%m/%Y} a {d.index[-1]:%d/%m/%Y} · {len(d):,} candles. Cotação não altera o ponto de referência da previsão.')
if len(result['evaluation'])<100:st.warning('Menos de 100 observações de teste sem sobreposição. Métricas e calibração podem ser muito instáveis.')

if mode=='Longo prazo':
    end_date=d.index[-1]+pd.Timedelta(hours=effective)
    st.caption(f'Data-alvo aproximada: {end_date:%d/%m/%Y} · candles diários no modelo; visualização {chart_scale.lower()}.')
    st.warning('Horizontes de meses abrangem poucos períodos históricos independentes. Mesmo com milhares de linhas diárias, a evidência de precisão para esse horizonte é limitada.')
for notice in result.get('notices',[]): st.warning(notice)
if use_chain:
    st.info('On-chain: atraso assumido de 48h e histórico sujeito a revisões. Backtest exploratório; não é uma reconstrução certificada dos dados que estavam publicados em cada data.')

live={name:predict(m,cal,current,k)[0] for name,(m,cal) in result['live'].items()}
live['Consenso']=np.mean(list(live.values()),axis=0)
tabs=st.tabs(['Relatório visual','Visão geral','Indicadores isolados','Backtest e calibração','BTC → SOL','Range experimental','Metodologia','On-chain'])
with tabs[0]:
    st.subheader('Consenso: a evolução completa')
    st.write('Cada ponto responde: qual era a probabilidade estimada de alta ou queda ao final do horizonte, a partir daquele dia?')
    with st.spinner('Reconstruindo as estimativas recentes sem antecipar resultados…'):
        pending=reconstruct(X,yt,f,h,k,effective,calibrate)
    period=st.radio('Período visualizado',['Todo o histórico','Últimos 2 anos','Último ano'],horizontal=True,key='report_period')
    cutoff=None if period=='Todo o histórico' else d.index[-1]-pd.Timedelta(days=730 if period=='Últimos 2 anos' else 365)
    report_figs,timeline=build_charts(d,X,yt,returns,result,live,labels,pending,f,effective,cutoff)
    summary=narrative(asset,effective,result,live,labels,timeline)
    st.plotly_chart(report_figs[0][1],width='stretch',key='report_consensus')
    st.caption('Linha contínua: backtest com horizonte concluído. Tracejada: reconstrução com horizonte ainda pendente. Losangos: previsão atual. A linha de 50% é apenas referência visual; com três classes, não define sozinha a classe mais provável.')
    st.write(summary)
    st.caption('O preço abaixo é o preço observado em cada data, não uma projeção. Previsões diárias com horizonte longo se sobrepõem; a curva densa não aumenta a amostra independente.')
    for key,figure in report_figs[1:]:
        st.plotly_chart(figure,width='stretch',key='report_'+key)
        if key=='resultados':st.caption('Somente previsões espaçadas pelo horizonte; barras alinhadas à data da previsão. Passe o mouse para ver a data de realização. As barras mostram retorno realizado, não rentabilidade de uma estratégia.')
        if key=='qualidade':st.caption('Consenso abaixo da baseline = menor erro acumulado da probabilidade de alta. O eixo de tempo mostra quando cada resultado ficou conhecido. Poucos períodos geram curvas instáveis.')
    st.caption('O filtro temporal afeta consenso, preço e indicadores. Resultados, qualidade e calibração preservam toda a amostra de avaliação. Modelos individuais acima mostram apenas a parte já avaliada.')
    html=html_report(asset,effective,threshold,report_figs,summary,result,timeline,use_chain,chain_status,chart_scale)
    st.download_button('Baixar relatório visual interativo (HTML)',html.encode('utf-8'),file_name=f'Prisma_Relatorio_{asset}.html',mime='text/html',key='download_report')
    export=timeline.copy();export['Data-alvo']=export.index+pd.Timedelta(hours=effective)
    st.download_button('Baixar histórico completo do consenso (CSV)',export.to_csv().encode('utf-8'),file_name=f'{asset}_consenso_temporal.csv',mime='text/csv',key='download_consensus')
    with st.expander('Auditoria das previsões recentes'):
        st.dataframe(pd.DataFrame(pending['audit']),hide_index=True)
        st.caption('Reajuste a cada 30 candles. Só entram alvos concluídos estritamente antes do início de cada bloco. Históricos on-chain continuam sujeitos a revisões retrospectivas.')
with tabs[1]:
    st.subheader('Modelos combinados')
    cards(live,labels,f'Próximos {effective/24:g} dias' if mode=='Longo prazo' else f'Próximas {effective:g} horas')
    st.caption('Consenso = média aritmética dos dois modelos, com pesos iguais. É avaliado separadamente fora da amostra; a média não garante calibração nem independência.')
    st.subheader('Preço e volume')
    chart_data=candles(d,chart_scale) if mode=='Longo prazo' else d
    tail=chart_data.tail(240)
    if mode=='Longo prazo': st.caption('Gráfico mostra apenas períodos encerrados. EMAs e Bollinger abaixo são calculadas na escala visual escolhida.')
    fig=make_subplots(rows=2,cols=1,shared_xaxes=True,row_heights=[.78,.22],vertical_spacing=.03)
    fig.add_trace(go.Candlestick(x=tail.index,open=tail.open,high=tail.high,low=tail.low,close=tail.close,name=asset),row=1,col=1)
    for window in [20,50,200]:
        fig.add_trace(go.Scatter(x=tail.index,y=chart_data.close.ewm(span=window,adjust=False,min_periods=window).mean().loc[tail.index],name=f'EMA {window}',line={'width':1}),row=1,col=1)
    mid=chart_data.close.rolling(20).mean();sd=chart_data.close.rolling(20).std(ddof=0)
    for name,series in [('Bollinger superior',mid+2*sd),('Bollinger inferior',mid-2*sd)]:
        fig.add_trace(go.Scatter(x=tail.index,y=series.loc[tail.index],name=name,line={'width':1,'dash':'dot'},visible='legendonly'),row=1,col=1)
    fig.add_trace(go.Bar(x=tail.index,y=tail.volume,name='Volume'),row=2,col=1)
    fig.update_layout(height=540,xaxis_rangeslider_visible=False,margin={'t':10,'b':10},legend={'orientation':'h'})
    st.plotly_chart(fig,width='stretch')
    feature=st.selectbox('Indicador no gráfico',list(f.columns))
    st.line_chart(f[[feature]].tail(240))
with tabs[2]:
    st.subheader('Condições históricas semelhantes')
    st.write('Cada indicador é dividido em até cinco faixas com quantidades semelhantes de observações. A tabela mede a frequência de cada resultado na faixa atual, usando somente horizontes já concluídos e espaçados.')
    indiv=individual(X,yt,current.iloc[0],h,k)
    st.dataframe(indiv.style.set_properties(subset=['P alta'],color='#39dc98',background='#102f26').set_properties(subset=['P queda'],color='#ff6978',background='#321c27'),width='stretch',hide_index=True,column_config={col:st.column_config.NumberColumn(format='percent') for col in indiv if col.startswith(('P ','IC95'))})
    st.caption('Intervalo de Wilson de 95% para alta: aproximação descritiva, sem correção por dependência residual ou múltiplas comparações. Essas frequências condicionais não têm backtest preditivo próprio e não devem ser interpretadas como probabilidades validadas.')
with tabs[3]:
    st.subheader('Teste fora da amostra')
    st.bar_chart(result['metrics'][['Brier','Log loss']],stack=False)
    with st.expander('Ver todas as métricas numéricas'):
        st.dataframe(result['metrics'].style.format('{:.4f}'),width='stretch')
    st.caption('Menor é melhor: Brier, log loss e ECE. Baseline prevê frequências do passado disponíveis em cada janela. Métricas usam amostras espaçadas por um horizonte. Brier binário ∈ [0,1]; multiclasse usa soma por observação ∈ [0,2]. ECE refere-se à classe alta.')
    model=st.selectbox('Modelo analisado',list(result['oos']))
    ev=result['evaluation'];p=result['oos'][model][ev];truth=yt.iloc[ev].to_numpy()
    ct=calibration_table((truth==k-1).astype(int),p[:,-1])
    left,right=st.columns(2)
    with left:
        fig=px.scatter(ct,x='Previsto',y='Observado',size='N',hover_data=['Faixa','N'],title='Calibração · probabilidade de alta')
        fig.add_trace(go.Scatter(x=[0,1],y=[0,1],mode='lines',line={'dash':'dash'},name='Ideal'))
        fig.update_xaxes(range=[0,1]);fig.update_yaxes(range=[0,1])
        st.plotly_chart(fig,width='stretch');st.dataframe(ct,hide_index=True)
    with right:
        st.plotly_chart(px.histogram(x=p[:,-1],nbins=10,labels={'x':'P(alta)'},title='Distribuição das previsões'),width='stretch')
        cm=confusion_matrix(truth,p.argmax(axis=1),labels=np.arange(k))
        st.dataframe(pd.DataFrame(cm,index=['Real '+s for s in labels],columns=['Previsto '+s for s in labels]))
    probs=pd.DataFrame({name:ps[ev,-1] for name,ps in result['oos'].items()},index=X.index[ev])
    st.write('Evolução de P(alta) — previsões fora da amostra');st.line_chart(probs)
    losses=pd.DataFrame({name:(ps[ev,-1]-(truth==k-1))**2 for name,ps in result['oos'].items()},index=X.index[ev])
    rolling_n=min(30,len(ev))
    st.write(f'Brier da classe alta · média móvel de {rolling_n} observações');st.line_chart(losses.rolling(rolling_n,min_periods=min(2,rolling_n)).mean())
    st.write('Janelas auditáveis');st.dataframe(pd.DataFrame(result['splits']),hide_index=True)
    st.write('Importância das variáveis · último modelo treinado')
    for name,importance in result['importance'].items():
        with st.expander(name):
            st.dataframe(importance.sort_values(importance.columns[-1],ascending=False))
    st.caption('Coeficientes da regressão são padronizados e anteriores à calibração. Importância da floresta por redução de impureza pode favorecer certas variáveis; nenhuma medida demonstra causalidade.')
    out=probs.copy();out['classe_real']=truth
    st.download_button('Baixar previsões de teste (CSV)',out.to_csv().encode(),file_name=f'{asset}_backtest.csv',mime='text/csv')
with tabs[4]:
    st.subheader('BTC acrescenta informação sobre SOL?')
    if asset!='SOL':st.info('Selecione SOL para executar a comparação.')
    else:
        st.write('Comparação nos mesmos timestamps, alvos e divisões temporais. Delta negativo no Brier favorece a inclusão de BTC.')
        if st.button('Comparar SOL com e sem BTC'):
            with st.spinner('Avaliando o modelo sem BTC…'):
                bare=analyze(X[[c for c in X if not c.startswith(('BTC_','ON_BTC_'))]],yt,h,k,calibrate)
            comparison=pd.DataFrame({'Brier sem BTC':bare['metrics'].Brier,'Brier com BTC':result['metrics'].Brier})
            comparison['Delta Brier']=comparison['Brier com BTC']-comparison['Brier sem BTC']
            st.dataframe(comparison)
            st.caption('Comparação exploratória; melhoria observada não prova significância, estabilidade futura ou causalidade BTC → SOL.')
with tabs[5]:
    st.subheader('Permanecer no intervalo durante todo o horizonte')
    st.caption('Ancorado no último fechamento; usa máximas e mínimas dos próximos candles completos, incluindo o último.')
    a,b=st.columns(2)
    lower=a.number_input('Limite inferior (USDT)',min_value=.001,value=float(d.close.iloc[-1]*.90),key=f'lower_{asset}')
    upper=b.number_input('Limite superior (USDT)',min_value=.001,value=float(d.close.iloc[-1]*1.10),key=f'upper_{asset}')
    try:
        rr=range_estimate(d,h,lower,upper)
        a,b,c=st.columns(3)
        a.metric('Frequência histórica',f'{rr["probability"]:.1%}')
        b.metric('Trajetórias sem sobreposição',rr['n'])
        c.metric('Wilson 95% aproximado',f'{rr["low"]:.1%} – {rr["high"]:.1%}')
        st.write(f'Primeira metade: {rr["first_half"]:.1%} · segunda metade: {rr["last_half"]:.1%}.')
        if rr['n']<100:st.warning('Poucas trajetórias: estimativa especialmente instável.')
        st.write('Reescala cada trajetória histórica pelo preço inicial e aplica as mesmas distâncias percentuais dos limites atuais. Sucesso exige todas as mínimas ≥ limite inferior e todas as máximas ≤ limite superior. É uma frequência incondicional do histórico, sem ajuste ao regime atual, sem modelo de rentabilidade de pool e sem validação preditiva própria.')
    except ValueError as exc:st.warning(str(exc))
with tabs[6]:
    st.subheader('O que foi feito para evitar resultados enganosos')
    st.markdown('''
- Somente candles fechados; indicadores calculados com dados até o instante da previsão. Nenhum preenchimento com dados futuros.
- Quatro janelas de teste com treino expansivo; purga de um horizonte antes do teste e entre treino e calibração.
- Padronização ajustada apenas no treino. Calibração logística sobre log-probabilidades em bloco temporal reservado. Sem busca de hiperparâmetros no teste.
- Modelos sem pesos artificiais de classe; recall macro e balanced accuracy expõem desequilíbrio. Ausência de classes pode impedir calibração ou AUC.
- Avaliação espaçada pelo horizonte para evitar sobreposição dos alvos; ainda pode existir dependência entre amostras. N não equivale necessariamente à amostra efetivamente independente.
- Histórico finito, mudanças de regime e escolha de BTC/SOL limitam generalização. Selecionar ativos sobreviventes pode enviesar conclusões sobre cripto em geral.
- Testar muitos indicadores, horizontes e limiares pode produzir descobertas ao acaso. Não há correção formal para múltiplos testes; confirme hipóteses em dados futuros intocados.
- Consenso não é garantia de confiança. Compare sempre com baseline, calibração e desempenho por período.
- Este é um backtest de previsões, não de lucro. Não inclui execução, taxas, slippage, funding ou perdas de liquidez concentrada.
''')
    st.info('Nenhum poder preditivo é presumido. Probabilidades são estimativas experimentais, sujeitas a erro e mudança de regime.')
    st.caption('No modo longo prazo, retornos BTC usam 1/7/30/90 dias. Semanas e meses incompletos não entram nas features macro. No modo curto prazo, retornos BTC de 1h/4h/24h são derivados de candles de 1h fechados e alinhados para trás. Outros retornos dos indicadores são medidos em candles do timeframe escolhido.')

with tabs[7]:
    st.subheader('A rede acrescenta informação?')
    st.write('Indicadores prontos de provedores públicos, identificados por origem. Para SOL, on-chain de BTC é contexto de mercado; TVL mede a atividade financeira DeFi na Solana, não todos os usuários ou transações da rede.')
    if not use_chain:
        st.info('Ative “Incluir indicadores on-chain” na barra lateral.')
    else:
        st.dataframe(chain_status,hide_index=True,width='stretch')
        if not chain_snapshot.empty:
            st.dataframe(chain_snapshot,hide_index=True,width='stretch')
        chain_cols=[c for c in X if c.startswith('ON_')]
        if chain_cols:
            sel=st.selectbox('Histórico on-chain usado no modelo',chain_cols)
            st.line_chart(f[[sel]].dropna())
            st.caption('MVRV em nível; demais métricas em log(1+x) e razão média 30d / média 90d − 1. BTC: endereços ativos, transações, taxas, hash rate. SOL: TVL em USD. Índice do gráfico inclui o atraso assumido de publicação.')
            if st.button('Medir ganho com on-chain',key='compare_chain'):
                with st.spinner('Comparando nos mesmos dias e janelas de teste…'):
                    without=analyze(X.drop(columns=chain_cols),yt,h,k,calibrate)
                comparison=pd.DataFrame({'Brier sem on-chain':without['metrics'].Brier,'Brier com on-chain':result['metrics'].Brier,'Log loss sem':without['metrics']['Log loss'],'Log loss com':result['metrics']['Log loss'],'Accuracy sem':without['metrics'].Accuracy,'Accuracy com':result['metrics'].Accuracy})
                comparison['Delta Brier']=comparison['Brier com on-chain']-comparison['Brier sem on-chain']
                st.dataframe(comparison.style.format('{:.4f}'),width='stretch')
                delta=float(comparison.loc['Consenso','Delta Brier'])
                st.write(f'Consenso: Brier {"menor" if delta<0 else "maior ou igual"} com on-chain (delta {delta:+.4f}). Resultado descritivo de {len(result["evaluation"])} períodos de teste; não prova ganho futuro.')
                for notice in without.get('notices',[]):st.warning(notice)
        st.warning('As APIs fornecem o histórico atual, que pode ter sido revisado depois dos eventos. A defasagem de 48h reduz uso antecipado do agregado diário, mas não elimina viés por revisões históricas. Não usamos fluxos de exchanges reclassificados retrospectivamente nesta versão.')
        st.markdown('[Coin Metrics — metodologia](https://docs.coinmetrics.io/) · [DeFiLlama — metodologia](https://defillama.com/methodology)')
