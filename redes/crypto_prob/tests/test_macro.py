import numpy as np
import pandas as pd
from features.macro import candles,macro_features
from data.onchain import delayed_features
from test_validity import fixture

def daily_fixture():
    d=fixture(1400)
    d.index=pd.date_range('2020-01-01',periods=len(d),freq='D',tz='UTC')+pd.Timedelta(days=1)-pd.Timedelta(milliseconds=1)
    return d

def test_macro_no_future_or_partial_periods():
    d=daily_fixture();base=macro_features(d)
    changed=d.copy();changed.iloc[800:]*=3
    pd.testing.assert_frame_equal(base.iloc[:800],macro_features(changed).iloc[:800])
    partial=d.loc[:'2021-04-15']
    assert candles(partial,'Mensal').index[-1].month==3
    assert candles(partial,'Semanal').index[-1]<=partial.index[-1]
    pd.testing.assert_frame_equal(macro_features(partial),base.loc[partial.index])

def test_onchain_delay_and_expiry():
    dates=pd.date_range('2021-01-01',periods=100,freq='D',tz='UTC')
    raw=pd.DataFrame({'CapMVRVCur':np.arange(100)+1.},index=dates)
    idx=pd.date_range('2021-01-01',periods=110,freq='D',tz='UTC')
    out=delayed_features(raw,idx,'ON_')
    assert out.iloc[0].isna().all() and out.iloc[1].isna().all()
    assert out.iloc[2,0]==1
    assert out.iloc[-1].isna().all()
    changed=raw.copy();changed.iloc[60:]*=2
    pd.testing.assert_frame_equal(out.iloc[:62],delayed_features(changed,idx,'ON_').iloc[:62])

def test_calibration_accepts_zero_probabilities():
    from models.engine import align
    class Extreme:
        classes_=np.array([0,1])
        def predict_proba(self,X):return np.array([[0.,1.],[1.,0.]])
    p=align(Extreme(),[0,1],2)
    assert np.isfinite(np.log(p)).all()
    assert np.allclose(p.sum(axis=1),1)
