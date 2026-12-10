import {useEffect,useState, type MouseEvent} from 'react';
import type {CardFormat,Flashcard,Hotspot,SummaryImage} from './types';

export const CARD_TYPES: {id:CardFormat;name:string;icon:string;description:string}[] = [
  {id:'basic',name:'Frente e verso',icon:'↔',description:'Pergunta de um lado, resposta do outro'},
  {id:'cloze',name:'Completar lacuna',icon:'▤',description:'Esconda palavras em {{chaves duplas}}'},
  {id:'image',name:'Apontar na imagem',icon:'⌖',description:'Marque um ponto que deverá ser localizado'},
  {id:'choice',name:'Múltipla escolha',icon:'☷',description:'Quatro alternativas, uma correta'},
];

export function clozeParts(template:string,show:boolean):string[] {
  return template.split(/\{\{(.*?)\}\}/g).map((part,i)=>i%2===1?(show?part:'________'):part);
}
export function validCloze(value:string):boolean{return /\{\{[^{}\n]+\}\}/.test(value);}
export function hotspotDistance(point:{x:number;y:number},hotspot:Hotspot):number{return Math.hypot(point.x-hotspot.x,point.y-hotspot.y);}
export function percentPosition(e:MouseEvent<HTMLElement>):{x:number;y:number} {
  const r=e.currentTarget.getBoundingClientRect();
  return {x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};
}

export function HotspotEditor({image,hotspot,onChange}: {image:SummaryImage;hotspot:Hotspot|null;onChange:(position:Hotspot)=>void}){
  return <div className="hotspot-editor-wrap">
    <p className="small-help">Clique sobre o elemento que o aluno deverá apontar. O círculo marca a área aceita como correta.</p>
    <div className="hotspot-image-viewport"><img src={image.dataUrl} alt="Imagem do cartão para posicionar ponto"/>
      <button type="button" className="hotspot-click-layer" aria-label="Escolher posição correta na imagem" onClick={e=>{const pos=percentPosition(e);onChange({...pos,radius:9,label:hotspot?.label||'Região correta'});}}>
        {hotspot&&<span className="hotspot-point hotspot-editor-point" style={{left:`${hotspot.x}%`,top:`${hotspot.y}%`,width:`${hotspot.radius*2}%`,height:`${hotspot.radius*2}%`}}/>}
      </button>
    </div>
  </div>;
}

export function StudyPrompt({card,answerOpen,onObjective}: {card:Flashcard;answerOpen:boolean;onObjective:(correct:boolean)=>void}) {
  const [selected,setSelected]=useState<number|null>(null);
  const [point,setPoint]=useState<{x:number;y:number}|null>(null);
  useEffect(()=>{setSelected(null);setPoint(null);},[card.id]);
  const format=card.format??'basic';
  const correct=card.hotspots?.[0];
  const hit=point&&correct?hotspotDistance(point,correct)<=correct.radius:null;
  return <div className="study-prompt-type">
    {format==='cloze' ? <>
      <span className="study-format-marker">COMPLETAR FRASE</span>
      <div className="cloze-big">{clozeParts(card.front,answerOpen).map((part,i)=><span key={i} className={i%2===1?answerOpen?'cloze-revealed':'cloze-hidden':''}>{part}</span>)}</div>
      {answerOpen && card.back && <p className="prompt-explanation">{card.back}</p>}
    </> : format==='image' ? <>
      <span className="study-format-marker">APONTAR NA IMAGEM</span>
      <h2>{card.front||'Encontre a região correta na imagem'}</h2>
      {card.image ? <div className="study-image-frame"><img src={card.image.dataUrl} alt={card.front||'Imagem de revisão'}/>
        {!answerOpen && <button className="hotspot-click-layer" type="button" aria-label="Apontar local na imagem" onClick={e=>{const picked=percentPosition(e);setPoint(picked);if(correct)onObjective(hotspotDistance(picked,correct)<=correct.radius);}}/>} 
        {correct && answerOpen && <span className="hotspot-point hotspot-correct" style={{left:`${correct.x}%`,top:`${correct.y}%`,width:`${correct.radius*2}%`,height:`${correct.radius*2}%`}}/>}
        {point && <span className={`hotspot-point ${answerOpen?(hit?'hotspot-hit':'hotspot-missed'):'hotspot-attempt'}`} style={{left:`${point.x}%`,top:`${point.y}%`}}/>}
      </div> : <p className="small-help">Imagem indisponível neste cartão.</p>}
      <p className="image-hint">{answerOpen ? (point?(hit?'✓ Você apontou a região correta.':'O ponto correto está indicado em verde.'):'O ponto correto está indicado em verde.') : (point?'Ponto registrado. Revele o local correto para comparar.':'Clique no local da imagem antes de revelar a resposta.')}</p>
      {answerOpen && <p className="prompt-explanation">{correct?.label||'Região correta'}{card.back?` · ${card.back}`:''}</p>}
    </> : format==='choice' ? <>
      <span className="study-format-marker">MÚLTIPLA ESCOLHA</span><h2>{card.front}</h2>
      <div className="study-choices">{(card.choices??[]).map((c,i)=><button type="button" key={i} disabled={answerOpen} className={`study-choice ${selected===i?'chosen':''} ${answerOpen&&i===card.correctIndex?'correct':''} ${answerOpen&&selected===i&&i!==card.correctIndex?'incorrect':''}`} onClick={()=>{setSelected(i);onObjective(i===card.correctIndex);}}><b>{String.fromCharCode(65+i)}</b><span>{c}</span></button>)}</div>
      {answerOpen && <p className="prompt-explanation">Resposta: {String.fromCharCode(65+(card.correctIndex??0))}. {card.back}</p>}
    </> : <>
      <span className="study-format-marker">FRENTE E VERSO</span><h2>{card.front}</h2>
      {answerOpen && <div className="answer"><div className="eyebrow muted">RESPOSTA</div><p>{card.back}</p></div>}
    </>}
    {!answerOpen && <p className="think-hint">{format==='image'?'Aponte antes de conferir.':format==='choice'?'Escolha uma alternativa antes de conferir.':'Tente lembrar antes de conferir.'}</p>}
    {answerOpen && <p className="study-self-rating-hint">Avalie o quanto você realmente lembrou, independentemente de ter consultado o resumo.</p>}
  </div>;
}
