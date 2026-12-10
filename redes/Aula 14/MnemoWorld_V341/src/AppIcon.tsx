import type { ReactNode } from 'react';

export type IconName = 'home' | 'cards' | 'review' | 'summary' | 'calendar' | 'chart' | 'forest' | 'folder' | 'folder-open' | 'plus' | 'layers' | 'target' | 'book' | 'sparkles' | 'chevron-right' | 'chevron-left' | 'edit' | 'import' | 'clock' | 'leaf' | 'check' | 'search' | 'menu' | 'download';

const shapes: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /></>,
  cards: <><rect x="4" y="6" width="15" height="15" rx="2"/><path d="M7 3h11a3 3 0 0 1 3 3v11M8 11h7M8 15h5"/></>,
  review: <><path d="M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6M4 13a8 8 0 0 0 14 5l3-3m0 6v-6h-6"/></>,
  summary: <><path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8l-5-5H8zM16 3v5h5M8 13h8M8 17h6"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3"/></>,
  chart: <><path d="M4 20h16M7 16v-5M12 16V7M17 16V4" strokeLinecap="round"/></>,
  forest: <><path d="m12 3-7 9h4l-5 6h16l-5-6h4zM12 18v3" strokeLinejoin="round"/></>,
  folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></>,
  'folder-open': <><path d="M3 15V7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2M3 19l3-8h15l-3 10H5a2 2 0 0 1-2-2z"/></>,
  plus: <><path d="M12 5v14M5 12h14" strokeLinecap="round"/></>,
  layers: <><path d="m12 2 9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5" strokeLinejoin="round"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></>,
  book: <><path d="M12 5C9 3.5 6 3 3 4v15c3-1 6-.5 9 1 3-1.5 6-2 9-1V4c-3-1-6-.5-9 1zM12 5v15"/></>,
  sparkles: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></>,
  'chevron-right': <path d="m9 5 7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/>,
  'chevron-left': <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round"/>,
  edit: <><path d="m16 4 4 4-12 12H4v-4zM14 6l4 4"/></>,
  import: <><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
  leaf: <><path d="M20 3C9 3 4 7 4 14a7 7 0 0 0 7 7c7 0 9-9 9-18ZM4 20c1-6 6-10 12-13"/></>,
  check: <path d="m4 12 5 5L20 6" strokeLinecap="round" strokeLinejoin="round"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></>,
  search: <><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></>,
};
export default function AppIcon({ name, size=20, className='' }: {name:IconName;size?:number;className?:string}) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}
