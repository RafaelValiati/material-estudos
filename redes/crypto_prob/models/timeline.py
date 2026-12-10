"""Walk-forward estimates for recent targets that have not matured yet."""
import numpy as np
import pandas as pd
from models.engine import fit,predict

def pending_timeline(X,y,all_features,h,k,hours,calibrate):
    recent=all_features.loc[all_features.index>X.index[-1]].dropna()
    # Today's model already has its own live marker; no duplicate reconstruction.
    recent=recent.iloc[:-1]
    names=['Logistic Regression','Random Forest']
    values={n:np.full((len(recent),k),np.nan) for n in names}
    audit=[]
    for a in range(0,len(recent),30):
        b=min(a+30,len(recent));decision=recent.index[a]
        matured=(X.index+pd.Timedelta(hours=hours))<decision
        train=X.loc[matured];labels=y.loc[matured]
        if not len(train):raise ValueError('Sem alvos conhecidos para reconstrução recente.')
        for name in names:
            m,cal=fit(name,train,labels,h,k,calibrate)
            values[name][a:b]=predict(m,cal,recent.iloc[a:b],k)
            audit.append({'Modelo':name,'Primeira previsão':str(decision),'Último alvo conhecido':str(train.index[-1]+pd.Timedelta(hours=hours)),'Calibrado':cal is not None})
    values['Consenso']=(values[names[0]]+values[names[1]])/2
    return {'index':recent.index,'probabilities':values,'audit':audit}
