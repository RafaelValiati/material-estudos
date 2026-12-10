"""Public read-only market data. Disk cache contains only closed candles."""
from pathlib import Path
import time
import numpy as np
import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE = 'https://data-api.binance.vision'
HOURS = {'15m': .25, '1h': 1, '4h': 4, '1d': 24}
SYMBOLS = {'BTC': 'BTCUSDT', 'SOL': 'SOLUSDT'}
CACHE = Path(__file__).resolve().parent / 'cache'

def session():
    s = requests.Session()
    s.mount('https://', HTTPAdapter(max_retries=Retry(total=3, backoff_factor=1, status_forcelist=[429,500,502,503,504], respect_retry_after_header=True)))
    return s

def request(s, endpoint, params=None):
    r = s.get(BASE + '/api/v3/' + endpoint, params=params, timeout=25)
    r.raise_for_status()
    result = r.json()
    if isinstance(result, dict) and 'code' in result:
        raise ValueError(result.get('msg', 'API indisponível'))
    return result

def history(symbol, timeframe='1h', count=6000):
    if symbol not in SYMBOLS.values() or timeframe not in HOURS:
        raise ValueError('Ativo ou timeframe inválido')
    CACHE.mkdir(exist_ok=True)
    path = CACHE / f'{symbol}_{timeframe}.csv'
    old = pd.read_csv(path) if path.exists() else pd.DataFrame()
    step = int(HOURS[timeframe] * 3600000)
    with session() as s:
        now = int(request(s, 'time')['serverTime'])
        start = max(0, now // step * step - count * step)
        if len(old) and int(old.open_time.min()) <= start:
            start = max(start, int(old.open_time.max()) + step)
        rows = []
        while start < now:
            batch = request(s, 'klines', {'symbol': symbol, 'interval': timeframe, 'startTime': start, 'limit': 1000})
            if not batch:
                break
            rows.extend(batch)
            next_start = int(batch[-1][0]) + step
            if next_start <= start:
                raise ValueError('Paginação sem avanço')
            start = next_start
            time.sleep(.08)
    cols = ['open_time','open','high','low','close','volume','close_time','quote_volume','trades','taker_base','taker_quote','ignore']
    new = pd.DataFrame(rows, columns=cols)
    frame = pd.concat([old, new], ignore_index=True).drop_duplicates('open_time', keep='last')
    frame = frame.apply(pd.to_numeric).sort_values('open_time')
    frame = frame[frame.close_time < now].tail(count).reset_index(drop=True)
    if len(frame) < 1000:
        raise ValueError('Histórico insuficiente: pelo menos 1000 candles fechados são necessários.')
    if not np.all(np.diff(frame.open_time) == step):
        raise ValueError('Lacunas no histórico: análise interrompida para não alterar horizontes.')
    if not ((frame.low <= frame[['open','close']].min(axis=1)) & (frame.high >= frame[['open','close']].max(axis=1)) & (frame.close > 0) & (frame.volume >= 0)).all():
        raise ValueError('OHLCV inválido')
    tmp = path.with_suffix('.tmp')
    frame.to_csv(tmp, index=False)
    tmp.replace(path)
    frame.index = pd.to_datetime(frame.close_time, unit='ms', utc=True)
    frame.index.name = 'time'
    return frame

def ticker(symbol):
    with session() as s:
        return float(request(s, 'ticker/price', {'symbol': symbol})['price'])
