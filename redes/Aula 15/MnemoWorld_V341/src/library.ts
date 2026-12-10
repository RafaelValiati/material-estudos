/** Helpers puros para baralhos e pastas com profundidade ilimitada. */
export type NestedItem = { id: string; name: string; parentId?: string | null };

export function subtreeIds<T extends NestedItem>(items: T[], rootId: string): Set<string> {
  const ids = new Set<string>();
  const visit = (id: string) => {
    if (ids.has(id)) return;
    ids.add(id);
    items.filter(item => item.parentId === id).forEach(item => visit(item.id));
  };
  visit(rootId);
  return ids;
}

export function breadcrumbs<T extends NestedItem>(items: T[], targetId: string): T[] {
  const result: T[] = [];
  const seen = new Set<string>();
  let cursor: string | null | undefined = targetId;
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const item = items.find(entry => entry.id === cursor);
    if (!item) break;
    result.unshift(item);
    cursor = item.parentId;
  }
  return result;
}
