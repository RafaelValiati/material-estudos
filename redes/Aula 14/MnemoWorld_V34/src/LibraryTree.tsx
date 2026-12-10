import { useState, type ReactNode, type CSSProperties } from 'react';
import { subtreeIds, type NestedItem } from './library';
import AppIcon from './AppIcon';
import {safeIcon} from './AppearancePicker';

type Props<T extends NestedItem> = {
  items: T[];
  selected: string;
  onSelect: (id: string) => void;
  rootLabel: string;
  rootDetail: string;
  countFor: (ids: Set<string>) => number;
  rootCount: number;
  icon: string;
  appearance?: (item:T)=>{color?:string;icon?:string};
};

/** Explorador de pastas hierárquicas: seleciona, expande e soma descendentes. */
export default function LibraryTree<T extends NestedItem>({ items, selected, onSelect, rootLabel, rootDetail, countFor, rootCount, icon, appearance }: Props<T>) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const hasRoots = items.some(item => !item.parentId);
  function branch(parentId: string | null, depth: number, visited: Set<string>): ReactNode {
    return items.filter(item => (item.parentId ?? null) === parentId && !visited.has(item.id))
      .sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'))
      .map(item => {
        const children = items.some(other => other.parentId === item.id && other.id !== item.id);
        const descendantIds = subtreeIds(items, item.id);
        const nextVisited = new Set(visited); nextVisited.add(item.id);
        const closed = collapsed.has(item.id);
        return <div key={item.id} className="tree-node">
          <div className="tree-branch" style={{ paddingLeft: `${Math.min(depth, 8) * 14}px` }}>
            {children ? <button className="tree-expand" title={closed ? 'Expandir' : 'Recolher'} aria-label={`${closed?'Expandir':'Recolher'} ${item.name}`} aria-expanded={!closed} onClick={() => setCollapsed(previous => {
              const next = new Set(previous);
              if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
              return next;
            })}>{closed ? '›' : '⌄'}</button> : <span className="tree-leaf">·</span>}
            <button className={`tree-select ${selected === item.id ? 'selected' : ''}`} onClick={() => onSelect(item.id)} title={item.name}>
              <span className="tree-folder" style={{color:appearance?.(item).color} as CSSProperties}><AppIcon name={appearance?safeIcon(appearance(item).icon):(icon === '▤' ? 'summary' : 'folder')} size={18}/></span><span className="tree-text">{item.name}</span><span className="tree-badge">{countFor(descendantIds)}</span>
            </button>
          </div>
          {children && !closed && <div className="tree-nested">{branch(item.id, depth + 1, nextVisited)}</div>}
        </div>;
      });
  }
  return <div className="library-tree">
    <button className={`tree-root ${selected === 'all' ? 'selected' : ''}`} onClick={() => onSelect('all')}>
      <span className="tree-folder"><AppIcon name="layers" size={18}/></span><span className="tree-root-text"><strong>{rootLabel}</strong><small>{rootDetail}</small></span><span className="tree-badge">{rootCount}</span>
    </button>
    <div className="tree-nodes">{items.length ? branch(null, 0, new Set()) : <p className="tree-empty">Nenhuma pasta ainda. Crie a primeira abaixo.</p>}</div>
    {items.length > 0 && !hasRoots && <div className="tree-empty">Não foi possível localizar a raiz da árvore de pastas.</div>}
  </div>;
}
