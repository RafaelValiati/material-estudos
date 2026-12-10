// One aiming overlay for the demo and the React arena. Only existing board pieces are hit targets.
import {exposed} from './passives';
export function showBattleAim(source, targets, mode, power, caption) {
  if (!source) return () => {};
  const layer = document.createElement('div');
  layer.className = 'battle-aim';
  layer.dataset.mode = mode;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<svg><path class="aim-edge"/><path class="aim-ribbon"/><path class="aim-stitch"/><path class="aim-head" d="M0 0 -20 -10 -14 0 -20 10Z"/></svg><span class="aim-readout"></span>';
  document.body.append(layer);
  const paths = layer.querySelectorAll('path');
  const label = layer.querySelector('span');
  const choices = new Map(targets.map(t => [t.id,t]));
  const pieces = [...document.querySelectorAll('[data-battle-id]')].filter(el => choices.has(el.dataset.battleId));
  for(const el of pieces) el.dataset.aimChoice = mode;
  source.classList.add('aim-origin');
  let hovered;
  function track(e) {
    const piece = document.elementFromPoint?.(e.clientX,e.clientY)?.closest('[data-battle-id]');
    const target = choices.get(piece?.dataset.battleId);
    if (hovered !== piece || !target) hovered?.classList.remove('aim-focus');
    hovered = target ? piece : null;
    hovered?.classList.add('aim-focus');
    const origin = source.getBoundingClientRect(), end = hovered?.getBoundingClientRect();
    const x1=origin.left+origin.width/2, y1=Math.min(innerHeight-8,origin.top+origin.height/2);
    const x=end ? end.left+end.width/2 : e.clientX, y=end ? end.top+end.height/2 : e.clientY;
    const cx=(x+x1)/2, cy=(y+y1)/2-Math.min(52,Math.abs(x-x1)*.16);
    const d='M '+x1+' '+y1+' Q '+cx+' '+cy+' '+x+' '+y;
    for(const path of [...paths].slice(0,3)) path.setAttribute('d',d);
    paths[3].setAttribute('transform','translate('+x+' '+y+') rotate('+Math.atan2(y-cy,x-cx)*180/Math.PI+')');
    label.textContent=target ? (mode==='heal'?'Cura +'+Math.min(power,target.maxHp-target.hp):'Dano '+power)
      +(mode==='attack'&&target.attack!==undefined?'  ·  Revide '+target.attack:'') : caption;
    label.style.left=Math.max(8,Math.min(innerWidth-label.offsetWidth-8,x+18))+'px';
    label.style.top=Math.max(8,Math.min(innerHeight-40,y-38))+'px';
    layer.classList.add('aim-moving');
  }
  window.addEventListener('pointermove',track);
  return () => {
    window.removeEventListener('pointermove',track);
    for(const el of pieces) delete el.dataset.aimChoice;
    hovered?.classList.remove('aim-focus');source.classList.remove('aim-origin');layer.remove();
  };
}

export function aimFromBoard(game, source, mode, power, heroAllowed=true) {
  const healing=mode==='heal';
  const targets=healing?[...game.allies]:game.foes.filter(u=>!u.hidden&&(mode!=='attack'||exposed(game.foes,u)));
  if(heroAllowed)targets.push({id:healing?'ally-hero':'enemy-hero',hp:healing?game.playerHp:game.enemyHp,maxHp:healing?30:26});
  const caption=healing?'Escolha quem curar':mode==='attack'?'Escolha quem atacar':'Escolha quem atingir';
  return showBattleAim(source,targets,mode,power,caption);
}
