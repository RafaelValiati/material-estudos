"""Short-term integration regression test; public API access required."""
from pathlib import Path
from streamlit.testing.v1 import AppTest
at=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=240).run()
at.sidebar.radio[0].set_value('Curto prazo').run()
at.sidebar.checkbox[0].uncheck().run()
assert not at.exception,[e.message for e in at.exception]
assert not at.error,[e.value for e in at.error]
assert len(at.tabs)==8
print('BTC short-term OK',flush=True)
at.sidebar.selectbox[0].select('SOL').run()
assert not at.exception,[e.message for e in at.exception]
assert not at.error,[e.value for e in at.error]
at.button[1].click().run()
assert not at.exception,[e.message for e in at.exception]
assert not at.error,[e.value for e in at.error]
print('SOL short-term + BTC comparison OK',flush=True)
at.sidebar.number_input[0].set_value(1.0).run()
assert not at.exception,[e.message for e in at.exception]
assert not at.error,[e.value for e in at.error]
print('Three-class short-term OK',flush=True)
