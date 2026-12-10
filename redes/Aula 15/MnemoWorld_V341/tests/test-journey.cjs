const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../PREVIA_DUELO.html'),'utf8');
const ctx={window:{addEventListener(){}},document:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},crypto:require('node:crypto').webcrypto,assert};
vm.createContext(ctx);
for(const m of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g))vm.runInContext(m[1].replace(/render\(\);\s*$/,''),ctx);
vm.runInContext(`
let j=freshJourney();
assert.deepEqual(formation(['a','b'],['a','moved','a']),['a']);
assert.equal(formation(Array.from({length:80},(_,i)=>String(i))).length,30);
for(let d=1;d<=15;d++){
 const id='m'+d;j=beginMatch(j,id,['a','c']);
 j=scoreAnswer(j,id,'a',true,''+d);j=scoreAnswer(j,id,'c',false,''+d);j=scoreAnswer(j,id,'b',true,''+d);
 assert.equal(scoreAnswer(j,id,'a',true,''+d),j);
 assert.equal(j.match.earned,30);
 j=winMatch(j,id);assert.equal(j.match.earned,40);assert.equal(winMatch(j,id),j);
 j=beginMatch(j,'practice',[]);j=scoreAnswer(j,'practice','b',true,''+d);assert.equal(j.match.earned,0);j=winMatch(j,'practice');assert.equal(j.match.earned,0);
}
assert.equal(j.xp,600);assert.equal(j.pets.a.days,15);assert.equal(j.pets.c,undefined);
assert.deepEqual(guardian(300),{level:2,current:0,goal:350});assert.equal(guardian(650).level,3);
render=()=>{};clearTransientEffects=()=>{};
const list=sample.slice(0,4);const picks=Object.fromEntries(list.map(c=>[c.id,{name:'Raposa',art:'🦊',cost:1,kind:'minion',effect:'none',hp:2,attack:1}]));
state.drafts={all:{picks}};state.selection=list[0].deck;startGame();
assert(Object.keys(state.game.allCards).length>0);assert(Object.values(state.game.allCards).every(c=>c.deck===state.selection));
assert.deepEqual(Object.keys(state.game.allCards),journey.formations[state.selection]);
`,ctx);
console.log('OK · formação, combate, XP, recompensas e maestria');
