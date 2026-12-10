const assert=require('node:assert/strict');
const load=require('./load-arena.cjs');
const D=load('arenaDraft'),E=load('duelEngine');
let seed=741171;
function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const tax={none:0,heal:1,bolt:2,buff:2,draw:3};
function build(size){
 const picks=[];let dry=0;
 for(let i=0;i<size;i++){
  const offer=D.strategicOffers(picks,dry,rng);
  assert.equal(new Set(offer.map(c=>c.key)).size,3);
  if(!i)assert(offer.some(c=>c.cost===1&&c.kind==='minion'));
  dry=offer.some(c=>c.cost>=6)?0:dry+1;assert(dry<=4);
  for(const c of offer)if(c.kind==='minion'){
   assert.equal(c.attack+c.hp,2*c.cost+1-(c.trait?{stealth:2,ember:3,scholar:5,farewell:2}[c.trait]:tax[c.effect]));assert(c.attack>=1&&c.hp>=1);
  }
  picks.push(offer[Math.floor(3*rng())]);
 }
 return picks.map((arenaCard,i)=>({id:String(i),front:'?',back:'!',arenaCard}));
}
for(const size of [10,20,30]){
 let stuck=0,heavy=0,turns=0,capped=0;const total=300;
 for(let trial=0;trial<total;trial++){
  let s=E.newDuel(build(size),rng);const rated=new Set();let usedHeavy=false;
  if(!s.hand.some(id=>E.canChallenge(s,id).ok))stuck++;
  while(!s.victory&&rated.size<size&&s.turn<80){
   let id;
   while(!s.victory&&rated.size<size&&(id=s.hand.filter(id=>E.canChallenge(s,id).ok).sort((a,b)=>s.allCards[b].arenaCard.cost-s.allCards[a].arenaCard.cost)[0])!==undefined){
    const c=s.allCards[id].arenaCard,ok=rng()<.9;
    const visible=s.foes.filter(u=>!u.hidden);
    const victim=visible.find(u=>u.hp<=(c.spellPower||0))||visible[0];
    const target=c.effect==='bolt'&&victim?{kind:'unit',id:victim.id}:{kind:'hero'};
    const next=E.resolveChallenge(s,id,ok,target);assert.notEqual(next,s);s=next;rated.add(id);
    if(ok&&c.cost>=7)usedHeavy=true;
   }
   if(s.victory||rated.size===size)break;
   for(const ally of [...s.allies]){
    if(!ally.ready||s.victory)continue;
    const exposed=s.foes.filter(u=>!u.hidden&&(u.slot<5||!s.foes.some(f=>!f.hidden&&f.slot===u.slot-5)));
    const defender=exposed.find(u=>u.slot%5===ally.slot%5)||exposed[0];
    if(E.canHitHero(s,'ally',ally.id))s=E.attack(s,'ally',ally.id,{kind:'hero'});
    else if(defender)s=E.attack(s,'ally',ally.id,{kind:'unit',id:defender.id});
   }
   if(!s.victory)s=E.endDuelTurn(s);
   assert(s.enemyMana>=0&&s.enemyHand.length<=6);
   assert.equal(s.enemyHandCount,s.enemyHand.length);assert.equal(s.enemyDeckCount,s.enemyPile.length);
  }
  if(s.turn>=80)capped++;
  turns+=s.turn;heavy+=Number(usedHeavy);
 }
 console.log({size,total,stuck,averageTurn:turns/total,heavy,capped});
}
