/**
 * MnemoWorld V1.2: regeneração viva do solo.
 * A Árvore-Mãe mantém uma clareira fértil. Plantas novas restauram o terreno
 * gradualmente, em ondas de expansão, sem alterar o sistema de combate.
 */
import type { Tile } from './types';
import { HEART_X, HEART_Y, MAP_SIZE, distance, ix, isWater } from './forestLogic';
import { isUnlocked } from './forestRegions';

export type EcologyState = {
  vitality: Float32Array;
  vitalityTarget: Float32Array;
  ecologicalClock: number;
  ecologyStarted: boolean;
  plantBirth: Map<number,number>;
  lastPlantSignature: string;
  lastRegionsSignature: string;
};

export function ecologyState():EcologyState { return {
  vitality:new Float32Array(MAP_SIZE*MAP_SIZE),
  vitalityTarget:new Float32Array(MAP_SIZE*MAP_SIZE),
  ecologicalClock:0,ecologyStarted:false,plantBirth:new Map(),
  lastPlantSignature:'',lastRegionsSignature:'',
}; }

const strength={tree:.96,shrub:.86,flower:.76,mushroom:.77};
const influenceRadius={tree:5.6,shrub:3.9,flower:3.8,mushroom:3.4};

export function makeVitalityTarget(tiles:readonly Tile[],regions:readonly string[],birth:Map<number,number>,now:number):Float32Array {
  const result=new Float32Array(MAP_SIZE*MAP_SIZE);
  // Não existe uma floresta pronta: apenas a Árvore-Mãe sustenta a clareira.
  for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
    if(!isUnlocked(x,y,regions)||isWater(x,y))continue;
    const d=distance(x,y,HEART_X,HEART_Y),r=6.25;
    const value=Math.max(0,1-d/r);
    result[ix(x,y)]=Math.min(1,Math.pow(value,1.05)*1.12);
  }
  for(let i=0;i<tiles.length;i++){
    const plant=tiles[i];if(!plant||plant.kind==='empty')continue;
    const baseRadius=influenceRadius[plant.kind];
    const age=now-(birth.get(i)??-1e6);
    // A zona fértil cresce como uma onda durante ~30 s após o plantio.
    const spread=Math.max(0,Math.min(1,age/32));
    const radius=.85+(baseRadius-.85)*(spread*spread*(3-2*spread));
    const px=i%MAP_SIZE,py=Math.floor(i/MAP_SIZE),r2=Math.ceil(radius);
    for(let y=Math.max(0,py-r2);y<=Math.min(MAP_SIZE-1,py+r2);y++){
      for(let x=Math.max(0,px-r2);x<=Math.min(MAP_SIZE-1,px+r2);x++){
        if(!isUnlocked(x,y,regions)||isWater(x,y))continue;
        const d=Math.hypot(x-px,y-py);if(d>=radius)continue;
        const k=ix(x,y),falloff=Math.pow(1-d/radius,1.14);
        const gain=strength[plant.kind]*falloff;
        result[k]=1-(1-result[k])*(1-gain);
      }
    }
  }
  return result;
}

export function updateEcology(state:EcologyState & {time:number},dt:number,tiles:readonly Tile[],regions:readonly string[]){
  state.ecologicalClock+=dt;
  if(state.ecologicalClock<.15 && state.ecologyStarted)return;
  const elapsed=state.ecologicalClock;state.ecologicalClock=0;
  const signature=tiles.map((tile,i)=>tile?.kind!=='empty'?`${i}:${tile.kind}`:'').filter(Boolean).join('|');
  const regionSignature=regions.join('|');
  if(signature!==state.lastPlantSignature){
    const live=new Set<number>();
    tiles.forEach((tile,i)=>{if(tile?.kind!=='empty'){
      live.add(i);
      if(!state.plantBirth.has(i))state.plantBirth.set(i,state.ecologyStarted?state.time:-1e6);
    }});
    for(const key of state.plantBirth.keys())if(!live.has(key))state.plantBirth.delete(key);
    state.lastPlantSignature=signature;
  }
  if(regionSignature!==state.lastRegionsSignature)state.lastRegionsSignature=regionSignature;
  state.vitalityTarget=makeVitalityTarget(tiles,regions,state.plantBirth,state.time);
  if(!state.ecologyStarted){state.vitality.set(state.vitalityTarget);state.ecologyStarted=true;return;}
  for(let i=0;i<state.vitality.length;i++){
    const goal=state.vitalityTarget[i],v=state.vitality[i];
    // Fertilidade avança suavemente; após a destruição também desaparece aos poucos.
    const alpha=1-Math.exp(-elapsed/(goal>v?2.4:13));
    state.vitality[i]=v+(goal-v)*alpha;
  }
}

export function livingSoilPercent(vitality:Float32Array,regions:readonly string[]):number {
  let alive=0,total=0;
  for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
    if(!isUnlocked(x,y,regions)||isWater(x,y))continue;
    total++;
    if(vitality[ix(x,y)]>=.31)alive++;
  }
  return total?Math.round(100*alive/total):0;
}
