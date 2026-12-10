import type { Deck, Flashcard, Summary } from './types';
import { subtreeIds } from './library';

/** Planeja releitura pouco antes da próxima revisão ATIVA, sem inventar horário de estudo. */
export function nextPassiveRead(summary: Summary, cards: Flashcard[], now = new Date(), decks: Deck[] = []): string {
  const lead = Math.max(0, Math.min(72, summary.leadHours ?? 8));
  const fallback = Math.max(1, Math.min(90, summary.fallbackDays ?? 3));
  const linkedDecks=decks.length ? subtreeIds(decks,summary.deckId) : new Set([summary.deckId]);
  const linked = cards.filter(c => linkedDecks.has(c.deckId) && c.srs.state !== 0);
  // Uma leitura recém-concluída já cobre a revisão que ocorrerá dentro da janela de antecedência.
  const coveredUntil = summary.lastReadAt ? Date.parse(summary.lastReadAt) + lead * 3600000 : now.getTime();
  const future = linked.map(c => Date.parse(c.srs.due)).filter(v => Number.isFinite(v) && v > Math.max(now.getTime(),coveredUntil)).sort((a,b)=>a-b);
  if (future.length) return new Date(Math.max(now.getTime(), future[0] - lead * 3600000)).toISOString();
  return new Date(now.getTime() + fallback * 86400000).toISOString();
}
/** Só resumos ligados ao baralho atualizado são reagendados. */
export function syncLinkedSummaries(summaries: Summary[], cards: Flashcard[], deckId: string, now = new Date(), decks:Deck[] = []): Summary[] {
  return summaries.map(s => s.lastReadAt && (s.deckId === deckId || (decks.length>0 && subtreeIds(decks,s.deckId).has(deckId)))
     ? {...s, nextReadAt: nextPassiveRead(s, cards, now,decks)} : s);
}
export function passiveDue(summary:Summary, now = new Date()) {return Date.parse(summary.nextReadAt) <= now.getTime();}
