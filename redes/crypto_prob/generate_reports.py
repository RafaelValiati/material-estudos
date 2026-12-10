"""Generate offline interactive BTC and SOL reports with real public data."""
from pathlib import Path
import numpy as np
from data.market import history
from data.onchain import onchain
from features.technical import features,target
from features.macro import macro_features,daily_btc
from models.engine import run,predict
from models.timeline import pending_timeline
from ui.report import build_charts,narrative,html_report

def generate(asset,destination):
    d=history(asset+'USDT','1d',6000)
    f=features(d).join(macro_features(d))
    if asset=='SOL': f=daily_btc(f,d,history('BTCUSDT','1d',6000))
    chain,status,snapshot=onchain(d.index,asset)
    if chain.empty:raise RuntimeError('Relatório solicitado com on-chain, mas nenhuma fonte está ativa.')
    f=f.join(chain);y,returns=target(d.close,180,0)
    ok=f.notna().all(axis=1)&y.notna();X=f.loc[ok];yt=y.loc[ok].astype(int)
    if f.iloc[-1].isna().any():raise RuntimeError('Features atuais indisponíveis')
    result=run(X,yt,180,2,True)
    live={name:predict(m,cal,f.iloc[[-1]],2)[0] for name,(m,cal) in result['live'].items()}
    live['Consenso']=np.mean(list(live.values()),axis=0)
    pending=pending_timeline(X,yt,f,180,2,4320,True)
    figs,timeline=build_charts(d,X,yt,returns,result,live,['Queda','Alta'],pending,f,4320)
    summary=narrative(asset,4320,result,live,['Queda','Alta'],timeline)
    report=html_report(asset,4320,0,figs,summary,result,timeline,True,status,'Semanal')
    destination.mkdir(parents=True,exist_ok=True)
    path=destination/f'Prisma_Relatorio_{asset}.html';path.write_text(report,encoding='utf-8')
    print(asset,{'path':str(path),'pontos_curva':len(timeline),'teste_sem_sobreposicao':len(result['evaluation']),'pendentes':len(pending['index']),'fontes':status[['Fonte','Features']].to_dict('records')},flush=True)
    return path

if __name__=='__main__':
    for asset in ['BTC','SOL']:generate(asset,Path(__file__).resolve().parent.parent/'reports')
