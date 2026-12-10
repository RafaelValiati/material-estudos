const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');
const root=path.resolve(__dirname,'..');
const disk={};const storage={getItem:k=>disk[k]??null,setItem:(k,v)=>disk[k]=v};
function load(file){const text=fs.readFileSync(path.join(root,file),'utf8');const o=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});assert.equal(o.diagnostics.length,0);const module={exports:{}};vm.runInNewContext(o.outputText,{module,exports:module.exports,localStorage:storage,Math,Date,console},{filename:file});return module.exports;}
const E=load('src/duelEngine.ts'),D=load('src/arenaDraft.ts');
let s=42;const rng=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const cards=Array.from({length:101},(_,i)=>({id:'q'+i,front:'Pergunta '+i,back:'Resposta '+i}));
let d=D.makeArenaDraft(cards,'TRT','TRT',undefined,rng);assert.equal(d.version,3);assert.equal(d.cardIds.length,101);assert.equal(D.ARENA_COPIES,1);assert.equal(d.offers[d.cardIds[0]].length,3);
let bonusCount=0;for(let i=0;i<33;i++){
 if(d.pendingBonus){const id=d.cardIds.find(id=>d.picks[id]);const options=D.bonusOffersForCard(d,id);assert.equal(options.length,3);const pre=d.picks[id];d=D.applyArenaBonus(d,id,options[0].id,rng);assert(d.picks[id]);assert(!d.pendingBonus);assert(d.bonusHistory[id].length);bonusCount++;}
 const id=D.arenaNextCardId(d);assert.equal(d.offers[id].length,3);const o=d.offers[id][i%3];const before=d;d=D.chooseArenaCard(d,id,o.key,undefined,rng);assert.notEqual(d,before);assert.strictEqual(D.chooseArenaCard(d,id,o.key),d,'card must remain permanent');
}
if(d.pendingBonus){const id=Object.keys(d.picks)[0];const b=D.bonusOffersForCard(d,id);d=D.applyArenaBonus(d,id,b[0].id,rng);bonusCount++;}
assert(bonusCount>=3&&bonusCount<=7,`random intervals not 5-10? ${bonusCount}`);
assert.equal(D.arenaProgress(d),33);assert(!D.arenaComplete(d));assert(D.arenaCanPlay(d));const bcards=D.arenaCards(d,cards);assert.equal(bcards.length,33);assert.equal(new Set(bcards.map(c=>c.id)).size,33);assert(bcards.every(c=>c.studyCardId===c.id&&c.arenaCard));
const duel=E.newDuel(bcards,rng);assert.equal(duel.allIds.length,33);assert.equal(duel.hand.length,4);
D.writeArenaDrafts({TRT:d});const saved=D.readArenaDrafts();assert.equal(D.arenaProgress(saved.TRT),33);assert.equal(saved.TRT.bonusRound,bonusCount);assert.deepEqual(Object.keys(saved.TRT.picks).sort(),Object.keys(d.picks).sort());
const newCard={id:'q101',front:'New study card',back:'Answer'};const refreshed=D.ensureArenaDraft(saved.TRT,[...cards,newCard],rng);assert(refreshed.cardIds.includes('q101'));assert.equal(D.arenaProgress(refreshed),33);assert.strictEqual(D.ensureArenaDraft(refreshed,[...cards,newCard],rng),refreshed);
assert.equal(D.maskArenaQuestion('Um {{segredo}} do TLS'), 'Um ________ do TLS');
const old={version:2,scopeId:'old',scopeName:'Legacy',createdAt:123,cardIds:['q1','q2'],offers:{q1:D.generateArenaOffers(rng)},picks:{}};old.picks.q1=old.offers.q1[0];delete disk[D.ARENA_STORAGE_KEY];disk['mnemoworld.arena.decks.v2']=JSON.stringify({old});const converted=D.readArenaDrafts().old;assert.equal(converted.version,3);assert.equal(D.arenaProgress(converted),1);assert.equal(D.arenaCards(converted,cards).length,1);const extended=D.ensureArenaDraft(converted,cards,rng);assert.equal(extended.cardIds.length,101);assert.equal(extended.picks.q1.key,old.picks.q1.key);
// User-chosen target is intentionally more expensive than random, and never exceeds the mana budget on new offers.
assert.equal(D.spellTargetCost(3,'chosen'),D.spellTargetCost(3,'random')+1);
for(let i=0;i<100;i++){const opts=D.generateArenaOffers(rng);assert(opts.some(o=>o.kind==='minion'));assert(opts.some(o=>o.kind==='spell'));assert(opts.every(o=>o.cost<=8));}
console.log('V28_ENGINE_OK',JSON.stringify({studyCards:101,minted:33,bonusRounds:bonusCount,physicalCards:bcards.length,newStudyCardPreserved:true,legacyMigrated:true}));
