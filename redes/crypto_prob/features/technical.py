import numpy as np
import pandas as pd

def wilder(s, n=14):
    # Wilder smoothing seeded by the first n-observation arithmetic mean.
    result = pd.Series(np.nan, index=s.index)
    valid = s.dropna()
    if len(valid) >= n:
        seed = valid.iloc[:n].mean()
        tail = pd.concat([pd.Series([seed], index=[valid.index[n-1]]), valid.iloc[n:]])
        result.loc[tail.index] = tail.ewm(alpha=1/n, adjust=False).mean()
    return result

def features(d):
    c, h, l, v = d.close, d.high, d.low, d.volume
    f = pd.DataFrame(index=d.index)
    delta = c.diff()
    up, down = wilder(delta.clip(lower=0)), wilder(-delta.clip(upper=0))
    f['RSI'] = 100 - 100 / (1 + up / down.replace(0,np.nan))
    f.loc[(down == 0) & (up > 0), 'RSI'] = 100
    f.loc[(down == 0) & (up == 0), 'RSI'] = 50
    macd = c.ewm(span=12,adjust=False).mean() - c.ewm(span=26,adjust=False).mean()
    f['MACD_pct'] = macd / c * 100
    f['MACD_hist_pct'] = (macd-macd.ewm(span=9,adjust=False).mean()) / c * 100
    for n in [20,50,200]:
        ema = c.ewm(span=n,adjust=False,min_periods=n).mean()
        f[f'EMA{n}_dist_pct'] = (c/ema-1)*100
    mid, sd = c.rolling(20).mean(), c.rolling(20).std(ddof=0)
    f['Bollinger_pos'] = (c-(mid-2*sd))/(4*sd).replace(0,np.nan)
    f['Bollinger_width'] = 4*sd/mid
    tr = pd.concat([h-l,(h-c.shift()).abs(),(l-c.shift()).abs()],axis=1).max(axis=1)
    atr = wilder(tr)
    f['ATR_pct'] = atr/c*100
    plus, minus = h.diff(), -l.diff()
    pdm = plus.where((plus > minus) & (plus > 0),0.)
    mdm = minus.where((minus > plus) & (minus > 0),0.)
    pdi, mdi = 100*wilder(pdm)/atr, 100*wilder(mdm)/atr
    f['ADX'] = wilder(100*(pdi-mdi).abs()/(pdi+mdi).replace(0,np.nan))
    f['Volume'] = v
    f['Volume_rel'] = v/v.rolling(20).mean().replace(0,np.nan)
    f['Momentum_pct'] = c.pct_change(10)*100
    f['ROC_pct'] = c.pct_change(12)*100
    f['Volatilidade'] = np.log(c).diff().rolling(24).std()
    for n in [1,4,12,24,48]:
        f[f'Retorno_{n}candles'] = c.pct_change(n)*100
    return f.replace([np.inf,-np.inf],np.nan)

def with_btc(f, sol, btc, btc_hourly):
    b = features(btc)
    selected = b[['RSI','Volatilidade','EMA20_dist_pct','EMA50_dist_pct','EMA200_dist_pct']].add_prefix('BTC_')
    hourly = pd.DataFrame(index=btc_hourly.index)
    for n in [1,4,24]:
        hourly[f'BTC_retorno_{n}h'] = btc_hourly.close.pct_change(n)*100
    # Last fully closed hourly bar only; never backfill from the future.
    selected = selected.join(hourly.reindex(selected.index, method='ffill'))
    selected['BTC_correlacao_48'] = sol.close.pct_change().rolling(48).corr(btc.close.pct_change())
    return f.join(selected)

def target(close, h, threshold):
    r = close.shift(-h)/close-1
    y = pd.Series(np.nan, index=close.index)
    valid = r.notna()
    if threshold == 0:
        y.loc[valid] = (r.loc[valid] > 0).astype(int)
    else:
        y.loc[valid] = np.select([r.loc[valid] < -threshold,r.loc[valid] > threshold],[0,2],default=1)
    return y, r
