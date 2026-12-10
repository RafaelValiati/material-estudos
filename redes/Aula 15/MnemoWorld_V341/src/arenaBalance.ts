import {damageUnit,traits,reap,type Trait} from './passives';
import {varyLook} from './arenaLooks.js';
import type {ArenaOption} from './arenaDraft';
import type {DuelState,Effect,Rarity} from './duelEngine';

export const weights=[20,20,20,15,10,7,5,3];
const prices:Record<Effect,number>={none:0,heal:1,bolt:2,buff:2,draw:3};
const effects:Effect[]=['none','heal','bolt','buff','draw'];
const descriptions={none:'',heal:'Grito de guerra: cure 2 PV de um aliado ou do seu herói.',bolt:'Grito de guerra: cause 1 de dano a um inimigo.',buff:'Grito de guerra: outro aliado recebe +1/+1.',draw:'Grito de guerra: compre uma carta.'};
const creatures=[['🦊','Raposa','da Brasa'],['🦉','Coruja','do Vale'],['🐺','Lobo','do Gelo'],['🐉','Dragão','do Eclipse'],['🐻','Urso','do Bosque'],['🦂','Escorpião','de Âmbar'],['🦅','Falcão','do Trovão'],['🦁','Leão','da Aurora']];
const roles=['Agressor','Equilibrado','Defensor'];
const rarityByEffect:Record<Effect,Rarity>={none:'common',heal:'common',bolt:'rare',buff:'epic',draw:'legendary'};
const band=(cost:number)=>cost<=2?0:cost<=5?1:2;
function weighted(values:number[],rng:()=>number){
 let remaining=rng()*values.reduce((a,b)=>a+b,0);
 for(let i=0;i<values.length;i++){remaining-=values[i];if(remaining<0)return i;}
 return values.length-1;
}
function options(cost:number):ArenaOption[]{
 const cards:ArenaOption[]=[];
 for(const effect of effects){
  const budget=2*cost+1-prices[effect];
  if(budget<2)continue;
  for(let i=0;i<3;i++){
   const attack=Math.max(1,Math.min(budget-1,Math.floor(budget/2)+1-i)),hp=budget-attack;
   if(cards.some(c=>c.effect===effect&&c.attack===attack))continue;
   const [art,name,suffix]=creatures[(cost+i+effects.indexOf(effect))%creatures.length];
   cards.push({key:`m-${cost}-${i}-${effect}`,kind:'minion',cost,attack,hp,effect,art,name:name+' '+suffix,family:roles[i],rarity:rarityByEffect[effect],spellPower:1,healPower:2,effectTarget:'chosen',effectText:descriptions[effect]||roles[i]+' · Sem habilidade.'});
  }
 }
 for(const trait of Object.keys(traits) as Trait[]){
  const budget=2*cost+1-traits[trait].price;
  if(budget<2)continue;
  const attack=Math.floor(budget/2);
  const plain=cards.find(c=>c.effect==='none')!;
  cards.push({...plain,key:'passive-'+cost+'-'+trait,attack,hp:budget-attack,trait,
   rarity:trait==='scholar'?'epic':'rare',effectText:traits[trait].text});
 }
 function spell(name:string,art:string,effect:Effect,power:number,unitOnly=false){
  cards.push({key:'s-'+cost+'-'+effect,kind:'spell',cost,name,art,effect,attack:0,hp:0,family:'Magia',rarity:effect==='draw'?'epic':unitOnly?'common':'rare',unitOnly,effectTarget:'chosen',spellPower:power,drawCount:2,effectText:effect==='draw'?'Compre duas cartas.':`Cause ${power} de dano a ${unitOnly?'um lacaio inimigo':'qualquer inimigo'}.`});
 }
 if(cost===1)spell('Faísca','⚡','bolt',2,true);
 if(cost===2)spell('Lança de Gelo','❄️','bolt',3,true);
 if(cost===3){spell('Chama Arcana','🔥','bolt',3);spell('Arquivo Astral','📜','draw',2);}
 return cards;
}
const catalog=weights.map((_,i)=>options(i+1));
function pick(cost:number,rng:()=>number,accept:(card:ArenaOption)=>boolean){
 const pool=catalog[cost-1].filter(accept);
 const rate={common:1,rare:.65,epic:.35,legendary:.16};
 const card=pool[weighted(pool.map(c=>(c.kind==='spell'?4:1)*rate[c.rarity]),rng)];
 if(card.unitOnly&&card.effect==='bolt'&&rng()<.5){
  return varyLook({...card,effectTarget:'random' as const,effectText:`Cause ${card.spellPower} de dano a um lacaio inimigo aleatório, inclusive em Sigilo.`},rng);
 }
 return varyLook(card,rng);
}
export function strategicOffers(picks:ArenaOption[],dry:number,rng:()=>number){
 const cost=weighted(weights,rng)+1;
 const a=pick(cost,rng,()=>true);
 const counts=[0,0,0];for(const card of picks)counts[band(card.cost)]++;
 const targets=[.4,.45,.15];
 const adjusted=weights.map((w,i)=>{const k=band(i+1);return picks.length<5?w:w*Math.max(.5,Math.min(2,2-counts[k]/(picks.length*targets[k])));});
 const second=picks.length===0?1:weighted(adjusted,rng)+1;
 const b=pick(second,rng,c=>c.key!==a.key&&(picks.length>0||c.kind==='minion'));
 const forceHigh=dry>=4&&cost<6&&second<6;
 const third=weighted(weights.map((w,i)=>band(i+1)!==band(cost)&&(!forceHigh||i>=5)?w:0),rng)+1;
 const c=pick(third,rng,c=>c.key!==b.key&&c.family!==a.family);
 return [a,b,c];
}
export function manaCounts(cards:{cost:number}[]){const result=weights.map(()=>0);for(const card of cards)if(card.cost>=1&&card.cost<=8)result[card.cost-1]++;return result;}

