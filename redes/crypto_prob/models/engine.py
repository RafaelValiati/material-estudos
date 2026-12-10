import numpy as np
import pandas as pd
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (accuracy_score,balanced_accuracy_score,precision_recall_fscore_support,roc_auc_score,log_loss,confusion_matrix)

SEED=42

def estimator(name):
    if name == 'Logistic Regression':
        return make_pipeline(StandardScaler(),LogisticRegression(C=.1,max_iter=1500,random_state=SEED))
    return RandomForestClassifier(n_estimators=120,max_depth=6,min_samples_leaf=35,max_features=.7,n_jobs=2,random_state=SEED)

def align(model, X, k):
    p = np.full((len(X),k),1e-9)
    p[:,model.classes_.astype(int)] = model.predict_proba(X)
    p=np.clip(p,1e-9,1-1e-9)
    return p/p.sum(axis=1,keepdims=True)

def temporal_parts(n,h):
    # Last 20% for calibration, with purging between model-fit and calibration.
    split = int(n*.8)
    if split-h < 200 or n-split < 100:
        raise ValueError('Poucos dados para treino/calibração; aumente o histórico ou reduza o horizonte.')
    return np.arange(split-h),np.arange(split,n)

def fit(name,X,y,h,k,calibrate):
    tr,ca = temporal_parts(len(X),h)
    if y.iloc[tr].nunique() < 2:
        raise ValueError('Treino com apenas uma classe. Reduza o limiar ou aumente o histórico.')
    m = estimator(name).fit(X.iloc[tr],y.iloc[tr])
    cal = None
    if calibrate and set(y.iloc[ca].astype(int)) == set(range(k)):
        cal = LogisticRegression(C=1,max_iter=1000,random_state=SEED).fit(np.log(align(m,X.iloc[ca],k)),y.iloc[ca])
    return m,cal

def predict(m,cal,X,k):
    p = align(m,X,k)
    return align(cal,np.log(p),k) if cal is not None else p

def calibration_table(y,p):
    rows=[]
    for lo in np.arange(0,1,.1):
        mask=(p>=lo)&(p<lo+.1 if lo<.89 else p<=1)
        if mask.any():
            rows.append({'Faixa':f'{lo:.0%}–{lo+.1:.0%}','Previsto':p[mask].mean(),'Observado':(y[mask]).mean(),'N':int(mask.sum())})
    return pd.DataFrame(rows)

def metrics(y,p,k):
    pred=p.argmax(axis=1)
    precision,recall,f1,_=precision_recall_fscore_support(y,pred,average='macro',zero_division=0,labels=np.arange(k))
    onehot=np.eye(k)[y.astype(int)]
    brier=np.mean((p[:,1]-y)**2) if k==2 else np.mean(np.sum((p-onehot)**2,axis=1))
    try:
        auc=roc_auc_score(y,p[:,1]) if k==2 else roc_auc_score(y,p,multi_class='ovr',labels=np.arange(k))
    except ValueError:
        auc=np.nan
    ct=calibration_table((y==k-1).astype(int),p[:,-1])
    return {'Accuracy':accuracy_score(y,pred),'Balanced accuracy':balanced_accuracy_score(y,pred),'Precision macro':precision,'Recall macro':recall,'F1 macro':f1,'ROC-AUC':auc,'Brier':brier,'Log loss':log_loss(y,p,labels=np.arange(k)),'ECE alta':np.average(abs(ct.Previsto-ct.Observado),weights=ct.N),'N':len(y)}

def run(X,y,h,k,calibrate=True,folds=4):
    n=len(X)
    start=max(int(n*.5),500+3*h)
    if n-start < max(100,2*h):
        raise ValueError('Histórico insuficiente para quatro testes temporais. Aumente a quantidade de candles.')
    edges=np.linspace(start,n,folds+1,dtype=int)
    names=['Logistic Regression','Random Forest']
    oos={name:np.full((n,k),np.nan) for name in names+['Consenso','Baseline']}
    splits=[]
    notices=[]
    for a,b in zip(edges[:-1],edges[1:]):
        # Train label at t must finish strictly before first test decision.
        end=a-h
        base=(np.bincount(y.iloc[:end].astype(int),minlength=k)+1)/(end+k)
        for name in names:
            m,cal=fit(name,X.iloc[:end],y.iloc[:end],h,k,calibrate)
            if calibrate and cal is None: notices.append(f'{name}: janela {len(splits)+1} sem calibração (classe ausente no bloco reservado).')
            oos[name][a:b]=predict(m,cal,X.iloc[a:b],k)
        oos['Consenso'][a:b]=(oos[names[0]][a:b]+oos[names[1]][a:b])/2
        oos['Baseline'][a:b]=base
        tr,ca=temporal_parts(end,h)
        splits.append({'Treino até':str(X.index[tr[-1]]),'Calibração início':str(X.index[ca[0]]),'Calibração fim':str(X.index[ca[-1]]),'Teste início':str(X.index[a]),'Teste fim':str(X.index[b-1]),'N teste':b-a})
    # Fixed phase, horizon-spaced evaluation avoids overlapping target windows.
    evaluation=np.arange(start,n,h)
    summary={name:metrics(y.iloc[evaluation].to_numpy(),p[evaluation],k) for name,p in oos.items()}
    live,importance={},{}
    for name in names:
        m,cal=fit(name,X,y,h,k,calibrate)
        live[name]=(m,cal)
        if calibrate and cal is None: notices.append(f'{name}: previsão atual sem calibração (classe ausente no bloco reservado).')
        if name==names[0]:
            coef=m[-1].coef_
            importance[name]=pd.DataFrame(coef.T,index=X.columns,columns=([f'Classe {int(m.classes_[-1])} vs {int(m.classes_[0])}'] if coef.shape[0]==1 else [f'Classe {int(c)}' for c in m.classes_]))
        else:
            importance[name]=pd.DataFrame({'Importância impureza':m.feature_importances_},index=X.columns)
    return {'notices':notices,'oos':oos,'metrics':pd.DataFrame(summary).T,'evaluation':evaluation,'splits':splits,'live':live,'importance':importance}
