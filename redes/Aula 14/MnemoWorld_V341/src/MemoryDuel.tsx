import LookArt from './LookArt';
import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent,type CSSProperties} from 'react';
import type {Deck,Flashcard} from './types';
import {Rating} from 'ts-fsrs';
import {lossAt,exposed} from './passives';
import {attack,beginEnemyTurn,canAttack,canChallenge,canHitHero,DUEL_SLOT_COUNT,cardInfo,requiresEffectTarget,validEffectTarget,chooseEnemyAttack,newDuel,nextPlayerTurn,resolveChallenge,type AttackTarget,type DuelState,type Unit} from './duelEngine';
import {playDuelSound,type DuelSound} from './duelAudio';
import {subtreeIds} from './library';
import ArenaDraftScreen from './ArenaDraftScreen';
import {applyArenaBonus,arenaCards,arenaComplete,arenaProgress,chooseArenaCard,ensureArenaDraft,makeArenaDraft,maskArenaQuestion,readArenaDrafts,reconcileArenaDrafts,writeArenaDrafts} from './arenaDraft';
import DuelQuiz from './duelQuiz';
import './memoryDuel.css';
import './battleFeedback.css';
import {aimFromBoard} from './battleAim.js';

type Props={cards:Flashcard[];decks:Deck[];onAnswer:(card:Flashcard,rating:Rating,seconds:number)=>void;battleCardIds?:string[];reviewedCount?:number;onExitSession?:()=>void;onChooseFromLibrary?:()=>void};
type Fx={key:number;type:'attack'|'summon'|'spell'|'miss';fromId?:string;targetId?:string;damage?:number;retaliation?:number;visual?:'damage'|'heal'|'draw'|'buff';random?:boolean;side?:'ally'|'enemy';text?:string;points?:{x1:number;y1:number;x2:number;y2:number}};
const rarityName={common:'Comum',rare:'Rara',epic:'Épica',legendary:'Lendária'};
const formatLabel={basic:'Frente e verso',cloze:'Lacunas',choice:'Múltipla escolha',image:'Imagem'};
const plain=(t:string)=>maskArenaQuestion(t);

