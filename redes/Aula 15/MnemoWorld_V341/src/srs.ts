import { createEmptyCard, fsrs, Rating, type Card as SrsCard } from 'ts-fsrs';
import type { Flashcard, StoredSrs, StudySettings } from './types';

export const DEFAULT_STUDY_SETTINGS: StudySettings = {retention: 0.9, maxInterval: 36500};
function schedulerFor(settings: StudySettings = DEFAULT_STUDY_SETTINGS) {
  return fsrs({ request_retention: Math.max(0.7, Math.min(0.97, settings.retention)),
    maximum_interval: Math.max(1, Math.min(36500, settings.maxInterval)), enable_fuzz: false });
}
/** Retenção FSRS estimada, não taxa de acerto observada. */
export function estimatedRetention(card: Flashcard, at = new Date()): number | null {
  if (card.srs.state === 0 || !card.srs.last_review || !card.srs.stability) return null;
  try {
    const raw = schedulerFor().get_retrievability({
      ...card.srs, due: new Date(card.srs.due),
      last_review: new Date(card.srs.last_review),
    } as SrsCard, at, false);
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : null;
  } catch { return null; }
}

function asStored(card: SrsCard): StoredSrs {
  return {
    ...card,
    due: new Date(card.due).toISOString(),
    last_review: card.last_review ? new Date(card.last_review).toISOString() : null,
  };
}

export function freshSrs(): StoredSrs {
  return asStored(createEmptyCard(new Date()));
}

export function isDue(card: Flashcard, now = Date.now()): boolean {
  return Date.parse(card.srs.due) <= now;
}

export function reviewCard(card: Flashcard, rating: Rating, settings: StudySettings = DEFAULT_STUDY_SETTINGS): Flashcard {
  if (rating === Rating.Manual) throw new Error('Escolha uma das quatro notas de revisão.');
  const srs = card.srs;
  const input = {
    ...srs,
    due: new Date(srs.due),
    last_review: srs.last_review ? new Date(srs.last_review) : undefined,
  } as SrsCard;
  const next = schedulerFor(settings).next(input, new Date(), rating);
  return { ...card, srs: asStored(next.card) };
}

export const ratingChoices = [
  { value: Rating.Again, label: 'Errei', className: 'again' },
  { value: Rating.Hard, label: 'Difícil', className: 'hard' },
  { value: Rating.Good, label: 'Bom', className: 'good' },
  { value: Rating.Easy, label: 'Fácil', className: 'easy' },
];

export function previewIntervals(card:Flashcard,settings:StudySettings=DEFAULT_STUDY_SETTINGS):Record<number,string>{
  const now=new Date();const s=card.srs;
  const input={...s,due:new Date(s.due),last_review:s.last_review?new Date(s.last_review):undefined} as SrsCard;
  const scheduler=schedulerFor(settings);
  const output:Record<number,string>={};
  for(const rating of [Rating.Again,Rating.Hard,Rating.Good,Rating.Easy] as const){
    try{
      const due=scheduler.next(input,now,rating).card.due;
      const minutes=Math.max(0,(new Date(due).getTime()-now.getTime())/60000);
      output[rating]=minutes<60?`${Math.max(1,Math.round(minutes))}min`:minutes<1440?`${Math.round(minutes/60)}h`:minutes<43200?`${Math.round(minutes/1440)}d`:`${Math.round(minutes/43200)}m`;
    }catch{output[rating]='';}
  }
  return output;
}
