"""Interactive temporal report, shared by Streamlit and standalone HTML export."""
from html import escape
import json
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from models.engine import calibration_table

COLORS={'Alta':'#36d995','Queda':'#ff6579','Lateral':'#efc266','Baseline':'#a2b1c7'}

def theme(fig,title,height=430):
    fig.update_layout(template='plotly_dark',title={'text':title,'x':.01},paper_bgcolor='#101b2c',plot_bgcolor='#101b2c',font={'family':'Arial','color':'#dce7f4'},height=height,margin={'l':45,'r':25,'t':65,'b':45},legend={'orientation':'h','y':1.05,'x':0},hovermode='x unified')
    fig.update_xaxes(showgrid=False)
    fig.update_yaxes(gridcolor='#233247',zerolinecolor='#415068')
    return fig

def timeline_frame(X,result,labels,pending,current_time,live):
    columns=['P '+v.lower() for v in labels]
    p=result['oos']['Consenso'];mask=np.isfinite(p).all(axis=1)
    frame=pd.DataFrame(p[mask],index=X.index[mask],columns=columns)
    frame['Situação']='Backtest • horizonte concluído'
    if len(pending['index']):
        waiting=pd.DataFrame(pending['probabilities']['Consenso'],index=pending['index'],columns=columns)
        waiting['Situação']='Reconstrução • horizonte pendente'
        frame=pd.concat([frame,waiting])
    latest=pd.DataFrame([list(live['Consenso'])+['Previsão atual']],index=[current_time],columns=columns+['Situação'])
    return pd.concat([frame,latest]).sort_index()

