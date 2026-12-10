const fs=require('fs'),vm=require('vm'),assert=require('assert');
const compiled=fs.readFileSync(__dirname+'/compiled-demo.js','utf8');
const lib=compiled.slice(0,compiled.indexOf('const storageKey='));
const test=`
class CanvasRenderingContextMock {}
const calls={draw:0,fill:0};
const gradient=()=>({addColorStop(){}});
const methods={
  beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){calls.fill++},stroke(){},rect(){},ellipse(){},arc(){},save(){},restore(){},translate(){},scale(){},transform(){},rotate(){},quadraticCurveTo(){},setTransform(){},fillRect(){},strokeRect(){},drawImage(){calls.draw++},fillText(){},setLineDash(){},clip(){},createLinearGradient:gradient,createRadialGradient:gradient,createPattern(){return {kind:'pattern'}}
};
const ctx=new Proxy(methods,{get(t,k){if(k in t)return t[k];return undefined},set(t,k,v){t[k]=v;return true}});
const document={createElement(tag){if(tag!=='canvas')throw Error('Unexpected canvas mock tag '+tag);return {width:96,height:96,getContext(){return ctx}};}};
const canvas={width:0,height:0,getContext(){return ctx}};
const tiles=Array.from({length:MAP_SIZE*MAP_SIZE},()=>({kind:'empty',stage:0}));
for(const [x,y,kind] of [[21,22,'tree'],[23,24,'shrub'],[25,22,'flower'],[27,25,'mushroom']])tiles[ix(x,y)]={kind,stage:2,hp:PLANTS[kind].hp};
const g=makeGame(20,INITIAL_REGIONS);
renderForest(canvas,{...g,tiles,time:g.time,brush:g.brush,heartHp:g.heartHp,waveActive:false});
renderMiniMap(canvas,tiles,[],g.unlockedRegions,g.vitality);
let waveOver=false;
g.active=true;g.total=7;g.spawnClock=-0.01;
for(let i=0;i<40;i++)simulate(g,.05,tiles,1,()=>{},()=>waveOver=true);
if(g.spawned<1)throw Error('No enemies spawned');
if(calls.draw<10)throw Error('Not enough sprites drawn');
if(canvas.width<=0||canvas.height<=0)throw Error('Canvas was not sized');
console.log('ENGINE_OK',JSON.stringify({drawCalls:calls.draw, fillCalls:calls.fill, spawned:g.spawned, enemies:g.creatures.length, zoom:g.camera.zoom}));
`;
const Image=class { constructor(){this.complete=true;this.naturalWidth=256;} set src(v){this._src=v;} get src(){return this._src;} };
vm.runInNewContext(lib+test,{console,Image,window:{devicePixelRatio:1},Math,Map,Set,Date});
