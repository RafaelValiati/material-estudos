import type { PlantKind, Tile } from './types';
import type { Creature, Particle, Shot } from './forestLogic';
import { HEART_X, HEART_Y, MAP_SIZE, distance, enemyForWave, getPlantHealth, nearestTarget, isWater, xy } from './forestLogic';
import { INITIAL_REGIONS, isUnlocked } from './forestRegions';
import type { Resident } from './forestPainter';
import { ecologyState, updateEcology, livingSoilPercent, type EcologyState } from './forestEcology';

export type Guardian = { id:number; x:number; y:number; homeX:number; homeY:number; health:number; maxHealth:number; nextAttack:number; style:number; phase:number; facing:number; action:'patrol'|'protect' };
export type Outcome = { won: boolean; killed: number; lostWildlife: number; reward: number; heartHp: number };
export type Game = EcologyState & {
  width: number; height: number; camera: {x:number;y:number;zoom:number};
  creatures: Creature[]; shots: Shot[]; particles: Particle[]; residents: Resident[]; guardians: Guardian[];
  originalResidents: number; wildlifeLost: number; selected:number|null; hover:number|null;
  brush:PlantKind|null; active:boolean; paused:boolean; spawned:number; total:number; spawnClock:number;
  killed:number; time:number; lastTime:number; plantTimers:Map<number,number>; plantHealth:Map<number,number>;
  destroyed:Set<number>; heartHp:number; ended:boolean; unlockedRegions:string[]; expanding?:boolean; guardianSpawnClock:number; nextGuardianId:number;
};
export const INITIAL_RESIDENTS: Resident[] = [
  {x:23.3,y:25.1,kind:'rabbit',phase:4},
  {x:25.5,y:22.6,kind:'butterfly',phase:7},
  {x:22.7,y:22.8,kind:'bird',phase:8},
  {x:18.2,y:23.8,kind:'deer',phase:1},
  {x:29.5,y:28.6,kind:'deer',phase:3},
  {x:30.3,y:20.5,kind:'fox',phase:2},
  {x:20.5,y:30.1,kind:'rabbit',phase:5},
  {x:17.7,y:27.3,kind:'bird',phase:2},
  {x:28.3,y:17.8,kind:'butterfly',phase:9},
  {x:33.2,y:25.8,kind:'bird',phase:4},
];
/** A biodiversidade começa pequena e novas espécies aparecem em solo regenerado. */
export function wildlifeForVitality(v:Float32Array):Resident[] {
  return INITIAL_RESIDENTS.filter((r,i)=>i<3||v[Math.round(r.y)*MAP_SIZE+Math.round(r.x)]>.53)
    .map(r=>({...r}));
}

