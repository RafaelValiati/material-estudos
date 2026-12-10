/** MnemoDuel V2.8: one permanent gameplay card per real flashcard.
 * Cosmetic and gameplay bonuses are saved against the original study card ID.
 * The underlying study card and FSRS schedule are never changed here.
 */
import type {CardInfo,DuelCard,Rarity} from './duelEngine';
import {strategicOffers} from './arenaBalance';
export {strategicOffers,manaCounts,opponentDeck,playOpponent} from './arenaBalance';
export type ArenaOption = CardInfo & {key:string;name:string;family:string};
export type ArenaBonusId = 'golden'|'lunar'|'jade';
export type ArenaBonus = {id:ArenaBonusId;label:string;description:string;icon:string};
export type ArenaDraft = {
 version:3;scopeId:string;scopeName:string;createdAt:number;
 cardIds:string[];offers:Record<string,ArenaOption[]>;picks:Record<string,ArenaOption>;
 dry?:number;nextBonusAt:number;bonusRound:number;pendingBonus?:{seed:number;at:number};
 bonusHistory:Record<string,ArenaBonusId[]>;
};
export const ARENA_STORAGE_KEY='mnemoworld.arena.decks.strategy1';
export const ARENA_GLOBAL_KEY='mnemoworld.arena.question.cards.strategy1';
export const ARENA_COPIES=1;
export const ARENA_DECK_SIZES=[] as const;
export const MIN_PLAY_CARDS=10;
export const rarityLabels:Record<Rarity,string>={common:'Comum',rare:'Rara',epic:'Épica',legendary:'Lendária'};
function shuffle<T>(items:T[],rng:()=>number){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function bonusGap(rng:()=>number){return 5+Math.floor(rng()*6);}
type ArenaGlobal={picks:Record<string,ArenaOption>;bonusHistory:Record<string,ArenaBonusId[]>};
function globalCards():ArenaGlobal{
 try{const raw=localStorage.getItem(ARENA_GLOBAL_KEY);if(!raw)return {picks:{},bonusHistory:{}};
  const data=JSON.parse(raw) as ArenaGlobal;return {picks:data?.picks&&typeof data.picks==='object'?data.picks:{},bonusHistory:data?.bonusHistory&&typeof data.bonusHistory==='object'?data.bonusHistory:{}};
 }catch{return {picks:{},bonusHistory:{}};}
}
function inheritGlobal(draft:ArenaDraft):ArenaDraft{
 const catalog=globalCards(),picks={...draft.picks},bonusHistory={...draft.bonusHistory};let changed=false;
 for(const id of draft.cardIds){
  const chosen=catalog.picks[id];if(chosen&&JSON.stringify(picks[id])!==JSON.stringify(chosen)){picks[id]={...chosen};changed=true;}
  if(catalog.bonusHistory[id]&&JSON.stringify(bonusHistory[id])!==JSON.stringify(catalog.bonusHistory[id])){bonusHistory[id]=[...catalog.bonusHistory[id]];changed=true;}
 }
 return changed?{...draft,picks,bonusHistory,nextBonusAt:Math.max(draft.nextBonusAt,Object.keys(picks).length+1)}:draft;
}
/** Guarantee one canonical card per flashcard across 'Toda a biblioteca' and every subdeck. */
export function reconcileArenaDrafts(drafts:Record<string,ArenaDraft>,priorityScope?:string):Record<string,ArenaDraft>{
 const global=globalCards(),picks={...global.picks},bonusHistory={...global.bonusHistory};
 for(const d of Object.values(drafts)){for(const [id,pick] of Object.entries(d.picks))if(!picks[id])picks[id]=pick;
  for(const [id,history] of Object.entries(d.bonusHistory))if(!bonusHistory[id])bonusHistory[id]=history;}
 if(priorityScope&&drafts[priorityScope]){Object.assign(picks,drafts[priorityScope].picks);Object.assign(bonusHistory,drafts[priorityScope].bonusHistory);}
 let changed=false;const result:Record<string,ArenaDraft>={};
 for(const [scope,d] of Object.entries(drafts)){
  let different=false;const scopedPicks={...d.picks},scopedHistory={...d.bonusHistory};
  for(const id of d.cardIds){if(picks[id]&&JSON.stringify(scopedPicks[id])!==JSON.stringify(picks[id])){scopedPicks[id]={...picks[id]};different=true;}
   if(bonusHistory[id]&&JSON.stringify(scopedHistory[id])!==JSON.stringify(bonusHistory[id])){scopedHistory[id]=[...bonusHistory[id]];different=true;}}
  const normalized=different?{...d,picks:scopedPicks,bonusHistory:scopedHistory}:d;result[scope]=normalized;changed||=different;
 }
 return changed?result:drafts;
}
export function makeArenaDraft(cards:DuelCard[],scopeId:string,scopeName:string,_size?:number,rng:()=>number=Math.random):ArenaDraft{
 const ids=shuffle([...new Set(cards.map(c=>c.id))],rng);
 const offers:Record<string,ArenaOption[]>={};if(ids.length)offers[ids[0]]=strategicOffers([],0,rng);
 const base:ArenaDraft={version:3,scopeId,scopeName,createdAt:Date.now(),cardIds:ids,offers,picks:{},nextBonusAt:bonusGap(rng),bonusRound:0,bonusHistory:{}};
 const hydrated=inheritGlobal(base),first=arenaNextCardId(hydrated);
 if(first&&!hydrated.offers[first])hydrated.offers[first]=strategicOffers(Object.values(hydrated.picks),0,rng);
 return {...hydrated,nextBonusAt:Math.max(hydrated.nextBonusAt,arenaProgress(hydrated)+bonusGap(rng))};
}
/** Adds newly imported study cards without changing previously chosen cards or their offers. */
export function ensureArenaDraft(draft:ArenaDraft,cards:DuelCard[],rng:()=>number=Math.random):ArenaDraft{
 const available=new Set(cards.map(card=>card.id));
 const kept=draft.cardIds.filter(id=>available.has(id));
 const existing=new Set(kept);
 const added=[...available].filter(id=>!existing.has(id));
 let current=draft;
 if(kept.length!==draft.cardIds.length||added.length){
  const cardIds=[...kept,...shuffle(added,rng)];
  const retain=<T,>(entries:Record<string,T>)=>Object.fromEntries(Object.entries(entries).filter(([id])=>available.has(id)));
  const picks=retain(draft.picks),removed=Object.keys(draft.picks).length-Object.keys(picks).length;
  current={...draft,cardIds,picks,offers:retain(draft.offers),bonusHistory:retain(draft.bonusHistory),
   nextBonusAt:Math.max(1,draft.nextBonusAt-removed),pendingBonus:Object.keys(picks).length?draft.pendingBonus:undefined};
 }
 current=inheritGlobal(current);
 const first=arenaNextCardId(current);
 if(!first||current.offers[first]?.length)return current;
 return {...current,offers:{...current.offers,[first]:strategicOffers(Object.values(current.picks),current.dry??0,rng)}};
}
export function arenaProgress(draft:ArenaDraft){return draft.cardIds.filter(id=>Boolean(draft.picks[id])).length;}
export function arenaNextCardId(draft:ArenaDraft):string|undefined{return draft.cardIds.find(id=>!draft.picks[id]);}
export function arenaComplete(draft:ArenaDraft){return arenaProgress(draft)===draft.cardIds.length;}
export function arenaCanPlay(draft:ArenaDraft){return draft.cardIds.length>0&&!draft.pendingBonus&&arenaProgress(draft)>=Math.min(MIN_PLAY_CARDS,draft.cardIds.length);}
export function chooseArenaCard(draft:ArenaDraft,cardId:string,key:string,_custom?:ArenaOption,rng:()=>number=Math.random):ArenaDraft{
 if(draft.pendingBonus||!draft.cardIds.includes(cardId)||draft.picks[cardId])return draft;
 const option=draft.offers[cardId]?.find(o=>o.key===key);if(!option)return draft;
 const picks={...draft.picks,[cardId]:option};
 const amount=Object.keys(picks).length,atBonus=amount>=draft.nextBonusAt;
 const pendingBonus=atBonus?{seed:Math.floor(rng()*2**31),at:amount}:undefined;
 const nextId=draft.cardIds.find(id=>!picks[id]),offers={...draft.offers};
 const dry=draft.offers[cardId].some(c=>c.cost>=6)?0:(draft.dry??0)+1;
 if(nextId&&!offers[nextId])offers[nextId]=strategicOffers(Object.values(picks),dry,rng);
 return {...draft,picks,offers,pendingBonus,dry};
}
/** Existing choices are final: no deletion/reselection when a card is already associated to a question. */
export function undoArenaChoice(draft:ArenaDraft){return draft;}
/** One (not two) physical game card for each selected study flashcard. */
export function arenaCards(draft:ArenaDraft,cards:DuelCard[]):DuelCard[]{
 const lookup=new Map(cards.map(c=>[c.id,c]));return draft.cardIds.flatMap(id=>{
 const source=lookup.get(id),pick=draft.picks[id];return source&&pick?[{...source,studyCardId:id,arenaCard:{...pick}}]:[];
 });
}
export function maskArenaQuestion(front:string){return front.replace(/\{\{[^{}]+\}\}/g,'________').replace(/\s+/g,' ').trim();}
const finishes:ArenaBonus[]=[
 {id:'golden',label:'Ouro',description:'Moldura dourada',icon:'🌟'},
 {id:'lunar',label:'Luar',description:'Moldura violeta',icon:'🌙'},
 {id:'jade',label:'Jade',description:'Moldura verde',icon:'🍃'}
];
export function bonusOffersForCard(draft:ArenaDraft,cardId:string){return draft.pendingBonus&&draft.picks[cardId]?finishes:[];}
export function applyArenaBonus(draft:ArenaDraft,cardId:string,bonusId:ArenaBonusId,rng:()=>number=Math.random):ArenaDraft{
 if(!bonusOffersForCard(draft,cardId).some(b=>b.id===bonusId))return draft;
 const next={...draft.picks[cardId],finish:bonusId};
 const bonusHistory={...draft.bonusHistory,[cardId]:[...(draft.bonusHistory[cardId]||[]),bonusId]};
 return {...draft,picks:{...draft.picks,[cardId]:next},bonusHistory,
  nextBonusAt:arenaProgress(draft)+bonusGap(rng),bonusRound:draft.bonusRound+1,pendingBonus:undefined};
}
/** Legacy V2.7 drafts are migrated without resetting any finished associations. */
export function readArenaDrafts():Record<string,ArenaDraft>{
 try{
  for(const key of ['mnemoworld.arena.decks.v3','mnemoworld.arena.decks.v2','mnemoworld.arena.decks.v1','mnemoworld.arena.question.cards.v1']){
   if(localStorage.getItem(key)!==null)localStorage.removeItem(key);
  }
  const raw=localStorage.getItem(ARENA_STORAGE_KEY);
  if(!raw)return {};const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {};
  const result:Record<string,ArenaDraft>={};
  for(const [key,item] of Object.entries(parsed)){
   const d=item as Omit<ArenaDraft,'version'|'nextBonusAt'|'bonusRound'|'bonusHistory'> & {version:number;nextBonusAt?:number;bonusRound?:number;bonusHistory?:Record<string,ArenaBonusId[]>};if(!d||(d.version!==1&&d.version!==2&&d.version!==3)||d.scopeId!==key||!Array.isArray(d.cardIds)||!d.offers||!d.picks)continue;
   const ids=[...new Set(d.cardIds.filter(id=>typeof id==='string'))].slice(0,20000);
   const picks:Record<string,ArenaOption>=Object.fromEntries(ids.filter(id=>d.picks[id]).map(id=>[id,{effectTarget:'random' as const,...d.picks[id]}]));
   const completed=Object.keys(picks).length;
   result[key]={...d,version:3,cardIds:ids,picks,offers:{...d.offers},nextBonusAt:d.version===3&&typeof d.nextBonusAt==='number'&&Number.isFinite(d.nextBonusAt)?d.nextBonusAt:Math.max(5,completed+5),bonusRound:d.bonusRound||0,bonusHistory:d.bonusHistory||{},pendingBonus:d.version===3?d.pendingBonus:undefined};
  }return reconcileArenaDrafts(result);
 }catch{return {};}
}
export function writeArenaDrafts(drafts:Record<string,ArenaDraft>){
 try{
  const registry=globalCards();
  for(const d of Object.values(drafts)){
   for(const [id,pick] of Object.entries(d.picks))registry.picks[id]={...pick};
   for(const [id,bonus] of Object.entries(d.bonusHistory))registry.bonusHistory[id]=[...bonus];
  }
  localStorage.setItem(ARENA_GLOBAL_KEY,JSON.stringify(registry));
  localStorage.setItem(ARENA_STORAGE_KEY,JSON.stringify(drafts));
 }catch{/* private mode or disabled storage */}
}

export function exportArenaBackup(){
 return {version:2,drafts:readArenaDrafts(),registry:globalCards()};
}
function isRecord(value:unknown):value is Record<string,unknown>{
 return typeof value==='object'&&value!==null&&!Array.isArray(value);
}
export function restoreArenaBackup(value:unknown){
 if(isRecord(value)&&value.version===1)return; // Old backups restore study data only.
 if(!isRecord(value)||value.version!==2||!isRecord(value.drafts)||!isRecord(value.registry)
  ||!isRecord(value.registry.picks)||!isRecord(value.registry.bonusHistory))throw Error('Oficina inválida');
 for(const [scope,draft] of Object.entries(value.drafts)){
  if(!isRecord(draft)||draft.scopeId!==scope||draft.version!==3||!Array.isArray(draft.cardIds)
   ||!isRecord(draft.picks)||!isRecord(draft.offers)||!isRecord(draft.bonusHistory))throw Error('Coleção inválida');
 }
 const previous=localStorage.getItem(ARENA_STORAGE_KEY);
 localStorage.setItem(ARENA_STORAGE_KEY,JSON.stringify(value.drafts));
 try{localStorage.setItem(ARENA_GLOBAL_KEY,JSON.stringify(value.registry));}
 catch(error){
  if(previous===null)localStorage.removeItem(ARENA_STORAGE_KEY);
  else localStorage.setItem(ARENA_STORAGE_KEY,previous);
  throw error;
 }
}
