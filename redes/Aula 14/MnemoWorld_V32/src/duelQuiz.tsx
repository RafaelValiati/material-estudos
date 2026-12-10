import {useEffect,useState,type MouseEvent} from 'react';
import type {Flashcard} from './types';
import {Rating} from 'ts-fsrs';
import {evaluateCloze,evaluateSpot,gaps} from './duelEngine';

type Props={card:Flashcard;onResolve:(rating:Rating)=>void;onClose:()=>void};
export default function DuelQuiz({card,onResolve,onClose}:Props){
 const [revealed,setRevealed]=useState(false);const [result,setResult]=useState<boolean|null>(null);
 const [inputs,setInputs]=useState<string[]>([]);const [choice,setChoice]=useState<number|null>(null);
 const [spot,setSpot]=useState<{x:number;y:number}|null>(null);
 useEffect(()=>{setRevealed(false);setResult(null);setInputs([]);setChoice(null);setSpot(null);},[card.id]);
 const fmt=card.format??'basic';
 const isImage=fmt==='image'&&!!card.image?.dataUrl&&!!card.hotspots?.[0];
 const isChoice=fmt==='choice'&&!!card.choices?.length&&card.correctIndex!==undefined;
 const isCloze=fmt==='cloze'&&gaps(card.front).length>0;
 const effective=isImage?'image':isChoice?'choice':isCloze?'cloze':'basic';
 const canConfirm=effective==='basic'||effective==='cloze'&&inputs.length===gaps(card.front).length&&inputs.every(t=>t.trim())||effective==='choice'&&choice!==null||effective==='image'&&spot!==null;
 function check(){
  if(effective==='cloze')setResult(evaluateCloze(card.front,inputs));
  if(effective==='choice')setResult(choice===card.correctIndex);
  if(effective==='image')setResult(!!spot&&evaluateSpot(card.hotspots![0],spot));
  setRevealed(true);
 }
 function imageClick(e:MouseEvent<HTMLButtonElement>){if(revealed)return;const rect=e.currentTarget.getBoundingClientRect();setSpot({x:(e.clientX-rect.left)/rect.width*100,y:(e.clientY-rect.top)/rect.height*100});}
 const gapRegex=/\{\{([^{}]+)\}\}/g;
 const parts=card.front.split(gapRegex);
 return <div className="duel-modal-backdrop" role="presentation"><div className="duel-modal" role="dialog" aria-modal="true" aria-label="Desafio de memória">
  <div className="duel-modal-head"><div><span className="duel-label">PORTAL DE INVOCAÇÃO</span><h2>Prove que você sabe.</h2></div><button type="button" onClick={onClose} aria-label="Fechar desafio">✕</button></div>
  <div className="duel-modal-rule">✅ Acertou: joga a carta (lacaio ou magia). &nbsp; ↩ Errou: volta ao fim do baralho e perde 1 mana.</div>
  <div className="duel-quiz-content">
   {effective==='cloze'?<><div className="duel-quiz-question">{parts.map((part,i)=>i%2?<span className="duel-gap" key={i}>{revealed?part:'___'}</span>:<span key={i}>{part}</span>)}</div><div className="duel-inputs">{gaps(card.front).map((_,i)=><label key={i}>Lacuna {i+1}<input autoFocus={i===0} disabled={revealed} value={inputs[i]??''} onChange={e=>setInputs(old=>{const next=[...old];next[i]=e.target.value;return next;})} placeholder="Digite a palavra" /></label>)}</div></>
   :effective==='choice'?<><div className="duel-quiz-question">{card.front}</div><div className="duel-choices">{card.choices?.map((option,i)=><button key={i} type="button" disabled={revealed} className={`${choice===i?'picked':''} ${revealed&&card.correctIndex===i?'correct':''} ${revealed&&choice===i&&choice!==card.correctIndex?'wrong':''}`} onClick={()=>setChoice(i)}><b>{String.fromCharCode(65+i)}</b>{option}</button>)}</div></>
   :effective==='image'?<><div className="duel-quiz-question">{card.front}</div><div className="duel-quiz-picture"><img src={card.image!.dataUrl} alt="Imagem para identificar a região"/><button type="button" aria-label="Apontar local na imagem" disabled={revealed} onClick={imageClick}>{spot&&<span className="duel-spot selected" style={{left:`${spot.x}%`,top:`${spot.y}%`}}/>}{revealed&&<span className="duel-spot right" style={{left:`${card.hotspots![0].x}%`,top:`${card.hotspots![0].y}%`}}/>}</button></div><p className="duel-quiz-hint">Clique na região que acredita ser correta. Depois escolha sua nota.</p></>
   :<><div className="duel-quiz-question">{card.front}</div><p className="duel-quiz-hint">Responda mentalmente ou em voz alta e depois revele a resposta. Esse formato usa autoavaliação.</p></>}
   {revealed&&<div className="duel-answer"><b>Resposta</b><p>{effective==='cloze'?gaps(card.front).join(' · '):effective==='choice'?card.choices?.[card.correctIndex??0]:effective==='image'?card.hotspots?.[0].label:card.back}</p>{effective!=='basic'&&card.back&&<small>{card.back}</small>}{effective!=='basic'&&<strong className={result?'pass':'fail'}>{result?'✓ Resposta correta!':'✕ Resposta incorreta.'}</strong>}</div>}
  </div>
  <div className="duel-modal-actions">{!revealed?<><button className="duel-muted" onClick={onClose}>Voltar ao campo</button><button className="duel-main-button" disabled={!canConfirm} onClick={check}>{effective==='basic'?'Revelar resposta':'Conferir resposta'}</button></>:<div className="md29-rating-block"><p>Como foi lembrar? Só <b>Errei</b> causa ferroada (−1 mana e carta no fim do monte).</p><div className="md29-rating-grid">{([{rating:Rating.Again,label:'Errei',icon:'↩',className:'again'},{rating:Rating.Hard,label:'Difícil',icon:'✦',className:'hard'},{rating:Rating.Good,label:'Bom',icon:'✓',className:'good'},{rating:Rating.Easy,label:'Fácil',icon:'⚡',className:'easy'}] as const).map(option=><button key={option.rating} className={`md29-rating ${option.className}`} type="button" disabled={effective!=='basic'&&!result&&option.rating!==Rating.Again} title={option.rating===Rating.Again?'A carta volta ao fundo e você perde 1 mana':'A carta é jogada sem ferroada'} onClick={()=>onResolve(option.rating)}><span>{option.icon}</span>{option.label}</button>)}</div>{effective!=='basic'&&!result&&<small>Resposta objetiva incorreta: marque Errei. Outras notas ficam indisponíveis.</small>}</div>}</div>
 </div></div>;
}
