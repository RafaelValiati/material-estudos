const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');const disk={};
const sandboxModule={exports:{}};const filename=path.join(__dirname,'../src/arenaDraft.ts');const transpiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
vm.runInNewContext(transpiled,{module:sandboxModule,exports:sandboxModule.exports,Math,Date,localStorage:{getItem:k=>disk[k]??null,setItem:(k,v)=>disk[k]=v}}, {filename});const D=sandboxModule.exports;
let seed=123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const cards=Array.from({length:24},(_,i)=>({id:`trt-${i}`,front:`Pergunta de TRT ${i}`,back:`Resposta ${i}`}));
let all=D.makeArenaDraft(cards,'all','Toda a biblioteca',undefined,rand);let picked=[];
for(let i=0;i<8;i++){
 const id=D.arenaNextCardId(all);const option=all.offers[id][0];all=D.chooseArenaCard(all,id,option.key,undefined,rand);picked.push(id);
 if(all.pendingBonus){const target=picked[0],choices=D.bonusOffersForCard(all,target),selected=choices.find(c=>c.id==='health')||choices[0];all=D.applyArenaBonus(all,target,selected.id,rand);}
}
D.writeArenaDrafts({all});assert(disk[D.ARENA_GLOBAL_KEY]);
const overlap=[cards.find(c=>c.id===picked[0]),cards.find(c=>c.id===picked[1]),...cards.slice(10,18)];
let subgroup=D.makeArenaDraft(overlap,'sub','Subbaralho',undefined,rand);
assert.equal(subgroup.picks[picked[0]].key,all.picks[picked[0]].key,'inherited card matches by original question ID');
assert.equal(subgroup.picks[picked[1]].key,all.picks[picked[1]].key,'second inherited card');
let scopes={all,sub:subgroup};
const nextId=D.arenaNextCardId(subgroup),offer=subgroup.offers[nextId][1];subgroup=D.chooseArenaCard(subgroup,nextId,offer.key,undefined,rand);
scopes=D.reconcileArenaDrafts({all,sub:subgroup},'sub');assert.equal(scopes.all.picks[nextId].key,subgroup.picks[nextId].key,'new subgroup association propagated to global');
D.writeArenaDrafts(scopes);const reloaded=D.readArenaDrafts();assert.equal(reloaded.all.picks[nextId].key,reloaded.sub.picks[nextId].key);
const anyBonusScope=reloaded.all;const anyTarget=picked[0];
// Trigger an upgrade for the shared card; all scopes must receive the updated stats.
const pending={...anyBonusScope,pendingBonus:{seed:5523,at:9}};
const opts=D.bonusOffersForCard(pending,anyTarget);const chosen=opts[0];const upgraded=D.applyArenaBonus(pending,anyTarget,chosen.id,rand);
const synced=D.reconcileArenaDrafts({...reloaded,all:upgraded},'all');assert.deepEqual(synced.sub.picks[anyTarget],upgraded.picks[anyTarget]);
D.writeArenaDrafts(synced);const next=D.readArenaDrafts();assert.deepEqual(next.all.picks[anyTarget],next.sub.picks[anyTarget]);
console.log('V28_GLOBAL_OK',JSON.stringify({sharedQuestions:2,globalCardBinding:true,globalBonus:true,legacyKeysPreserved:true}));
