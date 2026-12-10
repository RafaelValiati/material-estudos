/** Mapa expansível: 7 × 7 regiões, cada uma com 7 × 7 espaços de plantio. */
export const REGION_SIZE = 7;
export const REGIONS_PER_SIDE = 7;
export const MAP_SIZE = REGION_SIZE * REGIONS_PER_SIDE;
export const INITIAL_REGIONS = [
  '2,2','3,2','4,2',
  '2,3','3,3','4,3',
  '2,4','3,4','4,4',
];
export function regionKey(rx:number, ry:number){return `${rx},${ry}`;}
export function regionAt(x:number,y:number){return { rx:Math.floor(x/REGION_SIZE),ry:Math.floor(y/REGION_SIZE) };}
function jitter(a:number,b:number,s:number){
  const n=Math.sin(a*127.1+b*311.7+s*53.71)*43758.5453;
  return n-Math.floor(n);
}
/** A borda de cada região é sinuosa: o terreno não termina num quadrado perfeito. */
export function isUnlocked(x:number,y:number,regions:readonly string[]){
  if(x<0||y<0||x>=MAP_SIZE||y>=MAP_SIZE)return false;
  const {rx,ry}=regionAt(x,y),key=regionKey(rx,ry);
  if(!regions.includes(key))return false;
  const lx=x%REGION_SIZE,ly=y%REGION_SIZE;
  const owned=(cx:number,cy:number)=>regions.includes(regionKey(cx,cy));
  // Recortes de 0–2 espaços, variando lentamente ao longo das margens.
  if(!owned(rx-1,ry)&&lx<Math.floor(jitter(ly+ry*7,rx,3)*2.6))return false;
  if(!owned(rx+1,ry)&&lx>6-Math.floor(jitter(ly+ry*7,rx+1,7)*2.6))return false;
  if(!owned(rx,ry-1)&&ly<Math.floor(jitter(lx+rx*7,ry,9)*2.6))return false;
  if(!owned(rx,ry+1)&&ly>6-Math.floor(jitter(lx+rx*7,ry+1,11)*2.6))return false;
  return true;
}
export function canUnlock(rx:number,ry:number,regions:readonly string[]){
  if(rx<0||ry<0||rx>=REGIONS_PER_SIDE||ry>=REGIONS_PER_SIDE)return false;
  if(regions.includes(regionKey(rx,ry)))return false;
  return [[rx-1,ry],[rx+1,ry],[rx,ry-1],[rx,ry+1]].some(([x,y])=>regions.includes(regionKey(x,y)));
}
export function expansionCost(regions:readonly string[]){return 95 + Math.max(0,regions.length-INITIAL_REGIONS.length)*24;}
export function frontierRegions(regions:readonly string[]){
  const unlocked=new Set(regions),frontier:string[]=[];
  for(let ry=0;ry<REGIONS_PER_SIDE;ry++)for(let rx=0;rx<REGIONS_PER_SIDE;rx++){
    const key=regionKey(rx,ry);
    if(!unlocked.has(key) && canUnlock(rx,ry,regions))frontier.push(key);
  }
  return frontier;
}
export function edgeOfUnlocked(x:number,y:number,regions:readonly string[]){
  return isUnlocked(x,y,regions) && ([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!isUnlocked(x+dx,y+dy,regions)));
}
export function unlockedCount(regions:readonly string[]){
  let count=0;
  for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++)if(isUnlocked(x,y,regions))count++;
  return count;
}
