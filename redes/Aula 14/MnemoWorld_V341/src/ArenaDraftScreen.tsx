import LookArt from './LookArt';
import {addLookPack} from './arenaLooks.js';
import ManaCurve from './ManaCurve';
import {useEffect,useState} from 'react';
import type {DuelCard} from './duelEngine';
import {arenaCanPlay,arenaComplete,arenaNextCardId,arenaProgress,bonusOffersForCard,maskArenaQuestion,rarityLabels,type ArenaDraft,type ArenaOption,type ArenaBonusId} from './arenaDraft';

const formatLabels:Record<string,string>={basic:'Pergunta e resposta',cloze:'Completar lacunas',choice:'Múltipla escolha',image:'Apontar na imagem'};
function CraftedCard({offer,small=false}:{offer:ArenaOption;small?:boolean}){
 return <div data-finish={offer.finish} className={`mda-forged-card mda-${offer.rarity} ${offer.kind==='spell'?'mda-spell':''} ${small?'mda-mini-card':''}`}>
  <div className="mda-forged-upper"><span className="mda-mana">{offer.cost}</span><span className="mda-rarity">{rarityLabels[offer.rarity]}</span></div>
  <div className="mda-forged-art"><LookArt art={offer.art}/></div><strong>{offer.name}</strong>
  <small>{offer.kind==='spell'?'✦ MAGIA':'⚔ '+offer.family}</small>
  <p>{offer.effectText}</p>
  <div className="mda-forged-bottom">{offer.kind==='minion'?<><b>⚔ {offer.attack}</b><b>♥ {offer.hp}</b></>:<b>✦ Efeito instantâneo</b>}</div>
 </div>;
}
export default function ArenaDraftScreen({draft,cards,onChoose,onBonus,onBack,onPlay}:{
 draft:ArenaDraft;cards:DuelCard[];onChoose:(cardId:string,key:string)=>void;onBonus:(cardId:string,bonusId:ArenaBonusId)=>void;
 onBack:()=>void;onPlay:()=>void;
}){
 const [packStatus,setPackStatus]=useState('');
 const done=arenaProgress(draft),total=draft.cardIds.length,nextId=arenaNextCardId(draft),card=cards.find(c=>c.id===nextId);
 const complete=arenaComplete(draft),canPlay=arenaCanPlay(draft);
 const [bonusTarget,setBonusTarget]=useState<string>('');
 const [collectionFlipped,setCollectionFlipped]=useState<Set<string>>(()=>new Set());
 const [flipAllCollection,setFlipAllCollection]=useState(false);
 useEffect(()=>{if(draft.pendingBonus&&!draft.picks[bonusTarget])setBonusTarget(Object.keys(draft.picks).at(-1)||'');},[draft.pendingBonus?.at,bonusTarget,draft.picks]);
 const activeTarget=draft.picks[bonusTarget]?bonusTarget:Object.keys(draft.picks).at(-1)||'';
 const bonusOptions=activeTarget?bonusOffersForCard(draft,activeTarget):[];
 const originalLookup=new Map(cards.map(c=>[c.id,c]));
 return <section className="mda-screen mda-forge-screen md28-screen">
  <header className="mda-head"><div><h2>Oficina de cartas</h2><p>{draft.scopeName}</p></div><div className="mda-head-right"><label className="md-ghost">Importar coleção<input hidden type="file" accept=".json" onChange={async e=>{const input=e.currentTarget,file=input.files?.[0];input.value='';if(file)try{setPackStatus(addLookPack(JSON.parse(await file.text())));}catch{setPackStatus('Falha ao importar. Confira o JSON da coleção.');}}}/></label><small role="status">{packStatus}</small><button className="md-ghost" onClick={onBack}>← Menu</button><span className="mda-count">{done}<small> / {total} perguntas</small></span></div></header>
  <div className="mda-progress"><span style={{width:`${total?done/total*100:0}%`}}/></div>
  <details className="forge-details"><summary>Curva de mana do meu baralho</summary><ManaCurve cards={Object.values(draft.picks)}/></details>
  {draft.pendingBonus?<div className="md28-bonus-stage">
   <div className="md28-bonus-heading"><span>✦ PRESENTE DA OFICINA</span><h3>Escolha uma carta para emoldurar</h3><p>A cada 5 a 10 cartas, um evento especial aparece. Escolha um acabamento visual permanente.</p></div>
   <div className="md28-target-strip">{draft.cardIds.filter(id=>draft.picks[id]).map(id=><button key={id} type="button" className={activeTarget===id?'selected':''} onClick={()=>setBonusTarget(id)}><span><LookArt art={draft.picks[id].art}/></span><b>{draft.picks[id].name}</b><small>{maskArenaQuestion(originalLookup.get(id)?.front||'Pergunta indisponível')}</small></button>)}</div>
   <div className="md28-bonus-options">{bonusOptions.map(opt=><button type="button" key={opt.id} className="md28-bonus-option" onClick={()=>onBonus(activeTarget,opt.id)}><span>{opt.icon}</span><strong>{opt.label}</strong><p>{opt.description}</p><small>Aplicar em {draft.picks[activeTarget]?.name}</small></button>)}</div>
  </div>:!complete&&card?<>
   <div className="mda-question"><div className="mda-question-label">PERGUNTA {done+1} DE {total} · {formatLabels[card.format||'basic']||'Memória'}</div><h3>{maskArenaQuestion(card.front)}</h3><p>A resposta fica escondida. Compare o custo e a função antes de escolher.</p></div>
   <div className="md28-offers">{(draft.offers[nextId!]||[]).map(opt=><button key={opt.key} type="button" className="md28-offer" onClick={()=>onChoose(nextId!,opt.key)}><CraftedCard offer={opt}/><span className="md28-pick-caption">Escolher esta carta e salvar <b>➜</b></span></button>)}</div>
   </>:!complete?<div className="mda-question"><h3>Esta pergunta não está mais disponível.</h3><p>Volte ao menu e selecione outro baralho. Suas cartas salvas serão preservadas.</p></div>:!total?<div className="mda-question"><h3>Baralho vazio</h3><p>Adicione flashcards a este baralho para criar cartas.</p></div>:<div className="mda-complete"><span className="mda-trophy">🏆</span><div><span className="md-eyebrow">COLEÇÃO COMPLETA</span><h3>{draft.scopeName}</h3><p>Cada uma das {done} perguntas tem sua própria carta, salva de forma permanente.</p></div></div>}
  {total>0&&<div className="md28-play-bar"><div><strong>{canPlay?'Seu deck já pode batalhar!':'Continue escolhendo para liberar o duelo'}</strong><small>{canPlay?`${done} cartas únicas prontas. Você pode voltar e forjar mais depois.`:`Você precisa de ${Math.min(10,total)} cartas únicas para começar. Faltam ${Math.max(0,Math.min(10,total)-done)}.`}</small></div><button className="md-primary" disabled={!canPlay} onClick={onPlay}>⚔ Jogar com minhas {done} cartas</button></div>}
  <details className="forge-details"><summary>Ver coleção ({done})</summary><div className="mda-selected-head"><div><b>Minhas cartas</b></div><button type="button" className="md29-flip-all" onClick={()=>{setFlipAllCollection(v=>!v);setCollectionFlipped(new Set());}}>{flipAllCollection?"↻ Ver todas as artes":"↻ Ver todos os versos"}</button></div>
  <div className="mda-collection-grid">{draft.cardIds.filter(id=>draft.picks[id]).map((id,i)=>{
   const pick=draft.picks[id],original=originalLookup.get(id),flipped=flipAllCollection?!collectionFlipped.has(id):collectionFlipped.has(id),bonuses=draft.bonusHistory[id]||[];
   return <div key={id} className={`mda-collection-item md27-collection-item ${flipped?'md27-show-question':''}`}><CraftedCard offer={pick} small/><div className="md27-collection-question"><b>✦ PERGUNTA DO FLASHCARD</b><p>{original?maskArenaQuestion(original.front):'Pergunta removida do baralho atual'}</p><small>Resposta escondida até o desafio</small></div>{bonuses.length>0&&<span className="md28-bonus-mark">✨ {bonuses.length}</span>}<button type="button" className="md27-collection-flip" onClick={()=>setCollectionFlipped(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next;})}>↻ {flipped?'Ver arte':'Ver pergunta'}</button><small>{i+1}. {original?maskArenaQuestion(original.front):'Flashcard indisponível'}</small></div>;
  })}{!done&&<p className="mda-empty">Escolha sua primeira carta acima para começar a coleção.</p>}</div>
  </details>
 </section>;
}