function Mana({amount,maximum,enemy=false}:{amount:number;maximum:number;enemy?:boolean}){
 return <span className="mw-mana" aria-label={`${enemy?"Mana inimiga":"Sua mana"} ${amount} de ${maximum}`}><span><small>{enemy?"MANA INIMIGA":"MANA"}</small><strong>{amount}/{maximum}</strong></span><span className="crystals" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} className={i<amount?'full':i<maximum?'spent':'locked'}/>)}</span></span>;
}
function Minion({unit,selected,targetable,attacking,impacted,summoning,onClick,onPointerDown,slotIndex}: {unit:Unit;slotIndex?:number;selected:boolean;targetable:boolean;attacking:boolean;impacted:boolean;summoning:boolean;onClick:()=>void;onPointerDown?:(event:ReactPointerEvent<HTMLButtonElement>)=>void}){
 return <button type="button" data-wounded={unit.hp<unit.maxHp} data-battle-id={unit.id} data-ally-slot={slotIndex} onPointerDown={onPointerDown} className={`md-unit ${unit.side==='enemy'?'md-enemy':'md-ally'} md-rarity-${unit.rarity} ${unit.ready&&unit.side==='ally'?'md-ready':''} ${selected?'md-selected':''} ${targetable?'md-targetable':''} ${attacking?'md-lunge':''} ${impacted?'md-impact':''} ${summoning?'md-enter':''}`} onClick={onClick} aria-pressed={selected} title={`${unit.name}: ${unit.attack} de ataque, ${unit.hp} de vida. ${unit.hidden?'Em sigilo. ':''}${unit.effectText||''} ${unit.ready?'Pronto':'Sem ataque neste turno'}`}>
  <span className="md-unit-shimmer"/><span className="md-unit-art"><LookArt art={unit.art}/></span>
  <span className="md-unit-name">{unit.hidden?'🌫 ':''}{unit.name}</span>
  <span className="md-unit-effect">{unit.effectText||'Lacaio'}</span>
  <span className="md-unit-status">{unit.side==='ally'?(unit.ready?'⚡ PRONTO':'⌛ AGUARDA'):'INIMIGO'}</span>
  <span className="md-unit-stats"><b>⚔ {unit.attack}</b><b>♥ {unit.hp}</b></span>
 </button>;
}
function HandCard({card,disabled,flipped,onFlip,onClick,onPointerDown,style,hovered,affordable}:{card:import('./duelEngine').DuelCard;disabled:boolean;affordable:boolean;flipped:boolean;onFlip:()=>void;onClick:()=>void;onPointerDown:(event:ReactPointerEvent<HTMLButtonElement>)=>void;hovered:boolean;style:CSSProperties}){
 const info=cardInfo(card);return <button type="button" data-finish={card.arenaCard?.finish} data-md22-card={card.id} style={style} onPointerDown={onPointerDown} className={`md-hand-card md27-hand-card md-rarity-${info.rarity} ${info.kind==='spell'?'md-spell':''} ${flipped?'md27-flipped':''} ${hovered?'md29-hovered':''} ${disabled?'md-unplayable':''} ${affordable?'md34-affordable':''}`} aria-disabled={disabled} onClick={onClick} title="Arraste para invocar. Use ↻ para ver a pergunta sem revelar a resposta.">
  <span className="md27-card-turn"><span className="md27-card-face md27-card-front">
   <span className="md-cost">{info.cost}</span><span className="md-rarity-caption">{rarityName[info.rarity]}</span>
   <span className="md-hand-art"><LookArt art={info.art}/></span><span className="md-hand-kind">{info.kind==='spell'?'✦ MAGIA':'⚔ LACAIO'}</span>
   <strong>{card.arenaCard?.name||plain(card.front).slice(0,73)}</strong>
   <span className="md-flavor">{info.effectText||'Uma memória que ganha vida.'}</span>
   <span className="md-hand-bottom"><small>{formatLabel[(card.format??'basic') as keyof typeof formatLabel]??'Memória'}</small>{info.kind==='minion'?<span>⚔ {info.attack} &nbsp; ♥ {info.hp}</span>:<span>EFEITO ✧</span>}</span>
  </span><span className="md27-card-face md27-card-backface"><span className="md27-question-tag">FLASHCARD · PERGUNTA</span><span className="md27-question">{plain(card.front)}</span><span className="md27-no-answer">A resposta continua escondida até o desafio.</span></span></span>
  <span className="md27-flip-btn" role="button" tabIndex={0} aria-label={flipped?'Virar para a arte da carta':'Virar para ver a pergunta'} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onFlip();}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onFlip();}}}>↻ {flipped?'Arte':'Pergunta'}</span>
 </button>;
}
/** O visual do verso é intencionalmente isolado: novas skins podem trocar apenas esta classe. */
const DUEL_BACK_SKIN='arcane';
function CardBack({compact=false}:{compact?:boolean}){return <span className={`md25-card-back md25-skin-${DUEL_BACK_SKIN} ${compact?'md25-back-mini':''}`} aria-hidden="true"><span className="md25-back-engrave"><i>✦</i><b>✧</b><small>MW</small></span></span>;}
function DeckPile({count,enemy=false}:{count:number;enemy?:boolean}){return <div className={`md25-deck-pile md27-pile ${enemy?'md25-pile-enemy':'md25-pile-ally'}`} role="img" aria-label={`${enemy?'Baralho inimigo':'Meu baralho'}: ${count} cartas restantes`} tabIndex={0} title={`${count} cartas restantes`}><div className="md27-card-stack">{Array.from({length:6},(_,i)=><span key={i} className="md27-sheet" style={{'--layer':i} as CSSProperties}/>)}<span className="md27-sheet md27-top-sheet" style={{'--layer':6} as CSSProperties}><CardBack/></span></div><span className="md25-pile-meta"><strong>{count}</strong><small>{enemy?'DECK INIMIGO':'MEU DECK'}</small></span><span className="md25-pile-tooltip">{count} cartas restantes</span></div>;}
/** Anima a compra a partir da posição REAL do monte até a posição REAL da mão. */
function flyBoughtCard(id:string,delay:number){
 const target=[...document.querySelectorAll<HTMLElement>('[data-md22-card]')].find(el=>el.dataset.md22Card===id);
 const pile=document.querySelector<HTMLElement>('.md27-board-pile.md27-left .md27-top-sheet');
 if(!target||!pile)return;
 const from=pile.getBoundingClientRect(),to=target.getBoundingClientRect();
 if(!from.width||!to.width)return;
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const ghost=target.cloneNode(true) as HTMLElement;ghost.removeAttribute('data-md22-card');ghost.classList.remove('md27-flipped');ghost.classList.add('md27-draw-ghost');
 Object.assign(ghost.style,{left:`${from.left+from.width/2-to.width/2}px`,top:`${from.top+from.height/2-to.height/2}px`,bottom:'auto',width:`${to.width}px`,height:`${to.height}px`,transform:'none',opacity:'1',position:'fixed',zIndex:'13000'});
 const cover=document.createElement('span');cover.className='md27-draw-cover';ghost.appendChild(cover);document.body.appendChild(ghost);target.style.visibility='hidden';
 const dx=(to.left+to.width/2)-(from.left+from.width/2),dy=(to.top+to.height/2)-(from.top+from.height/2);
 const animation=ghost.animate([{transform:'translate(0px,0px) rotate(-9deg) scale(.45)',offset:0},{transform:`translate(${dx*.52}px,${dy*.46-52}px) rotate(15deg) scale(.77)`,offset:.52},{transform:`translate(${dx}px,${dy}px) rotate(0deg) scale(1)`,offset:1}],{duration:650,easing:'cubic-bezier(.2,.68,.24,1)',fill:'forwards',delay});
 window.setTimeout(()=>{if(ghost.isConnected)ghost.classList.add('md27-draw-reveal');},delay+350);
 animation.finished.catch(()=>{}).then(()=>{ghost.remove();target.style.visibility='';});
}
function ArenaPreview(){return <div className="md-lobby-art"><span className="md-orbit"/><div className="md-preview md-rarity-epic md-preview-back"><span className="md-cost">3</span><span>🌙</span><b>CHUVA ARCANA</b><small>✦ MAGIA</small></div><div className="md-preview md-rarity-rare md-preview-front"><span className="md-cost">2</span><span>🦉</span><b>CORUJA SÁBIA</b><small>⚔ 3 &nbsp; ♥ 5</small></div></div>}
export default function MemoryDuel({cards,decks,onAnswer,battleCardIds=[],reviewedCount=0,onExitSession,onChooseFromLibrary}:Props){
 const [deckId,setDeckId]=useState('all');
 const [drafts,setDrafts]=useState(readArenaDrafts);
 const [draftOpen,setDraftOpen]=useState(false);
 const [game,setGame]=useState<DuelState|null>(null),[challenging,setChallenging]=useState<string|null>(null),[startedAt,setStartedAt]=useState(0);
 const [phase,setPhase]=useState<'player'|'enemy'>('player'),[selected,setSelected]=useState<string|null>(null),[fx,setFx]=useState<Fx|null>(null),[sounds,setSounds]=useState(true);
 const [hoverCard,setHoverCard]=useState<string|null>(null);
 const [flippedCards,setFlippedCards]=useState<Set<string>>(()=>new Set());
 const [handClosed,setHandClosed]=useState(false);
 const [flipAllHand,setFlipAllHand]=useState(false);
 const [rightHeld,setRightHeld]=useState<string|null>(null);
 const previousHand=useRef<string[]>([]);
 const [targetingSpell,setTargetingSpell]=useState<string|null>(null);
 const [spellTarget,setSpellTarget]=useState<AttackTarget|null>(null);
 const [placingCard,setPlacingCard]=useState<string|null>(null);
 const [chosenSlot,setChosenSlot]=useState<number|null>(null);
 const boardRef=useRef<HTMLDivElement|null>(null),timers=useRef<number[]>([]),seq=useRef(0);
 const pointerCleanup=useRef<(()=>void)|null>(null),pointerActive=useRef(false);
 const sourceCards=useMemo(()=>{const ids=deckId==='all'?null:subtreeIds(decks,deckId);return cards.filter(c=>!ids||ids.has(c.deckId));},[cards,decks,deckId]);
 const scopeName=deckId==='all'?'Toda a biblioteca':decks.find(d=>d.id===deckId)?.name||'Meu baralho';
 const currentDraft=drafts[deckId];
 useEffect(()=>{setDrafts(prev=>{const d=prev[deckId];if(!d)return prev;const updated=ensureArenaDraft(d,sourceCards);return updated===d?prev:{...prev,[deckId]:updated};});},[deckId,sourceCards]);
 useEffect(()=>{writeArenaDrafts(drafts);},[drafts]);
 useEffect(()=>{const release=()=>setRightHeld(null);window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);window.addEventListener('blur',release);return ()=>{window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release);window.removeEventListener('blur',release)}},[]);
 function openBattleSetup(){onChooseFromLibrary?.();}
 function handPointerMove(e:ReactPointerEvent<HTMLDivElement>){if(pointerActive.current||rightHeld||!game?.hand.length)return;const box=e.currentTarget.getBoundingClientRect();const half=(game.hand.length-1)/2;const space=Math.min(102,Math.max(57,(window.innerWidth-230)/Math.max(1,game.hand.length-1)));let best=0,dist=Infinity;game.hand.forEach((_,i)=>{const center=box.left+box.width/2+(i-half)*space;const d=Math.abs(e.clientX-center);if(d<dist){dist=d;best=i;}});if(dist>Math.max(86,space*.78)||e.clientY<box.top-165||e.clientY>box.bottom+12){if(hoverCard)setHoverCard(null);return;}const next=game.hand[best];if(hoverCard!==next)setHoverCard(next);}
 function handRightDown(id:string,event:ReactPointerEvent<HTMLButtonElement>){if(event.button!==2)return false;event.preventDefault();event.stopPropagation();setRightHeld(id);setHoverCard(id);return true;}
 const deckChoices=decks.filter(d=>d.kind!=='collection'||cards.some(c=>subtreeIds(decks,d.id).has(c.deckId)));
 const selectedCard=challenging?cards.find(c=>c.id===(game?.allCards[challenging]?.studyCardId||challenging)):undefined;
 const playable=phase==='player'&&!fx&&!game?.victory;
 useEffect(()=>{if(!game){previousHand.current=[];return;}const added=game.hand.filter(id=>!previousHand.current.includes(id));previousHand.current=[...game.hand];if(!added.length)return;const frame=window.requestAnimationFrame(()=>added.forEach((id,i)=>flyBoughtCard(id,i*145)));return ()=>window.cancelAnimationFrame(frame);},[game?.hand.join('|')]);
 function aimCard(id:string,source:Element|null){
  if(!game)return ()=>{};
  const info=cardInfo(game.allCards[id]),heal=info.effect==='heal';
  const power=heal?info.healPower??2:info.spellPower??1;
  return aimFromBoard(game,source,heal?'heal':'damage',power,!info.unitOnly);
 }
 useEffect(()=>{
  if(!game||!playable||challenging)return;
  const root=boardRef.current;
  if(targetingSpell){
   const handCard=[...document.querySelectorAll<HTMLElement>('[data-md22-card]')].find(el=>el.dataset.md22Card===targetingSpell);
   const slot=chosenSlot===null?null:root?.querySelector('[data-ally-slot="'+chosenSlot+'"]');
   return aimCard(targetingSpell,slot||handCard||null);
  }
  const unit=game.allies.find(u=>u.id===selected);
  if(unit)return aimFromBoard(game,root?.querySelector('[data-battle-id="'+unit.id+'"]')||null,'attack',unit.attack,canHitHero(game,'ally',unit.id));
 },[game,playable,challenging,targetingSpell,chosenSlot,selected]);
 const sfx=(kind:DuelSound)=>playDuelSound(kind,sounds);
 const schedule=(fn:()=>void,delay:number)=>{const id=window.setTimeout(fn,delay);timers.current.push(id);};
 useEffect(()=>()=>{timers.current.forEach(window.clearTimeout);pointerCleanup.current?.();},[]);
 useEffect(()=>{if(!game)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';return ()=>{document.body.style.overflow=old;}},[!!game]);
 function pointFor(id:string){const root=boardRef.current;if(!root)return null;const target=[...root.querySelectorAll<HTMLElement>('[data-battle-id]')].find(el=>el.dataset.battleId===id);if(!target)return null;const r=target.getBoundingClientRect(),base=root.getBoundingClientRect();return {x:r.left+r.width/2-base.left,y:r.top+r.height/2-base.top};}
 function stopTimers(){timers.current.forEach(window.clearTimeout);timers.current=[];pointerCleanup.current?.();pointerCleanup.current=null;pointerActive.current=false;}
 function start(){
  const draft=ensureArenaDraft(drafts.all||makeArenaDraft(cards,'all','Toda a biblioteca'),cards);
  const selectedIds=new Set(battleCardIds);
  const cardsToPlay=arenaCards(draft,cards).filter(card=>selectedIds.has(card.studyCardId||card.id));
  if(!cardsToPlay.length||cardsToPlay.length>30)return;
  stopTimers();setDraftOpen(false);setHandClosed(false);setGame(newDuel(cardsToPlay));setChallenging(null);setPhase('player');setSelected(null);setFx(null);setHoverCard(null);setFlippedCards(new Set());previousHand.current=[];setTargetingSpell(null);setSpellTarget(null);setPlacingCard(null);setChosenSlot(null);sfx('turn');}
 function createOrOpenDraft(){if(!sourceCards.length)return;if(!currentDraft){const next=makeArenaDraft(sourceCards,deckId,scopeName);setDrafts(p=>({...p,[deckId]:next}));}else{const updated=ensureArenaDraft(currentDraft,sourceCards);if(updated!==currentDraft)setDrafts(p=>({...p,[deckId]:updated}));}setDraftOpen(true);}
 function pickDraft(id:string,key:string){setDrafts(prev=>prev[deckId]?reconcileArenaDrafts({...prev,[deckId]:chooseArenaCard(prev[deckId],id,key)},deckId):prev);}
 function bonusDraft(id:string,bonusId:import('./arenaDraft').ArenaBonusId){setDrafts(prev=>prev[deckId]?reconcileArenaDrafts({...prev,[deckId]:applyArenaBonus(prev[deckId],id,bonusId)},deckId):prev);}
 function exit(){setFlipAllHand(false);setRightHeld(null);stopTimers();previousHand.current=[];setFlippedCards(new Set());setGame(null);setChallenging(null);setPhase('player');setSelected(null);setFx(null);setHoverCard(null);setFlippedCards(new Set());previousHand.current=[];setTargetingSpell(null);setSpellTarget(null);setPlacingCard(null);setChosenSlot(null);}
 function beginSpellQuestion(id:string,target:AttackTarget){if(!game||!canChallenge(game,id).ok||!validEffectTarget(game,cardInfo(game.allCards[id]),target))return;setSpellTarget(target);setTargetingSpell(null);setStartedAt(Date.now());setChallenging(id);sfx('select');}
 function tryCard(id:string,target?:AttackTarget,position?:number){if(!game||!playable||!canChallenge(game,id).ok)return;
  const info=cardInfo(game.allCards[id]);
  if(info.kind==='minion'){
   if(position===undefined){setPlacingCard(id);setSelected(null);setTargetingSpell(null);sfx('select');return;}
   if(!Number.isInteger(position)||position<0||position>=DUEL_SLOT_COUNT||game.allies.some((u,i)=>(u.slot??i)===position))return;
   setChosenSlot(position);setPlacingCard(null);
  }else{setChosenSlot(null);setPlacingCard(null);}
  if(requiresEffectTarget(info)){
   if(target){beginSpellQuestion(id,target);}else{setTargetingSpell(id);setSelected(null);sfx('select');}
   return;
  }
  setSpellTarget(null);setStartedAt(Date.now());setChallenging(id);sfx('select');
 }
 function selectSlot(position:number){if(placingCard)tryCard(placingCard,undefined,position);}

 function resolve(rating:Rating){
  const success=rating!==Rating.Again;
  if(!game||!challenging||!playable)return;
  const card=cards.find(c=>c.id===(game.allCards[challenging]?.studyCardId||challenging));if(!card||!canChallenge(game,challenging).ok){setChallenging(null);return;}
  const next=resolveChallenge(game,challenging,success,spellTarget||undefined,chosenSlot??undefined);if(next===game)return;setGame(next);setSelected(null);
  onAnswer(card,rating,Math.max(1,Math.round((Date.now()-startedAt)/1000)));setChallenging(null);setSpellTarget(null);setChosenSlot(null);setPlacingCard(null);
  const effect=next.lastEffect;
  const oldTarget=effect?.targetId?pointFor(effect.targetId):null,originCard=[...document.querySelectorAll<HTMLElement>('[data-md22-card]')].find(el=>el.dataset.md22Card===challenging),originBox=originCard?.getBoundingClientRect(),rootBox=boardRef.current?.getBoundingClientRect(),slotOrigin=chosenSlot===null?null:boardRef.current?.querySelector('[data-ally-slot="'+chosenSlot+'"]')?.getBoundingClientRect(),source=slotOrigin&&rootBox?{x:slotOrigin.left+slotOrigin.width/2-rootBox.left,y:slotOrigin.top+slotOrigin.height/2-rootBox.top}:originBox&&rootBox?{x:originBox.left+originBox.width/2-rootBox.left,y:originBox.top+originBox.height/2-rootBox.top}:pointFor('ally-hero');
  setFx({key:++seq.current,type:!success?'miss':effect?.visual?'spell':effect?.kind==='summon'||effect?.kind==='battlecry'?'summon':effect?.kind==='spell'?'spell':'summon',targetId:effect?.targetId||effect?.unitId,visual:effect?.visual,random:!!(success&&effect?.visual==='damage'&&cardInfo(game.allCards[challenging]).effect==='bolt'&&!requiresEffectTarget(cardInfo(game.allCards[challenging]))),damage:effect?.amount,text:effect?.text,points:oldTarget&&source?{x1:source.x,y1:source.y,x2:oldTarget.x,y2:oldTarget.y}:undefined});
  sfx(!success?'miss':cardInfo(game.allCards[challenging]).kind==='spell'?'spell':'summon');
  schedule(()=>setFx(null),1020);
 }
 function launch(side:'ally'|'enemy',id:string,target:AttackTarget){
  if(!game||fx||game.victory||!canAttack(game,side,id))return;
  if(target.kind==='unit'){const line=side==='ally'?game.foes:game.allies;if(!line.some(u=>u.id===target.id&&exposed(line,u)))return;}
  if(target.kind==='hero'&&!canHitHero(game,side,id))return;
  const targetId=target.kind==='hero'?(side==='ally'?'enemy-hero':'ally-hero'):target.id;
  const from=pointFor(id),to=pointFor(targetId);
  const unit=(side==='ally'?game.allies:game.foes).find(u=>u.id===id)!;
  setFx({key:++seq.current,type:'attack',fromId:id,targetId,side,damage:unit.attack,retaliation:target.kind==='unit'?(side==='ally'?game.foes:game.allies).find(u=>u.id===target.id)?.attack:undefined,points:from&&to?{x1:from.x,y1:from.y,x2:to.x,y2:to.y}:undefined});
  setSelected(null);sfx(side==='ally'?'attack':'enemy');
  schedule(()=>sfx('hit'),320);
  schedule(()=>{setGame(prev=>prev?attack(prev,side,id,target):prev);setFx(null);},580);
 }
 function selectAttacker(id:string){if(!game||!playable||!canAttack(game,'ally',id))return;setSelected(prev=>prev===id?null:id);sfx('select');}

 function beginHandDrag(id:string,event:ReactPointerEvent<HTMLButtonElement>){
  if(event.button!==0||!game||!playable||!canChallenge(game,id).ok)return;
  event.preventDefault();const el=event.currentTarget,rect=el.getBoundingClientRect();pointerCleanup.current?.();pointerActive.current=true;
  const ghost=el.cloneNode(true) as HTMLElement;ghost.classList.add('md22-card-ghost');ghost.classList.remove('md22-hover');
  Object.assign(ghost.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`,bottom:'auto',transform:'rotate(0deg) scale(1.05)',zIndex:'10030'});
  document.body.appendChild(ghost);el.classList.add('md22-drag-origin');const origin={x:event.clientX,y:event.clientY};let x=event.clientX,y=event.clientY;
  const zone=boardRef.current?.querySelector<HTMLElement>('.md31-player-rows');const isMinion=cardInfo(game.allCards[id]).kind==='minion';zone?.classList.add('md22-drop-active');if(isMinion)zone?.classList.add('md25-placement-active');
  const info=cardInfo(game.allCards[id]);
  const stopAim=info.kind==='spell'&&requiresEffectTarget(info)?aimCard(id,el):()=>{};
  const move=(e:globalThis.PointerEvent)=>{x=e.clientX;y=e.clientY;ghost.style.left=`${x-(origin.x-rect.left)}px`;ghost.style.top=`${y-(origin.y-rect.top)}px`;
   const angle=Math.max(-10,Math.min(10,(x-origin.x)*.04));ghost.style.transform=`rotate(${angle}deg) scale(1.06)`;
   const hit=zone?.getBoundingClientRect(),inside=!!hit&&x>=hit.left&&x<=hit.right&&y>=hit.top&&y<=hit.bottom;zone?.classList.toggle('md22-drop-hover',inside);zone?.querySelectorAll('.md25-drop-hover').forEach(n=>n.classList.remove('md25-drop-hover'));if(isMinion&&inside){const target=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-ally-slot]');if(target?.dataset.allySlot!==undefined&&!game.allies.some((u,i)=>(u.slot??i)===Number(target.dataset.allySlot)))target.classList.add('md25-drop-hover');}
  };
  const cleanup=()=>{stopAim();window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);el.classList.remove('md22-drag-origin');zone?.classList.remove('md22-drop-active','md22-drop-hover','md25-placement-active');zone?.querySelectorAll('.md25-drop-hover').forEach(n=>n.classList.remove('md25-drop-hover'));pointerCleanup.current=null;pointerActive.current=false;};
  const up=(e:globalThis.PointerEvent)=>{const target=zone?.getBoundingClientRect();
   const info=game.allCards[id]&&cardInfo(game.allCards[id]);const slotEl=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-ally-slot]');const desiredSlot=slotEl?Number(slotEl.dataset.allySlot):undefined;const validSlot=desiredSlot!==undefined&&!game.allies.some((u,i)=>(u.slot??i)===desiredSlot);
   const targetEl=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-battle-id]');
   const targetId=targetEl?.dataset.battleId;
   const spellDrop=info?.kind==='spell'&&requiresEffectTarget(info)&&!!targetId&&((info.effect==='heal'&&(targetId==='ally-hero'||game.allies.some(u=>u.id===targetId)))||(info.effect==='bolt'&&((targetId==='enemy-hero'&&!info.unitOnly)||game.foes.some(u=>!u.hidden&&u.id===targetId))));
   const good=e.type!=='pointercancel'&&(spellDrop||(info?.kind==='minion'?validSlot:!!target&&e.clientX>=target.left&&e.clientX<=target.right&&e.clientY>=target.top&&e.clientY<=target.bottom));
   if(e.type!=='pointercancel'&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<9){cleanup();ghost.remove();tryCard(id);return;}
   cleanup();
   if(spellDrop&&good){ghost.remove();tryCard(id,targetId==='enemy-hero'||targetId==='ally-hero'?{kind:'hero'}:{kind:'unit',id:targetId!});return;}
   const landing=spellDrop?targetEl?.getBoundingClientRect():info?.kind==='minion'&&validSlot?slotEl?.getBoundingClientRect():target;const dx=good&&landing?landing.left+landing.width/2-(x-(origin.x-rect.left)+rect.width/2):rect.left-(x-(origin.x-rect.left));
   const dy=good&&landing?landing.top+landing.height/2-(y-(origin.y-rect.top)+rect.height/2):rect.top-(y-(origin.y-rect.top));
   ghost.animate([{transform:'translate(0,0) scale(1.05)',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(${good?.5:1})`,opacity:good?.08:1}],{duration:good?225:280,easing:'cubic-bezier(.25,.75,.25,1)',fill:'forwards'}).finished.catch(()=>{}).then(()=>{ghost.remove();if(good)tryCard(id,spellDrop?(targetId==='enemy-hero'||targetId==='ally-hero'?{kind:'hero'}:{kind:'unit',id:targetId!}):undefined,info?.kind==='minion'?desiredSlot:undefined);});
  };
  pointerCleanup.current=()=>{cleanup();ghost.remove();};window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
 }
 function beginAttackDrag(id:string,event:ReactPointerEvent<HTMLButtonElement>){
  if(event.button!==0||!game||!playable||!canAttack(game,'ally',id))return;
  event.preventDefault();pointerCleanup.current?.();pointerActive.current=true;
  const rect=event.currentTarget.getBoundingClientRect();const start={x:rect.left+rect.width/2,y:rect.top+rect.height/2};const source=game.allies.find(u=>u.id===id)!;
  const stopAim=aimFromBoard(game,event.currentTarget,'attack',source.attack,canHitHero(game,'ally',id));
  const ghost=document.createElement('div');ghost.className='md22-attack-ghost';const icon=document.querySelector('[data-battle-id="'+CSS.escape(source.id)+'"] .md-unit-art');if(icon)ghost.append(icon.cloneNode(true));else ghost.textContent=source.art.split('|')[0];document.body.appendChild(ghost);
  const board=boardRef.current;const line=board?.querySelector<SVGSVGElement>('svg.md22-drag-line');
  const move=(e:globalThis.PointerEvent)=>{ghost.style.left=`${e.clientX}px`;ghost.style.top=`${e.clientY}px`;
   if(line&&board){const base=board.getBoundingClientRect();line.innerHTML=`<line x1="${start.x-base.left}" y1="${start.y-base.top}" x2="${e.clientX-base.left}" y2="${e.clientY-base.top}" stroke="#ffe28a" stroke-width="6" stroke-linecap="round"/><circle cx="${e.clientX-base.left}" cy="${e.clientY-base.top}" r="9" fill="#ffe28a"/>`;}
   board?.querySelectorAll('.md22-target-hover').forEach(n=>n.classList.remove('md22-target-hover'));const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-battle-id]');if(hit&&(hit.dataset.battleId==='enemy-hero'&&canHitHero(game,'ally',id)||game.foes.some(u=>u.id===hit.dataset.battleId&&exposed(game.foes,u))))hit.classList.add('md22-target-hover');
  };
  const cleanup=()=>{stopAim();window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);ghost.remove();if(line)line.innerHTML='';board?.querySelectorAll('.md22-target-hover').forEach(n=>n.classList.remove('md22-target-hover'));pointerActive.current=false;pointerCleanup.current=null;};
  const up=(e:globalThis.PointerEvent)=>{const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-battle-id]');const targetId=hit?.dataset.battleId;cleanup();if(e.type==='pointercancel')return;
   if(targetId==='enemy-hero'&&canHitHero(game,'ally',id))launch('ally',id,{kind:'hero'});else if(targetId&&game.foes.some(u=>u.id===targetId))launch('ally',id,{kind:'unit',id:targetId});else if(Math.hypot(e.clientX-event.clientX,e.clientY-event.clientY)<9)selectAttacker(id);
  };
  pointerCleanup.current=cleanup;window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  move(event.nativeEvent);
 }
 function enemyTurn(){if(!game||!playable)return;setSelected(null);setPhase('enemy');setGame(beginEnemyTurn(game));sfx('turn');}
 useEffect(()=>{
  if(phase!=='enemy'||!game||fx)return;
  const timer=window.setTimeout(()=>{
   if(game.victory){setPhase('player');return;}
   const action=chooseEnemyAttack(game);
   if(action)launch('enemy',action.attackerId,action.target);
   else{setGame(nextPlayerTurn(game));setPhase('player');playDuelSound('turn',sounds);}
  },580);
  return ()=>window.clearTimeout(timer);
 // A atualização de game/fx avança uma ação inimiga por vez.
 },[phase,game,fx]);
 useEffect(()=>{if(game?.victory){playDuelSound(game.victory==='win'?'win':'lose',sounds);}},[game?.victory]);
 // A seleção de alvos não pode deixar o jogador preso no estado de uma carta.
 useEffect(()=>{
  if(!game)return;
  const onCancel=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||phase!=='player')return;
   if(!pointerActive.current&&!challenging&&!placingCard&&!targetingSpell&&!selected)return;
   event.preventDefault();pointerCleanup.current?.();setChallenging(null);setTargetingSpell(null);setSpellTarget(null);
   setPlacingCard(null);setChosenSlot(null);setSelected(null);setHoverCard(null);setRightHeld(null);
  };
  window.addEventListener('keydown',onCancel);
  return ()=>window.removeEventListener('keydown',onCancel);
 },[game,phase,challenging,placingCard,targetingSpell,selected]);

 const cast=challenging&&game?game.allCards[challenging]:null;
 const castInfo=cast?cardInfo(cast):null;
 const heal=castInfo?.effect==='heal';
 const castTarget=spellTarget?.kind==='unit'&&game?[...game.allies,...game.foes].find(u=>u.id===spellTarget.id)?.name:spellTarget?.kind==='hero'?(heal?'Seu herói':'Comandante das Sombras'):null;
 const action=castTarget?(heal?'Curar ':'Atingir ')+castTarget:castInfo?.kind==='minion'?'Invocar na '+((chosenSlot??0)>=5?'retaguarda':'frente'):'Lançar magia';
 return <div className="md-page"><header className="md-heading"><div><span className="md-eyebrow">MNEMOWORLD · MNEMODUEL V3.4.1</span><h1>Mnemo<span>Duel</span> ✧</h1><p>Responda flashcards, invoque criaturas e escolha quem ataca quem. O inimigo também joga!</p></div><div className="md-heading-right"><button type="button" onClick={()=>setSounds(v=>!v)} className="md-sound" title="Ativar/desativar efeitos sonoros">{sounds?'🔊 Sons ligados':'🔇 Sem som'}</button></div></header>
 {!game?(battleCardIds.length ? <section className="md30-ready-session"><span className="md-eyebrow">⚔ LOTE ESCOLHIDO NA BIBLIOTECA</span><h2>Seu próximo duelo está pronto.</h2><p>Você selecionou {battleCardIds.length} flashcards pendentes na biblioteca normal. Responda com Errei, Difícil, Bom ou Fácil.</p><div><button className="md-primary" onClick={start}>⚔ Entrar na batalha ({battleCardIds.length})</button><button className="md-ghost" onClick={onChooseFromLibrary}>← Alterar seleção na biblioteca</button></div></section> : draftOpen&&currentDraft?<ArenaDraftScreen draft={currentDraft} cards={sourceCards} onChoose={pickDraft} onBonus={bonusDraft} onBack={()=>setDraftOpen(false)} onPlay={openBattleSetup}/>:<section className="md-lobby"><div className="md-lobby-text"><span className="md-eyebrow">🃏 MNEMODUEL · OFICINA PERMANENTE</span><h2>Uma pergunta.<br/><em>Uma carta.</em></h2><p>Este é o único modo de duelo: suas perguntas viram criaturas e magias únicas, que ficam salvas para sempre no baralho correspondente.</p><label>Escolha seu baralho de estudos<select value={deckId} onChange={e=>{setDeckId(e.target.value);setDraftOpen(false);}}><option value="all">Toda a biblioteca</option>{deckChoices.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><div className="mda-lobby-config"><p>Para cada flashcard surgem <b>três ofertas de custo e função variados</b>. Você escolhe uma, e ela continua vinculada àquela pergunta em todas as partidas.</p><p className="mda-lobby-rule">A cada 5 a 10 escolhas, desbloqueie uma moldura cosmética.</p><div className="mda-draft-summary"><span>📚 {sourceCards.length} perguntas disponíveis</span>{currentDraft&&<span>🃏 {arenaProgress(currentDraft)}/{currentDraft.cardIds.length} cartas permanentes</span>}</div><div className="md-lobby-buttons"><button type="button" className="md-primary" onClick={createOrOpenDraft} disabled={!sourceCards.length}>{currentDraft?(arenaComplete(currentDraft)?'🃏 Ver coleção de cartas':'🃏 Continuar criando cartas'):'🃏 Criar minhas cartas'}</button><button type="button" className="md-ghost" onClick={openBattleSetup}>📚 Escolher flashcards na biblioteca</button></div>{!sourceCards.length&&<small className="md-warning">Crie ou importe flashcards primeiro para gerar cartas.</small>}</div><small>As respostas permanecem ocultas durante a seleção. As batalhas usam cartões pendentes e as notas Errei, Difícil, Bom e Fácil atualizam o FSRS.</small></div><ArenaPreview/></section>):<div className={`md22-fullscreen mw-arena ${handClosed?"mw-folded":""}`}>
 <div className="md-top-strip"><div><span className="md-eyebrow">{phase==='player'?'✦ SEU TURNO':'☾ TURNO INIMIGO'}</span><strong>Rodada {game.turn}</strong></div><span>{phase==='player'?'Escolha um lacaio pronto e depois o alvo':'O adversário está pensando e atacando...'}</span><div className="md22-top-actions"><button type="button" className="md-ghost mw-hand-toggle" aria-controls="player-hand" aria-expanded={!handClosed} onClick={()=>{setHandClosed(!handClosed);setHoverCard(null);setRightHeld(null);}}>{handClosed?'Mostrar mão':'Recolher mão'}</button>{(targetingSpell||placingCard||selected)&&<button className="aim-action" onClick={()=>{setTargetingSpell(null);setPlacingCard(null);setChosenSlot(null);setSpellTarget(null);setSelected(null);}}>Cancelar</button>}<button type="button" onClick={()=>setSounds(v=>!v)} className="md-sound">{sounds?'🔊 Som':'🔇 Sem som'}</button><button type="button" className="md-ghost" onClick={()=>{exit();onExitSession?.();}}>← Novo duelo</button></div></div>
 <div className="md-board" ref={boardRef}>
  <div className="md-board-inner-glow"/><div className="md27-board-pile md27-left"><DeckPile count={game.drawPile.length}/></div><div className="md27-board-pile md27-right"><DeckPile count={game.enemyDeckCount} enemy/></div><div className="md22-ambient" aria-hidden="true"><span className="md22-ring"/>{Array.from({length:26},(_,i)=><i key={i} style={{left:`${(i*37+11)%98}%`,top:`${(i*23+19)%90}%`,animationDelay:`${-i*.27}s`,animationDuration:`${3+i%6}s`}}/>)}</div><svg className="md22-drag-line" aria-hidden="true"/>
  <div className="md-hero-line md-enemy-line md34-enemy-line">
   <div className="md34-enemy-description"><span className="md-side-title">COMANDANTE DAS SOMBRAS</span><small>Inimigo · {game.foes.length} lacaios</small></div>
   <div className="md34-centered-hand" aria-label={`${game.enemyHandCount} cartas ocultas na mão do inimigo`}><span className="md34-hand-label">MÃO INIMIGA · {game.enemyHandCount}</span><div className="md-enemy-cardbacks">{Array.from({length:game.enemyHandCount},(_,i)=><span key={i} className="md25-enemy-hand-card" title="Carta oculta do oponente"><CardBack compact/></span>)}</div></div>
   <div className="md34-enemy-hp-panel"><Mana enemy amount={game.enemyMana} maximum={game.maxMana}/><button type="button" data-battle-id="enemy-hero" title="Comandante inimigo. Ataque quando o caminho na coluna estiver livre." onClick={()=>{if(targetingSpell&&playable&&cardInfo(game.allCards[targetingSpell]).effect==='bolt'&&!cardInfo(game.allCards[targetingSpell]).unitOnly)beginSpellQuestion(targetingSpell,{kind:'hero'});else if(selected&&playable)launch('ally',selected,{kind:'hero'});}} className={`md-hero ${selected&&!canHitHero(game,'ally',selected)?'md31-shielded':''} md-enemy-hero ${((selected&&canHitHero(game,'ally',selected))||(targetingSpell&&cardInfo(game.allCards[targetingSpell]).effect==='bolt'&&!cardInfo(game.allCards[targetingSpell]).unitOnly))&&playable?'md-targetable md32-valid-target':''} ${fx?.targetId==='enemy-hero'?'md-impact':''}`}><span className="hero-face">👁️</span><span className="dock-hp">♥ {game.enemyHp}</span></button></div>
  </div>
  <div className="md31-enemy-rows">{(['rear','front'] as const).map((row)=><div key={row} className={`md-lane md-foe-lane md31-battle-row md31-${row}`}><span className="md31-row-tag">{row==='front'?'🛡️ FRENTE INIMIGA':'RETAGUARDA INIMIGA'}</span>{Array.from({length:5},(_,i)=>{const slot=i+(row==='front'?0:5),u=game.foes.find(unit=>unit.slot===slot);return u?<Minion key={u.id} unit={u} selected={false} targetable={((!!selected&&exposed(game.foes,u))||(!!targetingSpell&&!u.hidden&&cardInfo(game.allCards[targetingSpell]).effect==='bolt'))&&playable} attacking={fx?.fromId===u.id} impacted={fx?.type==='attack'&&fx?.targetId===u.id} summoning={fx?.type==='summon'&&fx?.targetId===u.id} onClick={()=>{if(targetingSpell&&playable&&cardInfo(game.allCards[targetingSpell]).effect==='bolt')beginSpellQuestion(targetingSpell,{kind:'unit',id:u.id});else if(selected&&playable)launch('ally',selected,{kind:'unit',id:u.id});}}/>:<span key={slot} className="md-slot"/>;})}</div>)}</div>
  <div className="md-midline"><span>✧</span><b>{phase==='enemy'?'O INIMIGO REVIDA':'MEMÓRIA CONTRA SOMBRAS'}</b><span>✧</span></div>
  <div className="md31-player-rows">{(['front','rear'] as const).map(row=><div key={row} className={`md-lane md-ally-lane md31-battle-row md31-${row}`}><span className="md31-row-tag">{row==='front'?'🛡️ SUA FRENTE':'SUA RETAGUARDA'}</span>{Array.from({length:5},(_,i)=>{const slot=i+(row==='front'?0:5),u=game.allies.find(unit=>unit.slot===slot);return u?<Minion key={u.id} slotIndex={slot} unit={u} selected={selected===u.id} targetable={!!targetingSpell&&playable&&cardInfo(game.allCards[targetingSpell]).effect==='heal'} attacking={fx?.fromId===u.id} impacted={fx?.type==='attack'&&fx?.targetId===u.id} summoning={fx?.type==='summon'&&fx?.targetId===u.id} onClick={()=>{if(placingCard)return;if(targetingSpell&&cardInfo(game.allCards[targetingSpell]).effect==='heal'){beginSpellQuestion(targetingSpell,{kind:'unit',id:u.id});return;}if(!pointerActive.current)selectAttacker(u.id);}} onPointerDown={e=>{if(!placingCard&&!targetingSpell)beginAttackDrag(u.id,e);}}/>:<button type="button" key={slot} data-ally-slot={slot} className={`md-slot md25-place-slot ${placingCard?'md25-choose-slot':''}`} onClick={()=>selectSlot(slot)} title={placingCard?`Invocar na ${row==='front'?'frente':'retaguarda'}, posição ${i+1}`:`Posição livre`}>{placingCard?<><span>✦</span><b>JOGAR AQUI</b><small>{row==='front'?'Frente':'Atrás'} {i+1}</small></>:lossAt(game,slot)?<small className="fallen-note">{lossAt(game,slot)}</small>:null}</button>;})}</div>)}</div>
  <div className="md-hero-line md-player-line"><button type="button" data-battle-id="ally-hero" title="Seu herói: Guardião do Conhecimento. Clique para receber cura quando estiver destacado." onClick={()=>{if(targetingSpell&&playable&&cardInfo(game.allCards[targetingSpell]).effect==='heal')beginSpellQuestion(targetingSpell,{kind:'hero'});}} className={`md-hero md-ally-hero ${targetingSpell&&playable&&cardInfo(game.allCards[targetingSpell]).effect==='heal'?'md-targetable md32-valid-target':''} ${fx?.targetId==='ally-hero'?'md-impact':''}`}><span className="hero-face">🧙</span><span className="dock-name">Guardião do Conhecimento<span className="dock-hp">♥ {game.playerHp}</span></span><Mana amount={game.mana} maximum={game.maxMana}/></button></div>
  {fx?.type==='attack'&&fx.points&&<svg key={fx.key} className={`md-attack-trace ${fx.side==='enemy'?'md-hostile-trace':''}`} aria-hidden="true"><defs><marker id="md-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="currentColor"/></marker></defs><line x1={fx.points.x1} y1={fx.points.y1} x2={fx.points.x2} y2={fx.points.y2} markerEnd="url(#md-arrow)"/></svg>}
  {fx?.type==='attack'&&fx.points&&<div key={`fly-${fx.key}`} className="md22-flying" style={{left:fx.points.x1,top:fx.points.y1,'--dx':`${fx.points.x2-fx.points.x1}px`,'--dy':`${fx.points.y2-fx.points.y1}px`} as CSSProperties}><LookArt art={[...game.allies,...game.foes].find(u=>u.id===fx.fromId)?.art||'⚔️'}/></div>}
  {fx?.type==='attack'&&fx.points&&<div className="md22-impact-ring" key={`ring-${fx.key}`} style={{left:fx.points.x2,top:fx.points.y2}}/>}
  {fx?.type==='attack'&&fx.points&&<div className="md-hit-number" key={`hit-${fx.key}`} style={{left:fx.points.x2,top:fx.points.y2}}>−{fx.damage}</div>}
  {fx?.type==='attack'&&fx.points&&fx.retaliation!==undefined&&<div key={`counter-${fx.key}`} className="md-hit-number" style={{left:fx.points.x1,top:fx.points.y1}}>−{fx.retaliation}</div>}
  {fx?.type==='spell'&&fx.visual&&fx.points&&<>
  <div key={`sigil-${fx.key}`} className={`md34-react-cast md34-${fx.visual}`} style={{left:fx.points.x1,top:fx.points.y1}}/>
  <svg className={`md34-react-trail md34-${fx.visual}`} aria-hidden="true" key={`trail-${fx.key}`}><path d={`M ${fx.points.x1} ${fx.points.y1} Q ${(fx.points.x1+fx.points.x2)/2} ${(fx.points.y1+fx.points.y2)/2-65} ${fx.points.x2} ${fx.points.y2}`} pathLength="100"/></svg>
  <div key={`magic-${fx.key}`} className={`md34-react-orb md34-${fx.visual}`} style={{left:fx.points.x1,top:fx.points.y1,'--dx':`${fx.points.x2-fx.points.x1}px`,'--dy':`${fx.points.y2-fx.points.y1}px`,'--hdx':`${(fx.points.x2-fx.points.x1)*.5}px`,'--hdy':`${(fx.points.y2-fx.points.y1)*.47-50}px`} as CSSProperties}>{fx.visual==='heal'?'💚':fx.visual==='damage'?'🔥':fx.visual==='draw'?'📜':'✨'}</div>
  <div key={`halo-${fx.key}`} className={`md34-react-hit md34-${fx.visual}`} style={{left:fx.points.x2,top:fx.points.y2}}/>
  {Array.from({length:14},(_,i)=><i key={`spark-${fx.key}-${i}`} className={`md34-react-particle md34-${fx.visual}`} style={{left:fx.points!.x2,top:fx.points!.y2,'--px':`${Math.cos(i*Math.PI*2/14)*(29+i%5*12)}px`,'--py':`${Math.sin(i*Math.PI*2/14)*(29+i%5*12)}px`,'--delay':`${(i%4)*32}ms`} as CSSProperties}/>)}
 </>}
  {fx?.type==='spell'&&fx.visual&&fx.points&&<div key={`burst-${fx.key}`} className={`md32-magic-impact md32-${fx.visual}`} style={{left:fx.points.x2,top:fx.points.y2}}>{fx.visual==='heal'?`+${fx.damage||0} ♥`:fx.visual==='damage'?`−${fx.damage||0} 💥`:'✦'}</div>}
  {fx?.type==='spell'&&fx.random&&fx.points&&<div className="md34-random-target" style={{left:fx.points.x2,top:fx.points.y2}}>🎲 ALVO SORTEADO</div>}
  {fx&&fx.type!=='attack'&&<div key={fx.key} className={`md-burst md-burst-${fx.type}`}>{fx.type==='miss'?'↩':fx.type==='spell'?'✦':'✨'}<small>{fx.text}</small></div>}
 </div>
 <div className="md-toolbar"><div className="md-tip">{placingCard?'Escolha uma posição':targetingSpell?(cardInfo(game.allCards[targetingSpell]).effect==='heal'?'Escolha quem curar':'Escolha quem atingir'):selected?'Escolha quem atacar':''}</div><div className="md-toolbar-actions">{battleCardIds.length>0&&<span className="md31-fsrs-counter" title="Notas da batalha enviadas para atualização do FSRS e do histórico de revisões">🧠 FSRS {reviewedCount}/{battleCardIds.length}</span>}<button type="button" className="md29-flip-all md31-flip-all" onClick={()=>{setFlipAllHand(v=>!v);setFlippedCards(new Set());setRightHeld(null);}}>{flipAllHand?"↻ Ver artes":"↻ Virar todas"}</button><span>✅ {game.correct}</span><span>↩ {game.returned}</span><span>⬟ {game.drawPile.length}</span><button type="button" className="md-end-turn" disabled={!playable||!!challenging||!!targetingSpell||!!placingCard} onClick={enemyTurn}>Encerrar turno ➜</button></div></div>
 <section id="player-hand" className="md-hand-zone" hidden={handClosed}><div className="md-hand-heading"><div><h2>Sua mão</h2><p>Segure o botão direito em uma carta para ver a pergunta. Soltou, ela volta. Clique em ↻ para fixar.</p></div><div className="md29-hand-actions"><button type="button" className="md29-flip-all" onClick={()=>{setFlipAllHand(v=>!v);setFlippedCards(new Set());setRightHeld(null);}}>{flipAllHand?"↻ Mostrar todas as artes":"↻ Ver todos os versos"}</button></div></div><div className="md-hand" onPointerMove={handPointerMove} onPointerLeave={()=>{if(!pointerActive.current&&!rightHeld)setHoverCard(null);}} onContextMenu={e=>e.preventDefault()}> {game.hand.length?game.hand.map((id,i)=>{const c=game.allCards[id];const n=game.hand.length,half=(n-1)/2,offset=(i-half)*Math.min(102,Math.max(57,(window.innerWidth-230)/Math.max(1,n-1))),rotate=(i-half)*9,bottom=24-Math.abs(i-half)*12;return c?<HandCard key={id} card={c} flipped={rightHeld===id||(flipAllHand?!flippedCards.has(id):flippedCards.has(id))} onFlip={()=>setFlippedCards(old=>{const next=new Set(old);if(next.has(id))next.delete(id);else next.add(id);return next;})} style={{left:`calc(50% + ${offset}px - 92px)`,bottom,transform:`rotate(${rotate}deg)`,zIndex:20+i}} disabled={!playable||!canChallenge(game,id).ok} affordable={playable&&game.mana>=cardInfo(c).cost} onClick={()=>tryCard(id)} onPointerDown={e=>{if(!handRightDown(id,e))beginHandDrag(id,e)}} hovered={hoverCard===id}/>:null;}):<div className="md-empty-hand">Sua mão está vazia. Encerre o turno para comprar novas cartas.</div>}</div>{hoverCard&&game.allCards[hoverCard]&&(()=>{const c=game.allCards[hoverCard],info=cardInfo(c);return <aside className="md22-inspect"><small>{rarityName[info.rarity]} · {info.kind==='spell'?'Magia':'Lacaio'} · Mana {info.cost}</small><strong>{c.arenaCard?.name||plain(c.front).slice(0,75)}</strong><p>{info.effectText||'Nenhuma habilidade especial.'}</p>{c.arenaCard&&<p>{plain(c.front).slice(0,80)}</p>}<small>{info.kind==='minion'?`⚔ ${info.attack}  ♥ ${info.hp}`:'✦ Efeito instantâneo'} · Responda para revelar a solução.</small></aside>})()}</section>
 <div className="md-log"><span className="md-eyebrow">DIÁRIO DE BATALHA</span>{game.events.slice(0,4).map((entry,i)=><p key={i}>{entry}</p>)}</div>
   {battleCardIds.length>0&&reviewedCount>=battleCardIds.length&&<div className="md30-session-complete"><div><span>📚</span><h2>Lote concluído!</h2><p>Você respondeu os {battleCardIds.length} flashcards escolhidos. Pode selecionar os próximos 30 pendentes na mesma biblioteca, sem repetir esta leva.</p><button type="button" className="md-primary" onClick={()=>{exit();onChooseFromLibrary?.();}}>📚 Selecionar próximos 30</button><button type="button" className="md-ghost" onClick={()=>{exit();onExitSession?.();}}>Voltar ao MnemoDuel</button></div></div>}
{game.victory&&<div className="md-result-backdrop"><div className="md-result"><span>{game.victory==='win'?'🏆':'🛡️'}</span><h2>{game.victory==='win'?'Vitória do conhecimento!':'Derrota na arena'}</h2><p>{game.correct} respostas corretas de {game.answered}. {game.returned} cartas retornaram ao baralho.</p><div><button className="md-primary" onClick={()=>{if(onChooseFromLibrary){exit();onChooseFromLibrary();}else start();}}>Escolher novo duelo</button><button className="md-ghost" onClick={()=>{exit();onChooseFromLibrary?.();}}>📚 Continuar com os pendentes</button><button className="md-ghost" onClick={()=>{exit();onExitSession?.();}}>Sair</button></div></div></div>}
 </div>}
 {selectedCard&&game&&!game.victory&&<DuelQuiz key={`${selectedCard.id}-${game.answered}`} name={cast?.arenaCard?.name||"Jogar carta"} action={`${action} · ${castInfo?.cost} mana`} card={selectedCard} onResolve={resolve} onClose={()=>setChallenging(null)}/>}
 </div>;
}
