import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ForestProgress, PlantKind, Tile } from './types';
import { MAP_SIZE, PLANTS, availableToPlant, getPlantHealth, ix, nextWaveTotal, plantKinds, toGrid, xy } from './forestLogic';
import { renderForest, renderMiniMap } from './forestPainter';
import { pixelUrl } from './forestArt';
import { estimateBiodiversity, guardianCapacity, makeGame, simulate, wildlifeForVitality, type Game, type Outcome } from './forestEngine';
import { livingSoilPercent } from './forestEcology';
import { INITIAL_REGIONS, canUnlock, expansionCost, regionAt, unlockedCount } from './forestRegions';
import './forestGame.css';

type Props = {
  tiles: Tile[]; leaves: number; progress: ForestProgress;
  onPlant: (index: number, kind: PlantKind) => void;
  onDestroyed: (index: number) => void;
  onOutcome: (outcome: Outcome) => void;
  onRepair: () => void;
  onUnlock: (rx:number,ry:number) => void;
};
type UI = {guardians:number; capacity:number; enemies:number; spawned:number; total:number; active:boolean; paused:boolean; heartHp:number; biodiversity:number; killed:number; livingSoil:number};
const baseUI=(hp:number):UI=>({guardians:0,capacity:0,enemies:0,spawned:0,total:0,active:false,paused:false,heartHp:hp,biodiversity:100,killed:0,livingSoil:0});
export default function ForestDefense({tiles,leaves,progress,onPlant,onDestroyed,onOutcome,onRepair,onUnlock}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),mapRef=useRef<HTMLDivElement>(null),mini=useRef<HTMLCanvasElement>(null);
  const [brush,setBrush]=useState<PlantKind|null>('tree');
  const [expanding,setExpanding]=useState(false);
  const [ui,setUi]=useState<UI>(baseUI(progress.heartHp));
  const [selected,setSelected]=useState<number|null>(null);
  const [hint,setHint]=useState('Só a Árvore-Mãe mantém o solo vivo. Plante no terreno morto para espalhar a grama!');
  const game=useRef<Game>(makeGame(progress.heartHp,progress.unlockedRegions ?? INITIAL_REGIONS));
  const tilesRef=useRef(tiles),propsRef=useRef({onPlant,onDestroyed,onOutcome,onUnlock});
  const pointer=useRef<{x:number;y:number;lastX:number;lastY:number;drag:boolean;held:boolean}>({x:0,y:0,lastX:0,lastY:0,drag:false,held:false});
  const pressed=useRef(new Set<string>());
  tilesRef.current=tiles;propsRef.current={onPlant,onDestroyed,onOutcome,onUnlock};
  game.current.unlockedRegions=progress.unlockedRegions ?? INITIAL_REGIONS;
  const selectBrush=(kind:PlantKind|null)=>{setExpanding(false);game.current.expanding=false;setBrush(kind);game.current.brush=kind;};
  const toggleExpanding=()=>{if(game.current.active){setHint('Expanda o território entre as invasões.');return;}
    const next=!expanding;setExpanding(next);game.current.expanding=next;game.current.brush=next?null:brush;};
  const syncUI=useCallback(()=>{const g=game.current;setUi({guardians:g.guardians.length,capacity:guardianCapacity(tilesRef.current,g.vitality,g.unlockedRegions),enemies:g.creatures.length,spawned:g.spawned,total:g.total,active:g.active,paused:g.paused,heartHp:g.heartHp,biodiversity:estimateBiodiversity(g),killed:g.killed,livingSoil:livingSoilPercent(g.vitality,g.unlockedRegions)});},[]);
  const fit=useCallback(()=>{const container=mapRef.current;if(!container)return;const g=game.current;g.width=container.clientWidth;g.height=container.clientHeight;if(!g.camera.zoom || (g.camera.zoom===.72 && g.width<670))g.camera.zoom=g.width<670?.47:.72;},[]);
  useEffect(()=>{fit();const observer=new ResizeObserver(fit);if(mapRef.current)observer.observe(mapRef.current);return()=>observer.disconnect();},[fit]);
  useEffect(()=>{const g=game.current;g.heartHp=progress.heartHp;syncUI();},[progress.heartHp,syncUI]);
  useEffect(()=>{
    let raf=0,last=0,uiClock=0;
    const frame=(stamp:number)=>{
      const g=game.current,dt=Math.min(.05,Math.max(0,(stamp-last)/1000));last=stamp;
      if(document.visibilityState==='visible'){
        const speed=dt*340/g.camera.zoom;
        if(pressed.current.has('KeyA')||pressed.current.has('ArrowLeft'))g.camera.x-=speed;
        if(pressed.current.has('KeyD')||pressed.current.has('ArrowRight'))g.camera.x+=speed;
        if(pressed.current.has('KeyW')||pressed.current.has('ArrowUp'))g.camera.y-=speed;
        if(pressed.current.has('KeyS')||pressed.current.has('ArrowDown'))g.camera.y+=speed;
        g.camera.x=Math.max(-1650,Math.min(1650,g.camera.x));g.camera.y=Math.max(-150,Math.min(1800,g.camera.y));
        simulate(g,dt,tilesRef.current,progress.wave,propsRef.current.onDestroyed,propsRef.current.onOutcome);
        const c=canvas.current;if(c)renderForest(c,{...g,tiles:tilesRef.current,time:g.time,brush:g.brush,heartHp:g.heartHp,waveActive:g.active});
        uiClock+=dt;if(uiClock>.22){uiClock=0;syncUI();if(mini.current)renderMiniMap(mini.current,tilesRef.current,g.creatures,g.unlockedRegions,g.vitality,g.guardians);}
      }
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
    return()=>cancelAnimationFrame(raf);
  },[progress.wave,syncUI]);
  useEffect(()=>{
    const keydown=(e:KeyboardEvent)=>{if((e.target as HTMLElement)?.closest('input,textarea,select'))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){pressed.current.add(e.code);if(document.activeElement===canvas.current)e.preventDefault();}if(e.code==='Escape')selectBrush(null);};
    const keyup=(e:KeyboardEvent)=>pressed.current.delete(e.code);
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
    return()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);};
  },[]);
  useEffect(()=>{
    const el=canvas.current;if(!el)return;
    const wheel=(e:WheelEvent)=>{e.preventDefault();const g=game.current;const next=Math.max(.20,Math.min(2.45,g.camera.zoom*(e.deltaY>0?.88:1.14)));
      const rect=el.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2;
      g.camera.x+=dx*(1/g.camera.zoom-1/next);g.camera.y+=dy*(1/g.camera.zoom-1/next);g.camera.zoom=next;};
    const context=(e:MouseEvent)=>e.preventDefault();el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('contextmenu',context);
    return()=>{el.removeEventListener('wheel',wheel);el.removeEventListener('contextmenu',context);};
  },[]);
  function screenTile(clientX:number,clientY:number){
    const el=canvas.current;if(!el)return null;const rect=el.getBoundingClientRect();const g=game.current;
    const sx=(clientX-rect.left-rect.width/2)/g.camera.zoom+g.camera.x;
    const sy=(clientY-rect.top-rect.height/2)/g.camera.zoom+g.camera.y;
    const pos=toGrid(sx,sy),x=Math.round(pos.x),y=Math.round(pos.y);
    if(x<0||y<0||x>=MAP_SIZE||y>=MAP_SIZE)return null;return ix(x,y);
  }
  function pointerDown(e:ReactPointerEvent<HTMLCanvasElement>){
    e.currentTarget.setPointerCapture(e.pointerId);
    pointer.current={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,held:true,drag:false};
  }
  function pointerMove(e:ReactPointerEvent<HTMLCanvasElement>){
    const p=pointer.current,g=game.current;
    if(p.held){
      if(Math.abs(e.clientX-p.x)+Math.abs(e.clientY-p.y)>7)p.drag=true;
      if(p.drag){g.camera.x-=(e.clientX-p.lastX)/g.camera.zoom;g.camera.y-=(e.clientY-p.lastY)/g.camera.zoom;}
    }else g.hover=screenTile(e.clientX,e.clientY);
    p.lastX=e.clientX;p.lastY=e.clientY;
  }
  function pointerUp(e:ReactPointerEvent<HTMLCanvasElement>){
    const p=pointer.current,g=game.current;
    if(!p.drag){const i=screenTile(e.clientX,e.clientY);
      if(i!==null){
        if(g.expanding){const pt=xy(i),{rx,ry}=regionAt(pt.x,pt.y);
          const regions=g.unlockedRegions,cost=expansionCost(regions);
          if(g.active)setHint('Aguarde a onda terminar antes de expandir.');
          else if(!canUnlock(rx,ry,regions))setHint('Clique em uma região escura vizinha à sua floresta para expandir.');
          else if(leaves<cost)setHint(`Você precisa de ${cost} folhas para expandir esta região.`);
          else {propsRef.current.onUnlock(rx,ry);setHint(`🌿 Novo território desbloqueado! até 49 novos espaços de floresta.`);}
        }else if(g.brush){const pt=xy(i);if(!availableToPlant(tilesRef.current,pt.x,pt.y,g.unlockedRegions)){setHint('Terreno bloqueado, ocupado ou com água. Expanda para plantar mais longe.');}
          else if(leaves<PLANTS[g.brush].cost){setHint('Folhas insuficientes. Estude ou vença ondas para ganhar mais.');}
          else {propsRef.current.onPlant(i,g.brush);setHint(`Plantio concluído: ${PLANTS[g.brush].name}. A mata cresce e novos guardiões podem chegar.`);}
        }else{g.selected=i;setSelected(i);}
      }
    }
    p.held=false;p.drag=false;
  }
  function startWave(){const g=game.current;if(g.active)return;
    if(g.heartHp<=0){setHint('Restaure o coração da floresta para continuar.');return;}
    g.creatures=[];g.shots=[];g.particles=[];g.active=true;g.paused=false;g.ended=false;
    g.spawned=0;g.total=nextWaveTotal(progress.wave);g.spawnClock=.4;g.killed=0;g.wildlifeLost=0;
    g.residents=wildlifeForVitality(g.vitality);g.plantTimers.clear();g.plantHealth.clear();g.destroyed.clear();
    setHint(`Onda ${progress.wave} iniciada! Criaturas surgirão pelos quatro lados.`);syncUI();
  }
  function pause(){const g=game.current;if(!g.active)return;g.paused=!g.paused;syncUI();}
  function zoom(amount:number){const g=game.current;g.camera.zoom=Math.max(.20,Math.min(2.45,g.camera.zoom+amount));}
  function center(){game.current.camera.x=0;game.current.camera.y=(MAP_SIZE-1)*17;game.current.camera.zoom=.72;}
  const selectedTile=selected===null?null:tiles[selected];
  const regions=progress.unlockedRegions ?? INITIAL_REGIONS;
  const cost=expansionCost(regions);
  return <div className="fdef-wrapper">
    <header className="fdef-overview">
      <div className="fdef-label"><span className="fdef-kicker">FLORESTA DO CONHECIMENTO · V1.7 · COMUNIDADE GUARDIÃ</span><h1>Defenda o coração da floresta</h1><p>Plante e regenere a terra. Uma comunidade indígena fictícia aparece conforme a mata cresce e protege os animais automaticamente.</p></div>
      <div className="fdef-header-metrics"><div><span>🍃 FOLHAS</span><strong>{leaves.toLocaleString('pt-BR')}</strong></div><div><span>🌳 ONDA</span><strong>{progress.wave}</strong></div><div><span>🌱 SOLO VIVO</span><strong>{ui.livingSoil}%</strong></div><div><span>🏹 GUARDIÕES</span><strong>{ui.guardians}/{ui.capacity}</strong></div><div><span>💙 CORAÇÃO</span><strong>{ui.heartHp}/20</strong></div></div>
    </header>
    <div className="fdef-layout">
      <section className="fdef-game-area">
        <div className="fdef-slim-bar"><span><i className="fdef-live-dot"/> {ui.active?ui.paused?'Batalha pausada':`Invasão em andamento · ${ui.spawned}/${ui.total} surgiram`:'Santuário em paz'}</span><span>{ui.active?`${ui.enemies} invasores no mapa`:'WASD · Arraste · Scroll · Zoom panorâmico'}</span></div>
        <div className="fdef-canvas-wrap" ref={mapRef}>
          <canvas className="fdef-canvas" ref={canvas} tabIndex={0} aria-label="Mapa isométrico interativo da floresta" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerLeave={()=>{game.current.hover=null;}}/>
          <div className="fdef-map-label">SANTUÁRIO DA PRIMAVERA <span>• setor 01</span></div>
          <div className="fdef-cam-controls"><button onClick={()=>zoom(.13)} title="Aproximar">+</button><button onClick={()=>zoom(-.13)} title="Afastar">−</button><button onClick={center} title="Centralizar">◎</button><button onClick={()=>zoom(-.40)} title="Visão panorâmica">⊟</button></div>
          <div className="fdef-minimap"><canvas ref={mini} width="328" height="280" aria-label="Minimapa da floresta"/><span>MINIMAPA</span></div>
          {ui.active&&<div className="fdef-wave-overlay"><span>⚔ ONDA {progress.wave}</span><div className="fdef-wave-track"><div style={{width:`${ui.total ? Math.min(100,100*ui.spawned/ui.total):0}%`}}/></div></div>}
        </div>
        <div className="fdef-bottom">
          <div className="fdef-tools-head"><div><span>CULTIVE E EXPANDA</span><strong>{expanding ? 'Clique em uma região vizinha escurecida' : 'Plante para recuperar a mata e receber novos guardiões'}</strong></div><button className={`fdef-tool ${!expanding&&brush===null?'active':''}`} onClick={()=>selectBrush(null)}>⌖ Inspecionar</button></div>
          <div className="fdef-plant-tray">{plantKinds.map(kind=>{const stats=PLANTS[kind];return <button key={kind} onClick={()=>selectBrush(kind)} disabled={leaves<stats.cost} title={stats.description} className={`fdef-plant-card ${!expanding&&brush===kind?'selected':''}`}><img className="fdef-plant-sprite" src={pixelUrl(kind==='tree'?'smallpine3':kind==='shrub'?'shrub0':kind)} alt=""/><strong>{stats.name}</strong><span>🍃 {stats.cost}</span></button>;})}</div>
          <button className={`fdef-expand-tool ${expanding?'active':''}`} onClick={toggleExpanding} disabled={ui.active}>
            <span>🗺️ <strong>{expanding?'Selecionando território':'Desbloquear terreno'}</strong></span>
            <span>🍃 {cost} · +até 49 espaços · {regions.length}/49 regiões</span>
          </button>
          <p className="fdef-hint">✦ {hint}</p>
        </div>
      </section>
      <aside className="fdef-aside">
        <section className="fdef-side-panel fdef-battle-panel"><span className="fdef-aside-label">DEFESA DA FLORESTA</span><h2>Corrupção da natureza</h2><p>Criaturas de sombra atravessam as fronteiras da sua floresta, que pode crescer para qualquer lado.</p>
          <div className="fdef-side-stats"><span>Terreno liberado<strong>{unlockedCount(regions)} espaços</strong></span><span>Invasores eliminados<strong>{ui.killed}</strong></span><span>Onda atual<strong>{progress.wave}</strong></span><span>Fauna protegida<strong>{ui.biodiversity}%</strong></span><span>Guardiões ativos<strong>{ui.guardians} / {ui.capacity}</strong></span><span>Solo recuperado<strong>{ui.livingSoil}%</strong></span></div>
          {ui.heartHp>0?<button className="fdef-primary-btn" disabled={ui.active} onClick={startWave}>{ui.active?'⚔ Defesa em andamento':`⚔ Iniciar onda ${progress.wave}`}</button>:<button className="fdef-primary-btn" disabled={leaves<30} onClick={onRepair}>💙 Recuperar coração · 30 🍃</button>}
          {ui.active&&<button onClick={pause} className="fdef-secondary-btn">{ui.paused?'▶ Continuar batalha':'Ⅱ Pausar batalha'}</button>}
          <p className="fdef-help">Ao cultivar pelo menos duas plantas, a comunidade começa a surgir. Os guardiões patrulham e combatem sozinhos. As ondas só começam quando você quiser.</p>
        </section>
        <section className="fdef-side-panel"><span className="fdef-aside-label">COMUNIDADE E BIODIVERSIDADE</span><h2>Vida que se protege</h2>
          <div className="fdef-guardian-portrait"><img src={pixelUrl('guardian0')} alt="Ilustração de um guardião da comunidade"/><div><strong>{ui.guardians} guardiões na floresta</strong><small>Plante árvores, flores, arbustos e fungos para recuperar o território e acolher mais moradores.</small></div></div>
          <div className="fdef-synergy"><span>🌳</span><div><strong>Árvores e arbustos</strong><small>Oferecem sombra, alimento, abrigo e proteção natural.</small></div></div>
          <div className="fdef-synergy"><span>🌼</span><div><strong>Flores e cogumelos</strong><small>Restauram o solo e contribuem para habitats saudáveis.</small></div></div>
          <div className="fdef-synergy"><span>🏹</span><div><strong>Defesa autônoma</strong><small>Os guardiões patrulham, detectam invasores, atiram e se recuperam.</small></div></div>
        </section>
        {selected!==null&&selectedTile&&selectedTile.kind!=='empty'&&<section className="fdef-side-panel"><span className="fdef-aside-label">PLANTA SELECIONADA</span><h2>{PLANTS[selectedTile.kind].icon} {PLANTS[selectedTile.kind].name}</h2><p>{PLANTS[selectedTile.kind].description}</p><span className="fdef-aside-label">Saúde · {Math.max(0,Math.round(getPlantHealth(selectedTile)))} pts</span></section>}
        <section className="fdef-side-panel fdef-earnings"><span className="fdef-aside-label">SUA ROTINA ALIMENTA O JOGO</span><p>Flashcards novos <b>+7 folhas</b><br/>Revisões <b>+3 folhas</b><br/>Resumos lidos <b>+8 folhas</b><br/>Questões <b>+2 folhas</b><br/>Vitórias <b>+recompensas</b></p></section>
      </aside>
    </div>
  </div>;
}
