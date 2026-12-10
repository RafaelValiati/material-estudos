export type Journey={
 xp:number; formations:Record<string,string[]>; favorites:Record<string,string>;
 pets:Record<string,{days:number;lastDay?:string;nickname?:string}>;
 trained:Record<string,string>; skins:string[];skin:string;
 match?:{id:string;reviewIds:string[];answered:string[];earned:number;won:boolean;milestones:string[]};
};
export function freshJourney():Journey{return {xp:0,formations:{},favorites:{},pets:{},trained:{},skins:[],skin:''};}
export function validJourney(value:unknown):value is Journey{
 const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const ids=(x:unknown):x is string[]=>Array.isArray(x)&&x.every(id=>typeof id==='string');
 const count=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
 if(!record(value)||!count(value.xp)||!record(value.formations)||!Object.values(value.formations).every(ids))return false;
 if(!record(value.pets)||!Object.values(value.pets).every(p=>record(p)&&count(p.days)
   &&(p.nickname===undefined||typeof p.nickname==='string')&&(p.lastDay===undefined||typeof p.lastDay==='string')))return false;
 for(const mapping of [value.favorites,value.trained])
  if(!record(mapping)||!Object.values(mapping).every(v=>typeof v==='string'))return false;
 const m=value.match;
 return ids(value.skins)&&typeof value.skin==='string'&&(m===undefined||(record(m)&&typeof m.id==='string'
  &&ids(m.reviewIds)&&ids(m.answered)&&ids(m.milestones)&&count(m.earned)&&typeof m.won==='boolean'));
}
export function formation(pool:string[],saved?:string[]){
 const valid=new Set(pool);
 return [...new Set(saved??pool)].filter(id=>valid.has(id)).slice(0,30);
}
export function guardian(xp:number){
 let level=1,goal=300,current=xp;
 while(current>=goal){current-=goal;level++;goal+=50;}
 return {level,current,goal};
}
export function beginMatch(j:Journey,id:string,reviewIds:string[]):Journey{
 return {...j,match:{id,reviewIds,answered:[],earned:0,won:false,milestones:[]}};
}
export function reviewGain(j:Journey,id:string,correct:boolean,day:string):Journey{
 const pet=j.pets[id]??{days:0};
 const pets=correct&&pet.lastDay!==day?{...j.pets,[id]:{...pet,days:pet.days+1,lastDay:day}}:j.pets;
 return {...j,xp:j.xp+(correct?15:10),pets};
}
export function scoreAnswer(j:Journey,matchId:string,id:string,correct:boolean,day:string):Journey{
 const match=j.match;
 if(!match||match.id!==matchId||match.answered.includes(id))return j;
 const review=match.reviewIds.includes(id);
 const gain=review?(correct?15:10):(j.trained[id]===day?0:5);
 const next=review?reviewGain(j,id,correct,day):{...j,xp:j.xp+gain,trained:{...j.trained,[id]:day}};
 const days=next.pets[id]?.days;
 const milestones=next.pets!==j.pets&&[1,3,7,15].includes(days)?[...match.milestones,id]:match.milestones;
 return {...next,
  match:{...match,earned:match.earned+gain,answered:[...match.answered,id],milestones}};
}
export function winMatch(j:Journey,id:string):Journey{
 const m=j.match;if(!m||m.id!==id||m.won)return j;
 const gain=m.answered.some(card=>m.reviewIds.includes(card))?10:0;
 return {...j,xp:j.xp+gain,match:{...m,won:true,earned:m.earned+gain}};
}
export const masteryReward=(days:number)=>days>=15?'Invocação estelar':days>=7?'Aparência astral':days>=3?'Apelido liberado':'Primeira estrela';
export const skinNames=['Aurora','Safira','Âmbar','Orquídea','Jade','Rubi'];
export function skinChoices(level:number){
 const tiers=Math.ceil(Math.floor(level/5)/3);
 return Array.from({length:tiers},(_,i)=>skinNames.map(name=>i?name+' '+(i+1):name)).flat();
}
export function skinHue(skin:string){
 const [name,tier]=skin.split(' '),index=skinNames.indexOf(name);
 return index<0?215:([155,214,42,285,105,355][index]+(Number(tier||1)-1)*53)%360;
}
