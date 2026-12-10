/** MnemoDuel 2.0: regras determinísticas, isoladas da interface e do FSRS.
 * Não modifica nem persiste cartões de estudo. Erros devolvem a carta ao baralho.
 */
export type DuelCard = {id:string;front:string;back:string;format?:string;choices?:string[];correctIndex?:number;image?:{dataUrl:string};hotspots?:{x:number;y:number;radius:number;label:string}[];studyCardId?:string;arenaCard?:CardInfo & {name:string;family?:string;key?:string}};
export type CardKind = 'minion'|'spell';
export type Rarity = 'common'|'rare'|'epic'|'legendary';
export type Effect = 'none'|'bolt'|'heal'|'draw'|'buff';
export type SpellTargeting='random'|'chosen';
export type CardInfo = {kind:CardKind;rarity:Rarity;cost:number;attack:number;hp:number;art:string;effect:Effect;effectText:string;effectTarget?:SpellTargeting;spellPower?:number;healPower?:number;drawCount?:number;buffAmount?:number};
export type Unit = {id:string;cardId?:string;name:string;art:string;cost:number;attack:number;hp:number;maxHp:number;side:'ally'|'enemy';ready:boolean;rarity:Rarity;effectText?:string;slot?:number};
/** Cinco posições à frente (0..4) e cinco atrás (5..9). */
export const DUEL_ROW_SIZE=5;
export const DUEL_SLOT_COUNT=10;
export function isFrontUnit(unit:Unit):boolean{return (unit.slot??0)<DUEL_ROW_SIZE;}
export function frontGuarded(state:DuelState,side:'ally'|'enemy'):boolean{
 return (side==='ally'?state.allies:state.foes).some(isFrontUnit);
}
/** Ataques diretos ao herói exigem atacante na frente e defensor sem linha de frente. */
export function canHitHero(state:DuelState,side:'ally'|'enemy',attackerId?:string):boolean{
 if(frontGuarded(state,side==='ally'?'enemy':'ally'))return false;
 if(attackerId){const unit=(side==='ally'?state.allies:state.foes).find(u=>u.id===attackerId);return !!unit&&isFrontUnit(unit);}
 return true;
}


