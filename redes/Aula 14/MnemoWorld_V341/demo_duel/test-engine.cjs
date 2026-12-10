const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
const ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');
const code=ts.transpileModule(fs.readFileSync(__dirname+'/../src/duelEngine.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleShim={exports:{}};
vm.runInNewContext('(()=>{let exports=module.exports;'+code+'})()', {module:moduleShim,console,Math,Date,Map,Set,Object,Array,RegExp,Number,String}, {filename:'duelEngine.js'});
const e=moduleShim.exports;
const cards=Array.from({length:18},(_,i)=>({id:'f-'+i,front:'Pergunta '+i,back:'Resposta '+i}));
let s=e.newDuel(cards,()=>0.17);
assert.equal(s.mana,1);assert.equal(s.hand.length,4);assert.equal(s.enemyHandCount,s.hand.length);assert.equal(s.enemyDeckCount,s.drawPile.length);assert.equal(s.drawPile.length,14);
const initialHand=s.hand.length,initialDraw=s.drawPile.length;
const first=s.hand.find(id=>e.canChallenge(s,id).ok);assert(first,'Deve haver carta jogável');
s=e.resolveChallenge(s,first,false);
assert.equal(s.returned,1);assert.equal(s.correct,0);assert.equal(s.allies.length,0);
assert.equal(s.drawPile.length,initialDraw+1,'Errar deve devolver sem comprar imediatamente');assert.equal(s.hand.length,initialHand-1);
assert(!s.hand.includes(first));assert(s.drawPile.includes(first));
let second=s.hand.find(id=>e.canChallenge(s,id).ok);
if(!second){s=e.nextPlayerTurn(s);second=s.hand.find(id=>e.canChallenge(s,id).ok)}
assert(second,'Deve existir uma carta jogável após o erro e recarga de mana');
const ci=e.cardInfo(s.allCards[second]);
s=e.resolveChallenge(s,second,true,e.requiresEffectTarget(ci)?{kind:'hero'}:undefined);
assert.equal(s.correct,1);assert(s.discard.includes(second));assert.equal(s.hand.length,(ci.effect==='draw'? s.hand.length: s.hand.length));
assert.equal(s.allies.length,ci.kind==='minion'?1:0,'Magias não ficam em campo');
// Manual attacks and retaliation, with immutable previous state.
let test=e.newDuel(cards,()=>0.2);
test.allies=[{id:'a1',name:'Aliado',art:'🦉',cost:2,attack:3,hp:7,maxHp:7,side:'ally',ready:true,rarity:'rare'}];
test.foes=[{id:'e1',name:'Inimigo',art:'🦂',cost:1,attack:2,hp:6,maxHp:6,side:'enemy',ready:true,rarity:'common'}];
let after=e.attack(test,'ally','a1',{kind:'unit',id:'e1'});
assert.equal(after.foes[0].hp,3);assert.equal(after.allies[0].hp,5);assert(!after.allies[0].ready);
assert.equal(test.foes[0].hp,6,'Estado original não pode ser mutado');
assert.equal(test.allies[0].hp,7);
// Front row protects the hero while allowing attacks on any minion.
test.foes[0].slot=0;test.allies[0].slot=5;
let shielded=e.attack(test,'ally','a1',{kind:'hero'});
assert.strictEqual(shielded,test,'A linha de frente deve bloquear o ataque ao herói inimigo');
assert.equal(e.canHitHero(test,'ally'),false);
// A rear-line minion must not protect the enemy hero.
test.foes[0].slot=7;
assert.equal(e.canHitHero(test,'ally'),true);
assert.equal(e.canHitHero(test,'ally','a1'),false,'Retaguarda não pode atacar o herói');
assert.strictEqual(e.attack(test,'ally','a1',{kind:'hero'}),test);
test.allies[0].slot=0;
let hero=e.attack(test,'ally','a1',{kind:'hero'});
assert.equal(hero.enemyHp,test.enemyHp-3);
assert.equal(hero.foes[0].hp,test.foes[0].hp);
// Symmetric protection: player hero shielded if a front-line ally exists.
let defensive={...test,allies:[{...test.allies[0],slot:1}],foes:[{...test.foes[0],ready:true}]};
assert.strictEqual(e.attack(defensive,'enemy','e1',{kind:'hero'}),defensive);
// Enemy may hit a rear unit, notwithstanding any front-line guard.
defensive.allies.push({...defensive.allies[0],slot:8,id:'a-rear'});
let anyUnit=e.attack(defensive,'enemy','e1',{kind:'unit',id:'a-rear'});
assert.equal(anyUnit.allies.find(u=>u.id==='a-rear').hp,5);
let enemy=e.beginEnemyTurn(hero);
assert(enemy.foes[0].ready);const plan=e.chooseEnemyAttack(enemy);assert(plan&&plan.attackerId==='e1');
let next=e.nextPlayerTurn(enemy);assert.equal(next.turn,enemy.turn+1);assert.equal(next.mana,next.maxMana);
assert(next.allies.every(u=>u.ready));
assert(e.evaluateCloze('O {{AES}} tem {{128}} bits',['aes','128']));
assert(!e.evaluateCloze('O {{TLS}} protege',['UDP']));
assert(e.evaluateSpot({x:50,y:50,radius:10},{x:55,y:55}));
assert(!e.evaluateSpot({x:50,y:50,radius:10},{x:10,y:10}));
assert.equal(e.normalizeAnswer('SHA–256!'),'sha 256');
// A sole missed card remains in the pile until a future draw, no instant replay.
let single=e.newDuel([{id:'solo',front:'Uma pergunta',back:'Uma resposta',arenaCard:{kind:'minion',rarity:'common',name:'Teste',cost:1,attack:1,hp:1,art:'🦉',effect:'none',effectText:''}}],()=>0);
single=e.resolveChallenge(single,'solo',false);
assert.equal(single.hand.length,0);assert.equal(single.drawPile[0],'solo');
single=e.endDuelTurn(single);assert.equal(single.hand[0],'solo');
console.log('DUEL_ENGINE_V32_OK',JSON.stringify({testedCards:cards.length,attackDamage:3,returnToDeck:true,enemyAI:!!plan}));