export function opponentDeck(size:number,rng:()=>number){
 const exact=weights.map(w=>w*size/100),counts=exact.map(Math.floor);
 const order=exact.map((v,i)=>({i,r:v-counts[i]})).sort((a,b)=>b.r-a.r);
 const extra=size-counts.reduce((a,b)=>a+b,0);
 for(let i=0;i<extra;i++)counts[order[i].i]++;
 // Reserve one cost-1 creature from the budget for the opponent's opening play.
 const opening=counts[0]>0?pick(1,rng,c=>c.kind==='minion'&&c.effect==='none'&&!c.trait):undefined;
 if(opening)counts[0]--;
 const cards=counts.flatMap((count,i)=>Array.from({length:count},()=>pick(i+1,rng,()=>true)));
 for(let i=cards.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}
 const foes:DuelState['foes']=opening?[{id:'foe-opening',slot:0,side:'enemy',ready:true,...opening,maxHp:opening.hp}]:[];
 const hand=cards.slice(0,opening?3:4),pile=cards.slice(hand.length);
 return {foes,enemyMana:opening?0:1,enemyHand:hand,enemyPile:pile,enemyHandCount:hand.length,enemyDeckCount:pile.length};
}
/** Operates on a private turn snapshot in React and on the current game in the demo. */
export function playOpponent(s:DuelState){
 if(s.turn>1)s.enemyMana=s.maxMana;
 const draw=()=>{if(s.enemyPile.length&&s.enemyHand.length<6)s.enemyHand.push(s.enemyPile.shift()!);};
 if(s.turn>1)draw();
 let played=0;
 while(s.enemyMana>0){
  const candidates=s.enemyHand.filter(c=>c.cost<=s.enemyMana&&(c.kind!=='minion'||s.foes.length<10)&&(!c.unitOnly||s.allies.some(u=>!u.hidden||(c.kind==='spell'&&c.effectTarget!=='chosen'))));
  const card=candidates.sort((a,b)=>b.cost-a.cost)[0];if(!card)break;
  s.enemyHand.splice(s.enemyHand.indexOf(card),1);s.enemyMana-=card.cost;
  const friends=[...s.foes];played++;
  if(card.kind==='minion'){
   const slot=Array.from({length:10},(_,i)=>i).find(i=>!s.foes.some(u=>u.slot===i))!;
   s.foes.push({id:`foe-${s.turn}-${played}`,slot,trait:card.trait,hidden:card.trait==='stealth',name:card.name,art:card.art,cost:card.cost,attack:card.attack,hp:card.hp,maxHp:card.hp,side:'enemy',ready:false,rarity:card.rarity,effectText:card.effectText});
  }
  if(card.effect==='bolt'){
   const n=card.spellPower??1;
   const random=card.kind==='spell'&&card.effectTarget!=='chosen';
   const target=random?s.allies[Math.floor(Math.random()*s.allies.length)]:s.allies.filter(u=>!u.hidden).sort((a,b)=>Number(b.hp<=n)-Number(a.hp<=n)||b.attack-a.attack)[0];
   if(target&&(random||card.unitOnly||s.playerHp>n)){damageUnit(s,target,n,card.name);reap(s);}
   else s.playerHp=Math.max(0,s.playerHp-n);
  }else if(card.effect==='heal'){
   const target=[...s.foes].sort((a,b)=>(b.maxHp-b.hp)-(a.maxHp-a.hp))[0];
   if(target&&target.hp<target.maxHp)target.hp=Math.min(target.maxHp,target.hp+2);else s.enemyHp=Math.min(26,s.enemyHp+2);
  }else if(card.effect==='draw'){draw();if(card.kind==='spell')draw();}
  else if(card.effect==='buff'&&friends.length){const u=friends[friends.length-1];u.attack++;u.hp++;u.maxHp++;}
  s.events=[`☾ ${card.name} · ${card.cost} mana`,...s.events].slice(0,8);
  if(!s.playerHp){s.victory='lose';break;}
 }
 s.enemyHandCount=s.enemyHand.length;s.enemyDeckCount=s.enemyPile.length;
}
