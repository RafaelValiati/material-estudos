import type { PlantKind, Tile } from './types';
import { MAP_SIZE, REGION_SIZE, isUnlocked, edgeOfUnlocked } from './forestRegions';
export { MAP_SIZE } from './forestRegions';

export type Creature = {
  id: number; x: number; y: number; hp: number; maxHp: number;
  speed: number; attackTimer: number; kind: 'scout' | 'brute' | 'swift';
  phase: number; slowUntil: number;
};
export type Shot = { sx: number; sy: number; tx: number; ty: number; x: number; y: number; speed: number; kind: PlantKind | 'guardian'; targetId: number; damage: number; life: number };
export type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number };
export type ForestPlantStats = { name: string; cost: number; damage: number; range: number; rate: number; hp: number; description: string; icon: string; color: string };
export const PLANTS: Record<PlantKind,ForestPlantStats> = {
  tree: {name:'Árvore nativa',cost:45,damage:0,range:0,rate:0,hp:105,description:'Recupera o solo e cria sombra e abrigo para novos habitantes.',icon:'🌳',color:'#a1d689'},
  shrub: {name:'Arbusto espinhoso',cost:23,damage:0,range:0,rate:0,hp:160,description:'Cria abrigo e uma barreira que impede o avanço dos invasores.',icon:'🌿',color:'#99c98f'},
  flower: {name:'Flor da aurora',cost:18,damage:0,range:0,rate:0,hp:65,description:'Recupera o solo, atrai polinizadores e sustenta a comunidade.',icon:'🌼',color:'#e7ca80'},
  mushroom: {name:'Cogumelo silvestre',cost:34,damage:0,range:0,rate:0,hp:85,description:'Ajuda a revitalizar a terra e diversifica os habitats.',icon:'🍄',color:'#b6a2d7'},
};
export const plantKinds = Object.keys(PLANTS) as PlantKind[];
export const HEART_X = Math.floor(MAP_SIZE / 2);
export const HEART_Y = Math.floor(MAP_SIZE / 2);
export const TW = 68;
export const TH = 34;
export function ix(x: number,y: number) {return y*MAP_SIZE+x;}
export function xy(i: number) { return {x: i % MAP_SIZE,y: Math.floor(i/MAP_SIZE)}; }
export function toWorld(x:number,y:number) { return {x:(x-y)*TW/2,y:(x+y)*TH/2}; }
export function toGrid(x:number,y:number) {return {x:y/TH+x/TW,y:y/TH-x/TW};}
export function distance(x:number,y:number,a:number,b:number){return Math.hypot(x-a,y-b);}
export function seeded(a:number,b:number,s=0){const n=Math.sin(a*127.1+b*311.7+s*84.53)*43758.5453;return n-Math.floor(n);}
export function isWater(x:number,y:number) {
  // Dois recantos naturais nas bordas: não atravessam a base nem fecham o mapa.
  return ((x-18)*(x-18)/17+(y-30)*(y-30)/11<1)
    || ((x-31)*(x-31)/14+(y-18)*(y-18)/10<1)
    || ((x-9)*(x-9)/15+(y-12)*(y-12)/13<1)
    || ((x-39)*(x-39)/12+(y-37)*(y-37)/18<1);
}
export function isBlocked(x:number,y:number) {
  return x<0 || y<0 || x>=MAP_SIZE || y>=MAP_SIZE
   || isWater(x,y) || distance(x,y,HEART_X,HEART_Y)<1.5;
}
export function availableToPlant(tiles:Tile[],x:number,y:number,regions?:readonly string[]) {
  return (!regions || isUnlocked(x,y,regions)) && !isBlocked(x,y) && tiles[ix(x,y)]?.kind==='empty';
}
export function enemyForWave(wave:number,index:number,regions:readonly string[]):Creature {
  const side=index%4;
  // Invade pelas margens efetivamente desbloqueadas, mesmo com terreno irregular.
  const edge:{x:number;y:number}[]=[];
  for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
    if(!edgeOfUnlocked(x,y,regions))continue;
    if(side===0&&!isUnlocked(x,y-1,regions))edge.push({x,y});
    if(side===1&&!isUnlocked(x+1,y,regions))edge.push({x,y});
    if(side===2&&!isUnlocked(x,y+1,regions))edge.push({x,y});
    if(side===3&&!isUnlocked(x-1,y,regions))edge.push({x,y});
  }
  const chosen=edge[Math.min(edge.length-1,Math.floor(seeded(wave,index,12)*edge.length))] || {x:HEART_X,y:HEART_Y-REGION_SIZE*1.5};
  const p={x:chosen.x+.13,y:chosen.y+.13};
  const kind:Creature['kind']=wave>2 && index%7===0?'brute':wave>1 && index%4===0?'swift':'scout';
  const hp=(kind==='brute'?90:kind==='swift'?35:50)+wave*8;
  return {id:wave*10000+index+1,...p,hp,maxHp:hp,speed:(kind==='swift'?2.35:kind==='brute'?.85:1.32)+Math.min(.6,wave*.045),attackTimer:0,kind,phase:seeded(index,wave,8)*6.28,slowUntil:0};
}
export function nextWaveTotal(wave:number) {return Math.min(48,7+wave*4);}
export function nearestTarget(x:number,y:number,range:number,enemies:Creature[]):Creature|null {
  let selected:Creature|null=null;let best=range;
  for(const enemy of enemies){const d=distance(x,y,enemy.x,enemy.y);if(enemy.hp>0&&d<best){best=d;selected=enemy;}}
  return selected;
}
export function getPlantHealth(tile:Tile){return tile.hp??PLANTS[tile.kind as PlantKind]?.hp??0;}
