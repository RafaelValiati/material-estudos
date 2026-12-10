"""Closed weekly/monthly features aligned causally to daily decision times."""
import numpy as np
import pandas as pd
from features.technical import wilder

def candles(d, frequency):
    if frequency == 'Diário': return d.copy()
    # A bin [Monday, next Monday) or [month start, next month start)
    # becomes available only at its right boundary minus 1 millisecond.
    rule='W-MON' if frequency=='Semanal' else 'MS'
    frame=d[['open','high','low','close','volume']].resample(rule,closed='left',label='right').agg({'open':'first','high':'max','low':'min','close':'last','volume':'sum'})
    frame.index=frame.index-pd.Timedelta(milliseconds=1)
    return frame.loc[frame.index<=d.index[-1]].dropna()

def macro_features(d):
    out=pd.DataFrame(index=d.index)
    for frequency,prefix in [('Semanal','SEM'),('Mensal','MES')]:
        bars=candles(d,frequency);c=bars.close
        z=pd.DataFrame(index=c.index)
        for window in ([13,26] if prefix=='SEM' else [3,6]):
            z[f'{prefix}_retorno_{window}']=c.pct_change(window,fill_method=None)*100
        span=20 if prefix=='SEM' else 6
        ema=c.ewm(span=span,adjust=False,min_periods=span).mean()
        z[f'{prefix}_EMA{span}_dist_pct']=(c/ema-1)*100
        if prefix=='SEM':
            delta=c.diff();up=wilder(delta.clip(lower=0));down=wilder(-delta.clip(upper=0))
            z['SEM_RSI14']=100-100/(1+up/down.replace(0,np.nan))
            z.loc[(down==0)&(up>0),'SEM_RSI14']=100
            z.loc[(down==0)&(up==0),'SEM_RSI14']=50
        out=out.join(z.reindex(d.index,method='ffill'))
    return out

def daily_btc(f,d,btc):
    from features.technical import features
    b=features(btc)[['RSI','Volatilidade','EMA20_dist_pct','EMA50_dist_pct','EMA200_dist_pct']].add_prefix('BTC_')
    for n in [1,7,30,90]: b[f'BTC_retorno_{n}d']=btc.close.pct_change(n,fill_method=None)*100
    b['BTC_correlacao_90d']=d.close.pct_change(fill_method=None).rolling(90).corr(btc.close.pct_change(fill_method=None))
    return f.join(b)
