from pathlib import Path
import re, subprocess
root=Path(__file__).resolve().parents[1]
html=(root/'MnemoDuel_Demo_V22.html').read_text()
script=re.search(r'<script>(.*?)</script>',html,re.S).group(1)
script=script.replace('const sample=[','const D=window.ArenaDraft;\nconst sample=[',1)
# Original V2.2 visuals and rules: inject chosen card stats into its existing gameplay functions.
script=script.replace('function deriveCard(card){const n=', "function deriveCard(card){if(card.arenaCard){const p=card.arenaCard;return {kind:p.kind,cost:p.cost,atk:p.attack,hp:p.hp,art:p.art,effectType:p.effect==='none'?'':p.kind==='spell'?p.effect:'battlecry_'+p.effect,effectText:p.effectText,rarity:p.rarity};}const n=",1)
script=script.replace("name:titleOf(card.front),art:p.art", "name:card.arenaCard?.name||titleOf(card.front),art:p.art",1)
script=script.replace("const state={selection:'all',dueOnly:true,game:null", "const state={selection:'all',dueOnly:true,mode:'classic',draftOpen:false,draftSize:12,drafts:D.readArenaDrafts(),game:null",1)
script=script.replace('function startGame(){const ids=shuffle(deckCards().map(c=>c.id));',"function startGame(){const d=state.drafts[state.selection];const chosen=state.mode==='arena'?d&&D.arenaComplete(d)?D.arenaCards(d,deckCards()):[]:deckCards();if(!chosen.length)return;const ids=shuffle(chosen.map(c=>c.id));",1)
script=script.replace('allCards:Object.fromEntries(sample.map(c=>[c.id,c]))', 'allCards:Object.fromEntries(chosen.map(c=>[c.id,c]))',1)
script=script.replace('function renderCard(id,idx,total)', 'function renderCard(id,idx,total)')
script=script.replace('${esc(titleOf(card.front))}</div><div class="card-kind">', '${esc(card.arenaCard?.name||D.maskArenaQuestion(card.front))}</div><div class="card-kind">',1)
script=script.replace("${esc(p.effectText||'Baixe no campo para lutar pelo controle da arena.')}", "${esc(card.arenaCard?D.maskArenaQuestion(card.front).slice(0,72):(p.effectText||'Baixe no campo para lutar pelo controle da arena.'))}",1)
script=script.replace('${esc(titleOf(c.front))}</h3><p>', '${esc(c.arenaCard?.name||D.maskArenaQuestion(c.front))}</h3><p>',1)
# generate full-screen draft markup with existing mouse-based board preserved
idx=script.index('function render(){const app=')
scaffold='''function saveDrafts(){D.writeArenaDrafts(state.drafts);}
function openDraft(){if(!deckCards().length)return;if(!state.drafts[state.selection]){state.drafts[state.selection]=D.makeArenaDraft(deckCards(),state.selection,state.selection==='all'?'Toda a biblioteca':state.selection,state.draftSize);saveDrafts();}state.draftOpen=true;render();}
function resetDraft(){if(state.drafts[state.selection]&&!window.confirm('Sortear novas cartas? Suas escolhas Arena deste baralho serão substituídas, mas os flashcards não mudarão.'))return;state.drafts[state.selection]=D.makeArenaDraft(deckCards(),state.selection,state.selection==='all'?'Toda a biblioteca':state.selection,state.draftSize);saveDrafts();state.draftOpen=true;render();}
function pickDraft(id,key){const draft=state.drafts[state.selection];if(!draft)return;state.drafts[state.selection]=D.chooseArenaCard(draft,id,key);saveDrafts();playSfx('summon');render();}
function undoDraft(){const draft=state.drafts[state.selection];if(!draft)return;state.drafts[state.selection]=D.undoArenaChoice(draft);saveDrafts();render();}
function offerMarkup(o,id){return `<button type="button" class="mda-offer mda-${o.rarity} ${o.kind==='spell'?'mda-spell':''}" data-arena="pick" data-id="${id}" data-key="${esc(o.key)}"><span class="mda-offer-top"><span class="mda-mana">${o.cost}</span><span class="mda-rarity">${RARITY_STYLE[o.rarity]}</span></span><span class="mda-illustration">${o.art}</span><strong>${esc(o.name)}</strong><span class="mda-type">${o.kind==='spell'?'✦ MAGIA':'⚔ LACAIO'} · ${esc(o.family)}</span><span class="mda-effect">${esc(o.effectText)}</span><span class="mda-offer-bottom">${o.kind==='minion'?`<b>⚔ ${o.attack}</b><b>♥ ${o.hp}</b>`:'<b>✦ Efeito imediato</b>'}</span><span class="mda-select">ESCOLHER ESTA CARTA <span>➜</span></span></button>`;}
function renderArenaDraft(){const d=state.drafts[state.selection],done=D.arenaProgress(d),total=d.cardIds.length,nextId=D.arenaNextCardId(d),c=sample.find(c=>c.id===nextId),ready=D.arenaComplete(d);const app=document.getElementById('app'); app.innerHTML=`<div class="game"><div class="topbar"><div class="brand"><div><b>Mnemo<span>Duel</span> · Arena</b><small>Escolha uma das três ofertas para cada flashcard.</small></div></div><div class="top-actions"><button class="btn muted" data-arena="back">← Voltar</button><span class="pill">${done}/${total} escolhidas</span></div></div><div class="mda-scroll"><section class="mda-screen"><header class="mda-head"><div><span class="md-eyebrow">ARENA DRAFT · ${esc(d.scopeName)}</span><h2>Monte seu <em>próprio baralho.</em></h2><p>Esta pergunta vai representar a carta que você escolher. Magias e criaturas têm habilidades diferentes.</p></div><div class="mda-head-right"><span class="mda-count">${done}<small> / ${total}</small></span></div></header><div class="mda-progress"><span style="width:${total?done/total*100:0}%"></span></div>${!ready&&c?`<div class="mda-question"><div class="mda-question-label">PERGUNTA ${done+1} DE ${total} · ${esc(c.format||'MEMÓRIA')}</div><h3>${esc(D.maskArenaQuestion(c.front))}</h3><p>Escolha a carta que vai representar este flashcard. A resposta continua escondida.</p></div><div class="mda-choices">${d.offers[nextId].map(o=>offerMarkup(o,nextId)).join('')}</div>`:''}${ready?`<div class="mda-complete"><span class="mda-trophy">🏆</span><div><span class="md-eyebrow">BARALHO FINALIZADO</span><h3>${esc(d.scopeName)}</h3><p>${done} cartas construídas, cada uma vinculada à pergunta que você escolheu. Agora jogue usando o baralho montado!</p><div class="mda-complete-actions"><button class="btn gold" data-arena="play">⚔ Jogar meu baralho</button><button class="btn muted" data-arena="undo">↶ Alterar última carta</button><button class="btn muted" data-arena="reset">Sortear outras cartas</button></div></div></div>`:''}${!ready&&!c?'<div class="mda-question"><h3>Este flashcard foi removido. Refaça o sorteio.</h3><button class="btn gold" data-arena="reset">Refazer</button></div>':''}<div class="mda-selected-head"><div><b>Seu baralho até agora</b><span>${esc(d.scopeName)} · Cartas escolhidas</span></div>${done&&!ready?'<button class="btn muted" data-arena="undo">↶ Desfazer última</button>':''}</div><div class="mda-picked-grid">${d.cardIds.filter(id=>d.picks[id]).map((id,i)=>{const p=d.picks[id],c=sample.find(c=>c.id===id);return `<div class="mda-picked mda-${p.rarity}"><span class="mda-picked-num">${i+1}</span><span class="mda-picked-art">${p.art}</span><div><strong>${esc(p.name)}</strong><small>${p.kind==='spell'?'Magia':'Lacaio'} · ${p.cost} mana · ${RARITY_STYLE[p.rarity]}</small><p>${c?esc(D.maskArenaQuestion(c.front)):'Flashcard indisponível'}</p></div></div>`;}).join('')}${!done?'<p class="mda-empty">Seu baralho começa vazio. Escolha sua primeira carta acima!</p>':''}</div><p class="mda-footnote">As escolhas ficam salvas neste navegador. Criar cartas não modifica os flashcards originais ou o FSRS.</p></section></div></div>`;}
function renderArenaLobby(){const a=document.getElementById('app'),d=state.drafts[state.selection];a.innerHTML=`<div class="game"><div class="topbar"><div class="brand"><div><b>Mnemo<span>Duel</span> V2.2</b><small>Seu baralho, suas escolhas, suas perguntas.</small></div></div><div class="top-actions"><select id="deckSel" class="btn muted"><option value="all" ${state.selection==='all'?'selected':''}>Toda a biblioteca</option><option value="Segurança" ${state.selection==='Segurança'?'selected':''}>Segurança</option><option value="VoIP" ${state.selection==='VoIP'?'selected':''}>VoIP</option></select></div></div><div class="mda-intro"><div class="mda-intro-box"><span class="md-eyebrow">UM NOVO JEITO DE MONTAR DECKS</span><h1>Seu conhecimento.<br><em>Suas cartas.</em></h1><p>Escolha um baralho de flashcards. Para cada pergunta, três cartas aparecem aleatoriamente. Você decide qual criatura ou magia representará aquela pergunta.</p><div class="mda-mode-tabs"><button type="button" class="${state.mode==='classic'?'active':''}" data-arena="classic">⚔ Duelo clássico</button><button type="button" class="${state.mode==='arena'?'active':''}" data-arena="arena">🃏 Montar Arena</button></div>${state.mode==='arena'?`<div class="mda-intro-picker"><label>Quantidade de escolhas<select id="arenaSize"><option value="12" ${state.draftSize===12?'selected':''}>12 perguntas</option><option value="20" ${state.draftSize===20?'selected':''}>20 perguntas</option><option value="30" ${state.draftSize===30?'selected':''}>30 perguntas</option></select></label><p>🃏 ${deckCards().length} flashcards disponíveis ${d?`· ✦ ${D.arenaProgress(d)}/${d.cardIds.length} cartas escolhidas`:''}</p></div><div class="mda-cta"><button type="button" class="btn gold" data-arena="open">${d?(D.arenaComplete(d)?'🃏 Ver meu deck':'🃏 Continuar montagem'):'🃏 Montar meu deck'}</button>${d&&D.arenaComplete(d)?'<button class="btn muted" data-arena="play">⚔ Jogar Arena</button>':''}</div>${d?'<button class="mda-reset-link" data-arena="reset">↻ Refazer as opções deste baralho</button>':''}`:`<div class="mda-cta"><button type="button" class="btn gold" data-arena="play">⚔ Iniciar duelo clássico</button></div>`}<small>Se você errar uma pergunta na partida, a carta volta para o fim do baralho.</small></div><div class="mda-intro-art"><div class="mda-intro-orbit"></div><div class="mda-intro-card one">3<span>🦉</span><b>CORUJA ASTRAL</b><small>⚔ 3 &nbsp; ♥ 5</small></div><div class="mda-intro-card two">2<span>🐺</span><b>LOBO DA AURORA</b><small>⚔ 2 &nbsp; ♥ 4</small></div><div class="mda-intro-card three">4<span>⚡</span><b>RAIO PRISMÁTICO</b><small>✦ MAGIA</small></div></div></div></div>`; const sel=document.getElementById('deckSel');if(sel)sel.onchange=e=>{state.selection=e.target.value;state.draftOpen=false;render();};const sz=document.getElementById('arenaSize');if(sz)sz.onchange=e=>{state.draftSize=Number(e.target.value);render();};}
'''
script=script[:idx]+scaffold+script[idx:]
# Replace initial lobby in render exactly
start=script.index('function render(){const app=')
end=script.index(' const g=state.game;',start)
script=script[:start]+"function render(){const app=document.getElementById('app');if(!state.game){if(state.draftOpen&&state.drafts[state.selection])renderArenaDraft();else renderArenaLobby();return;}\n"+script[end:]
# Insert draft click global delegated before render end
endidx=script.rfind('\nrender();')
assert endidx!=-1
scaffold2='''
document.addEventListener('click',e=>{const el=e.target.closest('[data-arena]');if(!el)return;const action=el.dataset.arena;
 if(action==='arena'){state.mode='arena';render();return;} if(action==='classic'){state.mode='classic';render();return;}
 if(action==='open'){openDraft();return;}if(action==='reset'){resetDraft();return;}
 if(action==='back'){state.draftOpen=false;render();return;}
 if(action==='undo'){undoDraft();return;}
 if(action==='pick'){pickDraft(el.dataset.id,el.dataset.key);return;}
 if(action==='play'){startGame();return;}
});
window.__mnemoArena={state,deckCards,openDraft,startGame,game:()=>state.game,arena:D};
'''
script=script[:endidx]+scaffold2+script[endidx:]
# preserve original CSS and append arena CSS from source
css=(root/'src/memoryDuel.css').read_text().split('/* ============================ ARENA DRAFT ============================ */')[1]
css=css+'''
.mda-scroll{min-height:0;overflow:auto;background:radial-gradient(circle at 50% 0,#313046,#0c131f 72%);padding:22px 20px 55px}
.mda-screen{max-width:1290px}
.mda-intro{display:grid;place-items:center;min-height:0;overflow:auto;padding:28px;background:radial-gradient(ellipse at 65% 40%,#2b2840,#0d1420 71%)}
.mda-intro-box{display:grid;grid-template-columns:1.1fr .9fr;gap:30px;width:min(1120px,100%);min-height:500px;background:linear-gradient(130deg,#191b2ef0,#141a2bea);border:1px solid #685577;border-radius:24px;overflow:hidden;box-shadow:0 25px 70px #0008}
.mda-intro-box>div:first-child{padding:44px 40px;position:relative;z-index:1}
.mda-intro h1{font-size:clamp(35px,4vw,54px);letter-spacing:-.05em;margin:15px 0;color:#fff3d8;line-height:1.06}.mda-intro h1 em{font-style:normal;color:#d89eb5}
.mda-intro p{font-size:13px;color:#bfbed2;line-height:1.65;max-width:490px}.mda-intro-box .mda-mode-tabs{max-width:470px}
.mda-intro-picker{background:#131c2d;border:1px solid #3c4f65;border-radius:12px;padding:12px 15px;display:grid;gap:6px;margin-bottom:16px}
.mda-intro-picker label{font-size:12px;color:#e8d5bf;font-weight:800;display:flex;align-items:center;justify-content:space-between;gap:12px}
.mda-intro-picker select{color:#fff4dc;background:#25364c;border:1px solid #5b6d8c;border-radius:9px;padding:8px}
.mda-intro-picker p{font-size:11px;margin:0}
.mda-cta{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}
.mda-intro-box small{color:#9da8c3;font-size:11px}
.mda-intro-art{position:relative;min-height:500px;display:grid;place-items:center;background:radial-gradient(circle at 55% 45%,#53426399,#131b2e 60%,#111626 90%)}
.mda-intro-orbit{position:absolute;width:390px;height:390px;border-radius:50%;border:1px solid #ddcba730;box-shadow:0 0 0 36px #ffffff08,0 0 0 79px #ffffff04;transform:rotateX(48deg)}
.mda-intro-card{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:space-between;width:165px;height:250px;border:5px solid #cba66f;border-radius:18px;padding:12px 10px;background:linear-gradient(#364f75,#1b263d 78%,#11182b);box-shadow:0 20px 30px #050712bb;color:#fff3d3;font-size:17px;font-weight:850}
.mda-intro-card span{font-size:80px;filter:drop-shadow(0 10px 8px #0008)}.mda-intro-card b{font-size:12px;text-align:center}.mda-intro-card small{font-size:11px;color:#d7dbff}
.mda-intro-card.one{transform:translate(-115px,0) rotate(-18deg);border-color:#9bace2}.mda-intro-card.two{transform:translate(20px,-12px) rotate(0deg);z-index:2}.mda-intro-card.three{transform:translate(150px,10px) rotate(17deg);border-color:#b68bdb;z-index:1;background:linear-gradient(#6a4a98,#2d234e)}
.md-eyebrow{color:#d8b177;font-weight:850;font-size:11px;letter-spacing:.17em}.md-primary{background:linear-gradient(#ffe5ad,#d5a364);color:#29190e;border:1px solid #e3c08e;border-radius:12px;padding:11px 19px;font-weight:850;cursor:pointer}.md-ghost{background:#2b3042;border:1px solid #626071;color:#ecdde5;border-radius:10px;padding:10px 14px;cursor:pointer;font-weight:750}
@media(max-width:800px){.mda-intro-box{grid-template-columns:1fr}.mda-intro-art{min-height:200px}.mda-intro-box>div:first-child{padding:28px}.mda-intro-card{scale:.56}.mda-intro-orbit{scale:.5}.mda-scroll{padding:10px 8px 40px}}
'''
# compile arena draft to JS node
source=(root/'src/arenaDraft.ts').read_text()
compiled=subprocess.run(['node','-e','const fs=require("fs"),ts=require("typescript");let t=fs.readFileSync(process.argv[1],"utf8");process.stdout.write(ts.transpileModule(t,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText);',str(root/'src/arenaDraft.ts')],capture_output=True,text=True,check=True).stdout
# original stand alone has one inline script, append new module global and updated script
html=html.replace('</style>',css+'\n</style>',1)
html=html.replace('<title>MnemoDuel V2.2 · Mesa Viva</title>', '<title>MnemoDuel V2.2 Arena Draft · Monte seu baralho</title>',1)
html=html.replace('<script>','<script>window.ArenaDraft=(()=>{const module={exports:{}};const exports=module.exports;'+compiled+';return module.exports;})();</script>\n<script>',1)
html=html.replace(js if False else re.search(r'<script>(.*?)</script>',(root/'MnemoDuel_Demo_V22.html').read_text(),re.S).group(1),script,1)
# original body needs style preserve so no more changes
(root/'MnemoDuel_Arena_Demo.html').write_text(html)
(root/'tests').mkdir(exist_ok=True)
(root/'tests'/'arena-standalone-script.js').write_text(script)
print('BUILT',len(html),'script',len(script),'css',len(css))
