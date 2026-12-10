import numpy as np
import pandas as pd
from models.timeline import pending_timeline
from ui.report import timeline_frame,build_charts,html_report
from test_validity import fixture

def test_recent_reconstruction_only_uses_matured_targets(monkeypatch):
    import models.timeline as module
    idx=pd.date_range('2020-01-01',periods=220,freq='D',tz='UTC')
    X=pd.DataFrame({'x':np.arange(180.)},index=idx[:180]);y=pd.Series(np.arange(180)%2,index=X.index)
    all_f=pd.DataFrame({'x':np.arange(220.)},index=idx)
    fits=[]
    def fake_fit(name,tx,ty,h,k,cal):
        fits.append(tx.index[-1]);return object(),None
    monkeypatch.setattr(module,'fit',fake_fit)
    monkeypatch.setattr(module,'predict',lambda m,c,x,k:np.tile([.4,.6],(len(x),1)))
    result=pending_timeline(X,y,all_f,40,2,40*24,False)
    for audit in result['audit']:
        assert pd.Timestamp(audit['Último alvo conhecido'])<pd.Timestamp(audit['Primeira previsão'])
    assert result['index'][-1]==idx[-2]
    assert len(result['index'])==39
    assert np.allclose(result['probabilities']['Consenso'].sum(axis=1),1)

def test_report_preserves_predictions_and_marks_pending():
    d=fixture(60);X=d[['close']].iloc[:40];y=pd.Series(np.arange(40)%2,index=X.index)
    p=np.full((40,2),np.nan);p[20:]=[.3,.7]
    result={'oos':{n:p.copy() for n in ['Consenso','Logistic Regression','Random Forest','Baseline']},'evaluation':np.array([20,30]),'splits':[],'notices':[]}
    pending={'index':d.index[40:-1],'probabilities':{'Consenso':np.tile([.45,.55],(19,1))}}
    live={'Consenso':np.array([.4,.6])}
    frame=timeline_frame(X,result,['Queda','Alta'],pending,d.index[-1],live)
    assert len(frame)==40
    assert frame.iloc[:20]['P alta'].eq(.7).all()
    assert frame.iloc[20:-1]['P alta'].eq(.55).all()
    assert frame.iloc[-1]['Situação']=='Previsão atual'
    assert np.allclose(frame[['P queda','P alta']].sum(axis=1),1)
    returns=d.close.shift(-10)/d.close-1
    figs,timeline=build_charts(d,X,y,returns,result,live,['Queda','Alta'],pending,d[['close']],10)
    html=html_report('BTC',10,0,figs,'Teste',result,timeline,False,pd.DataFrame(),'Diário')
    assert '<script src=' not in html
    assert 'Plotly.newPlot' in html and 'reconstrução temporal' in html
    # Performance is dated at target maturity, not at the earlier decision.
    perf=dict(figs)['qualidade']
    assert pd.Timestamp(perf.data[0].x[0])==X.index[20]+pd.Timedelta(hours=10)
