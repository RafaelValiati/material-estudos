import type {DuelState,Unit} from './duelEngine';

export const traits = {
 stealth: {price:2, text:'Sigilo · Só pode ser atingido por efeitos aleatórios até atacar. Oculto, não bloqueia sua coluna.'},
 ember: {price:3, text:'Brasa · No fim do seu turno, cause 1 de dano ao herói inimigo.'},
 scholar: {price:5, text:'Estudo · No fim do seu turno, compre uma carta.'},
 farewell: {price:2, text:'Último suspiro · Ao morrer, compre uma carta.'}
} as const;
export type Trait=keyof typeof traits;
export function exposed(line:Unit[],unit:Unit){
 const slot=unit.slot??0;
 return !unit.hidden&&(slot<5||!line.some(front=>!front.hidden&&front.slot===slot-5));
}
function purchase(s:DuelState,side:'ally'|'enemy'){
 if(side==='ally'){
  if(!s.drawPile.length||s.hand.length>=6)return false;
  s.hand.push(s.drawPile.shift()!);
 }else{
  if(!s.enemyPile.length||s.enemyHand.length>=6)return false;
  s.enemyHand.push(s.enemyPile.shift()!);
  s.enemyHandCount=s.enemyHand.length;s.enemyDeckCount=s.enemyPile.length;
 }
 return true;
}
function announce(s:DuelState,message:string){s.events=[message,...s.events].slice(0,8);}
// Saved/imported minions may use older field names or numeric strings.
export function minionStats(card:{cost:number;attack:number;hp:number;trait?:Trait;effect?:string;atk?:number;health?:number}){
 const positive=(value:unknown)=>Number.isSafeInteger(Number(value))&&Number(value)>0?Number(value):undefined;
 const cost=Math.min(8,positive(card.cost)??1);
 const prices:Record<string,number>={heal:1,bolt:2,buff:2,draw:3};
 const price=(card.trait&&traits[card.trait]?.price)||prices[card.effect??'']||0;
 const budget=Math.max(2,2*cost+1-price);
 const attack=positive(card.attack)??positive(card.atk)??Math.max(1,Math.floor(budget/2));
 return {attack,hp:positive(card.hp)??positive(card.health)??Math.max(1,budget-attack)};
}
export function damageUnit(s:DuelState,unit:Unit,amount:number,source:string){
 unit.hp=Math.max(0,unit.hp-amount);
 if(unit.hp===0){
  const message=unit.name+' caiu · '+source+' (−'+amount+' PV)';
  announce(s,message);
  if(unit.side==='ally'&&unit.slot!==undefined){
   s.losses={...s.losses,[unit.slot]:{turn:s.turn,message}};
  }
 }
}
export function lossAt(s:DuelState,slot:number){
 const loss=s.losses?.[slot];
 return loss&&s.turn-loss.turn<=1?loss.message:'';
}
export function reap(s:DuelState){
 for(const side of ['ally','enemy'] as const){
  const key=side==='ally'?'allies':'foes';
  const dead=s[key].filter(u=>u.hp<=0);
  s[key]=s[key].filter(u=>u.hp>0);
  for(const u of dead)if(u.trait==='farewell'&&purchase(s,side))announce(s,u.name+' · Último suspiro: comprou uma carta.');
 }
}
export function finishSide(s:DuelState,side:'ally'|'enemy'){
 if(s.victory)return;
 const opposingHp=side==='ally'?'enemyHp':'playerHp';
 for(const u of side==='ally'?s.allies:s.foes){
  if(u.trait==='ember'){
   s[opposingHp]=Math.max(0,s[opposingHp]-1);
   announce(s,u.name+' · Brasa: 1 de dano ao herói inimigo.');
   if(!s[opposingHp]){s.victory=side==='ally'?'win':'lose';break;}
  }else if(u.trait==='scholar'&&purchase(s,side))announce(s,u.name+' · Estudo: comprou uma carta.');
 }
}
