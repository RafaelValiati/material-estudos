"""Public prepared on-chain series. Revised histories are explicitly exploratory."""
from pathlib import Path
from datetime import datetime,timezone
import json
import time
import numpy as np
import pandas as pd
from data.market import session

CACHE=Path(__file__).resolve().parent/'cache'
METRICS={'CapMVRVCur':'MVRV BTC','AdrActCnt':'Endereços ativos BTC','TxCnt':'Transações BTC','FeeTotNtv':'Taxas BTC (BTC/dia)','HashRate':'Hash rate BTC'}

def cached_json(name,url,params=None):
    CACHE.mkdir(exist_ok=True)
    path=CACHE/(name+'.json')
    if path.exists() and time.time()-path.stat().st_mtime<21600:
        return json.loads(path.read_text())
    with session() as s:
        r=s.get(url,params=params,timeout=40);r.raise_for_status();body=r.json()
    # Only replace on successful parse. No silent stale-cache fallback.
    path.write_text(json.dumps(body))
    return body

def btc_series():
    params={'assets':'btc','metrics':','.join(METRICS),'frequency':'1d','start_time':'2016-01-01','page_size':10000}
    body=cached_json('coinmetrics_btc','https://community-api.coinmetrics.io/v4/timeseries/asset-metrics',params)
    rows=body.get('data',[])
    if body.get('next_page_url'):raise ValueError('Histórico on-chain excedeu uma página; atualização do coletor necessária.')
    if not rows:raise ValueError('Coin Metrics retornou série vazia.')
    raw=pd.DataFrame(rows);raw.index=pd.to_datetime(raw.time,utc=True)
    return raw[list(METRICS)].apply(pd.to_numeric,errors='coerce').sort_index()

def sol_series():
    body=cached_json('defillama_solana','https://api.llama.fi/v2/historicalChainTvl/Solana')
    raw=pd.DataFrame(body)
    raw.index=pd.to_datetime(raw.date,unit='s',utc=True)
    return raw[['tvl']].rename(columns={'tvl':'SOL_TVL_USD'}).astype(float).sort_index()

def delayed_features(raw,index,prefix):
    raw=raw[~raw.index.duplicated(keep='last')]
    # Reindex daily first so 30/90 means calendar days, not observed rows.
    raw=raw.reindex(pd.date_range(raw.index.min(),raw.index.max(),freq='D',tz='UTC'))
    z=pd.DataFrame(index=raw.index)
    for col in raw:
        s=raw[col]
        if col=='CapMVRVCur':z[prefix+'MVRV']=s
        else:
            z[prefix+col+'_log']=np.log1p(s.where(s>=0))
            z[prefix+col+'_30d_vs_90d']=s.rolling(30,min_periods=30).mean()/s.rolling(90,min_periods=90).mean().replace(0,np.nan)-1
    # Conservative assumed publication delay, NOT historical-vintage certification.
    z.index=z.index+pd.Timedelta(days=2)
    aligned=z.reindex(index,method='ffill',tolerance=pd.Timedelta(days=3))
    return aligned.replace([np.inf,-np.inf],np.nan)

def onchain(index,asset):
    all_features=pd.DataFrame(index=index);status=[];snapshots=[]
    for source,loader,prefix in [('Coin Metrics / Bitcoin',btc_series,'ON_BTC_')]+([('DeFiLlama / Solana',sol_series,'ON_SOL_')] if asset=='SOL' else []):
        try:
            raw=loader()
            aligned=delayed_features(raw,index,prefix)
            # Current metrics must be usable; refuse silently stale models.
            if aligned.iloc[-1].isna().any():raise ValueError('Série ausente/desatualizada no ponto atual; fonte excluída.')
            all_features=all_features.join(aligned)
            available=raw.loc[raw.index+pd.Timedelta(days=2)<=index[-1]]
            row=available.iloc[-1]
            for metric,val in row.items():
                snapshots.append({'Fonte':source,'Métrica':METRICS.get(metric,'TVL Solana (USD)'),'Valor':float(val),'Data do dado (UTC)':str(available.index[-1].date()),'Uso após (UTC)':str(available.index[-1]+pd.Timedelta(days=2))})
            status.append({'Fonte':source,'Status':'Ativa • histórico revisável','Primeiro dado':str(raw.index[0].date()),'Último dado':str(raw.index[-1].date()),'Features':len(aligned.columns)})
        except Exception as exc:
            status.append({'Fonte':source,'Status':str(exc),'Features':0})
    return all_features,pd.DataFrame(status),pd.DataFrame(snapshots)
