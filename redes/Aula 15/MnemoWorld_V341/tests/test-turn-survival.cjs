const assert = require('node:assert/strict');
const load = require('./load-arena.cjs');
const E = load('duelEngine');
const card = {id:'bear',front:'?',back:'!',arenaCard:{kind:'minion',name:'Urso',cost:1,art:'🐻',effect:'none',attack:2,hp:4,rarity:'common'}};
for(let slot=0;slot<10;slot++){
 let s=E.resolveChallenge(E.newDuel([card]),card.id,true,undefined,slot);
 s.foes=[];s.enemyPile=[];s.enemyHand=[];
 const id=s.allies[0].id;
 for(let i=0;i<3;i++){
  s=E.endDuelTurn(s);
  assert.deepEqual([s.allies[0].id,s.allies[0].slot,s.allies[0].hp,s.allies[0].ready],[id,slot,4,true]);
 }
 const bolt={name:'Faísca',kind:'spell',unitOnly:true,cost:1,effect:'bolt',spellPower:3};
 s.enemyHand=[bolt];
 s=E.endDuelTurn(s);
 assert.equal(s.allies[0].hp,1);
 assert.equal(s.losses?.[slot],undefined);
 s.enemyHand=[bolt];
 s=E.endDuelTurn(s);
 assert.equal(s.allies.length,0);
 assert.match(s.losses[slot].message,/Urso caiu · Faísca/);
}
console.log('OK · permanência, dano e morte nas dez posições');

const legacy={...card,arenaCard:{...card.arenaCard,attack:undefined,hp:undefined,atk:'2',health:'4'}};
const stats=E.cardInfo(legacy);
assert.equal(stats.hp,4);
assert.equal(stats.attack,2);
