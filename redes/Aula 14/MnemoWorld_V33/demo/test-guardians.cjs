const fs=require('fs'), vm=require('vm'),assert=require('assert');
const compiled=fs.readFileSync(__dirname+'/compiled-demo.js','utf8');
const core=compiled.slice(0,compiled.indexOf('const storageKey='));
const test=`
const tiles=Array.from({length:MAP_SIZE*MAP_SIZE},()=>({kind:'empty',stage:0}));
const g=makeGame(20,INITIAL_REGIONS);
const noPlant=guardianCapacity(tiles,g.vitality,g.unlockedRegions);
if(noPlant!==0)throw Error('Starting forest must not have guardians');
for(const [x,y,k] of [[23,23,'tree'],[22,26,'flower'],[26,23,'shrub'],[27,24,'mushroom'],[27,25,'tree'],[23,27,'flower']])tiles[ix(x,y)]={kind:k,stage:2,hp:PLANTS[k].hp};
for(let i=0;i<240;i++)simulate(g,.05,tiles,1,()=>{},()=>{});
if(g.guardians.length<1)throw Error('Guardians failed to arrive after planting');
if(g.shots.length!==0)throw Error('Plants must not shoot while peaceful');
const capacity=guardianCapacity(tiles,g.vitality,g.unlockedRegions);
if(capacity<1)throw Error('Guardian capacity did not increase');
// Force invader near a guardian, to show that it is the guardian who shoots.
const p=g.guardians[0];const enemy={id:1,x:p.x+3.6,y:p.y,hp:150,maxHp:150,speed:0,attackTimer:1,kind:'scout',phase:0,slowUntil:0};
g.creatures=[enemy];g.active=true;g.total=1;g.spawned=1;g.spawnClock=100;
let guardianShot=false;
for(let i=0;i<100;i++){
 simulate(g,.05,tiles,1,()=>{},()=>{});
 if(g.shots.some(sh=>sh.kind==='guardian'))guardianShot=true;
}
if(!guardianShot)throw Error('Guardian did not shoot');
if(g.killed===0&&enemy.hp>=150)throw Error('Invader was not damaged');
if(g.shots.some(sh=>sh.kind!=='guardian'))throw Error('Non-guardian shot found');
console.log('GUARDIANS_OK',JSON.stringify({count:g.guardians.length,capacity,enemyHp:enemy.hp,guardianShot,killed:g.killed,plantDamage:PLANTS.tree.damage}));
`;
vm.runInNewContext(core+test,{console,Math,Map,Set,Float32Array,Date});
