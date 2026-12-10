from pathlib import Path
from streamlit.testing.v1 import AppTest
at=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=240).run()
assert not at.exception,at.exception
assert not at.error,[e.value for e in at.error]
assert len(at.tabs)==8
print('BTC 180d onchain OK',[(x.label,x.value) for x in at.metric],flush=True)
at.button(key='compare_chain').click().run()
assert not at.exception,at.exception
assert not at.error,[e.value for e in at.error]
print('BTC ablation onchain OK',flush=True)
at.sidebar.selectbox[1].select('Mensal').run()
assert not at.exception,at.exception
assert not at.error,[e.value for e in at.error]
print('Monthly chart OK',flush=True)
at.sidebar.selectbox[0].select('SOL').run()
assert not at.exception,at.exception
assert not at.error,[e.value for e in at.error]
print('SOL 180d onchain OK',[(x.label,x.value) for x in at.metric],flush=True)
at.button(key='compare_chain').click().run()
assert not at.exception,at.exception
assert not at.error,[e.value for e in at.error]
print('SOL ablation onchain OK',flush=True)