def build_charts(d,X,y,returns,result,live,labels,pending,f,hours,show_from=None):
    timeline=timeline_frame(X,result,labels,pending,d.index[-1],live)
    visible=timeline.loc[show_from:] if show_from is not None else timeline
    fig=make_subplots(rows=2,cols=1,shared_xaxes=True,vertical_spacing=.09,row_heights=[.67,.33],subplot_titles=['Consenso: probabilidades para o horizonte escolhido','Preço observado no dia da previsão (USDT)'])
    for label in reversed(labels):
        col='P '+label.lower();color=COLORS[label]
        for status,dash in [('Backtest • horizonte concluído','solid'),('Reconstrução • horizonte pendente','dash')]:
            part=visible[visible['Situação']==status]
            fig.add_trace(go.Scatter(x=part.index,y=part[col],name=label+(' • pendente' if dash=='dash' else ''),line={'color':color,'width':2.5,'dash':dash},connectgaps=False,hovertemplate='%{y:.1%}<extra>%{fullData.name}</extra>'),row=1,col=1)
        fig.add_trace(go.Scatter(x=[d.index[-1]],y=[live['Consenso'][labels.index(label)]],mode='markers',marker={'color':color,'symbol':'diamond','size':12,'line':{'width':1,'color':'white'}},name=label+' • agora',showlegend=False,hovertemplate='Atual: %{y:.1%}<extra>'+label+'</extra>'),row=1,col=1)
    price=d.loc[visible.index.min():]
    fig.add_trace(go.Scatter(x=price.index,y=price.close,line={'color':'#7eb9ff','width':1.5},name='Preço',hovertemplate='%{y:,.2f} USDT<extra>Preço observado</extra>'),row=2,col=1)
    fig.update_yaxes(range=[0,1],tickformat='.0%',title_text='Probabilidade',row=1,col=1)
    fig.add_hline(y=.5,line_dash='dot',line_color='#76849a',row=1,col=1)
    theme(fig,'01 / Como o consenso mudou ao longo do tempo',650)
    fig.update_xaxes(rangeslider_visible=True,rangeslider_thickness=.07,row=2,col=1)
    figs=[('consenso',fig)]

    models=go.Figure()
    for name,color in [('Logistic Regression','#76b8ff'),('Random Forest','#b69bff'),('Consenso','#36d995')]:
        p=result['oos'][name];mask=np.isfinite(p).all(axis=1)
        idx=X.index[mask];val=p[mask,-1]
        if show_from is not None:
            keep=idx>=show_from;idx=idx[keep];val=val[keep]
        models.add_trace(go.Scatter(x=idx,y=val,name=name,line={'color':color,'width':3 if name=='Consenso' else 1.5},hovertemplate='%{y:.1%}<extra>%{fullData.name}</extra>'))
    models.update_yaxes(range=[0,1],tickformat='.0%')
    figs.append(('modelos',theme(models,'02 / P(alta): concordância e divergência dos modelos')))

    ev=result['evaluation'];truth=y.iloc[ev].to_numpy();dates=X.index[ev]
    realized=returns.reindex(dates).to_numpy()
    outcome=make_subplots(rows=2,cols=1,shared_xaxes=True,vertical_spacing=.13,row_heights=[.5,.5],subplot_titles=['P(alta) estimada na data de origem','Retorno realizado ao final do horizonte'])
    outcome.add_trace(go.Scatter(x=dates,y=result['oos']['Consenso'][ev,-1],mode='lines+markers',name='P(alta)',line={'color':'#36d995'},marker={'size':8},hovertemplate='%{y:.1%}<extra>P(alta) estimada</extra>'),row=1,col=1)
    target_dates=dates+pd.Timedelta(hours=hours)
    outcome.add_trace(go.Bar(x=dates,y=realized,name='Retorno realizado',marker_color=[COLORS[labels[int(v)]] for v in truth],customdata=np.array([t.strftime('%d/%m/%Y') for t in target_dates]).reshape(-1,1),hovertemplate='Retorno: %{y:+.1%}<br>Horizonte termina: %{customdata[0]}<extra>Realizado</extra>'),row=2,col=1)
    outcome.update_yaxes(range=[0,1],tickformat='.0%',row=1,col=1);outcome.update_yaxes(tickformat='+.0%',row=2,col=1)
    figs.append(('resultados',theme(outcome,'03 / O que foi previsto e o que aconteceu',570)))

    performance=go.Figure()
    for name,color in [('Consenso','#36d995'),('Baseline','#a2b1c7')]:
        p=result['oos'][name][ev]
        loss=(p[:,-1]-(truth==len(labels)-1))**2
        running=np.cumsum(loss)/np.arange(1,len(loss)+1)
        performance.add_trace(go.Scatter(x=target_dates,y=running,name=name,mode='lines+markers',line={'color':color},hovertemplate='Brier acumulado: %{y:.3f}<extra>%{fullData.name}</extra>'))
    performance.update_yaxes(title='Brier da classe alta • menor é melhor')
    performance.update_xaxes(title='Data em que o resultado ficou conhecido')
    figs.append(('qualidade',theme(performance,'04 / Qualidade das probabilidades ao longo do tempo')))

    ct=calibration_table((truth==len(labels)-1).astype(int),result['oos']['Consenso'][ev,-1])
    calibration=go.Figure(go.Scatter(x=ct.Previsto,y=ct.Observado,mode='markers+lines',marker={'size':12,'color':'#36d995'},text=ct.N,hovertemplate='Previsto %{x:.1%}<br>Observado %{y:.1%}<br>N=%{text}<extra>Consenso</extra>'))
    calibration.add_trace(go.Scatter(x=[0,1],y=[0,1],name='Ideal',line={'dash':'dash','color':'#a2b1c7'}))
    calibration.update_xaxes(range=[0,1],tickformat='.0%',title='Probabilidade prevista');calibration.update_yaxes(range=[0,1],tickformat='.0%',title='Frequência observada')
    figs.append(('calibracao',theme(calibration,'05 / As probabilidades combinam com os resultados?')))

    choices=[c for c in ['ON_BTC_MVRV','ON_SOL_SOL_TVL_USD_30d_vs_90d','RSI','SEM_RSI14','MES_retorno_6','EMA200_dist_pct'] if c in f]
    if choices:
        indicators=make_subplots(rows=len(choices),cols=1,shared_xaxes=True,vertical_spacing=.06,subplot_titles=choices)
        shown=f.loc[visible.index.min():]
        for i,col in enumerate(choices,1):
            indicators.add_trace(go.Scatter(x=shown.index,y=shown[col],name=col,line={'width':1.6,'color':'#7eb9ff' if col.startswith('ON_') else '#efc266'}),row=i,col=1)
        indicators.update_layout(showlegend=False)
        figs.append(('indicadores',theme(indicators,'06 / Indicadores e atividade da rede ao longo do tempo',max(480,len(choices)*160))))
    return figs,timeline

