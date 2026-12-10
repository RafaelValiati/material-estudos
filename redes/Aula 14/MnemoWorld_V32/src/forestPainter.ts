import type { Creature, Particle, Shot } from './forestLogic';
import type { Guardian } from './forestEngine';
import { HEART_X, HEART_Y, MAP_SIZE, PLANTS, TH, TW, distance, isWater, ix, seeded, toWorld, xy } from './forestLogic';
import type { PlantKind, Tile } from './types';
import { isUnlocked, canUnlock, expansionCost, REGION_SIZE, REGIONS_PER_SIDE } from './forestRegions';
import { paintArt } from './forestArt';

type C=CanvasRenderingContext2D;
export type Resident={x:number;y:number;kind:'deer'|'fox'|'rabbit'|'bird'|'butterfly';phase:number};
export type DrawState={vitality:Float32Array;tiles:Tile[];creatures:Creature[];shots:Shot[];particles:Particle[];residents:Resident[];guardians:Guardian[];selected:number|null;hover:number|null;brush:PlantKind|null;expanding?:boolean;unlockedRegions:string[];plantHealth?:Map<number,number>;time:number;heartHp:number;waveActive:boolean;camera:{x:number;y:number;zoom:number};width:number;height:number};
const pt=(x:number,y:number)=>toWorld(x,y);
const palette={soil:'#877e52',water:'#416c79',waterLite:'#709c9b',dark:'#1e2b21',glade:'#b09b68',green:'#829668'};
function diamond(ctx:C,x:number,y:number,w:number,h:number,fill:string,stroke?:string){ctx.beginPath();ctx.moveTo(x,y-h/2);ctx.lineTo(x+w/2,y);ctx.lineTo(x,y+h/2);ctx.lineTo(x-w/2,y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
function rect(ctx:C,x:number,y:number,w:number,h:number,color:string){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function selection(ctx:C,x:number,y:number,good:boolean){
 ctx.save();ctx.lineWidth=2;ctx.strokeStyle=good?'#f5e3a5':'#e49f9d';ctx.fillStyle=good?'#ddecb62a':'#df64602d';
 diamond(ctx,x,y,TW,TH,ctx.fillStyle as string,ctx.strokeStyle as string);ctx.restore();
}
function groundShadow(ctx:C,x:number,y:number,w:number,h:number,a=.32){
 ctx.save();ctx.fillStyle=`rgba(15,21,14,${a})`;ctx.beginPath();ctx.ellipse(x+6,y-2,w,h,-.14,0,Math.PI*2);ctx.fill();ctx.restore();
}
/** O vento desloca a copa 1–3 px mantendo as raízes fixas no solo. */
function windArt(ctx:C,name:string,x:number,y:number,w:number,h:number,t:number,seed=0,opacity=1){
 const sway=Math.sin(t*1.06+seed*2.71)*.009+Math.sin(t*.51+seed*.43)*.004;
 ctx.save();ctx.translate(x,y);ctx.transform(1,0,-sway,1,0,0);
 paintArt(ctx,name,0,0,w,h,opacity);ctx.restore();
}
/** Coníferas pequenas em massas: silhuetas e proporções próximas à leitura de RTS clássico. */
const healthyPines=[0,2,3,4,6,7,8,9,10];
function smallPine(seed:number,wintry=false){
 const pool=wintry?[1,5,11,4,9]:healthyPines;
 return 'smallpine'+pool[Math.floor(seeded(seed,14,7)*pool.length)%pool.length];
}
function drawTree(ctx:C,x:number,y:number,seed:number,scale=1,t=0){
 const kind=smallPine(seed);
 const w=60*scale,h=(99+seeded(seed,37,5)*10)*scale;
 groundShadow(ctx,x,y,w*.26,5*scale,.11);
 windArt(ctx,kind,x,y,w,h,t,seed,.98);
}
export function paintPlant(ctx:C,kind:PlantKind,x:number,y:number,size=1,stage=2,seed=1,time=0){
 const grow=stage===1?.61:1;const a=size*grow;
 if(kind==='tree'){
   // Árvores plantadas usam a mesma família das árvores naturais, mas ficam
   // ligeiramente maiores para diferenciar as defesas das árvores decorativas.
   const name=smallPine(Math.floor(seed*1000)+7);
   groundShadow(ctx,x,y,24*a,6*a,.23);
   windArt(ctx,name,x,y,86*a,131*a,time,seed);
 }
 if(kind==='shrub'){groundShadow(ctx,x,y,30*a,7*a,.28);windArt(ctx,'shrub0',x,y,92*a,70*a,time,seed);}
 if(kind==='flower'){groundShadow(ctx,x,y,25*a,5*a,.21);windArt(ctx,'flower',x,y,78*a,53*a,time*1.3,seed);}
 if(kind==='mushroom'){groundShadow(ctx,x,y,26*a,6*a,.28);paintArt(ctx,'mushroom',x,y,80*a,65*a);}

}
function paintAnimal(ctx:C,r:Resident,t:number){
 const p=pt(r.x,r.y),dy=Math.sin(t*1.9+r.phase)*1.1;
 const sizes:Record<string,[number,number]>={deer:[53,68],fox:[48,37],rabbit:[26,26],bird:[26,26],butterfly:[21,21]};
 const [w,h]=sizes[r.kind];
 groundShadow(ctx,p.x,p.y,w*.24,4,.17);
 paintArt(ctx,r.kind,p.x,p.y+dy-(r.kind==='bird'||r.kind==='butterfly'?14:0),w,h);
}
/** Defensores da comunidade: personagens pequenos com movimento suave e sem atributos culturais estereotipados. */
function paintGuardian(ctx:C,person:Guardian,t:number){
 const point=pt(person.x,person.y);
 const battle=person.action==='protect';
 const bob=Math.sin(t*(battle?8.4:3.1)+person.phase)*(battle?1.4:.65);
 const w=48,h=66;
 groundShadow(ctx,point.x,point.y,w*.33,4.2,.32);
 ctx.save();ctx.translate(point.x,point.y+bob);
 // Leve inclinação do corpo, como um sprite de RTS em patrulha.
 const walking=Math.sin(t*(battle?10:4)+person.phase)*.012;
 ctx.transform(person.facing,0,walking,1,0,0);
 paintArt(ctx,'guardian'+person.style,0,0,w,h);
 ctx.restore();
 if(battle&&Math.sin(t*6+person.phase)>.65){
   ctx.save();ctx.strokeStyle='#e5c98a';ctx.globalAlpha=.45;ctx.lineWidth=1.1;
   ctx.beginPath();ctx.arc(point.x+person.facing*12,point.y-34,7,-1.1,.8);ctx.stroke();ctx.restore();
 }
 if(person.health<person.maxHealth){
   rect(ctx,point.x-16,point.y-64,32,4,'#302824');
   rect(ctx,point.x-15,point.y-63,30*Math.max(0,person.health/person.maxHealth),2,'#a7d2a2');
 }
}
function paintCreature(ctx:C,e:Creature,t:number){
 const p=pt(e.x,e.y),sz=e.kind==='brute'?1.4:e.kind==='swift'?.8:1;
 groundShadow(ctx,p.x,p.y,23*sz,7,.32);
 paintArt(ctx,'enemy',p.x,p.y+Math.sin(t*6+e.phase)*1.4,64*sz,52*sz);
 const hp=Math.max(0,e.hp/e.maxHp),width=31*sz;
 if(e.hp<e.maxHp){rect(ctx,p.x-width/2,p.y-51*sz,width,4,'#281e21');rect(ctx,p.x-width/2+1,p.y-51*sz+1,(width-2)*hp,2,hp>.5?'#b0c578':'#d2a06f');}
}
function paintHeart(ctx:C,t:number,hp:number){
 const p=pt(HEART_X,HEART_Y);
 groundShadow(ctx,p.x,p.y,48,14,.39);
 windArt(ctx,'heart',p.x,p.y,177,182,t,6);
 ctx.save();ctx.globalAlpha=.18+.12*Math.sin(t*2.5);ctx.fillStyle=hp>0?'#afd7a3':'#d9a3b9';ctx.beginPath();ctx.ellipse(p.x,p.y-81,39,42,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
// Coordinates of the four naturally rounded ponds. Combat and plant collision
// continue to use the same underlying tile grid; the visual shoreline is smooth.
const lakes:[number,number,number,number][]=[[18,30,2.4,1.9],[31,18,2.25,1.7],[9,12,2.4,2.2],[39,37,2.2,2.4]];
function lakePath(ctx:C,cx:number,cy:number,rx:number,ry:number,jitter:number){
 ctx.beginPath();for(let i=0;i<=76;i++){
  const a=(i/76)*Math.PI*2;
  const j=1+.09*Math.sin(a*3+jitter)+.045*Math.sin(a*7+jitter*.7)+.035*Math.cos(a*11+jitter*.4);
  const p=pt(cx+Math.cos(a)*rx*j,cy+Math.sin(a)*ry*j);
  if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
 }ctx.closePath();
}
const patternCache:Record<string,CanvasPattern|null>={};
function tinyNoise(ctx:C,w:number,h:number,count:number,base:string,spots:string[],seedBias=0){
 rect(ctx,0,0,w,h,base);
 for(let i=0;i<count;i++){
  const x=seeded(i,11,seedBias)*w,y=seeded(i,17,seedBias+3)*h,r=1+seeded(i,23,seedBias+5)*3;
  ctx.fillStyle=spots[i%spots.length];ctx.globalAlpha=.15+.18*(i%3)/3;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;
}
function getPattern(ctx:C,key:'dead'|'grass'|'water'|'shallow'){
 if(patternCache[key]) return patternCache[key];
 const c=document.createElement('canvas'); c.width=96; c.height=96; const g=c.getContext('2d')!;
 g.imageSmoothingEnabled=true;
 if(key==='dead'){
  tinyNoise(g,96,96,220,'#8b7b58',['#7b6948','#9d8d65','#6f6148','#b39e78'],1);
  for(let i=0;i<22;i++){g.fillStyle=i%2?'#6a5b46':'#9c835d';g.globalAlpha=.18;g.fillRect((i*17)%96,(i*29)%96,10+((i*7)%12),3+((i*5)%4));}
  g.globalAlpha=1;
 } else if(key==='grass'){
  tinyNoise(g,96,96,260,'#73884f',['#5f7540','#899b5a','#9daa6e','#6d8150'],2);
  for(let i=0;i<90;i++){const x=(i*19)%96,y=(i*37)%96; g.strokeStyle=i%3===0?'#92aa60':'#5b7542'; g.globalAlpha=.25; g.beginPath(); g.moveTo(x,y); g.lineTo(x+1.5,y-4-(i%3)); g.stroke();}
  for(let i=0;i<26;i++){g.fillStyle=i%2?'#7d714d':'#5d6b44'; g.globalAlpha=.12; g.beginPath(); g.ellipse((i*31)%96,(i*13)%96,7+(i%4)*3,3+(i%2),0,0,Math.PI*2); g.fill();}
  g.globalAlpha=1;
 } else if(key==='water'){
  const gr=g.createLinearGradient(0,0,96,96); gr.addColorStop(0,'#5d8ea1'); gr.addColorStop(.45,'#3e738d'); gr.addColorStop(1,'#245064'); rect(g,0,0,96,96,gr as unknown as string);
  for(let i=0;i<28;i++){g.strokeStyle=i%2?'#9ec7cf55':'#2a596455'; g.lineWidth=1.2; g.beginPath(); const x=(i*15)%110-6, y=(i*11)%96; g.arc(x,y,8+(i%5)*2,0,Math.PI); g.stroke();}
 } else {
  const gr=g.createLinearGradient(0,0,96,96); gr.addColorStop(0,'#91aca4'); gr.addColorStop(.55,'#7f9e96'); gr.addColorStop(1,'#708e86'); rect(g,0,0,96,96,gr as unknown as string);
  for(let i=0;i<30;i++){g.fillStyle=i%2?'#c9c38d66':'#8ba68d44'; g.beginPath(); g.ellipse((i*21)%96,(i*27)%96,6+(i%4),2+(i%2),0,0,Math.PI*2); g.fill();}
 }
 patternCache[key]=ctx.createPattern(c,'repeat');
 return patternCache[key];
}
function drawTerrain(ctx:C,s:DrawState){
 const viewX=s.camera.x,viewY=s.camera.y,halfW=s.width/(2*s.camera.zoom)+130,halfH=s.height/(2*s.camera.zoom)+160;
 const visible=(p:{x:number;y:number})=>Math.abs(p.x-viewX)<halfW&&Math.abs(p.y-viewY)<halfH;
 const earthPattern=getPattern(ctx,'dead');
 const grassPattern=getPattern(ctx,'grass');
 const shallowPattern=getPattern(ctx,'shallow');
 const waterPattern=getPattern(ctx,'water');
 const c=pt((MAP_SIZE-1)/2,(MAP_SIZE-1)/2);
 diamond(ctx,c.x,c.y,MAP_SIZE*TW+2,MAP_SIZE*TH+2,earthPattern as unknown as string || '#7a6a4b');
 // Variações terrosas como nos RTS clássicos: menos uniforme e mais "pisado".
 for(let y=0;y<MAP_SIZE;y+=2)for(let x=0;x<MAP_SIZE;x+=2){
  const p=pt(x,y);if(!visible(p))continue;
  const life=s.vitality[ix(x,y)];
  if(seeded(x,y,66)>.54&&life<.25){
   ctx.save();ctx.globalAlpha=.07+.06*seeded(x,y,9);ctx.fillStyle=seeded(x,y,9)>.55?'#61553f':'#b59d71';
   ctx.beginPath();ctx.ellipse(p.x,p.y,18+seeded(x,y,91)*24,6+seeded(x,y,78)*8,.16,0,Math.PI*2);ctx.fill();ctx.restore();
  }
 }
 // Vegetação viva: manchas orgânicas e contínuas, como transições de terreno clássicas.
 for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
  const k=ix(x,y),v=s.vitality[k];
  if(v<.035||!isUnlocked(x,y,s.unlockedRegions)||isWater(x,y))continue;
  const p=pt(x,y);if(!visible(p))continue;
  const variation=.84+seeded(x,y,27)*.31;
  const width=(TW*.74+v*11)*variation,height=(TH*.82+v*6)*variation;
  ctx.save();ctx.globalAlpha=Math.min(.74,.12+v*.58);
  ctx.fillStyle=grassPattern||'#7a9257';ctx.beginPath();ctx.ellipse(p.x,p.y,width,height,.14*(seeded(x,y,12)-.5),0,Math.PI*2);ctx.fill();ctx.restore();
  if(v>.18){
   ctx.save();ctx.globalAlpha=Math.min(.25,v*.28);ctx.fillStyle='#a8b97b';
   ctx.beginPath();ctx.ellipse(p.x-3,p.y-2,width*.55,height*.32,.18,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  if(v>.26&&seeded(x,y,17)>.42){
   const wind=Math.sin(s.time*1.7+x*.4+y*.75)*1.7;
   const stalks=v>.62?3:2;
   ctx.save();ctx.strokeStyle=v>.52?'#a8b97c':'#809667';ctx.lineWidth=1.2;ctx.globalAlpha=Math.min(.58,.16+v*.42);
   for(let b=0;b<stalks;b++){
    const xx=p.x-12+b*8+(seeded(x,y,b+44)-.5)*4,yy=p.y+4+(b%2)*3;
    ctx.beginPath();ctx.moveTo(xx,yy);ctx.quadraticCurveTo(xx-2+wind*.5,yy-3,xx+wind,yy-7-v*4);ctx.stroke();
   }ctx.restore();
  }
  if(v>.65&&seeded(x,y,89)>.86){
   ctx.save();ctx.globalAlpha=.42;ctx.fillStyle=seeded(x,y,5)>.5?'#e6d4a1':'#dad9c1';
   for(let z=0;z<3;z++){const px=p.x-9+z*5,py=p.y+seeded(x,y,z)*7;ctx.beginPath();ctx.arc(px,py,1.1,0,Math.PI*2);ctx.fill();}
   ctx.restore();
  }
 }
 // Água: margem arenosa/rasteira + faixa clara + núcleo profundo.
 for(let i=0;i<lakes.length;i++){
  const [cx,cy,rx,ry]=lakes[i],p=pt(cx,cy);if(!visible(p))continue;
  ctx.save();
  lakePath(ctx,cx,cy,rx*1.42,ry*1.42,i*.7); ctx.fillStyle='#8a7955'; ctx.globalAlpha=.40; ctx.fill();
  lakePath(ctx,cx,cy,rx*1.28,ry*1.28,i*.7); ctx.fillStyle=shallowPattern as unknown as string || '#8ba49a'; ctx.globalAlpha=.95; ctx.fill();
  ctx.lineWidth=3.5; ctx.strokeStyle='#c1bb8e88'; ctx.stroke();
  lakePath(ctx,cx,cy,rx*1.08,ry*1.08,i*.7); ctx.fillStyle=waterPattern as unknown as string || '#416c79'; ctx.globalAlpha=1; ctx.fill();
  ctx.lineWidth=2.4; ctx.strokeStyle='#d2d7be66'; ctx.stroke();
  ctx.clip();
  for(let k=0;k<24;k++){
   const px=p.x+(seeded(k,i,43)-.5)*210,py=p.y+(seeded(k,i,57)-.5)*100;
   ctx.strokeStyle=k%2===0?'#d9ece080':'#7db6be70'; ctx.lineWidth=.8+(k%3)*.35;
   ctx.beginPath(); ctx.ellipse(px+Math.sin(s.time*1.2+k)*1.8,py,5+seeded(k,i,2)*12,1.7,0,0,Math.PI); ctx.stroke();
  }
  ctx.restore();
 }
 // Nevoeiro contínuo numa única forma: sem linhas de grade nem efeito xadrez.
 ctx.beginPath();
 for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
  const p=pt(x,y);if(!visible(p)||isUnlocked(x,y,s.unlockedRegions))continue;
  ctx.moveTo(p.x,p.y-TH/2-1);ctx.lineTo(p.x+TW/2+1,p.y);
  ctx.lineTo(p.x,p.y+TH/2+1);ctx.lineTo(p.x-TW/2-1,p.y);ctx.closePath();
 }
 ctx.fillStyle='#10191dde';ctx.fill();
 if(s.expanding)for(let ry=0;ry<REGIONS_PER_SIDE;ry++)for(let rx=0;rx<REGIONS_PER_SIDE;rx++){
  if(!canUnlock(rx,ry,s.unlockedRegions))continue;
  const cx=rx*REGION_SIZE+(REGION_SIZE-1)/2,cy=ry*REGION_SIZE+(REGION_SIZE-1)/2,p=pt(cx,cy);if(!visible(p))continue;
  const verts=[pt(rx*REGION_SIZE-.5,ry*REGION_SIZE-.5),pt((rx+1)*REGION_SIZE-.5,ry*REGION_SIZE-.5),pt((rx+1)*REGION_SIZE-.5,(ry+1)*REGION_SIZE-.5),pt(rx*REGION_SIZE-.5,(ry+1)*REGION_SIZE-.5)];
  ctx.save();ctx.strokeStyle='#e8d28b';ctx.lineWidth=3/s.camera.zoom;ctx.setLineDash([8/s.camera.zoom,6/s.camera.zoom]);ctx.beginPath();ctx.moveTo(verts[0].x,verts[0].y);verts.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.closePath();ctx.stroke();ctx.setLineDash([]);
  ctx.font='bold 15px Georgia,serif';ctx.textAlign='center';ctx.fillStyle='#fae8b9';ctx.shadowColor='#000';ctx.shadowBlur=5;ctx.fillText('DESBLOQUEAR',p.x,p.y-5);ctx.fillText(`${expansionCost(s.unlockedRegions)} FOLHAS`,p.x,p.y+14);ctx.restore();
 }
}
function drawWorld(ctx:C,s:DrawState){
 const {tiles,creatures,residents,guardians,shots,particles,selected,hover,brush,time:t}=s;
 drawTerrain(ctx,s);
 const objects:{depth:number;draw:()=>void}[]=[];
 const rangeX=s.width/(2*s.camera.zoom)+165,rangeY=s.height/(2*s.camera.zoom)+220;
 // Somente solo fértil possui bosques de coníferas pequenas e vegetação espontânea.
 // Terreno morto permanece exposto e estranho até o jogador começar a plantar.
 for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
  const k=ix(x,y),p=pt(x,y),v=seeded(x,y,81),life=s.vitality[k];
  if(Math.abs(p.x-s.camera.x)>rangeX||Math.abs(p.y-s.camera.y)>rangeY)continue;
  const owned=isUnlocked(x,y,s.unlockedRegions),dist=distance(x,y,HEART_X,HEART_Y);
  if(!owned){
   if(v>.983){objects.push({depth:x+y+.02,draw:()=>{ctx.save();ctx.globalAlpha=.30;paintArt(ctx,'rock',p.x,p.y,35,24);ctx.restore();}});}continue;
  }
  if(tiles[k].kind!=='empty'||isWater(x,y))continue;
  if(life<.16){
   // Pedras isoladas permanecem na superfície morta.
   if(v>.975)objects.push({depth:x+y+.021,draw:()=>paintArt(ctx,'rock',p.x,p.y,42,29,.65)});
   continue;
  }
  if(dist<3.5)continue;
  const grove=.53*Math.sin(x*.37+y*.16)+.38*Math.cos(y*.41-x*.18)+.14*Math.sin((x+y)*.13);
  // Arboretos aparecem em grupos contínuos, em vez de árvores enormes e isoladas.
  // Plantações promovem bosques gradualmente; solo estéril continua vazio.
  const patch=.46*grove+.27*Math.sin(x*.23-y*.17)+.19*Math.cos((x+y)*.21);
  const density=Math.min(.74,.22+(life-.27)*.83+patch*.17);
  if(life>.35&&v<density){
   const seed=x*73+y*29,scale=.81+seeded(x,y,90)*.30;
   const ox=(seeded(x,y,57)-.5)*20,oy=(seeded(x,y,85)-.5)*11;
   objects.push({depth:x+y+.03,draw:()=>{ctx.save();ctx.globalAlpha=Math.min(1,(life-.24)*2.6);drawTree(ctx,p.x+ox,p.y+oy,seed,scale,t);ctx.restore();}});
  }else if(life>.30&&v>.77&&seeded(x,y,60)>.69){
   const accessory=seeded(x,y,69)>.88?'rock':seeded(x,y,48)>.70?'shrub1':'flower';
   const ox=(seeded(x,y,37)-.5)*16;
   objects.push({depth:x+y+.026,draw:()=>{ctx.save();ctx.globalAlpha=Math.min(.9,life*1.2);paintArt(ctx,accessory,p.x+ox,p.y,accessory==='rock'?42:38,accessory==='rock'?30:25);ctx.restore();}});
  }
 }
 for(let i=0;i<tiles.length;i++){
  const tile=tiles[i];if(tile.kind==='empty')continue;
  const p=xy(i),w=pt(p.x,p.y);
  if(Math.abs(w.x-s.camera.x)>rangeX||Math.abs(w.y-s.camera.y)>rangeY)continue;
  objects.push({depth:p.x+p.y+.13,draw:()=>{
   const growing=tile.plantedAt?Math.min(1,Math.max(0,(Date.now()-tile.plantedAt)/30000)):1;
   const plantScale=.53+.47*growing;
   paintPlant(ctx,tile.kind as PlantKind,w.x,w.y,plantScale,tile.stage,i*.172,t);
   const hp=s.plantHealth?.get(i)??tile.hp;
   if(hp!==undefined&&hp<PLANTS[tile.kind as PlantKind].hp){rect(ctx,w.x-18,w.y+7,36,4,'#30302a');rect(ctx,w.x-17,w.y+8,34*Math.max(0,hp/PLANTS[tile.kind as PlantKind].hp),2,'#a3b67e');}
  }});
 }
 for(const e of creatures)objects.push({depth:e.x+e.y+.25,draw:()=>paintCreature(ctx,e,t)});
 for(const guardian of guardians)objects.push({depth:guardian.x+guardian.y+.27,draw:()=>paintGuardian(ctx,guardian,t)});
 for(const r of residents)objects.push({depth:r.x+r.y+.26,draw:()=>paintAnimal(ctx,r,t)});
 objects.push({depth:HEART_X+HEART_Y+.36,draw:()=>paintHeart(ctx,t,s.heartHp)});
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 // Folhas de vento e pólen pairam em volta da Árvore-Mãe.
 const mother=pt(HEART_X,HEART_Y);
 for(let j=0;j<13;j++){
  const phase=seeded(j,37,9)*Math.PI*2,drift=(t*(7+seeded(j,24,5)*5)+phase*23)%128;
  const px=mother.x-78+drift+Math.sin(t*.82+j)*11,py=mother.y-44-24*Math.sin(phase+j*.37)+(j%4)*9;
  ctx.save();ctx.translate(px,py);ctx.rotate(Math.sin(t*1.4+phase)*.46);
  ctx.fillStyle=j%3?'#b8c97e':'#d8d0a0';ctx.globalAlpha=.21+.22*Math.max(0,Math.sin(t*.77+j));
  ctx.beginPath();ctx.ellipse(0,0,3.2,1.4,.25,0,Math.PI*2);ctx.fill();ctx.restore();
 }

 for(const shot of shots){
   const point=pt(shot.x,shot.y),prev=pt(shot.x-.16,shot.y-.08);
   ctx.save();ctx.strokeStyle='#e8cf92';ctx.shadowColor='#ddba78';ctx.shadowBlur=3;ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(prev.x,prev.y-20);ctx.lineTo(point.x,point.y-20);ctx.stroke();
   ctx.fillStyle='#f8ead0';ctx.beginPath();ctx.arc(point.x,point.y-20,1.3,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 for(const particle of particles){const p=pt(particle.x,particle.y);ctx.globalAlpha=Math.max(0,particle.life/particle.maxLife);ctx.fillStyle=particle.color;ctx.beginPath();ctx.arc(p.x,p.y-14,Math.max(1.5,particle.size*particle.life/particle.maxLife),0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
 if(hover!==null&&brush&&!s.expanding){const p=xy(hover),w=pt(p.x,p.y),good=isUnlocked(p.x,p.y,s.unlockedRegions)&&!isWater(p.x,p.y)&&tiles[hover]?.kind==='empty';selection(ctx,w.x,w.y,good);ctx.save();ctx.globalAlpha=.72;paintPlant(ctx,brush,w.x,w.y,1,1,4,t);ctx.restore();}
 if(selected!==null){const p=xy(selected),w=pt(p.x,p.y);selection(ctx,w.x,w.y,true);}
}
export function renderForest(canvas:HTMLCanvasElement,s:DrawState){
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const dpr=Math.min(window.devicePixelRatio||1,2),w=s.width,h=s.height;
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 rect(ctx,0,0,w,h,palette.dark);
 ctx.save();ctx.translate(w/2-s.camera.x*s.camera.zoom,h/2-s.camera.y*s.camera.zoom);ctx.scale(s.camera.zoom,s.camera.zoom);drawWorld(ctx,s);ctx.restore();
 const v=ctx.createLinearGradient(0,0,0,h);v.addColorStop(0,'#17241640');v.addColorStop(.1,'#00000000');v.addColorStop(.86,'#00000000');v.addColorStop(1,'#18221955');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}
export function renderMiniMap(canvas:HTMLCanvasElement,tiles:Tile[],creatures:Creature[],regions:readonly string[],vitality?:Float32Array,guardians?:readonly Guardian[]){
 const ctx=canvas.getContext('2d');if(!ctx)return;const w=164,h=140;canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);ctx.imageSmoothingEnabled=true;
 rect(ctx,0,0,w,h,'#1a2920');const scale=Math.min(w/(MAP_SIZE*2),h/(MAP_SIZE*2))*.87;
 ctx.translate(w/2,h/2-5);ctx.scale(scale,scale);
 for(let y=0;y<MAP_SIZE;y++)for(let x=0;x<MAP_SIZE;x++){
  const p={x:x-y,y:(x+y)*.63},kind=tiles[ix(x,y)].kind;
  diamond(ctx,p.x,p.y,2.8,1.9,!isUnlocked(x,y,regions)?'#29352b':isWater(x,y)?'#4d8291':kind==='empty'?(vitality && vitality[ix(x,y)]<.28?'#79684e':'#83935d'):kind==='tree'?'#c0c181':kind==='shrub'?'#4d6c48':kind==='flower'?'#d4c79c':'#a889a8');
 }
 const c={x:0,y:HEART_X*1.26};rect(ctx,c.x-2,c.y-2,4,4,'#d6cf8c');
 for(const e of creatures){const p={x:e.x-e.y,y:(e.x+e.y)*.63};rect(ctx,p.x,p.y,3,3,'#bc78b3');}
 for(const g of guardians||[]){const p={x:g.x-g.y,y:(g.x+g.y)*.63};rect(ctx,p.x-1,p.y-1,3,3,'#e9cd91');}
}
