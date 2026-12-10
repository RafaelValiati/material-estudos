import type { Activity, Database, GoalPlans, GoalPeriod, GoalSet, ReviewGoal, DueSnapshot, ActivityType } from './types';
import { isDue } from './srs';

export const PERIOD_LABELS: Record<GoalPeriod,string> = {daily:'Diário',weekly:'Semanal',monthly:'Mensal'};
export const PERIODS: GoalPeriod[] = ['daily','weekly','monthly'];
export const INITIAL_GOALS: GoalPlans = {
  daily: {newCards:20, reviews:{mode:'percent',value:100}, questions:20, summaries:1},
  weekly: {newCards:100, reviews:{mode:'percent',value:100}, questions:120, summaries:5},
  monthly: {newCards:400, reviews:{mode:'percent',value:100}, questions:500, summaries:20},
};

export function makeLocalDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function periodBounds(period: GoalPeriod, now=new Date()): { start:Date;end:Date } {
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(period==='weekly') start.setDate(start.getDate()-((start.getDay()+6)%7));
  if(period==='monthly') start.setDate(1);
  const end=new Date(start);
  if(period==='daily') end.setDate(end.getDate()+1);
  if(period==='weekly') end.setDate(end.getDate()+7);
  if(period==='monthly') end.setMonth(end.getMonth()+1);
  return {start,end};
}
export function periodName(period:GoalPeriod,now=new Date()): string {
  const {start,end}=periodBounds(period,now);
  if(period==='daily') return start.toLocaleDateString('pt-BR',{day:'2-digit',month:'long'});
  if(period==='weekly') {const last=new Date(end.getTime()-86400000);return `${start.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})} a ${last.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}`;}
  return start.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
}
export function activitiesInPeriod(activities: Activity[],period:GoalPeriod,now=new Date()): Activity[] {
  const {start,end}=periodBounds(period,now);
  return activities.filter(a=> {const t=new Date(a.timestamp).getTime();return t>=start.getTime()&&t<end.getTime();});
}
export function normalizeGoals(input:unknown):GoalPlans {
  const raw=(input??{}) as Record<string,unknown>;
  const old=raw.daily?null:raw;
  const normalize=(goal:unknown,period:GoalPeriod):GoalSet=>{
    const fallback=INITIAL_GOALS[period];
    const entry=(goal&&typeof goal==='object'?goal:{}) as Record<string,unknown>;
    const count=(value:unknown,def:number)=>typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(100000,Math.floor(value))):def;
    const oldReview=entry.reviews;
    const review:ReviewGoal=oldReview&&typeof oldReview==='object'&&'mode' in oldReview
      ? {mode:(oldReview as ReviewGoal).mode==='count'?'count':'percent',value:count((oldReview as ReviewGoal).value,100)}
      : period==='daily'?{mode:'percent',value:100}: old&&typeof oldReview==='number'?{mode:'count',value:count(oldReview,60)}:fallback.reviews;
    if(review.mode==='percent')review.value=Math.min(100,review.value);
    return {newCards:count(entry.newCards,fallback.newCards),reviews:review,questions:count(entry.questions,fallback.questions),summaries:count(entry.summaries,fallback.summaries)};
  };
  return {
    daily:normalize(raw.daily??old,'daily'),
    weekly:normalize(raw.weekly,'weekly'),
    monthly:normalize(raw.monthly,'monthly'),
  };
}

/** União persistida dos cartões com revisão vencida em cada dia; não diminui ao respondê-los. */
export function refreshDueSnapshot(data:Database,now=new Date()):DueSnapshot[] {
  const day=makeLocalDay(now);
  const history=data.dueSnapshots??[];
  const existing=history.find(d=>d.day===day);
  const eligible=new Set<string>(existing?.cardIds??[]);
  // Apenas cartões com histórico de estudo; cartões novos não entram na meta de revisão.
  for(const card of data.cards) if(card.srs.state!==0 && isDue(card,now.getTime())) eligible.add(card.id);
  // Restaura cartões que já foram revisados hoje antes de uma migração/backup.
  const oldCards=new Set(data.cards.map(c=>c.id));
  for(const activity of data.activities) if(activity.type==='review'&&activity.cardId&&oldCards.has(activity.cardId)&&makeLocalDay(new Date(activity.timestamp))===day)eligible.add(activity.cardId);
  const ids=[...eligible];
  if(existing&&existing.cardIds.length===ids.length)return history;
  return existing?history.map(d=>d.day===day?{day,cardIds:ids}:d):[...history,{day,cardIds:ids}];
}

export type GoalProgress={done:number;target:number;percent:number;display:string;denominator?:number; mode?:'percent'|'count'; actual:number};
export function goalProgress(data:Database,period:GoalPeriod,type:ActivityType,now=new Date()):GoalProgress {
  const goal=data.goals[period];
  const activity=activitiesInPeriod(data.activities,period,now).filter(a=>a.type===type);
  if(type!=='review') {
    const target=goal[type==='new'?'newCards':type==='question'?'questions':'summaries'];
    return {done:activity.length,actual:activity.length,target,percent:target?Math.min(100,Math.round(activity.length/target*100)):100,display:`${activity.length} / ${target}`};
  }
  const {start,end}=periodBounds(period,now);
  const snapshots=(data.dueSnapshots??[]).filter(s=>{const date=new Date(`${s.day}T12:00:00`);return date>=start&&date<end;});
  const denominator=snapshots.reduce((sum,s)=>sum+s.cardIds.length,0);
  const completed=snapshots.reduce((sum,s)=>{
    const eligible=new Set(s.cardIds);
    return sum+new Set(data.activities.filter(a=>a.type==='review'&&a.cardId&&eligible.has(a.cardId)&&makeLocalDay(new Date(a.timestamp))===s.day).map(a=>a.cardId)).size;
  },0);
  const target=goal.reviews.mode==='percent'?Math.ceil(denominator*goal.reviews.value/100):goal.reviews.value;
  // No modo numérico, a mesma carta só conta uma vez por dia.
  const uniqueReviewed=new Set(activity.map(a=>`${makeLocalDay(new Date(a.timestamp))}:${a.cardId??a.id}`)).size;
  const done=goal.reviews.mode==='percent'?completed:uniqueReviewed;
  return {done,target,actual:activity.length,denominator,mode:goal.reviews.mode,percent:target?Math.min(100,Math.round(done/target*100)):100,display:`${done} / ${target}`};
}
export function progressAverage(data:Database,period:GoalPeriod,now=new Date()) {
  const types:ActivityType[]=['new','review','question','summary'];
  return Math.round(types.reduce((total,type)=>total+goalProgress(data,period,type,now).percent,0)/types.length);
}