def narrative(asset,hours,result,live,labels,timeline):
    older=timeline[timeline['Situação']=='Backtest • horizonte concluído'].iloc[0]
    first_time=timeline[timeline['Situação']=='Backtest • horizonte concluído'].index[0]
    current_time=timeline.index[-1];p=live['Consenso'][-1]
    return (f'{asset} · horizonte {hours/24:g} dias. A estimativa atual de alta é {p:.1%}. '
            f'No primeiro ponto do backtest ({first_time:%d/%m/%Y}), era {older["P alta"]:.1%}; '
            f'a diferença até {current_time:%d/%m/%Y} é {(p-older["P alta"])*100:+.1f} pontos percentuais. '
            f'A avaliação usa {len(result["evaluation"])} previsões espaçadas por um horizonte. '
            'A curva densa mostra evolução, não uma contagem de observações independentes.')

def html_report(asset,hours,threshold,figs,summary,result,timeline,onchain,source_status,scale):
    from plotly.io import to_html
    notes=[
      'Linhas contínuas: previsões walk-forward com resultado já conhecido. Linhas tracejadas: reconstrução temporal de previsões cujo horizonte ainda não terminou. Losangos: estimativa atual.',
      'A cada ponto, a probabilidade se refere ao fim do horizonte a partir daquela data; não é uma trajetória prevista do preço futuro. 180 dias são uma aproximação de seis meses.',
      'Treino e calibração são separados temporalmente, com purga. Reconstruções recentes reajustam a cada 30 candles e usam apenas alvos que já teriam terminado antes da decisão.',
      'Gráficos de resultados, desempenho e calibração usam todos os pontos de avaliação sem sobreposição, não o filtro visual. A linha de desempenho usa a data de realização do alvo.',
      'A interpolação visual une previsões calculadas, sem suavização estatística. Modelos correlacionados e poucos períodos de teste impedem interpretar consenso como certeza.',
      'On-chain usa atraso assumido de 48h, mas os históricos dos provedores podem ser revisados. Essas análises são exploratórias, não snapshots certificados de cada data.' if onchain else 'Indicadores on-chain desativados nesta análise.',
      'Brier de alta: erro quadrático médio de P(alta), menor é melhor. Baseline usa frequência histórica. Não é backtest de rentabilidade nem recomendação de compra/venda.'
    ]
    body=''.join('<p>'+escape(n)+'</p>' for n in notes)
    plots=''.join('<section>'+to_html(fig,full_html=False,include_plotlyjs=True if i==0 else False,div_id='chart-'+key,config={'responsive':True,'displaylogo':False})+'</section>' for i,(key,fig) in enumerate(figs))
    sources=source_status.to_html(index=False,escape=True) if not source_status.empty else '<p>Sem fontes on-chain ativas.</p>'
    audits=pd.DataFrame(result['splits']).to_html(index=False,escape=True)
    details='<br>'.join(escape(x) for x in result.get('notices',[]))
    return f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prisma · Relatório {escape(asset)}</title><style>body{{background:#091221;color:#dce7f4;font:16px Arial;max-width:1320px;margin:0 auto;padding:32px}}h1{{font-size:36px}}p{{line-height:1.65;color:#b9c9de}}section{{border:1px solid #26384e;border-radius:16px;margin:24px 0;overflow:hidden}}.intro{{padding:24px;background:#101b2c;border-radius:16px}}table{{border-collapse:collapse;width:100%;font-size:12px}}td,th{{padding:10px;border:1px solid #32445e;text-align:left}}details{{margin:24px 0;overflow:auto}}@media print{{body{{background:white;color:black}}p{{color:#333}}section{{break-inside:avoid}}}}</style></head><body><p>PRISMA 3 / RELATÓRIO VISUAL</p><h1>{escape(asset)}: consenso ao longo do tempo</h1><div class="intro"><p>{escape(summary)}</p><p>Fechamento de referência: {timeline.index[-1].isoformat()} · limiar: {threshold:.2%} · escala de candlesticks selecionada: {escape(scale)} · modelo diário no modo longo prazo.</p></div>{plots}<details open><summary>Como interpretar este relatório</summary>{body}</details><details><summary>Fontes e cobertura on-chain</summary>{sources}</details><details><summary>Janelas do backtest e avisos de calibração</summary>{audits}<p>{details}</p></details><p>Relatório interativo autônomo: abra no navegador, passe o mouse e use zoom. Não exige servidor nem internet para visualizar.</p></body></html>'''
