/** MnemoDuel V2.8: one permanent gameplay card per real flashcard.
 * Cosmetic and gameplay bonuses are saved against the original study card ID.
 * The underlying study card and FSRS schedule are never changed here.
 */
import type {CardInfo,DuelCard,Effect,CardKind,Rarity} from './duelEngine';

export type ArenaOption = CardInfo & {key:string;name:string;family:string};
export type ArenaBonusId = 'attack'|'health'|'balanced'|'discount'|'focus'|'greater-focus'|'golden';
export type ArenaBonus = {id:ArenaBonusId;label:string;description:string;icon:string};
export type ArenaDraft = {
 version:3;scopeId:string;scopeName:string;createdAt:number;
 cardIds:string[];offers:Record<string,ArenaOption[]>;picks:Record<string,ArenaOption>;
 nextBonusAt:number;bonusRound:number;pendingBonus?:{seed:number;at:number};
 bonusHistory:Record<string,ArenaBonusId[]>;
};
export const ARENA_STORAGE_KEY='mnemoworld.arena.decks.v3';
export const ARENA_GLOBAL_KEY='mnemoworld.arena.question.cards.v1';
export const ARENA_COPIES=1;
export const ARENA_DECK_SIZES=[] as const;
export const MIN_PLAY_CARDS=10;
const MINIONS:[string,string,string][]=[
 ['🦉','Coruja Astral','Corujas'],['🐺','Lobo da Aurora','Lobos'],['🐉','Dragão de Cristal','Dragões'],
 ['🦊','Raposa do Crepúsculo','Raposas'],['🦌','Cervo Estelar','Cervos'],['🦅','Águia das Brumas','Águias'],
 ['🐻','Urso Ancestral','Ursos'],['🦎','Salamandra Mística','Salamandras'],['🛡️','Guardião de Ferro','Guardiões'],
 ['🧙','Mago do Bosque','Magos'],['🌿','Ent da Primavera','Ents'],['🦁','Leão Solar','Leões']
];
const SPELLS:[string,string,string][]=[
 ['🔥','Chama Errante','Fogo'],['❄️','Nevasca Azul','Gelo'],['⚡','Raio Prismático','Raios'],
 ['🌙','Ritual Lunar','Luas'],['💚','Benção Silvestre','Natureza'],['📜','Conhecimento Perdido','Runas'],
 ['🌪️','Sopro da Tempestade','Ventos'],['☄️','Meteoro Arcano','Cosmos']
];
const effects:Effect[]=['none','bolt','heal','draw','buff'];
const ranks:Rarity[]=['common','rare','epic','legendary'];
export const rarityLabels:Record<Rarity,string>={common:'Comum',rare:'Rara',epic:'Épica',legendary:'Lendária'};
function choose<T>(items:T[],rng:()=>number){return items[Math.min(items.length-1,Math.floor(rng()*items.length))];}
function shuffle<T>(items:T[],rng:()=>number){const out=[...items];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function cardEffect(kind:CardKind,effect:Effect):string{
 if(effect==='none')return 'Sem efeito extra. Ocupa o campo e combate.';
 if(effect==='bolt')return kind==='spell'?'Causa 3 de dano em um inimigo aleatório.':'Ao entrar: causa 2 de dano em um inimigo.';
 if(effect==='heal')return kind==='spell'?'Cura 5 PV de um aliado ou do seu herói à sua escolha.':'Ao entrar: escolha um aliado ou o herói para curar 3 PV.';
 if(effect==='draw')return kind==='spell'?'Compra 2 cartas.':'Ao entrar: compra 1 carta.';
 return kind==='spell'?'Seus lacaios recebem +1/+1.':'Ao entrar: fortalece outro aliado.';
}
function offer(rng:()=>number,kind:CardKind,used:Set<string>,index:number):ArenaOption{
 const pool=kind==='spell'?SPELLS:MINIONS;let choice=choose(pool,rng),tries=0;
 while(used.has(choice[1])&&tries<24){choice=choose(pool,rng);tries++;}
 if(used.has(choice[1]))choice=pool.find(item=>!used.has(item[1]))||choice;used.add(choice[1]);
 const cost=1+Math.floor(rng()*4),roll=rng();const rarity=roll<.58?ranks[0]:roll<.84?ranks[1]:roll<.97?ranks[2]:ranks[3];
 const effect=choose(kind==='spell'?effects.slice(1):effects,rng);
 const effectTarget=kind==='spell'&&effect==='bolt'&&rng()<.35?'chosen':'random';
 const finalCost=cost+(effectTarget==='chosen'?1:0);
 const attack=kind==='spell'?0:1+Math.floor(rng()*3)+Math.floor(cost/3);
 const hp=kind==='spell'?0:2+cost+Math.floor(rng()*3);
 return {key:`o${index}-${kind}-${choice[1].toLowerCase().replace(/\s+/g,'-')}`,name:choice[1],art:choice[0],family:choice[2],kind,rarity,cost:finalCost,attack,hp,effect,effectTarget,effectText:kind==='spell'&&effect==='bolt'&&effectTarget==='chosen'?'Causa 3 de dano em um inimigo à sua escolha (+1 mana).':cardEffect(kind,effect)};
}
export function generateArenaOffers(rng:()=>number=Math.random):ArenaOption[]{
 const used=new Set<string>();const kinds:CardKind[]=rng()<.5?['minion','spell','minion']:['minion','minion','spell'];
 return kinds.map((kind,i)=>offer(rng,kind,used,i));
}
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
 const offers:Record<string,ArenaOption[]>={};if(ids.length)offers[ids[0]]=generateArenaOffers(rng);
 const base:ArenaDraft={version:3,scopeId,scopeName,createdAt:Date.now(),cardIds:ids,offers,picks:{},nextBonusAt:bonusGap(rng),bonusRound:0,bonusHistory:{}};
 const hydrated=inheritGlobal(base),first=arenaNextCardId(hydrated);
 if(first&&!hydrated.offers[first])hydrated.offers[first]=generateArenaOffers(rng);
 return {...hydrated,nextBonusAt:Math.max(hydrated.nextBonusAt,arenaProgress(hydrated)+bonusGap(rng))};
}
/** Adds newly imported study cards without changing previously chosen cards or their offers. */
export function ensureArenaDraft(draft:ArenaDraft,cards:DuelCard[],rng:()=>number=Math.random):ArenaDraft{
 const current=inheritGlobal(draft);const available=new Set(cards.map(c=>c.id));const existing=new Set(current.cardIds);
 const added=[...available].filter(id=>!existing.has(id));
 const nextId=current.cardIds.find(id=>available.has(id)&&!current.picks[id]);
 if(!added.length&&(nextId===undefined||current.offers[nextId]))return current;
 const cardIds=[...current.cardIds,...shuffle(added,rng)],offers={...current.offers};
 const first=cardIds.find(id=>available.has(id)&&!current.picks[id]);if(first&&!offers[first])offers[first]=generateArenaOffers(rng);
 return {...current,cardIds,offers};
}
export function arenaProgress(draft:ArenaDraft){return draft.cardIds.filter(id=>Boolean(draft.picks[id])).length;}
export function arenaNextCardId(draft:ArenaDraft):string|undefined{return draft.cardIds.find(id=>!draft.picks[id]);}
export function arenaComplete(draft:ArenaDraft){return arenaProgress(draft)===draft.cardIds.length;}
export function arenaCanPlay(draft:ArenaDraft){return !draft.pendingBonus&&arenaProgress(draft)>=Math.min(MIN_PLAY_CARDS,draft.cardIds.length);}
export function chooseArenaCard(draft:ArenaDraft,cardId:string,key:string,custom?:ArenaOption,rng:()=>number=Math.random):ArenaDraft{
 if(draft.pendingBonus||!draft.cardIds.includes(cardId)||draft.picks[cardId])return draft;
 const option=draft.offers[cardId]?.find(o=>o.key===key);if(!option)return draft;
 const picks={...draft.picks,[cardId]:custom&&custom.key===key?{...custom}:option};
 const amount=Object.keys(picks).length,atBonus=amount>=draft.nextBonusAt;
 const pendingBonus=atBonus?{seed:Math.floor(rng()*2**31),at:amount}:undefined;
 const nextId=draft.cardIds.find(id=>!picks[id]),offers={...draft.offers};
 if(nextId&&!offers[nextId])offers[nextId]=generateArenaOffers(rng);
 return {...draft,picks,offers,pendingBonus};
}
/** Existing choices are final: no deletion/reselection when a card is already associated to a question. */
export function undoArenaChoice(draft:ArenaDraft){return draft;}
/** One (not two) physical game card for each selected study flashcard. */
export function arenaCards(draft:ArenaDraft,cards:DuelCard[]):DuelCard[]{
 const lookup=new Map(cards.map(c=>[c.id,c]));return draft.cardIds.flatMap(id=>{
 const source=lookup.get(id),pick=draft.picks[id];return source&&pick?[{...source,studyCardId:id,arenaCard:{...pick}}]:[];
 });
}
export type ArenaProfile='swift'|'balanced'|'guardian';
export function arenaProfiles(kind:CardKind){return kind==='spell'?[{id:'swift',label:'Leve',description:'-1 mana'},{id:'balanced',label:'Normal',description:'Custo normal'},{id:'guardian',label:'Potente',description:'+1 mana, efeito mais forte'}]:[{id:'swift',label:'Agressivo',description:'+2 ataque, -2 vida'},{id:'balanced',label:'Equilibrado',description:'Atributos regulares'},{id:'guardian',label:'Resistente',description:'-1 ataque, +3 vida'}];}
export function arenaAbilities(opt:ArenaOption):Effect[]{return opt.kind==='spell'?['bolt','draw','heal']:[['bolt','buff','heal'],['draw','buff','bolt'],['heal','draw','buff']][opt.key.length%3] as Effect[];}
export function spellTargetCost(cost:number,target:'random'|'chosen'){return Math.max(1,Math.min(10,cost+(target==='chosen'?1:0)));}
export function craftArenaCard(opt:ArenaOption,profile:ArenaProfile,effect:Effect,target:'random'|'chosen'='random'):ArenaOption{
 const ability=arenaAbilities(opt).includes(effect)?effect:arenaAbilities(opt)[0],spell=opt.kind==='spell';let cost=opt.cost,attack=opt.attack,hp=opt.hp;
 if(spell)cost=Math.max(1,Math.min(9,cost+(profile==='swift'?-1:profile==='guardian'?1:0)));
 else if(profile==='swift'){attack+=2;hp=Math.max(1,hp-2);}else if(profile==='guardian'){attack=Math.max(1,attack-1);hp+=3;}
 const effectTarget=spell&&ability==='bolt'&&target==='chosen'?'chosen':'random';if(spell)cost=spellTargetCost(cost,effectTarget);
 const spellPower=spell&&profile==='guardian'?4:3;const effectText=ability==='bolt'?(spell?`Causa ${spellPower} de dano ${effectTarget==='chosen'?'no inimigo escolhido':'em um inimigo aleatório'}.`:'Ao entrar: escolha um inimigo para causar 2 de dano.'):
 ability==='heal'?'Escolha um aliado ou o seu herói para curar.':ability==='draw'?'Compra cartas.':ability==='buff'?'Fortalece seus lacaios.':'Sem efeito extra.';
 return {...opt,cost,attack,hp,effect:ability,effectTarget,spellPower,effectText};
}
export function maskArenaQuestion(front:string){return front.replace(/\{\{[^{}]+\}\}/g,'________').replace(/\s+/g,' ').trim();}
const BONUS_CATALOG:Record<ArenaBonusId,ArenaBonus>={
 attack:{id:'attack',label:'Garras afiadas',description:'+1 de ataque',icon:'⚔️'},
 health:{id:'health',label:'Carapaça reforçada',description:'+2 de vida',icon:'🛡️'},
 balanced:{id:'balanced',label:'Treinamento',description:'+1 ataque e +1 vida',icon:'💪'},
 discount:{id:'discount',label:'Passo leve',description:'-1 de mana (mínimo 1)',icon:'💠'},
 focus:{id:'focus',label:'Foco arcano',description:'Efeito da magia fortalecido em +1',icon:'✨'},
 'greater-focus':{id:'greater-focus',label:'Explosão arcana',description:'Efeito da magia fortalecido em +2',icon:'🔮'},
 golden:{id:'golden',label:'Moldura dourada',description:'Aumenta a raridade visual',icon:'🌟'}
};
function seededSort<T>(items:T[],seed:number){let n=seed>>>0;return shuffle(items,()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;});}
export function bonusOffersForCard(draft:ArenaDraft,cardId:string):ArenaBonus[]{
 const c=draft.picks[cardId];if(!c||!draft.pendingBonus)return [];
 const ids:ArenaBonusId[]=c.kind==='minion'?['attack','health','balanced','discount','golden']:
 ['focus','greater-focus','discount','golden'];
 return seededSort(ids.filter(id=>id!=='discount'||c.cost>1),draft.pendingBonus.seed).slice(0,3).map(id=>BONUS_CATALOG[id]);
}
function enhanceEffectText(card:ArenaOption):string{
 if(card.kind==='minion')return card.effectText;
 if(card.effect==='bolt')return `Causa ${card.spellPower||3} de dano ${card.effectTarget==='chosen'?'ao inimigo escolhido':'a um inimigo aleatório'}.`;
 if(card.effect==='heal')return `Cura ${card.healPower||5} PV de um aliado ou do seu herói escolhido.`;
 if(card.effect==='draw')return `Compra ${card.drawCount||2} cartas.`;
 if(card.effect==='buff')return `Seus lacaios recebem +${card.buffAmount||1}/+${card.buffAmount||1}.`;
 return card.effectText;
}
export function applyArenaBonus(draft:ArenaDraft,cardId:string,bonusId:ArenaBonusId,rng:()=>number=Math.random):ArenaDraft{
 if(!draft.pendingBonus||!draft.picks[cardId]||!bonusOffersForCard(draft,cardId).some(o=>o.id===bonusId))return draft;
 const next={...draft.picks[cardId]};
 if(bonusId==='attack'&&next.kind==='minion')next.attack+=1;
 if(bonusId==='health'&&next.kind==='minion')next.hp+=2;
 if(bonusId==='balanced'&&next.kind==='minion'){next.attack++;next.hp++;}
 if(bonusId==='discount')next.cost=Math.max(1,next.cost-1);
 if((bonusId==='focus'||bonusId==='greater-focus')&&next.kind==='spell'){
  const plus=bonusId==='focus'?1:2;
  if(next.effect==='bolt')next.spellPower=(next.spellPower||3)+plus;
  else if(next.effect==='heal')next.healPower=(next.healPower||5)+plus;
  else if(next.effect==='draw')next.drawCount=(next.drawCount||2)+plus;
  else if(next.effect==='buff')next.buffAmount=(next.buffAmount||1)+plus;
 }
 if(bonusId==='golden')next.rarity=ranks[Math.min(3,ranks.indexOf(next.rarity)+1)];
 next.effectText=enhanceEffectText(next);
 const bonusHistory={...draft.bonusHistory,[cardId]:[...(draft.bonusHistory[cardId]||[]),bonusId]};
 return {...draft,picks:{...draft.picks,[cardId]:next},bonusHistory,
  nextBonusAt:arenaProgress(draft)+bonusGap(rng),bonusRound:draft.bonusRound+1,pendingBonus:undefined};
}
/** Legacy V2.7 drafts are migrated without resetting any finished associations. */
export function readArenaDrafts():Record<string,ArenaDraft>{
 try{
  const raw=localStorage.getItem(ARENA_STORAGE_KEY)||localStorage.getItem('mnemoworld.arena.decks.v2')||localStorage.getItem('mnemoworld.arena.decks.v1');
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
