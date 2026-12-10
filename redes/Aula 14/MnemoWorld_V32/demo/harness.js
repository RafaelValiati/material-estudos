const storageKey='mnemoworld-forest-demo-v17';
let saved=null;try{saved=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
const prevV07=(()=>{for(const key of ['mnemoworld-forest-demo-v13','mnemoworld-forest-demo-v12','mnemoworld-forest-demo-v11','mnemoworld-forest-demo-v09','mnemoworld-forest-demo-v08','mnemoworld-forest-demo-v07']){try{const old=JSON.parse(localStorage.getItem(key)||'null');if(old)return old}catch{}}return null})();
const initial=Array.from({length:MAP_SIZE*MAP_SIZE},()=>({kind:'empty',stage:0}));
const old=saved||prevV07;
if(old?.tiles?.length===MAP_SIZE*MAP_SIZE){old.tiles.forEach((t,i)=>initial[i]=t)}
else if(old?.tiles?.length===625){for(let y=0;y<25;y++)for(let x=0;x<25;x++)initial[(y+12)*MAP_SIZE+(x+12)]=old.tiles[y*25+x];}
// O novo jogador começa com terra estéril; apenas a Árvore-Mãe dá vida ao centro.
const state={leaves:old?.leaves??420,wave:old?.wave??1,tiles:initial,heartHp:old?.heartHp??20,unlockedRegions:old?.unlockedRegions?.length ? old.unlockedRegions:[...INITIAL_REGIONS]};
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
const g=makeGame(state.heartHp,state.unlockedRegions),canvas=document.querySelector('#world'),mini=document.querySelector('#mini'),viewer=document.querySelector('#viewer');
const $=s=>document.querySelector(s);
function message(s){$('#message').textContent='✦ '+s;}
const brushes=[...plantKinds,null];let brush='tree',expanding=false,focusDown=null;
function updateTools(){
 $('#tools').innerHTML=brushes.map(kind=>kind?`<button class="tool ${!expanding&&brush===kind?'sel':''}" data-kind="${kind}" ${state.leaves<PLANTS[kind].cost?'disabled':''}><img class="tool-sprite" src="${pixelUrl(kind==='tree'?'smallpine3':kind==='shrub'?'shrub0':kind)}" alt="" /><strong>${PLANTS[kind].name.replace(' guardião','').replace(' espinhosa','')}</strong><span>🍃 ${PLANTS[kind].cost}</span></button>`:`<button class="tool ${!expanding&&brush===null?'sel':''}" data-kind="inspect"><em>⌖</em><strong>Inspecionar</strong><span>Grátis</span></button>`).join('');
 document.querySelectorAll('.tool').forEach(button=>button.addEventListener('click',()=>{expanding=false;g.expanding=false;brush=button.dataset.kind==='inspect'?null:button.dataset.kind;g.brush=brush;updateTools();}));
}
function updateHUD(){
 const communityCount=g.guardians.length+'/'+guardianCapacity(state.tiles,g.vitality,g.unlockedRegions);
 $('#guardians').textContent=communityCount; $('#guardiansSide').textContent=communityCount;
 $('#leaves').textContent=state.leaves;$('#wave').textContent=state.wave;$('#bio').textContent=estimateBiodiversity(g)+'%';$('#soil').textContent=livingSoilPercent(g.vitality,state.unlockedRegions)+'%';$('#hp').textContent=g.heartHp+'/20';$('#enemies').textContent=g.creatures.length;$('#kills').textContent=g.killed;$('#spawn').textContent=g.spawned+'/'+g.total;
 $('#regions').textContent=state.unlockedRegions.length+'/49';$('#expCost').textContent=expansionCost(state.unlockedRegions);$('#expand').classList.toggle('sel',expanding);$('#expand').disabled=g.active;
 $('#start').textContent=g.active?'⚔ Defesa em andamento':g.heartHp<=0?'💙 Restaurar coração · 30 folhas':'⚔ Iniciar invasão '+state.wave;
 $('#start').disabled=g.active||(g.heartHp<=0&&state.leaves<30);$('#pause').style.display=g.active?'block':'none';$('#pause').textContent=g.paused?'▶ Continuar batalha':'Ⅱ Pausar batalha';
 $('#status').textContent=g.active?`⚔ Invasão em andamento · ${g.creatures.length} invasores`:g.heartHp===0?'● Coração corrompido':'● Santuário em paz';
 updateTools();
}
function outcome(o){state.leaves+=o.reward;state.heartHp=o.heartHp;if(o.won)state.wave++;persist();message(o.won?`Onda vencida! +${o.reward} folhas. Biodiversidade protegida: ${estimateBiodiversity(g)}%.`:'O coração foi corrompido. Restaure-o para tentar novamente.');updateHUD();}
function destroyed(i){state.tiles[i]={kind:'empty',stage:0};persist();}
function start(){if(g.active)return;if(g.heartHp<=0){if(state.leaves<30)return;state.leaves-=30;g.heartHp=20;state.heartHp=20;persist();message('Coração restaurado! Prepare suas defesas.');updateHUD();return;}
 g.creatures=[];g.shots=[];g.particles=[];g.active=true;g.paused=false;g.ended=false;g.spawned=0;g.total=nextWaveTotal(state.wave);g.spawnClock=.35;g.killed=0;g.wildlifeLost=0;g.residents=wildlifeForVitality(g.vitality);g.plantTimers.clear();g.plantHealth.clear();g.destroyed.clear();message('Invasão iniciada! Os guardiões defendem a floresta automaticamente.');updateHUD();}
$('#reset').addEventListener('click',()=>{
 if(!confirm('Começar uma floresta nova? Isso reinicia somente esta demo (plantas, folhas e ondas).'))return;
 try{localStorage.setItem(storageKey,JSON.stringify({leaves:420,wave:1,heartHp:20,tiles:Array.from({length:MAP_SIZE*MAP_SIZE},()=>({kind:'empty',stage:0})),unlockedRegions:[...INITIAL_REGIONS]}));}catch{}
 location.reload();
});
$('#start').addEventListener('click',start);$('#pause').addEventListener('click',()=>{g.paused=!g.paused;updateHUD();});
$('#zin').onclick=()=>g.camera.zoom=Math.min(2.45,g.camera.zoom+.14);$('#zout').onclick=()=>g.camera.zoom=Math.max(.20,g.camera.zoom-.14);$('#center').onclick=()=>{g.camera.x=0;g.camera.y=(MAP_SIZE-1)*17;g.camera.zoom=.72;};$('#panoramic').onclick=()=>{g.camera.x=0;g.camera.y=(MAP_SIZE-1)*17;g.camera.zoom=.29;};
function fit(){g.width=viewer.clientWidth;g.height=viewer.clientHeight;if(g.width<690&&g.camera.zoom===.72)g.camera.zoom=.5;}
fit();new ResizeObserver(fit).observe(viewer);
function posToTile(cx,cy){const b=canvas.getBoundingClientRect();const p=toGrid((cx-b.left-b.width/2)/g.camera.zoom+g.camera.x,(cy-b.top-b.height/2)/g.camera.zoom+g.camera.y);const x=Math.round(p.x),y=Math.round(p.y);return x<0||y<0||x>=MAP_SIZE||y>=MAP_SIZE?null:ix(x,y);}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);focusDown={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:false};});
canvas.addEventListener('pointermove',e=>{
 const p=focusDown;if(p){if(Math.abs(e.clientX-p.x)+Math.abs(e.clientY-p.y)>7)p.moved=true;if(p.moved){g.camera.x-=(e.clientX-p.lx)/g.camera.zoom;g.camera.y-=(e.clientY-p.ly)/g.camera.zoom;}p.lx=e.clientX;p.ly=e.clientY;}
 else g.hover=posToTile(e.clientX,e.clientY);
});
canvas.addEventListener('pointerup',e=>{const p=focusDown;focusDown=null;if(!p||p.moved)return;const i=posToTile(e.clientX,e.clientY);if(i===null)return;
 if(expanding){const v=xy(i),{rx,ry}=regionAt(v.x,v.y);const cost=expansionCost(state.unlockedRegions);
 if(!canUnlock(rx,ry,state.unlockedRegions)){message('Escolha uma região escura vizinha ao terreno desbloqueado.');return;}
 if(state.leaves<cost){message('Você precisa de '+cost+' folhas para expandir.');return;}
 state.unlockedRegions.push(regionKey(rx,ry));g.unlockedRegions=state.unlockedRegions;state.leaves-=cost;persist();message('Nova região desbloqueada! A floresta cresceu para o lado.');updateHUD();return;}
 if(brush){const v=xy(i);if(!availableToPlant(state.tiles,v.x,v.y,state.unlockedRegions)){message('Terreno ocupado, lago ou coração da floresta.');return;}const cost=PLANTS[brush].cost;if(state.leaves<cost){message('Sem folhas suficientes. Vença uma onda para ganhar mais.');return;}
 state.tiles[i]={kind:brush,stage:2,hp:PLANTS[brush].hp,plantedAt:Date.now()};state.leaves-=cost;persist();message('Plantio concluído: '+PLANTS[brush].name+'. O habitat se regenera e novos guardiões poderão chegar!');updateHUD();}
 else{g.selected=i;const tile=state.tiles[i];message(tile.kind==='empty'?'Terreno livre. Escolha uma planta para cultivar.':`${PLANTS[tile.kind].name}: ${PLANTS[tile.kind].description}`);}
});
canvas.addEventListener('pointerleave',()=>g.hover=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();g.camera.zoom=Math.min(2.45,Math.max(.20,g.camera.zoom*(e.deltaY>0?.87:1.14)));},{passive:false});canvas.addEventListener('contextmenu',e=>e.preventDefault());
const keys=new Set();window.addEventListener('keydown',e=>{if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){keys.add(e.code);e.preventDefault();}});window.addEventListener('keyup',e=>keys.delete(e.code));
let last=0,hudClock=0;function step(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
 if(document.visibilityState==='visible'){
 const v=dt*340/g.camera.zoom;if(keys.has('KeyA')||keys.has('ArrowLeft'))g.camera.x-=v;if(keys.has('KeyD')||keys.has('ArrowRight'))g.camera.x+=v;if(keys.has('KeyW')||keys.has('ArrowUp'))g.camera.y-=v;if(keys.has('KeyS')||keys.has('ArrowDown'))g.camera.y+=v;
 g.camera.x=Math.max(-1650,Math.min(1650,g.camera.x));g.camera.y=Math.max(-150,Math.min(1800,g.camera.y));
 simulate(g,dt,state.tiles,state.wave,destroyed,outcome);renderForest(canvas,{...g,tiles:state.tiles,time:g.time,brush,heartHp:g.heartHp,waveActive:g.active});
 hudClock+=dt;if(hudClock>.22){hudClock=0;renderMiniMap(mini,state.tiles,g.creatures,state.unlockedRegions,g.vitality);updateHUD();}
 }requestAnimationFrame(step);
}
$('#expand').onclick=()=>{if(g.active)return;expanding=!expanding;g.expanding=expanding;g.brush=expanding?null:brush;message(expanding?'Clique em um território sombreado vizinho para desbloquear.':'Selecione uma planta e clique no terreno.');updateTools();updateHUD();};
updateHUD();requestAnimationFrame(step);
