import type { Database, Flashcard, ReviewRecord, CardFormat } from './types';
import { estimatedRetention } from './srs';
import { isDue } from './srs';

export const formatLabels: Record<CardFormat,string> = {basic:'Frente e verso',cloze:'Completar frase',image:'Apontar na imagem',choice:'Múltipla escolha'};
export const cardFormat = (card:Flashcard):CardFormat => card.format ?? 'basic';
export function studyMetrics(db:Database,days=30, now=new Date()) {
  const cutoff=now.getTime()-days*86400000;
  const events=(db.reviewRecords??[]).filter(e=>Date.parse(e.timestamp)>=cutoff);
  const fallbackActivities=db.activities.filter(a=>(a.type==='review'||a.type==='new') && Date.parse(a.timestamp)>=cutoff);
  // Os logs V1.4 são mais detalhados; atividades legadas permanecem contabilizadas.
  const detailedEvents=new Set(events.map(e=>`${e.cardId}:${e.timestamp}`));
  const legacy=fallbackActivities.filter(e=>!detailedEvents.has(`${e.cardId}:${e.timestamp}`));
  const observed=events.length+legacy.length;
  const successes=events.filter(e=>e.rating!==1).length+legacy.filter(e=>e.rating!==1).length;
  const retention=db.cards.map(c=>estimatedRetention(c,now)).filter((n):n is number=>n!==null);
  const byDay=Array.from({length:days},(_,i)=>{
    const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-(days-1-i));
    const key=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    const activities=db.activities.filter(a=>{const x=new Date(a.timestamp);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`===key;});
    return {key,date:d,count:activities.length,newCards:activities.filter(a=>a.type==='new').length,reviews:activities.filter(a=>a.type==='review').length};
  });
  const uniqueDays=byDay.filter(d=>d.count>0).length;
  const formats=(['basic','cloze','image','choice'] as CardFormat[]).map(format=>({format,count:db.cards.filter(c=>cardFormat(c)===format).length}));
  const byDeck=db.decks.filter(d=>d.kind!=='collection').map(d=>{
    const cards=db.cards.filter(c=>c.deckId===d.id);
    const vals=cards.map(c=>estimatedRetention(c,now)).filter((n):n is number=>n!==null);
    const acts=db.activities.filter(a=>a.cardId&&cards.some(c=>c.id===a.cardId));
    return {id:d.id,name:d.name,count:cards.length,due:cards.filter(c=>isDue(c,now.getTime())&&c.srs.state!==0).length,retention:vals.length?Math.round(100*vals.reduce((s,v)=>s+v,0)/vals.length):null,reviews:acts.length};
  }).sort((a,b)=>b.count-a.count);
  const scored=events.filter(e=>typeof e.objectiveCorrect==='boolean');
  const objectiveAccuracy=scored.length?Math.round(100*scored.filter(e=>e.objectiveCorrect).length/scored.length):null;
  const avgMinutes=events.length?Math.round(events.reduce((s,r)=>s+r.seconds,0)/60):0;
  const upcoming=Array.from({length:7},(_,i)=>{const day=new Date(now);day.setHours(0,0,0,0);day.setDate(day.getDate()+i);const end=new Date(day);end.setDate(end.getDate()+1);return {label:day.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.',''),count:db.cards.filter(c=>c.srs.state!==0&&Date.parse(c.srs.due)>=day.getTime()&&Date.parse(c.srs.due)<end.getTime()).length};});
  return {objectiveAccuracy,objectiveCount:scored.length,observed,correctRate:observed?Math.round(successes/observed*100):null,meanRetention:retention.length?Math.round(100*retention.reduce((s,v)=>s+v,0)/retention.length):null,learned:retention.length,uniqueDays,byDay,byDeck,formats,upcoming,avgMinutes};
}
export function reviewHistoryFor(cardId:string,records:ReviewRecord[]):ReviewRecord[]{return records.filter(x=>x.cardId===cardId).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));}
