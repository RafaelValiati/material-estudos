import numpy as np
import pandas as pd

def wilson(success,n):
    if not n: return (np.nan,np.nan)
    z=1.96;p=success/n; den=1+z*z/n
    mid=(p+z*z/(2*n))/den
    half=z*np.sqrt(p*(1-p)/n+z*z/(4*n*n))/den
    return max(0,mid-half),min(1,mid+half)

def individual(X,y,current,h,k):
    # Fixed chronological thinning before selecting similar conditions.
    hist=X.iloc[::h]; labels=y.iloc[::h].astype(int)
    rows=[]
    for col in X.columns:
        values=hist[col].to_numpy();value=float(current[col])
        # Five equal-frequency bins; boundaries estimated on historical data only.
        bounds=np.unique(np.quantile(values,[.2,.4,.6,.8]))
        group=np.searchsorted(bounds,value,side='right')
        mask=np.searchsorted(bounds,values,side='right')==group
        n=int(mask.sum());counts=np.bincount(labels.to_numpy()[mask],minlength=k)
        lo,hi=wilson(counts[-1],n)
        row={'Indicador':col,'Valor':value,'N':n,'P alta':counts[-1]/n if n else np.nan,'P queda':counts[0]/n if n else np.nan,'IC95 alta inferior':lo,'IC95 alta superior':hi,'Condição':f'Quantil {group+1}/{len(bounds)+1}','Aviso':'Amostra < 30' if n<30 else ''}
        if value<values.min() or value>values.max():row['Aviso']='Fora do suporte histórico'
        if k==3:row['P lateral']=counts[1]/n if n else np.nan
        rows.append(row)
    return pd.DataFrame(rows)

def range_estimate(d,h,lower,upper):
    price=float(d.close.iloc[-1])
    if not 0<lower<upper:raise ValueError('Informe 0 < limite inferior < limite superior.')
    if not lower<=price<=upper:raise ValueError('O último fechamento já está fora do range.')
    lows,highs=[],[]
    for i in range(200,len(d)-h,h):
        future=d.iloc[i+1:i+h+1]
        lows.append(future.low.min()/d.close.iloc[i]);highs.append(future.high.max()/d.close.iloc[i])
    success=(np.asarray(lows)>=lower/price)&(np.asarray(highs)<=upper/price)
    n=len(success)
    if not n:raise ValueError('Sem trajetórias completas.')
    lo,hi=wilson(success.sum(),n)
    half=n//2
    return {'probability':float(success.mean()),'n':n,'low':lo,'high':hi,'first_half':float(success[:half].mean()) if half else np.nan,'last_half':float(success[half:].mean())}
