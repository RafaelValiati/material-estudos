import numpy as np
import pandas as pd
from features.technical import features,target,with_btc
from models.engine import run,temporal_parts,predict
from backtest.empirical import range_estimate

def fixture(n=1800):
    rng=np.random.default_rng(11)
    close=100*np.exp(np.cumsum(rng.normal(0,.01,n)))
    return pd.DataFrame({'open':close,'high':close*1.008,'low':close*.992,'close':close,'volume':rng.uniform(100,1000,n)},index=pd.date_range('2024-01-01',periods=n,freq='h',tz='UTC'))

def test_features_are_causal():
    d=fixture(); f=features(d);changed=d.copy();changed.iloc[900:]*=4
    pd.testing.assert_frame_equal(f.iloc[:900],features(changed).iloc[:900])

def test_future_targets_and_boundaries():
    s=pd.Series([100,101,99,100.])
    y,r=target(s,1,.01)
    assert y.iloc[-1]!=y.iloc[-1]
    z,_=target(pd.Series([100.,100.,101.]),1,0)
    assert list(z.dropna())==[0,1]

def test_purging_and_probability_outputs():
    d=fixture();f=features(d);y,_=target(d.close,12,0)
    mask=f.notna().all(axis=1)&y.notna();X=f[mask];y=y[mask].astype(int)
    tr,ca=temporal_parts(len(X),12)
    assert tr[-1]+12<ca[0]
    result=run(X,y,12,2)
    for split in result['splits']:
        assert pd.Timestamp(split['Calibração fim'])+pd.Timedelta(hours=12)<pd.Timestamp(split['Teste início'])
    for m,c in result['live'].values():
        p=predict(m,c,f.iloc[[-1]],2)
        assert np.allclose(p.sum(axis=1),1) and (p>=0).all()

def test_range_uses_intrahorizon_extremes():
    d=fixture(240);d.loc[:,'close']=100;d.loc[:,'high']=101;d.loc[:,'low']=99
    assert range_estimate(d,4,95,105)['probability']==1
    d.loc[:,'high']=110
    assert range_estimate(d,4,95,105)['probability']==0

def test_btc_alignment_does_not_look_forward():
    d=fixture();f=features(d)
    out=with_btc(f,d,d,d)
    changed=d.copy();changed.iloc[900:]*=3
    other=with_btc(features(changed),changed,changed,changed)
    pd.testing.assert_frame_equal(out.iloc[:900],other.iloc[:900])