export function makeGame(hp:number,regions:readonly string[]=INITIAL_REGIONS):Game {return {
  width:900,height:630,camera:{x:0,y:(MAP_SIZE-1)*17,zoom:.72},creatures:[],shots:[],particles:[],guardians:[],
  residents:INITIAL_RESIDENTS.slice(0,3).map(r=>({...r})),originalResidents:INITIAL_RESIDENTS.length,wildlifeLost:0,
  ...ecologyState(),selected:null,hover:null,brush:'tree',active:false,paused:false,spawned:0,total:0,spawnClock:0,
  killed:0,time:0,lastTime:0,plantTimers:new Map(),plantHealth:new Map(),destroyed:new Set(),heartHp:hp,ended:false,unlockedRegions:[...regions],guardianSpawnClock:2,nextGuardianId:1,
};}
export function estimateBiodiversity(g:Game){return Math.max(0,Math.round(100*(g.originalResidents-g.wildlifeLost)/g.originalResidents));}
/** Uma comunidade fictícia nasce à medida que a floresta tem vida suficiente. Sem plantas, sem guardiões. */
export function guardianCapacity(tiles:readonly Tile[],vitality:Float32Array,regions:readonly string[]):number {
  let plants=0;
  for(const tile of tiles)if(tile?.kind!=='empty')plants++;
  if(plants<2)return 0;
  const soil=livingSoilPercent(vitality,regions);
  const fromPlanting=Math.floor(plants/2);
  const fromSoil=Math.floor(Math.max(0,soil-18)/24);
  return Math.min(12,fromPlanting+fromSoil);
}
function eligibleHabitat(g:Game,tiles:readonly Tile[]):{x:number;y:number}|null{
  const candidates:number[]=[];
  for(let i=0;i<tiles.length;i++){
    if(tiles[i]?.kind==='empty')continue;
    const x=i%MAP_SIZE,y=Math.floor(i/MAP_SIZE);
    if(g.vitality[i]>.25&&isUnlocked(x,y,g.unlockedRegions))candidates.push(i);
  }
  if(!candidates.length)return null;
  const at=candidates[(g.nextGuardianId*7+3)%candidates.length];
  const x=at%MAP_SIZE,y=Math.floor(at/MAP_SIZE);
  for(let r=1;r<=3;r++)for(const [dx,dy] of [[r,0],[0,r],[-r,0],[0,-r],[r,r],[-r,-r]]){
    const gx=x+dx,gy=y+dy;
    if(gx>=0&&gy>=0&&gx<MAP_SIZE&&gy<MAP_SIZE&&isUnlocked(gx,gy,g.unlockedRegions)&&!isWater(gx,gy)&&g.vitality[gy*MAP_SIZE+gx]>.22)
      return {x:gx,y:gy};
  }
  return {x:HEART_X+1,y:HEART_Y+1};
}
function moveGuardian(g:Game,guardian:Guardian,tx:number,ty:number,dt:number,speed:number){
  const d=distance(guardian.x,guardian.y,tx,ty);
  if(d<.09)return;
  const step=Math.min(d,speed*dt),nx=guardian.x+(tx-guardian.x)/d*step,ny=guardian.y+(ty-guardian.y)/d*step;
  const x=Math.round(nx),y=Math.round(ny);
  if(x>=0&&y>=0&&x<MAP_SIZE&&y<MAP_SIZE&&!isWater(x,y)&&isUnlocked(x,y,g.unlockedRegions)){
    guardian.facing=tx-guardian.x>=0?1:-1;
    guardian.x=nx;guardian.y=ny;
  }
}
function updateGuardians(g:Game,dt:number,tiles:readonly Tile[]){
  const max=guardianCapacity(tiles,g.vitality,g.unlockedRegions);
  // A entrada de novos moradores é gradual e depende do ecossistema.
  g.guardianSpawnClock-=dt;
  if(g.guardians.length<max && g.guardianSpawnClock<=0){
    const habitat=eligibleHabitat(g,tiles);
    if(habitat){
      const id=g.nextGuardianId++;
      g.guardians.push({id,x:habitat.x,y:habitat.y,homeX:habitat.x,homeY:habitat.y,
        health:100,maxHealth:100,nextAttack:g.time+.35,style:id%3,phase:id*1.71,facing:1,action:'patrol'});
    }
    g.guardianSpawnClock=5;
  }
  // Se todos os habitats desaparecem, a comunidade migra sem punição permanente.
  while(g.guardians.length>max)g.guardians.pop();
  for(const guardian of g.guardians){
    const enemy=nearestTarget(guardian.x,guardian.y,9.5,g.creatures);
    if(g.active && !g.paused && enemy){
      guardian.action='protect';
      const d=distance(guardian.x,guardian.y,enemy.x,enemy.y);
      if(d>4.05)moveGuardian(g,guardian,enemy.x,enemy.y,dt,1.95);
      if(d<5.2&&g.time>=guardian.nextAttack){
        guardian.nextAttack=g.time+(guardian.style===1?.69:.86);
        g.shots.push({sx:guardian.x,sy:guardian.y,tx:enemy.x,ty:enemy.y,x:guardian.x,y:guardian.y,
          targetId:enemy.id,speed:13,kind:'guardian',damage:guardian.style===1?24:29,life:1.9});
      }
    }else{
      guardian.action='patrol';
      const phase=g.time*.22+guardian.phase;
      const tx=guardian.homeX+Math.sin(phase)*1.05,ty=guardian.homeY+Math.cos(phase*1.17)*.92;
      moveGuardian(g,guardian,tx,ty,dt,.52);
      if(g.active&&!g.paused&&guardian.health<guardian.maxHealth)guardian.health=Math.min(guardian.maxHealth,guardian.health+dt*1.4);
    }
  }
}
function createParticles(g:Game,x:number,y:number,color:string,count=6){
  for(let i=0;i<count;i++){const a=i*Math.PI*2/count;g.particles.push({x,y,vx:Math.cos(a)*(.4+Math.random()),vy:Math.sin(a)*(.4+Math.random()),life:.55,maxLife:.55,color,size:2.5+Math.random()*2.5});}
}
export function simulate(g:Game,dt:number,tiles:Tile[],wave:number,onDestroyed:(i:number)=>void,onOutcome:(o:Outcome)=>void){
  g.time+=dt;
  updateEcology(g,dt,tiles,g.unlockedRegions);
  if(!g.active){
    // Só animais adequados à vegetação existente podem povoar novos habitats.
    const available=wildlifeForVitality(g.vitality);
    for(const resident of available){
      if(!g.residents.some(r=>r.phase===resident.phase&&r.kind===resident.kind))g.residents.push(resident);
    }
  }
  if(g.paused)return;
  updateGuardians(g,dt,tiles);
  if(!g.active)return;
  g.spawnClock-=dt;
  if(g.spawned<g.total && g.spawnClock<=0){g.creatures.push(enemyForWave(wave,g.spawned,g.unlockedRegions));g.spawned++;g.spawnClock=.56;}
  // As plantas não disparam: seu papel é gerar habitat e sustentar guardiões.
  // Ataques das criaturas: árvores próximas e animais desprotegidos são alvos.
  for(const enemy of g.creatures){
    if(enemy.hp<=0)continue;
    const d=distance(enemy.x,enemy.y,HEART_X,HEART_Y);
    if(d<.68){enemy.hp=0;g.heartHp=Math.max(0,g.heartHp-(enemy.kind==='brute'?3:1));createParticles(g,enemy.x,enemy.y,'#f18cbb',9);continue;}
    // Invasores próximos ameaçam também os defensores da comunidade.
    const nearby=g.guardians.find(h=>distance(enemy.x,enemy.y,h.x,h.y)<.72);
    if(nearby){
      enemy.attackTimer-=dt;
      if(enemy.attackTimer<=0){
        enemy.attackTimer=enemy.kind==='brute'?.62:.90;
        nearby.health-=enemy.kind==='brute'?19:10;
        createParticles(g,nearby.x,nearby.y,'#e9bf82',3);
        if(nearby.health<=0){
          g.guardians=g.guardians.filter(h=>h.id!==nearby.id);
          g.guardianSpawnClock=Math.max(6,g.guardianSpawnClock);
        }
      }
      continue;
    }
    let obstacle=-1;
    for(let i=0;i<tiles.length;i++){
      const tile=tiles[i];if(tile.kind==='empty'||g.destroyed.has(i))continue;
      const p=xy(i);
      if(distance(enemy.x,enemy.y,p.x,p.y)<.6){obstacle=i;break;}
    }
    if(obstacle!==-1){
      enemy.attackTimer-=dt;
      if(enemy.attackTimer<=0){
        enemy.attackTimer=enemy.kind==='brute'?.5:.85;
        const tile=tiles[obstacle],hp=(g.plantHealth.get(obstacle)??getPlantHealth(tile))-(enemy.kind==='brute'?21:12);
        g.plantHealth.set(obstacle,hp);
        createParticles(g,enemy.x,enemy.y,'#dd8fc9',3);
        if(hp<=0){g.destroyed.add(obstacle);onDestroyed(obstacle);createParticles(g,enemy.x,enemy.y,'#8fa97c',10);}
      }
      continue;
    }
    const vx=(HEART_X-enemy.x)/d,vy=(HEART_Y-enemy.y)/d;
    const slow=g.time<enemy.slowUntil?.5:1;
    enemy.x+=vx*enemy.speed*slow*dt;enemy.y+=vy*enemy.speed*slow*dt;
    // Animais podem sofrer se o invasor atravessar o habitat; a defesa protege a biodiversidade.
    for(let i=g.residents.length-1;i>=0;i--){
      const animal=g.residents[i];if(distance(enemy.x,enemy.y,animal.x,animal.y)<.47){
        createParticles(g,animal.x,animal.y,'#e8cfa4',7);
        g.residents.splice(i,1);g.wildlifeLost++;break;
      }
    }
  }
  for(let i=g.shots.length-1;i>=0;i--){
    const shot=g.shots[i];const target=g.creatures.find(e=>e.id===shot.targetId&&e.hp>0);
    if(!target){g.shots.splice(i,1);continue;}
    const d=distance(shot.x,shot.y,target.x,target.y);
    const step=shot.speed*dt;
    if(d<step+.12){
      target.hp-=shot.damage;
      createParticles(g,target.x,target.y,'#e9c58a',4);
      g.shots.splice(i,1);
    }else{shot.x+=(target.x-shot.x)/d*step;shot.y+=(target.y-shot.y)/d*step;shot.life-=dt;if(shot.life<=0)g.shots.splice(i,1);}
  }
  for(let i=g.creatures.length-1;i>=0;i--){
    if(g.creatures[i].hp<=0){if(distance(g.creatures[i].x,g.creatures[i].y,HEART_X,HEART_Y)>.69)g.killed++;g.creatures.splice(i,1);}
  }
  for(let i=g.particles.length-1;i>=0;i--){const p=g.particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.life<=0)g.particles.splice(i,1);}
  if(g.heartHp===0){g.active=false;g.paused=false;g.ended=true;onOutcome({won:false,killed:g.killed,lostWildlife:g.wildlifeLost,reward:0,heartHp:0});return;}
  if(g.spawned>=g.total&&g.creatures.length===0){
    g.active=false;g.paused=false;g.ended=true;
    const reward=30+wave*9+Math.round(estimateBiodiversity(g)*.13);
    onOutcome({won:true,killed:g.killed,lostWildlife:g.wildlifeLost,reward,heartHp:g.heartHp});
  }
}