export type BattleEffect = {kind:'summon'|'spell'|'battlecry'|'miss';text:string;targetId?:string;amount?:number;unitId?:string;visual?:'damage'|'heal'|'draw'|'buff'};
export type DuelState = {
 drawPile:string[];hand:string[];discard:string[];allIds:string[];allCards:Record<string,DuelCard>;
 allies:Unit[];foes:Unit[];playerHp:number;enemyHp:number;turn:number;mana:number;maxMana:number;
 answered:number;correct:number;returned:number;enemyHandCount:number;enemyDeckCount:number;victory:'win'|'lose'|null;events:string[];lastEffect?:BattleEffect;
};
const minionArt=['🦉','🐉','🦊','🦅','🐺','🛡️','🦁','🌿','🦌','🧙','🐻','🦎'];
const spellArt=['🔥','❄️','⚡','🌙','💚','📜','🌪️','☄️'];
const rarityList:Rarity[]=['common','rare','epic','legendary'];
function hash(v:string){let n=2166136261>>>0;for(const ch of v){n^=ch.charCodeAt(0);n=Math.imul(n,16777619)>>>0;}n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);n^=n>>>16;return n>>>0;}
export function cardInfo(card:DuelCard):CardInfo{
 if(card.arenaCard){
  const info=card.arenaCard;
  if(info.effect==='heal')return {...info,effectText:info.kind==='spell'?`Escolha seu herói ou um aliado e cure ${info.healPower??5} PV.`:'Ao entrar: escolha seu herói ou um aliado para curar 3 PV.'};
  if(info.effect==='bolt'&&info.kind==='minion')return {...info,effectText:'Ao entrar: escolha um inimigo para causar 2 de dano.'};
  return info;
 }
 const h=hash(card.id); const spell=h%5===0;
 const cost=1+((h>>>3)%4), rarityValue=(h>>>7)%100;
 const rarity=rarityValue<60?rarityList[0]:rarityValue<85?rarityList[1]:rarityValue<97?rarityList[2]:rarityList[3];
 const attack=spell?0:1+((h>>>10)%3)+Math.floor(cost/3);
 const hp=spell?0:2+cost+((h>>>14)%4);
 const effectValues:Effect[]=['bolt','heal','draw','buff'];
 const effect=spell?effectValues[(h>>>16)%4]:((h>>>18)%4===0?'none':effectValues[(h>>>20)%4]);
 const art=spell?spellArt[(h>>>12)%spellArt.length]:minionArt[(h>>>12)%minionArt.length];
 const desc:Record<Effect,string>={none:'',bolt:spell?'Magia: causa 3 de dano.':'Ao entrar: causa 2 de dano.',heal:spell?'Magia: cura 5 de vida.':'Ao entrar: cura 3 de vida.',draw:spell?'Magia: compra 2 cartas.':'Ao entrar: compra 1 carta.',buff:spell?'Magia: seus lacaios recebem +1/+1.':'Ao entrar: +1/+1 em um aliado.'};
 return {kind:spell?'spell':'minion',cost,rarity,attack,hp,art,effect,effectText:desc[effect]};
}
// Mantido para integrações antigas que consultavam o custo por id.
export function cardPower(id:string){const p=cardInfo({id,front:'',back:''});return {cost:p.cost,attack:p.attack,hp:p.hp,art:p.art};}
export function shuffle<T>(items:T[],rng:()=>number=Math.random):T[]{const arr=[...items];for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
function copy(s:DuelState):DuelState{return {...s,hand:[...s.hand],drawPile:[...s.drawPile],discard:[...s.discard],allies:s.allies.map(u=>({...u})),foes:s.foes.map(u=>({...u})),events:[...s.events]};}
function log(s:DuelState,text:string){s.events=[text,...s.events].slice(0,8);}
function spawnEnemy(turn:number,index:number):Unit{
 const level=Math.min(6,Math.floor(turn/2)+1),art=['🦂','👻','🕷️','🦇','🗿','💀'];
 return {id:`foe-${turn}-${index}`,name:['Vigia das Sombras','Aranha do Eclipse','Espírito do Breu','Morcego Sombrio','Golem da Névoa','Arauto do Vazio'][(turn+index)%6],art:art[(turn+index)%6],cost:level,attack:1+Math.floor(Math.max(0,turn-1)/3),hp:3+level*2,maxHp:3+level*2,side:'enemy',ready:true,rarity:'common',slot:0};
}
export function newDuel(cards:DuelCard[],rng:()=>number=Math.random):DuelState{
 const ids=shuffle([...new Set(cards.map(c=>c.id))],rng);const hand=ids.splice(0,Math.min(4,ids.length));
 return {drawPile:ids,hand,discard:[],allIds:[...hand,...ids],allCards:Object.fromEntries(cards.map(c=>[c.id,c])),
  allies:[],foes:[spawnEnemy(1,0)],playerHp:30,enemyHp:26,turn:1,mana:1,maxMana:1,
  answered:0,correct:0,returned:0,enemyHandCount:hand.length,enemyDeckCount:ids.length,victory:null,events:['✨ A arena abriu. Acerte um flashcard para jogar uma carta.']};
}
export function canChallenge(s:DuelState,id:string):{ok:boolean;reason:string}{
 if(s.victory)return {ok:false,reason:'A partida terminou.'};
 if(!s.hand.includes(id))return {ok:false,reason:'Carta fora da mão.'};
 const info=cardInfo(s.allCards[id]);
 if(s.mana<info.cost)return {ok:false,reason:`Precisa de ${info.cost} mana.`};
 if(info.kind==='minion'&&s.allies.length>=DUEL_SLOT_COUNT)return {ok:false,reason:'Campo cheio (10 lacaios).'};
 return {ok:true,reason:''};
}
function draw(s:DuelState,count=1){for(let i=0;i<count;i++)if(s.drawPile.length&&s.hand.length<6)s.hand.push(s.drawPile.shift()!);}
function cleanName(front:string){return front.replace(/\{\{([^{}]+)\}\}/g,'$1').replace(/\s+/g,' ').trim().slice(0,31);}
function battleName(card:DuelCard){return card.arenaCard?.name||cleanName(card.front);}
export type AttackTarget = {kind:'hero'} | {kind:'unit';id:string};
/** Dano direcionado, cura e efeitos de entrada explicitamente escolhidos. */
export function requiresEffectTarget(info:CardInfo):boolean{
 return info.effect==='heal'||(info.effect==='bolt'&&(info.kind==='minion'||info.effectTarget==='chosen'));
}
export function validEffectTarget(state:DuelState,info:CardInfo,target?:AttackTarget):boolean{
 if(!requiresEffectTarget(info))return true;
 if(!target)return false;
 if(info.effect==='heal')return target.kind==='hero'||state.allies.some(u=>u.id===target.id);
 return target.kind==='hero'||state.foes.some(u=>u.id===target.id);
}
function applyEffect(s:DuelState,card:DuelCard,info:CardInfo,unitId?:string,target?:AttackTarget){
 const label=(info.kind==='spell'?'🔮 Magia':'✨ Ativação')+' '+battleName(card);
 const kind=info.kind==='spell'?'spell':'battlecry';
 if(info.effect==='bolt'){
  const damage=info.kind==='spell'?(info.spellPower??3):2;
  const targets=requiresEffectTarget(info)?(target?.kind==='unit'?s.foes.filter(u=>u.id===target.id):[]):s.foes;
  const picked=targets.length?targets[Math.floor(Math.random()*targets.length)]:undefined;
  if(picked){picked.hp-=damage;s.lastEffect={kind,text:`${label}: −${damage}`,visual:'damage',targetId:picked.id,amount:damage,unitId};s.foes=s.foes.filter(u=>u.hp>0);log(s,`${label}: ${damage} de dano em ${picked.name}.`);}
  else if((target?.kind==='hero')||(!requiresEffectTarget(info)&&!s.foes.length)){
   s.enemyHp=Math.max(0,s.enemyHp-damage);s.lastEffect={kind,text:`${label}: −${damage}`,visual:'damage',targetId:'enemy-hero',amount:damage,unitId};log(s,`${label}: ${damage} de dano ao herói inimigo.`);
  }
 }else if(info.effect==='heal'){
  const amount=info.kind==='spell'?(info.healPower??5):3;
  if(target?.kind==='unit'){
   const ally=s.allies.find(u=>u.id===target.id);
   if(ally){const healed=Math.min(amount,ally.maxHp-ally.hp);ally.hp+=healed;s.lastEffect={kind,text:`💚 ${label}: +${healed}`,visual:'heal',targetId:ally.id,amount:healed,unitId};log(s,`${label}: curou ${healed} PV de ${ally.name}.`);}
  }else{
   const healed=Math.min(amount,30-s.playerHp);s.playerHp+=healed;s.lastEffect={kind,text:`💚 ${label}: +${healed}`,visual:'heal',targetId:'ally-hero',amount:healed,unitId};log(s,`${label}: curou ${healed} PV do herói.`);
  }
 }else if(info.effect==='draw'){
  const count=info.kind==='spell'?(info.drawCount??2):1,old=s.hand.length;draw(s,count);
  s.lastEffect={kind,text:`📜 ${label}: +${s.hand.length-old} cartas`,visual:'draw',unitId};log(s,`${label}: comprou ${s.hand.length-old} carta(s).`);
 }else if(info.effect==='buff'){
  const amount=info.kind==='spell'?(info.buffAmount??1):1;
  const targets=info.kind==='spell'?s.allies:s.allies.filter(u=>u.id!==unitId).slice(-1);
  for(const ally of targets){ally.attack+=amount;ally.hp+=amount;ally.maxHp+=amount;}
  s.lastEffect={kind,text:`✨ ${label}: aliados fortalecidos`,visual:'buff',targetId:targets[0]?.id,unitId};log(s,`${label}: fortaleceu ${targets.length} aliado(s).`);
 }
 if(s.enemyHp===0)s.victory='win';
}
export function resolveChallenge(original:DuelState,id:string,success:boolean,target?:AttackTarget,slot?:number):DuelState{
 if(!canChallenge(original,id).ok)return original;
 const current=original.allCards[id],desc=cardInfo(current);
 if(success&&!validEffectTarget(original,desc,target))return original;
 if(success&&desc.kind==='minion'&&slot!==undefined&&
  (!Number.isInteger(slot)||slot<0||slot>=DUEL_SLOT_COUNT||original.allies.some((u,i)=>(u.slot??i)===slot)))return original;
 const s=copy(original),card=s.allCards[id],info=cardInfo(card);
 s.hand.splice(s.hand.indexOf(id),1);s.answered++;s.lastEffect=undefined;
 if(success){
  s.correct++;s.mana-=info.cost;
  if(info.kind==='minion'){
   const unitId=`ally-${s.turn}-${s.answered}`;
   const free=Array.from({length:DUEL_SLOT_COUNT},(_,i)=>i).find(i=>!s.allies.some((u,j)=>(u.slot??j)===i));
   s.allies.push({id:unitId,cardId:id,name:battleName(card),art:info.art,cost:info.cost,slot:slot??free??0,
    attack:info.attack,hp:info.hp,maxHp:info.hp,side:'ally',ready:false,rarity:info.rarity,effectText:info.effectText});
   s.lastEffect={kind:'summon',text:'Lacaio invocado!',unitId};
   log(s,`✅ ${info.art} Invocou um lacaio (${info.cost} mana).`);
   if(info.effect!=='none')applyEffect(s,card,info,unitId,target);
  }else{
   log(s,`✅ ${info.art} Lançou uma magia (${info.cost} mana).`);
   applyEffect(s,card,info,undefined,target);
  }
  s.discard.push(id);
 }else{
  s.returned++;s.mana=Math.max(0,s.mana-1);s.drawPile.push(id);
  s.lastEffect={kind:'miss',text:'Carta devolvida ao baralho'};
  log(s,'↩ Errou! A carta voltou ao fim do baralho (−1 mana).');
 }
 // Compra de cartas acontece apenas por magia/efeito de compra ou começo de turno.
 return s;
}
export function canAttack(s:DuelState,side:'ally'|'enemy',id:string){return !s.victory&&(side==='ally'?s.allies:s.foes).some(u=>u.id===id&&u.ready);}
export function attack(original:DuelState,side:'ally'|'enemy',attackerId:string,target:AttackTarget):DuelState{
 if(!canAttack(original,side,attackerId))return original;
 const s=copy(original),attackers=side==='ally'?s.allies:s.foes,defenders=side==='ally'?s.foes:s.allies;
 const attacker=attackers.find(u=>u.id===attackerId)!;
 const defending=target.kind==='unit'?defenders.find(u=>u.id===target.id):undefined;
 if(target.kind==='unit'&&!defending)return original;
 // Defensores da frente protegem o herói, não os lacaios de trás.
 if(target.kind==='hero'&&!canHitHero(original,side,attackerId))return original;
 attacker.ready=false;
 if(target.kind==='hero'){
  if(side==='ally')s.enemyHp=Math.max(0,s.enemyHp-attacker.attack);
  else s.playerHp=Math.max(0,s.playerHp-attacker.attack);
  log(s,`⚔ ${attacker.art} ${attacker.name} causou ${attacker.attack} de dano ao herói.`);
 }else if(defending){
  const retaliation=defending.attack;defending.hp-=attacker.attack;attacker.hp-=retaliation;
  log(s,`⚔ ${attacker.art} atacou ${defending.name}: ${attacker.attack} dano e ${retaliation} de contra-ataque.`);
 }
 s.allies=s.allies.filter(u=>u.hp>0);s.foes=s.foes.filter(u=>u.hp>0);
 if(s.enemyHp===0){s.victory='win';log(s,'🏆 Vitória! O conhecimento venceu.');}
 if(s.playerHp===0){s.victory='lose';log(s,'💀 Derrota: seu herói caiu.');}
 return s;
}
export function beginEnemyTurn(original:DuelState){const s=copy(original);s.foes.forEach(u=>u.ready=true);log(s,'🌑 Turno inimigo. Os invasores escolhem os alvos.');return s;}
export function chooseEnemyAttack(s:DuelState):{attackerId:string;target:AttackTarget}|null{
 const attackers=s.foes.filter(u=>u.ready&& (s.allies.length||canHitHero(s,'enemy',u.id)));const next=attackers.sort((a,b)=>b.attack-a.attack)[0];if(!next||s.victory)return null;
 if(s.playerHp<=next.attack&&canHitHero(s,'enemy',next.id))return {attackerId:next.id,target:{kind:'hero'}};
 if(!s.allies.length&&canHitHero(s,'enemy',next.id))return {attackerId:next.id,target:{kind:'hero'}};
 if(!s.allies.length){return null;}
 // IA: primeiro busca uma troca favorável, depois elimina ameaças e protege o campo.
 const ordered=[...s.allies].sort((a,b)=>{
  const score=(u:Unit)=>(u.hp<=next.attack?30:0)+(next.hp>u.attack?10:0)+u.attack*3-u.hp*.5;
  return score(b)-score(a);
 });
 // Quando o herói já está ferido, a IA tem chance determinística de pressioná-lo.
 if(s.playerHp<=10 && s.turn%3===0 && next.attack>=2 && canHitHero(s,'enemy',next.id))return {attackerId:next.id,target:{kind:'hero'}};
 return {attackerId:next.id,target:{kind:'unit',id:ordered[0].id}};
}
export function nextPlayerTurn(original:DuelState){
 if(original.victory)return original;
 const s=copy(original);s.turn++;s.maxMana=Math.min(8,original.maxMana+1);s.mana=s.maxMana;s.allies.forEach(u=>u.ready=true);
 if((s.turn%2===0||s.foes.length<2)&&s.foes.length<DUEL_SLOT_COUNT&&s.enemyHandCount>0){
  const occupied=new Set(s.foes.map(u=>u.slot));
  const slot=Array.from({length:DUEL_SLOT_COUNT},(_,i)=>i).find(i=>!occupied.has(i));
  if(slot!==undefined){const enemy=spawnEnemy(s.turn,s.foes.length);enemy.slot=slot;s.foes.push(enemy);s.enemyHandCount--;}
 }
 if(s.enemyDeckCount>0&&s.enemyHandCount<6){s.enemyDeckCount--;s.enemyHandCount++;}
 draw(s);log(s,`🔔 Turno ${s.turn}: ${s.mana} mana. Seus lacaios podem atacar.`);
 if(!s.hand.length&&!s.drawPile.length&&!s.allies.length){s.victory='lose';log(s,'Sem cartas ou lacaios restantes.');}
 return s;
}
/** Atalho para testes; a interface executa cada ataque separadamente para animá-los. */
export function endDuelTurn(original:DuelState){let s=beginEnemyTurn(original);let plan=chooseEnemyAttack(s);while(plan&&!s.victory){s=attack(s,'enemy',plan.attackerId,plan.target);plan=chooseEnemyAttack(s);}return nextPlayerTurn(s);}
export function normalizeAnswer(v:string){return v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');}
export function gaps(front:string){return [...front.matchAll(/\{\{([^{}]+)\}\}/g)].map(m=>m[1].trim());}
export function evaluateCloze(front:string,inputs:string[]){const expected=gaps(front);return expected.length>0&&expected.length===inputs.length&&expected.every((term,i)=>normalizeAnswer(term)===normalizeAnswer(inputs[i]));}
export function evaluateSpot(hotspot:{x:number;y:number;radius:number},point:{x:number;y:number}){return Math.hypot(point.x-hotspot.x,point.y-hotspot.y)<=hotspot.radius;}
