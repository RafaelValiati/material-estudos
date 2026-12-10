const assert=require('node:assert/strict');
const fs=require('fs');const path=require('path');const vm=require('vm');
const ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');
const p=path.join(__dirname,'../src/duelEngine.ts');
const compiled=ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const mod={exports:{}};
vm.runInNewContext(compiled.outputText,{exports:mod.exports,module:mod,Math,Number,String,Date,Object,Array,Map,Set,RegExp}, {filename:p});
const e=mod.exports;
const cards=Array.from({length:120},(_,i)=>({id:'card-'+i,front:'Pergunta '+i,back:'Resposta '+i}));
const powers=cards.map(c=>e.cardInfo(c));
assert(powers.some(p=>p.kind==='spell'),'Have spells');assert(powers.some(p=>p.kind==='minion'),'Have minions');
assert(new Set(powers.map(p=>p.rarity)).size>=3,'Have several rarities');
let s=e.newDuel(cards,()=>.15);
assert.equal(s.mana,1);assert.equal(s.hand.length,4);
const miss=s.hand[0],count=s.drawPile.length;
// Historic battle flow test forces affordable mana; starting mana is covered separately.
s={...s,mana:10};
s=e.resolveChallenge(s,miss,false);
assert.equal(s.returned,1);assert.equal(s.drawPile.includes(miss),true);assert.equal(s.hand.includes(miss),false);
assert.equal(s.allies.length,0);assert.equal(s.drawPile.length,count);
let good=s.hand.find(id=>e.cardInfo(s.allCards[id]).kind==='minion'&&e.canChallenge(s,id).ok);
if(!good){s.mana=10;good=s.hand.find(id=>e.cardInfo(s.allCards[id]).kind==='minion');}
if(!good){const trial=e.newDuel(cards.filter(c=>e.cardInfo(c).kind==='minion'),()=>.27);s=trial;good=s.hand[0];}
s=e.resolveChallenge(s,good,true);
assert.equal(s.correct,1);assert.equal(s.allies.length,1);assert.equal(s.allies[0].ready,false);
const ally=s.allies[0];
assert.equal(e.attack(s,'ally',ally.id,{kind:'hero'}),s,'Fresh minion cannot attack');
s=e.beginEnemyTurn(s);
const pick=e.chooseEnemyAttack(s);assert(pick,'Enemy has attack');
const hpBefore=s.playerHp;
s=e.attack(s,'enemy',pick.attackerId,pick.target);
assert(s.playerHp<=hpBefore);
s=e.nextPlayerTurn(s);
assert(s.allies.every(u=>u.ready),'Surviving ally becomes ready');
if(s.allies.length){const u=s.allies[0],health=s.enemyHp;
 const attacked=e.attack(s,'ally',u.id,{kind:'hero'});
 assert.equal(attacked.enemyHp,Math.max(0,health-u.attack),'Hero loses attacker power');
 assert.equal(attacked.allies[0].ready,false);
 assert.equal(e.attack(attacked,'ally',u.id,{kind:'hero'}),attacked,'Unit cannot attack twice');
}
let foundSpell=cards.find(c=>e.cardInfo(c).kind==='spell');assert(foundSpell);
let magical=e.newDuel([foundSpell],()=>0);magical.mana=10;
magical=e.resolveChallenge(magical,foundSpell.id,true);
assert.equal(magical.allies.length,0,'Spell takes no field slot');assert.equal(magical.discard.length,1);
assert(e.evaluateCloze('A {{chave}} protege',['CHÁVE']));
assert(e.evaluateSpot({x:50,y:50,radius:10},{x:53,y:53}));
assert(!e.evaluateSpot({x:50,y:50,radius:10},{x:1,y:1}));
// IA deve eliminar alvo que pode matar e ignorar ameaça sem perigo imediato.
let ai=e.newDuel(cards,()=>0); ai.foes[0].ready=true;
ai.allies=[{id:'big',side:'ally',name:'Big',hp:9,maxHp:9,attack:3,ready:true,art:'🐉',cost:3,rarity:'rare'},
{id:'weak',side:'ally',name:'Weak',hp:1,maxHp:1,attack:1,ready:true,art:'🦊',cost:1,rarity:'common'}];
const aiChoice=e.chooseEnemyAttack(ai);assert.equal(aiChoice.target.id,'weak','AI finishes a vulnerable unit');
// single card missed can be re-drawn on next turn
let solo=e.newDuel([{id:'solo',front:'Question',back:'Answer'}],()=>0);solo.mana=10;
solo=e.resolveChallenge(solo,'solo',false);assert.equal(solo.drawPile[0],'solo');solo=e.endDuelTurn(solo);assert.equal(solo.hand[0],'solo');
console.log('DUEL_V20_OK',JSON.stringify({kinds:[...new Set(powers.map(p=>p.kind))],rarities:[...new Set(powers.map(p=>p.rarity))],correct:s.correct,returned:s.returned,turn:s.turn,aiTarget:aiChoice.target.id,magical:foundSpell.id}));
