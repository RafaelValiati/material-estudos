import html
import streamlit as st

COLORS={'Alta':'#39dc98','Queda':'#ff6978','Lateral':'#e9bd62'}
def cards(live,labels,horizon):
    st.markdown('''<style>
    .prob-card{background:linear-gradient(145deg,#172338,#0d1523);border:1px solid #2a3d55;border-radius:20px;padding:24px;margin-bottom:14px;min-height:205px}
    .prob-title{font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#a6b5ca;margin-bottom:20px}
    .prob-number{font-size:clamp(24px,2.5vw,38px);font-weight:750;line-height:1.2}
    .prob-label{font-size:13px;color:#c4ccda;margin-top:6px}
    .prob-bar{display:flex;height:9px;border-radius:8px;overflow:hidden;margin-top:24px;background:#283447}
    .prob-horizon{font-size:12px;color:#91a1b9;margin-top:12px}
    </style>''',unsafe_allow_html=True)
    for column,(name,ps) in zip(st.columns(len(live)),live.items()):
        ordered=sorted(zip(labels,ps),key=lambda x:{'Alta':0,'Lateral':1,'Queda':2}[x[0]])
        values=''.join(f'<div><div class="prob-number" style="color:{COLORS[label]}">{p:.1%}</div><div class="prob-label">{label}</div></div>' for label,p in ordered)
        bars=''.join(f'<div style="width:{p*100:.4f}%;background:{COLORS[label]}"></div>' for label,p in ordered)
        with column:
            st.markdown(f'<div class="prob-card"><div class="prob-title">{html.escape(name)}</div><div style="display:flex;justify-content:space-between;gap:12px">{values}</div><div class="prob-bar">{bars}</div><div class="prob-horizon">{html.escape(horizon)} · estimativa experimental</div></div>',unsafe_allow_html=True)
