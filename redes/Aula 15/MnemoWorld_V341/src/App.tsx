import {freshJourney,reviewGain,scoreAnswer,winMatch} from './arenaJourney';
import ManaCurve from './ManaCurve';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Rating } from 'ts-fsrs';
import type { ActivityType, Database, Deck, Flashcard, GoalPeriod, GoalSet, Page, Summary, SummaryFolder, SummaryImage, PlantKind, CardFormat, Hotspot } from './types';
import AppIcon, { type IconName } from './AppIcon';
import motherTreeImage from '../assets/realistic/heart.png';
import pineTreeImage from '../assets/realistic/pine0.png';
import forestOakImage from '../assets/realistic/oak2.png';
import deerImage from '../assets/realistic/deer.png';
import { AppearancePicker, COLOR_CHOICES, safeIcon } from './AppearancePicker';
import { goalProgress, progressAverage, periodName, PERIODS, PERIOD_LABELS, refreshDueSnapshot, activitiesInPeriod } from './goals';
import { subtreeIds, breadcrumbs } from './library';
import { imagesFromFiles, MAX_PAGES } from './imageUpload';
import { id } from './sample';
import ForestDefense from './ForestDefense';
import MemoryDuel from './MemoryDuel';
import {exportArenaBackup,restoreArenaBackup,readArenaDrafts, maskArenaQuestion} from './arenaDraft';
import { INITIAL_REGIONS, canUnlock, expansionCost, regionKey } from './forestRegions';
import { PLANTS, availableToPlant, xy } from './forestLogic';
import { isDue, freshSrs, ratingChoices, reviewCard, previewIntervals } from './srs';
import { CARD_TYPES, StudyPrompt, HotspotEditor, validCloze } from './CardFormats';
import { nextPassiveRead, syncLinkedSummaries, passiveDue } from './passiveReview';
import { studyMetrics, cardFormat, formatLabels } from './studyMetrics';
import { isValidBackup, load, save, migrate } from './storage';
import { importReviewedStudyCards, PRACTICE_COLLECTION_ID, practicePackCardCount } from './reviewedStudyCards';

const PAGES: { key: Page; icon: IconName; label: string; color: string }[] = [
  { key: 'hoje', icon: 'home', label: 'Visão geral', color: 'blue' },
  { key: 'flashcards', icon: 'cards', label: 'Flashcards', color: 'violet' },
  { key: 'revisar', icon: 'review', label: 'Revisar agora', color: 'mint' },
  { key: 'resumos', icon: 'summary', label: 'Resumos', color: 'amber' },
  { key: 'metas', icon: 'calendar', label: 'Planejamento', color: 'rose' },
  { key: 'metricas', icon: 'chart', label: 'Métricas', color: 'cyan' },
  { key: 'floresta', icon: 'forest', label: 'Minha floresta', color: 'green' },
  { key: 'duelo', icon: 'cards', label: 'MnemoDuel', color: 'amber' },
];

const GOAL_FIELDS: { key: keyof GoalSet; icon: IconName; title: string; desc: string }[] = [
  { key: 'newCards', icon: 'sparkles', title: 'Flashcards novos', desc: 'Primeiro contato com novos cartões' },
  { key: 'reviews', icon: 'review', title: 'Flashcards revisados', desc: 'Revisões de cartões já estudados' },
  { key: 'questions', icon: 'target', title: 'Questões resolvidas', desc: 'Questões registradas manualmente' },
  { key: 'summaries', icon: 'book', title: 'Resumos lidos', desc: 'Leituras passivas concluídas' },
];

const fmt = new Intl.NumberFormat('pt-BR');
function dateKey(value: string | number) { return new Date(value).toDateString(); }
function shortDate(value: string) { return new Date(value).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
function humanToday() { return new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); }
function countToday(data: Database, type: ActivityType) {
  const today = new Date().toDateString();
  return data.activities.filter(a => a.type === type && dateKey(a.timestamp) === today).length;
}

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

function Progress({ value, tone = 'green' }: { value: number; tone?: 'green' | 'amber' | 'blue' }) {
  return <div className="progress-track"><div className={`progress-fill ${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

type ShelfRowProps = {
  name: string; description: string; color?: string; icon?: IconName;
  onClick: () => void; count?: string; thumbnail?: string;
};
function ShelfRow({name, description, color='#86bdf6', icon='folder', onClick, count, thumbnail}: ShelfRowProps) {
  return <button type="button" className="shelf-row" onClick={onClick} title={`Abrir ${name}`}>
    <span className="shelf-row-icon" style={{background:`${color}28`,color}}>
      {thumbnail ? <img src={thumbnail} alt=""/> : <AppIcon name={icon} size={30}/>}
    </span>
    <span className="shelf-row-copy"><strong>{name}</strong><small>{description}</small></span>
    {count && <span className="shelf-row-count">{count}</span>}
    <span className="shelf-row-arrow"><AppIcon name="chevron-right" size={23}/></span>
  </button>;
}

function LibraryTools({compact,children}:{compact:boolean;children:import('react').ReactNode}){
 return compact?<details className="library-move"><summary>Organizar baralho</summary>{children}</details>:<>{children}</>;
}

export default function App() {
  const [data, setData] = useState<Database | null>(null);
  const [page, setPage] = useState<Page>('hoje');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('mnemoworld-menu-collapsed') === '1'; } catch { return false; }
  });
  const [showRhythm, setShowRhythm] = useState(false);
  const [reviewDeckId, setReviewDeckId] = useState('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [newDeckKind, setNewDeckKind] = useState<'collection' | 'deck'>('collection');
  const [cardTargetDeck, setCardTargetDeck] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedDeck, setSelectedDeck] = useState('all');
  // A Arena usa a MESMA biblioteca hierárquica de flashcards, sem um seletor paralelo.
  const [arenaLibraryMode,setArenaLibraryMode]=useState(false);
  const [arenaSelectedIds,setArenaSelectedIds]=useState<Set<string>>(()=>new Set());
  const [arenaPractice,setArenaPractice]=useState(false);
  const [quickDeck,setQuickDeck]=useState('');
  const [,setArenaBattleIds]=useState<string[]>([]);
  const [arenaCompletedIds,setArenaCompletedIds]=useState<Set<string>>(()=>new Set());
  const [arenaCosts,setArenaCosts]=useState<Record<string,{cost:number}>>({});
  const [arenaReadyIds,setArenaReadyIds]=useState<Set<string>>(()=>new Set());
  const [showDeckForm, setShowDeckForm] = useState(false);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [showSummaryForm, setShowSummaryForm] = useState(false);
  const [editDeckStyle, setEditDeckStyle] = useState(false);
  const [newDeckColor, setNewDeckColor] = useState(COLOR_CHOICES[0].hex);
  const [newDeckIcon, setNewDeckIcon] = useState<IconName>('folder');
  const [newFolderColor, setNewFolderColor] = useState(COLOR_CHOICES[0].hex);
  const [newFolderIcon, setNewFolderIcon] = useState<IconName>('folder');
  const [editFolderStyle, setEditFolderStyle] = useState(false);
  const [activePeriod, setActivePeriod] = useState<GoalPeriod>('daily');
  const [cardQuery,setCardQuery]=useState('');
  const [showCardForm, setShowCardForm] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');
  const [newDeckSubject, setNewDeckSubject] = useState('');
  const [newDeckParent, setNewDeckParent] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParent, setNewFolderParent] = useState('');
  const [summaryFolder, setSummaryFolder] = useState('');
  const [pendingImages, setPendingImages] = useState<SummaryImage[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [cardFormatChoice, setCardFormatChoice] = useState<CardFormat>('basic');
  const [cardImage, setCardImage] = useState<SummaryImage|null>(null);
  const [cardHotspot, setCardHotspot] = useState<Hotspot|null>(null);
  const [cardChoices, setCardChoices] = useState<string[]>(['','','','']);
  const [correctChoice, setCorrectChoice] = useState(0);
  const [cardImageLoading, setCardImageLoading] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string|null>(null);
  const [objectiveResult, setObjectiveResult] = useState<boolean|null>(null);
  const [lastReviewUndo, setLastReviewUndo] = useState<{card:Flashcard;activityId:string;recordId:string;reward:number;xp:number;pet?:import('./arenaJourney').Journey['pets'][string]}|null>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [answerOpen, setAnswerOpen] = useState(false);
  const [summaryTitle, setSummaryTitle] = useState('');
  const [summaryDeck, setSummaryDeck] = useState('');
  const [openSummary, setOpenSummary] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const loadGuard = useRef(false);
  const reviewStarted = useRef(Date.now());

  useEffect(() => {
    void load().then(loaded => { setData({...loaded,dueSnapshots:refreshDueSnapshot(loaded)}); loadGuard.current = true; });
  }, []);
  useEffect(() => { if (data && loadGuard.current) void save(data).catch(() => setNotice('Falha ao salvar. Exporte um backup.')); }, [data]);
  useEffect(() => { try { localStorage.setItem('mnemoworld-menu-collapsed', sidebarCollapsed ? '1' : '0'); } catch { /* preferência opcional */ } }, [sidebarCollapsed]);
  useEffect(() => { const tick = () => setData(current => { if (!current) return current; const next = refreshDueSnapshot(current); return next === current.dueSnapshots ? current : {...current, dueSnapshots: next}; }); tick(); const timer = setInterval(tick, 60000); return () => clearInterval(timer); }, []);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3800); return () => clearTimeout(timer); }, [notice]);

  const cards = data?.cards ?? [];
  const due = useMemo(() => cards.filter(c => isDue(c)).sort((a,b) => a.srs.state - b.srs.state || a.srs.due.localeCompare(b.srs.due)), [cards]);
  const allDecks = data?.decks ?? [];
  const reviewQueue = useMemo(() => {
    if (reviewDeckId === 'all') return due;
    const allowed = subtreeIds(allDecks, reviewDeckId);
    return due.filter(card => allowed.has(card.deckId));
  }, [due, allDecks, reviewDeckId]);
  const firstDue = reviewQueue[0];
  const nextIntervals=useMemo(()=>firstDue?previewIntervals(firstDue,data?.studySettings):{},[firstDue,data?.studySettings]);
  useEffect(()=>{reviewStarted.current=Date.now();setObjectiveResult(null);},[firstDue?.id]);
  // A biblioteca sempre mostra apenas os filhos diretos do nível aberto.
  const visibleDecks = allDecks.filter(deck => (deck.parentId ?? null) === (selectedDeck === 'all' ? null : selectedDeck));
  const directCards = selectedDeck === 'all' ? [] : cards.filter(card => card.deckId === selectedDeck);
  const matchingCards=directCards.filter(card=>[card.front,card.back,...(card.choices??[])].join(' ').toLocaleLowerCase('pt-BR').includes(cardQuery.trim().toLocaleLowerCase('pt-BR')));
  const activeDeck = allDecks.find(deck => deck.id === selectedDeck);
  const activeIsCollection = activeDeck?.kind === 'collection';
  const searching = libraryQuery.trim().length > 0;
  const searchedDecks = searching ? allDecks.filter(deck =>
    `${deck.name} ${deck.subject} ${breadcrumbs(allDecks, deck.id).map(item => item.name).join(' ')}`
      .toLocaleLowerCase('pt-BR').includes(libraryQuery.toLocaleLowerCase('pt-BR').trim())) : [];
  const availableTargetDecks = allDecks.filter(deck => deck.kind !== 'collection');
  const directDue = directCards.filter(card => isDue(card));
  const arenaAvailable=useMemo(()=>(arenaPractice?cards:due).filter(card=>arenaReadyIds.has(card.id)&&!arenaCompletedIds.has(card.id)),[cards,due,arenaPractice,arenaReadyIds,arenaCompletedIds]);
  const arenaScoped=useMemo(()=>{const allowed=selectedDeck==='all'?null:subtreeIds(allDecks,selectedDeck);return arenaAvailable.filter(card=>!allowed||allowed.has(card.deckId));},[arenaAvailable,allDecks,selectedDeck]);

  const folders = data?.summaryFolders ?? [];
  const filteredSummaries = useMemo(() => {
    if (!data) return [];
    return data.summaries.filter(summary => (summary.folderId ?? null) === (selectedFolder === 'all' ? null : selectedFolder));
  }, [data, folders, selectedFolder]);
  const visibleSummaryFolders = folders.filter(folder => (folder.parentId ?? null) === (selectedFolder === 'all' ? null : selectedFolder));
  const selectedSummaryFolder = folders.find(folder => folder.id === selectedFolder);
  const studied = data?.activities.filter(a => a.type === 'new' || a.type === 'review') ?? [];
  const correct = studied.filter(a => a.rating !== Rating.Again).length;
  const accuracy = studied.length ? Math.round(correct / studied.length * 100) : null;
  const detailed = data ? studyMetrics(data) : null;
  const duePassive = data?.summaries.filter(summary=>passiveDue(summary)) ?? [];

  function change(fn: (previous: Database) => Database) { setData(previous => previous ? fn(previous) : previous); }
  function notify(message: string) { setNotice(message); }
  function nav(next: Page) { setObjectiveResult(null); setLastReviewUndo(null); setQuickDeck(''); setArenaLibraryMode(false); if(next==='duelo')setArenaBattleIds([]); setPage(next); setAnswerOpen(false); reviewStarted.current=Date.now(); if (next === 'revisar') {setReviewDeckId('all'); setShowRhythm(false);} }
  function openArenaLibrary(nextBatch=false,practice=nextBatch&&arenaPractice,scopeId=nextBatch?selectedDeck:'all') {
    // Os flashcards continuam no banco de estudos existente: aqui só selecionamos IDs.
    const found=readArenaDrafts();
    const ready=new Set<string>();
    Object.values(found).forEach(d=>Object.keys(d.picks).forEach(id=>ready.add(id)));
    setArenaCosts(Object.assign({},...Object.values(found).map(d=>d.picks)));
    setArenaReadyIds(ready);
    setArenaBattleIds([]);
    setArenaPractice(practice);
    if(nextBatch||practice){
      const scope=scopeId==='all'?null:subtreeIds(allDecks,scopeId);
      const available=(practice?cards:due).filter(c=>ready.has(c.id)&&(!nextBatch||!arenaCompletedIds.has(c.id)));
      const scoped=available.filter(c=>!scope||scope.has(c.deckId));
      setArenaSelectedIds(new Set(scoped.slice(0,30).map(c=>c.id)));
    }else setArenaSelectedIds(new Set());
    setArenaLibraryMode(true);
    setLibraryQuery('');
    if(!nextBatch){setArenaCompletedIds(new Set());setSelectedDeck(scopeId);}
    setPage('flashcards');
  }
  function toggleArenaCard(id:string){
    setArenaSelectedIds(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else if(next.size<30)next.add(id);return next;});
  }
  function selectNextArenaBatch(){
    setArenaSelectedIds(new Set(arenaScoped.slice(0,30).map(c=>c.id)));
  }
  function enterArenaBattle(){
    const available=new Set(arenaAvailable.map(c=>c.id));
    const picked=[...arenaSelectedIds].filter(id=>available.has(id)).slice(0,30);
    if(!picked.length){notify('Selecione flashcards pendentes com cartas criadas.');return;}
    const owner=cards.find(c=>c.id===picked[0])?.deckId;if(!owner||picked.some(id=>cards.find(c=>c.id===id)?.deckId!==owner)){notify('Escolha um único baralho.');return;}setQuickDeck(owner);
    setArenaBattleIds(picked);setArenaLibraryMode(false);setPage('duelo');
  }
  function studyDeck(deckId: string) {setObjectiveResult(null);setLastReviewUndo(null);setReviewDeckId(deckId); setShowRhythm(false); setAnswerOpen(false); reviewStarted.current=Date.now(); setPage('revisar');}
  function startDeckForm(kind: 'collection' | 'deck') {
    setNewDeckKind(kind); setNewDeckParent(selectedDeck === 'all' ? '' : selectedDeck);
    setNewDeckName(''); setNewDeckSubject(''); setNewDeckIcon(kind === 'collection' ? 'folder' : 'cards');
    setShowDeckForm(true); setShowCardForm(false); setEditDeckStyle(false);
  }
  function nameOf(deckId: string) { return allDecks.find(d => d.id === deckId)?.name ?? 'Sem baralho associado'; }
  function pathOfDeck(deckId: string) { return breadcrumbs(allDecks, deckId).map(d => d.name).join(' / '); }
  function selectDeck(deckId: string) {
    setSelectedDeck(deckId);setCardQuery('');
    setCardTargetDeck(deckId === 'all' ? '' : deckId);
    setLibraryQuery('');
    setNewDeckParent(deckId === 'all' ? '' : deckId);
    setShowCardForm(false);
    setEditingCardId(null);
    setShowImport(false);
    setShowDeckForm(false);
    setEditDeckStyle(false);
  }
  function selectFolder(folderId: string) {
    setSelectedFolder(folderId);
    setNewFolderParent(folderId === 'all' ? '' : folderId);
    setSummaryFolder(folderId === 'all' ? '' : folderId);
    setOpenSummary(null);
    setEditFolderStyle(false);
    setShowFolderForm(false);
    setShowSummaryForm(false);
  }

  function importOurFlashcards() {
    if (!data) return;
    const previousCount=data.cards.length;
    const next=importReviewedStudyCards(data);
    setData(next);
    setSelectedDeck(PRACTICE_COLLECTION_ID);
    setLibraryQuery('');
    setShowDeckForm(false);
    setPage('flashcards');
    const added=next.cards.length-previousCount;
    notify(added>0 ? `${added} flashcards nossos importados! Abra um dos 4 baralhos e jogue Arena.` : 'Os flashcards que revisamos já estão disponíveis na coleção TRT.');
  }

  function addDeck() {
    if (!newDeckName.trim()) return notify('Informe o nome do deck.');
    const deck: Deck = { id: id(), name: newDeckName.trim(), subject: newDeckSubject.trim() || 'Geral', color: newDeckColor, icon:newDeckIcon, kind:newDeckKind, parentId: newDeckParent || null, createdAt: new Date().toISOString() };
    change(d => ({ ...d, decks: [...d.decks, deck] }));
    selectDeck(deck.id); setNewDeckName(''); setNewDeckSubject(''); setNewDeckColor(COLOR_CHOICES[0].hex);setNewDeckIcon('folder');setShowDeckForm(false); notify(newDeckKind === 'collection' ? 'Pasta criada. Adicione baralhos ou subpastas.' : 'Baralho criado. Agora você pode adicionar seus cartões.');
  }

  async function uploadCardImage(files:FileList|null) {
    if (!files?.length) return;
    setCardImageLoading(true);
    try { const images=await imagesFromFiles([files[0]]);setCardImage(images[0]);setCardHotspot(null); }
    catch(err) { notify(err instanceof Error?err.message:'Erro ao ler imagem.'); }
    finally {setCardImageLoading(false);}
  }
  function addCard(another=false) {
    const deckId=cardTargetDeck;
    if (!deckId || !availableTargetDecks.some(deck=>deck.id===deckId)) return notify('Selecione um baralho.');
    if (!front.trim()) return notify('Informe a pergunta ou frase.');
    if (cardFormatChoice==='basic'&&!back.trim()) return notify('Preencha frente e verso.');
    if (cardFormatChoice==='cloze'&&!validCloze(front)) return notify('Marque a lacuna com {{chaves duplas}}.');
    if (cardFormatChoice==='image'&&(!cardImage||!cardHotspot)) return notify('Envie uma imagem e clique no ponto correto.');
    if (cardFormatChoice==='choice' && (cardChoices.some(c=>!c.trim())||!cardChoices[correctChoice]?.trim())) return notify('Preencha as quatro alternativas e marque a correta.');
    const previousCard=data?.cards.find(c=>c.id===editingCardId);
    const card: Flashcard = {
      id:previousCard?.id??id(), deckId, front:front.trim(),back:back.trim(),format:cardFormatChoice,
      ...(cardFormatChoice==='image'?{image:cardImage!,hotspots:[cardHotspot!]}:{}),
      ...(cardFormatChoice==='choice'?{choices:cardChoices.map(s=>s.trim()),correctIndex:correctChoice}:{}),
      createdAt:previousCard?.createdAt??new Date().toISOString(),srs:previousCard?.srs??freshSrs(),
    };
    change(d=>({...d,cards:editingCardId?d.cards.map(c=>c.id===editingCardId?card:c):[...d.cards,card]}));
    setEditingCardId(null);setShowCardForm(another);
    if(another)requestAnimationFrame(()=>document.getElementById('new-front')?.focus());
    setFront('');setBack('');setCardImage(null);setCardHotspot(null);setCardChoices(['','','','']);setCorrectChoice(0);
    notify(`${formatLabels[cardFormatChoice]} salvo em ${nameOf(deckId)}!`);
  }

  function editFlashcard(card:Flashcard){
    setCardTargetDeck(card.deckId);setEditingCardId(card.id);setCardFormatChoice(card.format??'basic');
    setFront(card.front);setBack(card.back);setCardImage(card.image??null);setCardHotspot(card.hotspots?.[0]??null);
    setCardChoices(card.choices??['','','','']);setCorrectChoice(card.correctIndex??0);
    setShowCardForm(true);setShowImport(false);requestAnimationFrame(()=>document.getElementById('new-front')?.focus());
  }

  function addImported() {
    const deckId = cardTargetDeck;
    if (!deckId || !availableTargetDecks.some(deck=>deck.id===deckId)) return notify('Escolha um baralho para importar.');
    const lines = importText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const imported: Flashcard[] = [];
    for (const line of lines) {
      const separator = line.indexOf(';');
      if (separator <= 0 || separator === line.length - 1) continue;
      imported.push({ id: id(), deckId, front: line.slice(0, separator).trim(), back: line.slice(separator + 1).trim(), createdAt: new Date().toISOString(), srs: freshSrs() });
    }
    if (!imported.length) return notify('Use uma linha por cartão: pergunta;resposta');
    change(d => ({ ...d, cards: [...d.cards, ...imported] }));
    setImportText(''); setShowImport(false); notify(`${imported.length} cartões importados.`);
  }

  function answerCard(rating: Rating) {
    if (!firstDue) return;
    const now=new Date();const wasNew=firstDue.srs.state===0;
    const reviewed=reviewCard(firstDue,rating,data?.studySettings);
    const seconds=Math.min(3600,Math.max(0,Math.round((Date.now()-reviewStarted.current)/1000)));
    const activityId=id(),recordId=id(),reward=wasNew?7:3;
    setLastReviewUndo({card:firstDue,activityId,recordId,reward,xp:rating===Rating.Again?10:15,pet:data?.arenaJourney?.pets[firstDue.id]});
    change(d=>{
      const updatedCards=d.cards.map(c=>c.id===firstDue.id?reviewed:c);
      return {
        ...d,cards:updatedCards,arenaJourney:reviewGain(d.arenaJourney??freshJourney(),firstDue.id,rating!==Rating.Again,now.toDateString()),
        summaries:syncLinkedSummaries(d.summaries,updatedCards,firstDue.deckId,now,d.decks),
        leaves:d.leaves+reward,
        activities:[...d.activities,{id:activityId,timestamp:now.toISOString(),type:wasNew?'new':'review',rating,cardId:firstDue.id}],
        reviewRecords:[...(d.reviewRecords??[]),{
          id:recordId,cardId:firstDue.id,timestamp:now.toISOString(),rating,format:cardFormat(firstDue),wasNew,seconds,objectiveCorrect:objectiveResult??undefined,
          dueBefore:firstDue.srs.due,dueAfter:reviewed.srs.due,
          stabilityBefore:firstDue.srs.stability,stabilityAfter:reviewed.srs.stability,difficultyAfter:reviewed.srs.difficulty,
        }],
      };
    });
    reviewStarted.current=Date.now();setObjectiveResult(null);setAnswerOpen(false);
  }

  function undoLastRating(){
    const undo=lastReviewUndo;if(!undo)return;
    change(d=>{
      const restored=d.cards.map(c=>c.id===undo.card.id?undo.card:c);
      const journey=d.arenaJourney??freshJourney(),pets={...journey.pets};
      if(undo.pet)pets[undo.card.id]=undo.pet;else delete pets[undo.card.id];
      return {...d,cards:restored,arenaJourney:{...journey,pets,xp:Math.max(0,journey.xp-undo.xp)},
        activities:d.activities.filter(a=>a.id!==undo.activityId),
        reviewRecords:(d.reviewRecords??[]).filter(r=>r.id!==undo.recordId),
        dueSnapshots:d.dueSnapshots,
        summaries:syncLinkedSummaries(d.summaries,restored,undo.card.deckId,new Date(),d.decks),
        leaves:Math.max(0,d.leaves-undo.reward)};
    });
    setLastReviewUndo(null);setAnswerOpen(false);setObjectiveResult(null);
    notify('Última avaliação desfeita. Cartão e agendamento restaurados.');
  }

  function addSummary() {
    if (!summaryTitle.trim()) return notify('Informe um título para o resumo.');
    if (pendingImages.length === 0) return notify('Adicione pelo menos uma imagem ao resumo.');
    const summary: Summary = {
      id: id(), title: summaryTitle.trim(), content: '',
      images: pendingImages, folderId: summaryFolder || null,
      deckId: summaryDeck || '', createdAt: new Date().toISOString(),
      nextReadAt: new Date().toISOString(),leadHours:8,fallbackDays:3,
    };
    change(d => ({ ...d, summaries: [...d.summaries, summary] }));
    setSummaryTitle(''); setPendingImages([]);
    setSelectedFolder(summary.folderId || 'all'); setOpenSummary(summary.id);
    setShowSummaryForm(false);
    notify(`${summary.images?.length ?? 0} imagem(ns) salva(s) no resumo.`);
  }

  function addFolder() {
    if (!newFolderName.trim()) return notify('Digite o nome da pasta.');
    const folder: SummaryFolder = {
      id: id(), name: newFolderName.trim(), parentId: newFolderParent || null, color:newFolderColor,icon:newFolderIcon,
      createdAt: new Date().toISOString(),
    };
    change(d => ({ ...d, summaryFolders: [...(d.summaryFolders ?? []), folder] }));
    selectFolder(folder.id); setNewFolderName('');setNewFolderColor(COLOR_CHOICES[0].hex);setNewFolderIcon('folder');setShowFolderForm(false);
    notify('Pasta criada. Você pode criar subpastas dentro dela.');
  }

  function renameDeck() {
    if (selectedDeck === 'all') return;
    const current = allDecks.find(item => item.id === selectedDeck);
    if (!current) return;
    const name = window.prompt('Novo nome do baralho:', current.name)?.trim();
    if (!name) return;
    change(d => ({ ...d, decks: d.decks.map(deck => deck.id === selectedDeck ? { ...deck, name } : deck) }));
    notify('Baralho renomeado.');
  }

  function renameFolder() {
    if (selectedFolder === 'all') return;
    const current = folders.find(item => item.id === selectedFolder);
    if (!current) return;
    const name = window.prompt('Novo nome da pasta:', current.name)?.trim();
    if (!name) return;
    change(d => ({ ...d, summaryFolders: (d.summaryFolders ?? []).map(folder => folder.id === selectedFolder ? { ...folder, name } : folder) }));
    notify('Pasta renomeada.');
  }

  function moveDeck(parentId: string) {
    if (selectedDeck === 'all') return;
    const descendants = subtreeIds(allDecks, selectedDeck);
    if (parentId && descendants.has(parentId)) return notify('Um baralho não pode ficar dentro dele mesmo.');
    change(d => ({ ...d, decks: d.decks.map(deck => deck.id === selectedDeck ? { ...deck, parentId: parentId || null } : deck) }));
    notify('Baralho movido.');
  }

  function moveFolder(parentId: string) {
    if (selectedFolder === 'all') return;
    const descendants = subtreeIds(folders, selectedFolder);
    if (parentId && descendants.has(parentId)) return notify('Uma pasta não pode ficar dentro dela mesma.');
    change(d => ({ ...d, summaryFolders: (d.summaryFolders ?? []).map(folder => folder.id === selectedFolder ? { ...folder, parentId: parentId || null } : folder) }));
    notify('Pasta movida.');
  }

  async function uploadImages(files: FileList | null, summaryId?: string) {
    if (!files?.length) return;
    const existing = summaryId ? data?.summaries.find(s => s.id === summaryId)?.images?.length ?? 0 : pendingImages.length;
    if (existing + files.length > MAX_PAGES) return notify(`Limite de ${MAX_PAGES} imagens por resumo.`);
    setUploadingImages(true);
    try {
      const images = await imagesFromFiles(files);
      if (summaryId) {
        change(d => ({ ...d, summaries: d.summaries.map(summary => summary.id === summaryId ? {
          ...summary, images: [...(summary.images ?? []), ...images],
        } : summary) }));
      } else setPendingImages(prev => [...prev, ...images].slice(0, MAX_PAGES));
      notify(`${images.length} imagem(ns) adicionada(s).`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Erro ao importar imagens.');
    } finally { setUploadingImages(false); }
  }

  function moveSummary(summaryId: string, folderId: string) {
    change(d => ({ ...d, summaries: d.summaries.map(summary => summary.id === summaryId ? {
      ...summary, folderId: folderId || null,
    } : summary) }));
    setSelectedFolder(folderId || 'all');
    notify('Resumo movido para a pasta selecionada.');
  }

  function reorderSummaryImage(summaryId: string, index: number, direction: -1 | 1) {
    change(d => ({ ...d, summaries: d.summaries.map(summary => {
      if (summary.id !== summaryId) return summary;
      const images = [...(summary.images ?? [])];
      const target = index + direction;
      if (target < 0 || target >= images.length) return summary;
      [images[index], images[target]] = [images[target], images[index]];
      return { ...summary, images };
    }) }));
  }

  function removeSummaryImage(summaryId: string, imageId: string) {
    if (!window.confirm('Remover esta página do resumo?')) return;
    change(d => ({ ...d, summaries: d.summaries.map(summary => summary.id === summaryId ? {
      ...summary, images: (summary.images ?? []).filter(image => image.id !== imageId),
    } : summary) }));
  }

  function markRead(summary: Summary) {
    const now=new Date();
    const nextReadAt=nextPassiveRead({...summary,lastReadAt:now.toISOString()},cards,now,allDecks);
    change(d=>({...d,
      summaries:d.summaries.map(s=>s.id===summary.id?{...s,lastReadAt:now.toISOString(),nextReadAt}:s),
      activities:[...d.activities,{id:id(),timestamp:now.toISOString(),type:'summary',summaryId:summary.id}],
      leaves:d.leaves+8,
    }));
    notify('Leitura registrada. Próxima revisão passiva sincronizada com o FSRS.');
  }
  function linkSummaryToDeck(summary:Summary, deckId:string) {
    change(d=>({...d,summaries:d.summaries.map(s=>{
      if(s.id!==summary.id)return s;
      const updated={...s,deckId};return {...updated,nextReadAt:s.lastReadAt?nextPassiveRead(updated,d.cards,new Date(),d.decks):s.nextReadAt};
    })}));
  }

  function setSummaryTiming(summary:Summary,key:'leadHours'|'fallbackDays',raw:string){
    const value=Math.max(key==='leadHours'?0:1,Math.min(key==='leadHours'?72:90,Number(raw)||0));
    change(d=>({...d,summaries:d.summaries.map(s=>{
      if(s.id!==summary.id)return s;
      const updated={...s,[key]:value};return {...updated,nextReadAt:nextPassiveRead(updated,d.cards,new Date(),d.decks)};
    })}));
  }

  function addQuestion() {
    change(d => ({ ...d, activities: [...d.activities, { id: id(), type: 'question', timestamp: new Date().toISOString() }], leaves: d.leaves + 2 }));
  }

  function updateGoal(period: GoalPeriod, field: 'newCards' | 'questions' | 'summaries', amount: string) {
    const value = Math.max(0, Math.min(100000, Number(amount) || 0));
    change(d => ({ ...d, goals: { ...d.goals, [period]: { ...d.goals[period], [field]: value } } }));
  }
  function updateReviewGoal(period: GoalPeriod, key: 'mode' | 'value', value: string) {
    change(d => {
      const current=d.goals[period].reviews;
      const next = key==='mode'
        ? {mode:value==='count'?'count' as const:'percent' as const,value:value==='count'?Math.max(1,current.value):Math.min(100,current.value)}
        : {...current,value:Math.max(0,Math.min(current.mode==='percent'?100:100000,Number(value)||0))};
      return {...d,goals:{...d.goals,[period]:{...d.goals[period],reviews:next}}};
    });
  }

  function setRetention(value:string) {
    const retention=Math.max(0.70,Math.min(0.97,(Number(value)||90)/100));
    change(d=>({...d,studySettings:{retention,maxInterval:d.studySettings?.maxInterval??36500}}));
    notify('Retenção desejada atualizada para as próximas avaliações. Datas antigas preservadas.');
  }

  function placeDefense(index: number, kind: PlantKind) {
    const stats=PLANTS[kind];
    change(d => {
      const tile=d.tiles[index];const {x,y}=xy(index);
      if(!tile||!availableToPlant(d.tiles,x,y,d.forestProgress?.unlockedRegions ?? INITIAL_REGIONS)||d.leaves<stats.cost)return d;
      return {...d,leaves:d.leaves-stats.cost,tiles:d.tiles.map((t,i)=>i===index?{kind,stage:2,hp:stats.hp,plantedAt:Date.now()}:t)};
    });
  }
  function destroyDefense(index: number) {
    change(d=>({...d,tiles:d.tiles.map((t,i)=>i===index?{kind:'empty',stage:0}:t)}));
  }
  function settleBattle(outcome: {won:boolean;killed:number;lostWildlife:number;reward:number;heartHp:number}) {
    change(d=>{
      const prev=d.forestProgress??{wave:1,heartHp:20,enemiesDefeated:0,wavesWon:0};
      return {...d,leaves:d.leaves+outcome.reward,forestProgress:{
        wave:prev.wave+(outcome.won?1:0),heartHp:outcome.heartHp,
        enemiesDefeated:prev.enemiesDefeated+outcome.killed,
        wavesWon:prev.wavesWon+(outcome.won?1:0),
        unlockedRegions:prev.unlockedRegions ?? [...INITIAL_REGIONS],
      }};
    });
    notify(outcome.won?`Floresta protegida! +${outcome.reward} folhas. ${outcome.lostWildlife ? `${outcome.lostWildlife} animal(is) perdido(s).` : 'Fauna preservada!'}`:'O coração foi corrompido. Recupere-o para tentar novamente.');
  }
  function unlockForestRegion(rx:number,ry:number){
    change(d=>{
      const prev=d.forestProgress ?? {wave:1,heartHp:20,enemiesDefeated:0,wavesWon:0};
      const regions=prev.unlockedRegions ?? [...INITIAL_REGIONS];
      const cost=expansionCost(regions);
      if(!canUnlock(rx,ry,regions) || d.leaves<cost)return d;
      return {...d, leaves:d.leaves-cost,forestProgress:{...prev,unlockedRegions:[...regions,regionKey(rx,ry)]}};
    });
  }
  function repairHeart() {
    change(d=>{
      const progress=d.forestProgress??{wave:1,heartHp:0,enemiesDefeated:0,wavesWon:0};
      if(progress.heartHp>0||d.leaves<30)return d;
      return {...d,leaves:d.leaves-30,forestProgress:{...progress,heartHp:20}};
    });
  }

  function downloadBackup() {
    if (!data) return;
    const blob = new Blob([JSON.stringify({...data,arenaWorkshop:exportArenaBackup()}, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url;
    anchor.download = `MnemoWorld-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click(); URL.revokeObjectURL(url); notify('Backup exportado.');
  }

  async function restoreBackup(file?: File) {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isValidBackup(parsed)) throw new Error('Backup inválido');
      if (!window.confirm('Isso substituirá todos os dados atuais. Continuar?')) return;
      const {arenaWorkshop,...database}=parsed as Database & {arenaWorkshop?:unknown};
      const migrated=migrate(database);
      if(arenaWorkshop!==undefined)restoreArenaBackup(arenaWorkshop);
      nav('hoje');setArenaBattleIds([]);setArenaCompletedIds(new Set());setData({...migrated,dueSnapshots:refreshDueSnapshot(migrated)}); notify('Backup restaurado.');
    } catch { notify('Não foi possível restaurar. Confira o arquivo e o espaço disponível.'); }
    finally { if (fileInput.current) fileInput.current.value = ''; }
  }

  if (!data) return <div className="loading"><span>🌿</span><h1>MnemoWorld</h1><p>Preparando sua floresta...</p></div>;

  const totals = {
    newCards: countToday(data, 'new'), reviews: countToday(data, 'review'),
    questions: countToday(data, 'question'), summaries: countToday(data, 'summary'),
  };
  const goalsProgress = progressAverage(data, 'daily');
  const currentGoalProgress = Object.fromEntries(GOAL_FIELDS.map(field=>[field.key,goalProgress(data,activePeriod, field.key==='newCards'?'new':field.key==='reviews'?'review':field.key==='questions'?'question':'summary')])) as Record<keyof GoalSet,ReturnType<typeof goalProgress>>;
  const dailyGoalProgress = Object.fromEntries(GOAL_FIELDS.map(field=>[field.key,goalProgress(data,'daily', field.key==='newCards'?'new':field.key==='reviews'?'review':field.key==='questions'?'question':'summary')])) as Record<keyof GoalSet,ReturnType<typeof goalProgress>>;
  const selectedGoalsProgress=progressAverage(data,activePeriod);
  const newDue = due.filter(c => c.srs.state === 0).length;
  const reviewedDue = due.length - newDue;

  return <div className={`shell ${sidebarCollapsed ? 'menu-collapsed' : ''} ${page === 'revisar' ? 'in-review' : ''}`}>
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><AppIcon name="forest" size={23}/></div><div className="brand-wordmark"><strong>Mnemo<span>World</span></strong><small>ESTUDE • CULTIVE • PROTEJA</small></div></div>
      <div className="nav-label">ESPAÇO DE ESTUDO</div>
      <nav className="nav" id="main-navigation" aria-label="Navegação principal">
        {PAGES.map(item => <button key={item.key} className={`nav-link ${page === item.key ? 'active' : ''}`} onClick={() => nav(item.key)} title={item.label} aria-label={item.label} aria-current={page === item.key ? 'page' : undefined}><span className={`nav-symbol accent-${item.color}`}><AppIcon name={item.icon} size={19}/></span><span className="nav-text">{item.label}</span>{item.key === 'revisar' && due.length > 0 && <span className="nav-count">{due.length}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="forest-small"><span className="forest-small-icon"><img src={pineTreeImage} alt="" /></span><div><strong>Seu refúgio</strong><small>{data.tiles.filter(t => t.kind !== 'empty').length} plantas cultivadas</small></div></div>
        <button className="sidebar-backup" onClick={downloadBackup} title="Exportar backup" aria-label="Exportar backup"><AppIcon name="download" size={18}/><span className="sidebar-backup-label">Exportar backup</span></button>
        <input ref={fileInput} type="file" accept="application/json,.json" style={{ display:'none' }} onChange={e => void restoreBackup(e.target.files?.[0])}/>
        <button className="sidebar-backup" onClick={() => fileInput.current?.click()} title="Restaurar backup" aria-label="Restaurar backup"><AppIcon name="import" size={18}/><span className="sidebar-backup-label">Restaurar backup</span></button>
        <div className="sidebar-version">VERSÃO DE TESTE · V3.0</div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="topbar-left"><button type="button" className="menu-toggle" onClick={()=>setSidebarCollapsed(v=>!v)} title={sidebarCollapsed?'Expandir menu':'Recolher menu'} aria-label={sidebarCollapsed?'Expandir menu':'Recolher menu'} aria-expanded={!sidebarCollapsed} aria-controls="main-navigation"><AppIcon name="menu" size={21}/></button><div className="crumb"><span>MnemoWorld</span><span className="crumb-arrow">/</span><strong>{PAGES.find(p => p.key === page)?.label}</strong></div></div>
        <div className="top-actions"><span className="top-date">{humanToday()}</span><span className="leaf-pill">🍃 {fmt.format(data.leaves)} <span>folhas</span></span><button className="avatar" title="Dados armazenados neste navegador">MW</button></div>
      </header>

      <div className="content">
        {page === 'hoje' && <>
          <section className="hero"><div className="hero-glow"/><div className="hero-copy"><div className="eyebrow">SEU ESPAÇO DE APRENDIZAGEM</div><h1>Seu conhecimento<br/><em>faz a floresta crescer.</em></h1><p>Uma rotina de estudos organizada, revisões no momento certo e um mundo que cresce com cada conquista.</p><div className="hero-actions"><button className="btn primary" onClick={() => nav('revisar')}>↻ Começar revisão <span>↗</span></button><button className="btn ghost" onClick={() => nav('floresta')}>🌿 Visitar floresta</button></div></div><div className="hero-art hero-art-classic" aria-hidden="true"><div className="hero-orb"/><img className="hero-tree-image hero-tree-pine-left" src={pineTreeImage} alt=""/><img className="hero-tree-image hero-tree-mother" src={motherTreeImage} alt=""/><img className="hero-tree-image hero-tree-oak" src={forestOakImage} alt=""/><img className="hero-deer-image" src={deerImage} alt=""/><div className="hero-land"/></div></section>
          <div className="metrics-row">
            <div className="metric-tile"><div className="metric-label">Cartões para hoje <span className="metric-symbol accent-violet"><AppIcon name="cards" size={20}/></span></div><strong>{due.length}</strong><small>{newDue} novos · {reviewedDue} revisões</small></div>
            <div className="metric-tile"><div className="metric-label">Cartões estudados hoje <span className="metric-symbol accent-mint"><AppIcon name="review" size={20}/></span></div><strong>{totals.newCards + totals.reviews}</strong><small>{totals.newCards} novos e {totals.reviews} revisados</small></div>
            <div className="metric-tile"><div className="metric-label">Avaliações positivas <span className="metric-symbol accent-rose"><AppIcon name="target" size={20}/></span></div><strong>{accuracy === null ? '—' : `${accuracy}%`}</strong><small>Nas avaliações registradas</small></div>
            <div className="metric-tile"><div className="metric-label">Sua biblioteca <span className="metric-symbol accent-amber"><AppIcon name="folder" size={20}/></span></div><strong>{data.cards.length}</strong><small>{allDecks.length} baralhos · {data.summaries.length} resumos</small></div>
          </div>
          <div className="columns two-one">
            <Panel><div className="panel-heading"><div><div className="eyebrow muted">PLANEJAMENTO</div><h2>Metas de hoje</h2></div><button className="text-button" onClick={() => nav('metas')}>Editar metas ↗</button></div><div className="goal-list">{GOAL_FIELDS.map(item => <div className="goal-item" key={item.key}><span className={`goal-icon goal-${item.key}`}><AppIcon name={item.icon} size={20}/></span><div className="goal-main"><div className="goal-title"><strong>{item.title}</strong><span>{dailyGoalProgress[item.key].display}{item.key==='reviews'&&data.goals.daily.reviews.mode==='percent'&&<i> · {data.goals.daily.reviews.value}% dos vencidos</i>}</span></div><Progress value={dailyGoalProgress[item.key].percent} tone={item.key==='reviews'?'blue':'green'}/></div></div>)}</div><div className="goal-footer"><span>Progresso médio do dia</span><strong>{Math.round(goalsProgress)}%</strong></div></Panel>
            <Panel className="forest-panel"><div className="panel-heading"><div><div className="eyebrow muted">ECOSSISTEMA</div><h2>Sua floresta</h2></div><span>🌱</span></div><div className="forest-illustration forest-illustration-classic"><div className="forest-aurora"/><img className="forest-asset forest-asset-pine" src={pineTreeImage} alt=""/><img className="forest-asset forest-asset-mother" src={motherTreeImage} alt=""/><img className="forest-asset forest-asset-oak" src={forestOakImage} alt=""/><img className="forest-asset forest-asset-deer" src={deerImage} alt=""/></div><div className="forest-summary"><div><strong>{data.tiles.filter(t=>t.kind !== 'empty').length}</strong><small>Plantas</small></div><div><strong>{fmt.format(data.leaves)}</strong><small>Folhas</small></div></div><button className="btn outline full" onClick={() => nav('floresta')}>Abrir floresta ↗</button></Panel>
          </div>
          <Panel className="passive-reminder"><div className="panel-heading"><div><div className="eyebrow muted">REVISÃO PASSIVA SINCRONIZADA</div><h2>Resumos para reler</h2></div><span className="pill blue">{duePassive.length} pendente(s)</span></div>{duePassive.length ? duePassive.slice(0,5).map(s=><div className="passive-row" key={s.id}><span>📖</span><div><strong>{s.title}</strong><small>{s.deckId?nameOf(s.deckId):'Sem baralho vinculado'} · {shortDate(s.nextReadAt)}</small></div><button className="btn secondary" onClick={()=>{setSelectedFolder(s.folderId??'all');setOpenSummary(s.id);setPage('resumos');}}>Ler agora</button></div>):<p className="subtle">Nenhum resumo vencido. As próximas leituras acompanham os flashcards vinculados.</p>}</Panel>
          <div className="bottom-hint">✧ <strong>Um bom estudo vale mais que muitos cliques.</strong> Cartões novos contam quando você estuda pela primeira vez, não quando são apenas criados.</div>
        </>}

        {page === 'flashcards' && <>
          <div className="shelf-workspace flash-library">
            <div className="shelf-topline"><h1>{selectedDeck==='all'?'Meus flashcards':activeDeck?.name??'Biblioteca'}</h1></div>
            {arenaLibraryMode && <div className="arena30-library-bar">
              <div><span className="eyebrow muted">{arenaPractice?'⚔ TREINO LIVRE':'⚔ REVISÃO POR LOTES'}</span><strong>{arenaSelectedIds.size} / 30 selecionados</strong><small>{arenaScoped.length} disponíveis com cartas prontas nesta pasta · {arenaCompletedIds.size} já respondidos nesta sequência</small></div>
              <ManaCurve cards={[...arenaSelectedIds].map(id=>arenaCosts[id]).filter(Boolean)}/><div className="arena30-library-actions">
                <button type="button" className="btn secondary" onClick={()=>openArenaLibrary(false,!arenaPractice,selectedDeck)}>{arenaPractice?'Voltar às revisões':'Jogar antes da revisão'}</button><button type="button" className="btn secondary" onClick={selectNextArenaBatch} disabled={!arenaScoped.length}>Selecionar próximos 30</button>
                <button type="button" className="btn secondary" onClick={()=>setArenaSelectedIds(new Set())}>Limpar seleção</button>
                <button type="button" className="btn primary" onClick={enterArenaBattle} disabled={!arenaSelectedIds.size}>⚔ Jogar ({arenaSelectedIds.size}/30)</button>
                <button type="button" className="btn secondary" onClick={()=>{setArenaLibraryMode(false);setPage('duelo');}}>← Voltar ao MnemoDuel</button>
              </div>
            </div>}
            <nav className="shelf-breadcrumb" aria-label="Caminho na biblioteca de flashcards">
              {selectedDeck!=='all' && <button className="shelf-back" onClick={()=>selectDeck(activeDeck?.parentId??'all')} aria-label="Voltar à pasta anterior"><AppIcon name="chevron-left" size={21}/></button>}
              <button onClick={()=>selectDeck('all')}>Biblioteca</button>
              {selectedDeck!=='all' && breadcrumbs(allDecks,selectedDeck).map(deck=><span key={deck.id} className="crumb-part"><AppIcon name="chevron-right" size={14}/><button onClick={()=>selectDeck(deck.id)}>{deck.name}</button></span>)}
            </nav>
            <LibraryTools compact={!!activeDeck&&!activeIsCollection}>
            <div className="shelf-toolbar">
              <div className="shelf-toolbar-actions">
                {!arenaLibraryMode && activeIsCollection && <button className="btn secondary" onClick={()=>studyDeck(selectedDeck)} disabled={!cards.some(c=>subtreeIds(allDecks,selectedDeck).has(c.deckId))}><AppIcon name="review" size={17}/> Estudar {activeIsCollection?'coleção':'baralho'}</button>}
                {!arenaLibraryMode && activeDeck && <><button className="shelf-icon-action" onClick={()=>{setEditDeckStyle(v=>!v);setShowDeckForm(false);}} title="Personalizar cor e ícone" aria-label="Personalizar coleção"><AppIcon name="sparkles" size={18}/></button><button className="shelf-icon-action" onClick={renameDeck} title="Renomear" aria-label="Renomear coleção"><AppIcon name="edit" size={17}/></button></>}
                {!arenaLibraryMode && <><button className="btn secondary" onClick={()=>startDeckForm('collection')}><AppIcon name="folder" size={17}/> Nova coleção</button>
                <button className="btn primary" onClick={()=>startDeckForm('deck')}><AppIcon name="plus" size={17}/> Novo baralho</button></>}
              </div>
            </div>
            {!arenaLibraryMode && activeDeck && <details className="library-move"><summary>Mover para outra pasta</summary><select aria-label="Mover coleção ou baralho" value={activeDeck.parentId??''} onChange={e=>moveDeck(e.target.value)}><option value="">Biblioteca principal</option>{allDecks.filter(deck=>!subtreeIds(allDecks,selectedDeck).has(deck.id)).map(deck=><option key={deck.id} value={deck.id}>{pathOfDeck(deck.id)}</option>)}</select></details>}
            </LibraryTools>
            {!arenaLibraryMode && editDeckStyle && activeDeck && <div className="explorer-inline-form"><div className="inline-form-title"><AppIcon name="sparkles" size={20}/><strong>Personalizar {activeDeck.name}</strong></div><AppearancePicker color={activeDeck.color} icon={safeIcon(activeDeck.icon)} onColor={color=>change(d=>({...d,decks:d.decks.map(deck=>deck.id===activeDeck.id?{...deck,color}:deck)}))} onIcon={icon=>change(d=>({...d,decks:d.decks.map(deck=>deck.id===activeDeck.id?{...deck,icon}:deck)}))}/><button className="btn secondary" onClick={()=>setEditDeckStyle(false)}>Concluir</button></div>}
            {!arenaLibraryMode && showDeckForm && <form className="explorer-inline-form" onSubmit={e=>{e.preventDefault();addDeck();}}>
              <div className="inline-form-title"><AppIcon name={newDeckKind==='collection'?'folder':'cards'} size={20}/><strong>{newDeckKind==='collection'?'Nova coleção':'Novo baralho'} {selectedDeck!=='all'?`dentro de ${nameOf(selectedDeck)}`:''}</strong></div>
              <div className="inline-form-fields"><div><label className="field-label" htmlFor="deck-new-name">Nome</label><input id="deck-new-name" autoFocus value={newDeckName} onChange={e=>setNewDeckName(e.target.value)} placeholder={newDeckKind==='collection'?'Ex.: Organização de Computadores':'Ex.: Memória RAM'} required/></div><div><label className="field-label" htmlFor="deck-new-subject">Disciplina (opcional)</label><input id="deck-new-subject" value={newDeckSubject} onChange={e=>setNewDeckSubject(e.target.value)} placeholder="Ex.: Tecnologia da Informação"/></div></div>
              <AppearancePicker color={newDeckColor} icon={newDeckIcon} onColor={setNewDeckColor} onIcon={setNewDeckIcon}/>
              <div className="inline-form-actions"><button type="submit" className="btn primary"><AppIcon name="check" size={16}/> Criar {newDeckKind==='collection'?'coleção':'baralho'}</button><button type="button" className="btn secondary" onClick={()=>setShowDeckForm(false)}>Cancelar</button></div>
            </form>}
            {selectedDeck==='all'&&!arenaLibraryMode&&<details className="library-move"><summary>Material de exemplo</summary><button className="btn secondary" onClick={importOurFlashcards}>Importar coleção de TI</button></details>}
            {(selectedDeck==='all'||activeIsCollection||visibleDecks.length>0)&&<><div className="shelf-search"><AppIcon name="search" size={18}/><input aria-label="Buscar coleções e baralhos" placeholder="Buscar em todas as coleções..." value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/>{searching && <button aria-label="Limpar busca" onClick={()=>setLibraryQuery('')}>×</button>}</div>
            <div className="shelf-group-title"><h2>{searching?'Resultados encontrados':selectedDeck==='all'?'Minhas coleções':'Dentro desta coleção'}</h2><small>{searching?searchedDecks.length:visibleDecks.length} {searching?'resultados':'itens'}</small></div>
            <div className="shelf-list">
              {(searching?searchedDecks:visibleDecks).map(deck=>{
                const allIds=subtreeIds(allDecks,deck.id);
                const total=cards.filter(c=>allIds.has(c.deckId)).length;
                const pending=due.filter(c=>allIds.has(c.deckId)).length;
                return <ShelfRow key={deck.id} name={deck.name} icon={safeIcon(deck.icon??(deck.kind==='collection'?'folder':'cards'))} color={deck.color} description={`${deck.kind==='collection'?'Coleção':'Baralho'} · ${total} ${total===1?'cartão':'cartões'}${pending?` · ${pending} para estudar`:''}`} count={searching?pathOfDeck(deck.id):undefined} onClick={()=>selectDeck(deck.id)}/>;
              })}
              {!(searching?searchedDecks:visibleDecks).length && <div className="shelf-empty"><AppIcon name="folder-open" size={30}/><strong>{searching?'Nenhum resultado':'Nenhuma coleção aqui ainda'}</strong><span>{searching?'Tente outro nome.':'Crie uma coleção ou um baralho para organizar seus estudos.'}</span></div>}
            </div>
            </>}{selectedDeck!=='all' && !activeIsCollection && <section className="shelf-inside">
              <div className="shelf-inner-head"><div><div className="eyebrow muted">{arenaLibraryMode?'ESCOLHER PERGUNTAS':'CARTÕES DO BARALHO'}</div><h2>Cartões</h2><p>{directCards.length} cartões neste baralho · {directDue.length} disponíveis para estudar</p></div><div className="shelf-toolbar-actions">{!arenaLibraryMode && <><button className="btn secondary" onClick={()=>{setQuickDeck(selectedDeck);setArenaPractice(true);setPage('duelo');}}>Treinar no MnemoDuel</button><button className="btn secondary" onClick={()=>studyDeck(selectedDeck)}><AppIcon name="review" size={17}/> Estudar agora</button><button className="btn primary" onClick={()=>{setCardTargetDeck(selectedDeck);setEditingCardId(null);setCardFormatChoice('basic');setFront('');setBack('');setCardImage(null);setCardHotspot(null);setCardChoices(['','','','']);setShowImport(false);setCorrectChoice(0);setShowCardForm(true);setShowDeckForm(false);requestAnimationFrame(()=>document.getElementById('new-front')?.focus());}}><AppIcon name="plus" size={17}/> Adicionar flashcard</button></>}{arenaLibraryMode&&<button className="btn secondary" type="button" onClick={selectNextArenaBatch}>Escolher próximos 30 desta pasta</button>}</div></div>
                                {!arenaLibraryMode && showCardForm && <form className="explorer-inline-form card-composer" onSubmit={e=>{e.preventDefault();addCard(((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value==='another');}}>
                    <div className="inline-form-title"><AppIcon name="cards" size={20}/><strong>{editingCardId?'Editar flashcard':'Criar flashcard'}</strong></div>
                    <div className="card-destination"><label className="field-label" htmlFor="card-destination">Salvar no baralho</label><select id="card-destination" value={cardTargetDeck} onChange={e=>setCardTargetDeck(e.target.value)} required>{availableTargetDecks.map(deck=><option key={deck.id} value={deck.id}>{pathOfDeck(deck.id)}</option>)}</select></div>
                    <label className="card-type-field">Formato<select value={cardFormatChoice} onChange={e=>setCardFormatChoice(e.target.value as CardFormat)}>{CARD_TYPES.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
                    <div className="form-row create-card-fields"><div><label className="field-label" htmlFor="new-front">{cardFormatChoice==='cloze'?'Frase com lacuna':cardFormatChoice==='image'?'Instrução para apontar':'Pergunta'}</label><textarea id="new-front" rows={cardFormatChoice==='cloze'?3:4} value={front} onChange={e=>setFront(e.target.value)} placeholder={cardFormatChoice==='cloze'?'O protocolo {{RTP}} transporta mídia em tempo real.':cardFormatChoice==='image'?'Clique no componente que faz autenticação.':'Ex.: Qual é a função do RTCP?'} required/></div><div><label className="field-label" htmlFor="new-back">{cardFormatChoice==='basic'?'Resposta':'Explicação adicional (opcional)'}</label><textarea id="new-back" rows={4} value={back} onChange={e=>setBack(e.target.value)} placeholder={cardFormatChoice==='basic'?'Escreva a resposta':'Opcional'} required={cardFormatChoice==='basic'}/></div></div>
                    {cardFormatChoice==='cloze'&&<div className="format-helper">Use <code>{'{{resposta}}'}</code> para ocultar uma ou várias palavras. Exemplo: <strong>{'O protocolo {{RTP}} transporta mídia.'}</strong></div>}
                    {cardFormatChoice==='choice'&&<div className="choice-composer"><strong>Alternativas · clique no círculo para indicar a correta</strong>{cardChoices.map((choice,i)=><label key={i} className="choice-edit-row"><input type="radio" name="correct-choice" checked={correctChoice===i} onChange={()=>setCorrectChoice(i)} aria-label={`Alternativa ${i+1} correta`}/><span>{String.fromCharCode(65+i)}</span><input value={choice} placeholder={`Alternativa ${String.fromCharCode(65+i)}`} onChange={e=>setCardChoices(prev=>prev.map((x,j)=>i===j?e.target.value:x))}/></label>)}</div>}
                    {cardFormatChoice==='image'&&<div className="image-composer"><label className="field-label">Imagem para apontar (PNG, JPG ou WebP)</label><label className="image-upload-btn">{cardImage?'Trocar imagem':'Selecionar imagem'} <input type="file" accept="image/png,image/jpeg,image/webp" disabled={cardImageLoading} onChange={e=>{void uploadCardImage(e.target.files);e.target.value='';}}/></label>{cardImage&&<><HotspotEditor image={cardImage} hotspot={cardHotspot} onChange={setCardHotspot}/><label className="field-label">Nome da região correta<input value={cardHotspot?.label??''} placeholder="Ex.: Processador" onChange={e=>setCardHotspot(p=>p?{...p,label:e.target.value}:p)}/></label></>}</div>}
                    <div className="inline-form-actions"><button type="submit" className="btn primary"><AppIcon name="check" size={16}/> {editingCardId?'Salvar alterações':'Salvar cartão'}</button>{!editingCardId&&<button type="submit" value="another" className="btn secondary">Salvar e criar outro</button>}<button type="button" className="btn secondary" onClick={()=>setShowCardForm(false)}>Cancelar</button><button type="button" className="text-button" onClick={()=>setShowImport(v=>!v)}><AppIcon name="import" size={15}/> {showImport?'Ocultar importação':'Importar em lote'}</button></div>
                    {showImport && <div className="import-box"><p className="subtle">Cada linha: pergunta;resposta. Todos os cartões serão salvos no baralho escolhido acima.</p><textarea rows={6} placeholder={'O que é TLS?;Protocolo de comunicação segura\nO que faz o RTCP?;Monitora qualidade da mídia'} value={importText} onChange={e=>setImportText(e.target.value)}/><button type="button" className="btn secondary" onClick={addImported}>Importar cartões</button></div>}
                  </form>}

              {!arenaLibraryMode&&directCards.length>0&&<div className="shelf-search"><AppIcon name="search" size={18}/><input type="search" aria-label="Buscar nos cartões deste baralho" placeholder="Buscar pergunta ou resposta" value={cardQuery} onChange={e=>setCardQuery(e.target.value)}/></div>}
              <div className="shelf-card-list">{arenaLibraryMode ? directCards.filter(c=>arenaPractice||isDue(c)).map(card=>{
                const ready=arenaReadyIds.has(card.id),finished=arenaCompletedIds.has(card.id);
                const enabled=ready&&!finished,checked=arenaSelectedIds.has(card.id);
                return <label className={`arena30-flashcard-row ${checked?'selected':''} ${!enabled?'unavailable':''}`} key={card.id}>
                  <input type="checkbox" checked={checked} disabled={!enabled||(!checked&&arenaSelectedIds.size>=30)} onChange={()=>toggleArenaCard(card.id)} aria-label={`Escolher ${maskArenaQuestion(card.front)}`}/>
                  <span className="shelf-flashcard-icon"><AppIcon name="cards" size={18}/></span>
                  <span className="arena30-question"><span className="card-format-chip">{formatLabels[cardFormat(card)]}</span><strong>{maskArenaQuestion(card.front)}</strong><small>{finished?'Respondido nesta sequência':!ready?'Sem carta criada: abra a Oficina do MnemoDuel para criar':arenaPractice?'Disponível para treino':'Pendente para revisão • Carta disponível'}</small></span>
                  <span className={`status ${!ready?'scheduled':checked?'due':'new'}`}>{finished?'Feito':!ready?'Criar carta':checked?'Selecionado':'Pendente'}</span>
                </label>;
              }) : matchingCards.length?matchingCards.slice().reverse().map(card=><div className="shelf-flashcard-row" key={card.id}><span className="shelf-flashcard-icon"><AppIcon name="cards" size={18}/></span><div><span className="card-format-chip">{formatLabels[cardFormat(card)]}</span><strong>{card.front}</strong><small>{card.format==='image'?`📷 ${card.image?.filename??'Imagem'} · ${card.hotspots?.[0]?.label??'Ponto marcado'}`:card.format==='choice'?(card.choices??[]).join(' · '):card.back}</small></div><span className={`status ${card.srs.state===0?'new':isDue(card)?'due':'scheduled'}`}>{card.srs.state===0?'Novo':isDue(card)?'Para revisar':shortDate(card.srs.due)}</span><button className="shelf-edit" aria-label={`Editar cartão ${card.front}`} onClick={()=>editFlashcard(card)}>Editar</button><button className="shelf-delete" aria-label={`Excluir cartão ${card.front}`} onClick={()=>{if(window.confirm('Excluir este cartão e seu agendamento?'))change(d=>({...d,cards:d.cards.filter(c=>c.id!==card.id)}));}}>×</button></div>):<div className="shelf-empty"><AppIcon name="cards" size={27}/><strong>{cardQuery?'Nenhum cartão encontrado':'Baralho vazio'}</strong><span>{cardQuery?'Tente outra palavra.':'Adicione o primeiro flashcard.'}</span></div>}</div>
            </section>}
          </div>
        </>}

        {page === 'revisar' && <>
          <div className="review-page-heading"><div><div className="eyebrow muted">RECUPERAÇÃO ATIVA</div><h1>Hora de revisar</h1><p>Responda mentalmente antes de revelar a resposta.</p></div><button className="btn secondary" onClick={()=>setShowRhythm(v=>!v)} aria-expanded={showRhythm} aria-controls="rhythm-panel"><AppIcon name="chart" size={17}/>{showRhythm?'Ocultar meu ritmo':'Mostrar meu ritmo'}</button></div>
          <div className={`review-layout ${showRhythm?'rhythm-open':''}`}>
            <div className="review-column">
              <div className="review-toolbar"><div className="review-filters"><span className="pill"><AppIcon name="review" size={16}/> {reviewQueue.length} pendentes</span><span className="subtle">{reviewQueue.filter(c=>c.srs.state===0).length} novos · {reviewQueue.filter(c=>c.srs.state!==0).length} revisões</span></div><label className="review-deck-scope"><span>Estudar</span><select aria-label="Escolher baralho para revisão" value={reviewDeckId} onChange={e=>{setReviewDeckId(e.target.value);setAnswerOpen(false);}}><option value="all">Toda a biblioteca</option>{allDecks.map(deck=><option key={deck.id} value={deck.id}>{pathOfDeck(deck.id)}</option>)}</select></label></div>
              {lastReviewUndo && <button className="undo-review-btn" onClick={undoLastRating}>↶ Desfazer última avaliação</button>}
              {firstDue ? <div className="study-card"><div className="study-card-head"><span><AppIcon name="cards" size={17}/> {nameOf(firstDue.deckId)}</span><span>{firstDue.srs.state===0?'CARTÃO NOVO':'REVISÃO'}</span></div><div className="study-card-body"><StudyPrompt card={firstDue} answerOpen={answerOpen} onObjective={setObjectiveResult}/></div><div className="study-card-footer">{answerOpen ? <div className="rating-bar">{ratingChoices.map(r=><button key={r.value} className={`rating-btn ${r.className}`} onClick={()=>answerCard(r.value)}>{r.label}<small>{nextIntervals[r.value]}</small></button>)}</div> : <button className="btn primary full review-reveal" onClick={()=>setAnswerOpen(true)}><AppIcon name="review" size={20}/> Mostrar resposta</button>}</div></div> : <div className="study-done"><div className="done-icon">✿</div><h2>Fila concluída!</h2><p>Não há cartões pendentes {reviewDeckId==='all'?'na biblioteca':'neste baralho e seus subbaralhos'} agora. Os próximos aparecerão conforme a repetição espaçada.</p><button className="btn secondary" onClick={()=>nav('flashcards')}>Voltar aos baralhos</button></div>}
            </div>
            {showRhythm && <Panel className="review-aside" ><div id="rhythm-panel"><div className="rhythm-head"><div><div className="eyebrow muted">SEU RITMO</div><h2>Estudo de hoje</h2></div><button className="icon-button" aria-label="Fechar meu ritmo" title="Fechar meu ritmo" onClick={()=>setShowRhythm(false)}>×</button></div><div className="review-stat"><span>Novos estudados</span><strong>{totals.newCards}</strong></div><div className="review-stat"><span>Revisões realizadas</span><strong>{totals.reviews}</strong></div><div className="review-stat"><span>Folhas disponíveis</span><strong>🍃 {data.leaves}</strong></div><div className="review-tip"><strong>Novos ≠ revisados</strong><p>O primeiro contato conta como novo. As respostas seguintes são revisões, sem inflar suas metas.</p></div></div></Panel>}
          </div>
        </>}

        {page === 'resumos' && <>
          <div className="shelf-workspace">
            <div className="shelf-topline"><div><div className="eyebrow muted">BIBLIOTECA VISUAL</div><h1>{openSummary?data.summaries.find(s=>s.id===openSummary)?.title??'Resumo':selectedFolder==='all'?'Minhas coleções de resumos':selectedSummaryFolder?.name??'Coleção'}</h1><p>Pastas, subpastas e resumos em imagens. Abra uma coleção para encontrar seus materiais.</p></div></div>
            <nav className="shelf-breadcrumb" aria-label="Caminho na biblioteca de resumos">
              {(selectedFolder!=='all'||openSummary) && <button className="shelf-back" onClick={()=>openSummary?setOpenSummary(null):selectFolder(selectedSummaryFolder?.parentId??'all')} aria-label="Voltar"><AppIcon name="chevron-left" size={21}/></button>}
              <button onClick={()=>selectFolder('all')}>Resumos</button>
              {selectedFolder!=='all' && breadcrumbs(folders,selectedFolder).map(folder=><span key={folder.id} className="crumb-part"><AppIcon name="chevron-right" size={14}/><button onClick={()=>selectFolder(folder.id)}>{folder.name}</button></span>)}
              {openSummary && <span className="crumb-part"><AppIcon name="chevron-right" size={14}/><strong>{data.summaries.find(s=>s.id===openSummary)?.title}</strong></span>}
            </nav>
            {!openSummary ? <>
              <div className="shelf-toolbar"><div className="shelf-toolbar-summary"><AppIcon name="book" size={19}/><span>{selectedFolder==='all'?'Todas as coleções':'Coleção aberta'}</span><strong>{data.summaries.length} resumos no total</strong></div><div className="shelf-toolbar-actions">
                {selectedSummaryFolder && <><button className="shelf-icon-action" onClick={()=>setEditFolderStyle(v=>!v)} title="Personalizar pasta" aria-label="Personalizar pasta"><AppIcon name="sparkles" size={18}/></button><button className="shelf-icon-action" onClick={renameFolder} title="Renomear pasta" aria-label="Renomear pasta"><AppIcon name="edit" size={17}/></button></>}
                <button className="btn secondary" onClick={()=>{setNewFolderParent(selectedFolder==='all'?'':selectedFolder);setShowFolderForm(v=>!v);setShowSummaryForm(false);}}><AppIcon name="folder" size={17}/> Nova coleção</button>
                <button className="btn primary" onClick={()=>{setSummaryFolder(selectedFolder==='all'?'':selectedFolder);setShowSummaryForm(v=>!v);setShowFolderForm(false);}}><AppIcon name="plus" size={17}/> Novo resumo</button>
              </div></div>
              {selectedSummaryFolder && <div className="shelf-move"><span>Mover coleção para</span><select aria-label="Mover pasta de resumos" value={selectedSummaryFolder.parentId??''} onChange={e=>moveFolder(e.target.value)}><option value="">Biblioteca principal</option>{folders.filter(folder=>!subtreeIds(folders,selectedFolder).has(folder.id)).map(folder=><option key={folder.id} value={folder.id}>{breadcrumbs(folders,folder.id).map(f=>f.name).join(' / ')}</option>)}</select></div>}
              {editFolderStyle && selectedSummaryFolder && <div className="explorer-inline-form"><div className="inline-form-title"><AppIcon name="sparkles" size={20}/><strong>Personalizar {selectedSummaryFolder.name}</strong></div><AppearancePicker color={selectedSummaryFolder.color||COLOR_CHOICES[0].hex} icon={safeIcon(selectedSummaryFolder.icon)} onColor={color=>change(d=>({...d,summaryFolders:(d.summaryFolders??[]).map(f=>f.id===selectedSummaryFolder.id?{...f,color}:f)}))} onIcon={icon=>change(d=>({...d,summaryFolders:(d.summaryFolders??[]).map(f=>f.id===selectedSummaryFolder.id?{...f,icon}:f)}))}/><button className="btn secondary" onClick={()=>setEditFolderStyle(false)}>Concluir</button></div>}
              {showFolderForm && <form className="explorer-inline-form" onSubmit={e=>{e.preventDefault();addFolder();}}><div className="inline-form-title"><AppIcon name="folder" size={20}/><strong>Criar coleção de resumos</strong></div><label className="field-label" htmlFor="new-summary-folder">Nome da coleção</label><input id="new-summary-folder" autoFocus placeholder="Ex.: Redes e Segurança" value={newFolderName} onChange={e=>setNewFolderName(e.target.value)} required/><p className="subtle">Dentro de: {selectedFolder==='all'?'Biblioteca principal':selectedSummaryFolder?.name}</p><AppearancePicker color={newFolderColor} icon={newFolderIcon} onColor={setNewFolderColor} onIcon={setNewFolderIcon}/><div className="inline-form-actions"><button type="submit" className="btn primary">Criar coleção</button><button type="button" className="btn secondary" onClick={()=>setShowFolderForm(false)}>Cancelar</button></div></form>}
              {showSummaryForm && <section className="explorer-inline-form shelf-summary-create"><div className="inline-form-title"><AppIcon name="summary" size={20}/><strong>Novo resumo em imagens</strong></div>
                                <label className="field-label">Título do resumo</label><input placeholder="Ex.: Criptografia - Aula 13" value={summaryTitle} onChange={e=>setSummaryTitle(e.target.value)}/>
                <div className="form-row"><div><label className="field-label">Pasta</label><select value={summaryFolder} onChange={e=>setSummaryFolder(e.target.value)}><option value="">Raiz da biblioteca</option>{folders.map(folder=><option key={folder.id} value={folder.id}>{breadcrumbs(folders,folder.id).map(f=>f.name).join(' / ')}</option>)}</select></div><div><label className="field-label">Baralho vinculado (opcional)</label><select value={summaryDeck} onChange={e=>setSummaryDeck(e.target.value)}><option value="">Sem baralho</option>{allDecks.map(deck=><option value={deck.id} key={deck.id}>{pathOfDeck(deck.id)}</option>)}</select></div></div>
                <label className="upload-zone"> <span className="upload-symbol">⇧</span><strong>{uploadingImages?'Processando imagens...':'Clique para selecionar imagens'}</strong><small>Envie várias páginas de uma vez, na ordem desejada. PNG, JPG ou WebP, até 12 MB por arquivo.</small><input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={uploadingImages} onChange={e=>{void uploadImages(e.target.files);e.target.value='';}}/></label>
                {!!pendingImages.length && <div className="upload-previews">{pendingImages.map((img,i)=><div key={img.id} className="pending-image"><img src={img.dataUrl} alt={`Página ${i+1}`}/><span>{i+1}</span><button title="Remover imagem" onClick={()=>setPendingImages(current=>current.filter(item=>item.id!==img.id))}>×</button></div>)}</div>}
                <p className="small-help">{pendingImages.length} de {MAX_PAGES} páginas · Salvo apenas no seu navegador. Exporte um backup para não perder as imagens.</p>
                <button className="btn primary" onClick={addSummary} disabled={uploadingImages || !pendingImages.length}>+ Salvar resumo com imagens</button>
                <button className="btn secondary" onClick={()=>setShowSummaryForm(false)}>Cancelar</button>
              </section>}
              <div className="shelf-group-title"><h2>{selectedFolder==='all'?'Minhas coleções':'Dentro desta coleção'}</h2><small>{visibleSummaryFolders.length} {visibleSummaryFolders.length===1?'coleção':'coleções'}</small></div>
              <div className="shelf-list">{visibleSummaryFolders.map(folder=>{const ids=subtreeIds(folders,folder.id);const total=data.summaries.filter(item=>!!item.folderId&&ids.has(item.folderId)).length;return <ShelfRow key={folder.id} name={folder.name} description={`Coleção · ${total} ${total===1?'resumo':'resumos'}`} icon={safeIcon(folder.icon??'folder')} color={folder.color??'#7fbefa'} onClick={()=>selectFolder(folder.id)}/>;})}
                {!visibleSummaryFolders.length && <div className="shelf-empty shelf-empty-small"><AppIcon name="folder-open" size={25}/><span>Nenhuma subcoleção neste nível.</span></div>}
              </div>
              <div className="shelf-group-title shelf-section-second"><h2>Resumos deste nível</h2><small>{filteredSummaries.length} materiais</small></div>
              <div className="shelf-list">{filteredSummaries.map(summary=><ShelfRow key={summary.id} name={summary.title} icon="summary" thumbnail={summary.images?.[0]?.dataUrl} color="#8bc1f2" description={`${summary.images?.length??0} páginas · Próxima leitura: ${shortDate(summary.nextReadAt)}`} count="Ler resumo" onClick={()=>setOpenSummary(summary.id)}/>)}
                {!filteredSummaries.length && <div className="shelf-empty shelf-empty-small"><AppIcon name="summary" size={25}/><span>Nenhum resumo neste nível. Use “Novo resumo” para enviar suas imagens.</span></div>}
              </div>
            </> : <section className="shelf-reader"><div className="shelf-reader-head"><h2>Leitura do resumo</h2><button className="btn secondary" onClick={()=>setOpenSummary(null)}><AppIcon name="chevron-left" size={16}/> Voltar à coleção</button></div>
                              {openSummary && filteredSummaries.some(s=>s.id===openSummary) && (()=>{const summary=filteredSummaries.find(s=>s.id===openSummary)!; return <div className="summary-viewer">
                  <div className="summary-viewer-heading"><div><div className="eyebrow muted">LEITURA PASSIVA</div><h2>{summary.title}</h2><p className="subtle">{summary.images?.length ?? 0} imagens · {summary.deckId ? pathOfDeck(summary.deckId) : 'Sem baralho vinculado'}</p></div><button className="icon-button" onClick={()=>setOpenSummary(null)} title="Fechar visualização">×</button></div>
                  <div className="viewer-folder-row"><label htmlFor="move-summary-folder">Mover resumo para</label><select id="move-summary-folder" value={summary.folderId ?? ''} onChange={e => moveSummary(summary.id, e.target.value)}><option value="">Raiz da biblioteca</option>{folders.map(folder=><option value={folder.id} key={folder.id}>{breadcrumbs(folders,folder.id).map(f=>f.name).join(' / ')}</option>)}</select></div>
                  <div className="viewer-folder-row"><label>Baralho vinculado à releitura</label><select value={summary.deckId} onChange={e=>linkSummaryToDeck(summary,e.target.value)}><option value="">Sem baralho</option>{allDecks.map(deck=><option key={deck.id} value={deck.id}>{pathOfDeck(deck.id)}</option>)}</select></div>
                  {summary.content && <div className="summary-legacy-text"><p>{summary.content}</p></div>}
                  {(summary.images??[]).length ? <div className="summary-pages">{(summary.images??[]).map((img,index)=><div className="summary-page" key={img.id}><div className="summary-page-label"><span>Página {index+1} · {img.filename}</span><div className="summary-page-acts"><button disabled={index===0} title="Mover página para cima" onClick={()=>reorderSummaryImage(summary.id,index,-1)}>↑</button><button disabled={index===(summary.images?.length??0)-1} title="Mover página para baixo" onClick={()=>reorderSummaryImage(summary.id,index,1)}>↓</button><button className="remove" onClick={()=>removeSummaryImage(summary.id,img.id)}>Remover</button></div></div><img src={img.dataUrl} loading="lazy" alt={`Página ${index+1} de ${summary.title}`}/></div>)}</div> : !summary.content && <p className="subtle">Este resumo ainda não possui imagens.</p>}
                  <label className="add-more-images">+ Adicionar mais páginas <input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={uploadingImages} onChange={e=>{void uploadImages(e.target.files,summary.id);e.target.value='';}}/></label>
                  <div className="summary-schedule-controls"><strong>Sincronização com o baralho</strong><label>Releitura antes dos flashcards <select value={summary.leadHours??8} onChange={e=>setSummaryTiming(summary,'leadHours',e.target.value)}><option value="0">No horário do vencimento</option><option value="2">2 horas antes</option><option value="8">8 horas antes</option><option value="12">12 horas antes</option><option value="24">1 dia antes</option><option value="48">2 dias antes</option></select></label><label>Sem cartões agendados <select value={summary.fallbackDays??3} onChange={e=>setSummaryTiming(summary,'fallbackDays',e.target.value)}><option value="1">1 dia</option><option value="3">3 dias</option><option value="7">7 dias</option><option value="14">14 dias</option><option value="30">30 dias</option></select></label><small>O resumo será reagendado quando você marcar a leitura ou revisar cartões do baralho vinculado.</small></div>
                  <div className="viewer-footer"><div><span className="subtle">Próxima leitura: {shortDate(summary.nextReadAt)}</span><p className="small-help">Registrar uma leitura sincroniza o próximo lembrete com as revisões do baralho associado.</p></div><button className="btn primary" onClick={()=>markRead(summary)}>✓ Marcar como lido</button></div>
                  <button className="text-button danger-link" onClick={()=>{if(window.confirm('Excluir este resumo e todas as imagens dele?')){change(d=>({...d,summaries:d.summaries.filter(s=>s.id!==summary.id)}));setOpenSummary(null);notify('Resumo excluído.');}}}>Excluir este resumo</button>
                </div>})()}
            </section>}
          </div>
        </>}

        {page === 'metas' && <>
          <PageTitle eyebrow="METAS FLEXÍVEIS" title="Planejamento e metas" desc="Escolha suas metas diárias, semanais e mensais. As revisões podem ser uma porcentagem dos cartões vencidos ou uma quantidade fixa."/>
          <div className="period-tabs" role="tablist" aria-label="Período das metas">{PERIODS.map(period=><button key={period} role="tab" aria-selected={activePeriod===period} className={activePeriod===period?'active':''} onClick={()=>setActivePeriod(period)}>{PERIOD_LABELS[period]}</button>)}</div>
          <div className="period-caption"><AppIcon name="calendar" size={18}/><span>{periodName(activePeriod)}</span></div>
          <div className="columns two-one"><Panel>
            <div className="panel-heading"><h2>Metas {activePeriod==='daily'?'diárias':activePeriod==='weekly'?'semanais':'mensais'}</h2><span className="pill blue">Personalizáveis</span></div>
            <div className="goal-edit-list">{GOAL_FIELDS.map(item=><div className="goal-edit" key={item.key}>
              <div className="goal-edit-info"><strong><span className={`goal-mini goal-${item.key}`}><AppIcon name={item.icon} size={18}/></span>{item.title}</strong><small>{item.desc}</small></div>
              {item.key==='reviews'?<div className="review-goal-controls">
                <select aria-label="Tipo de meta de revisões" value={data.goals[activePeriod].reviews.mode} onChange={e=>updateReviewGoal(activePeriod,'mode',e.target.value)}><option value="percent">% dos vencidos</option><option value="count">Número fixo</option></select>
                <div className="review-goal-number"><input aria-label="Valor da meta de revisões" type="number" min="0" max={data.goals[activePeriod].reviews.mode==='percent'?100:100000} value={data.goals[activePeriod].reviews.value} onChange={e=>updateReviewGoal(activePeriod,'value',e.target.value)}/><span>{data.goals[activePeriod].reviews.mode==='percent'?'%':'cartões'}</span></div>
              </div>:<input aria-label={`Meta de ${item.title}`} type="number" min="0" max="100000" value={data.goals[activePeriod][item.key]} onChange={e=>updateGoal(activePeriod,item.key as 'newCards'|'questions'|'summaries',e.target.value)}/>}
            </div>)}</div>
            <div className="fsrs-preferences"><h3>Configuração de memória (FSRS)</h3><p>Retenção desejada para os próximos intervalos. Valores maiores exigem mais revisões. Os prazos já agendados não são alterados.</p><label>Retenção alvo <strong>{Math.round((data.studySettings?.retention??0.9)*100)}%</strong><input type="range" min="75" max="97" step="1" value={Math.round((data.studySettings?.retention??0.9)*100)} onChange={e=>setRetention(e.target.value)}/></label></div>
            <div className="due-explanation"><AppIcon name="review" size={20}/><div><strong>Como funciona a meta por porcentagem?</strong><p>O aplicativo registra os cartões já estudados que estão vencidos ou atrasados e preserva essa base quando você os revisa. Cada cartão conta uma vez por dia, mesmo se o FSRS pedir outra resposta no mesmo dia. Novos ainda não estudados ficam fora dessa conta.</p><p>Para semana e mês, a porcentagem considera as bases diárias registradas ao abrir o aplicativo. Dias sem abrir não geram uma base própria; os atrasados entram no próximo dia em que você acessar.</p></div></div>
            <div className="section-separator"/><h3>Registrar questões resolvidas</h3><p className="subtle">Por enquanto, registre cada questão manualmente.</p><div className="question-log"><span><strong>{activitiesInPeriod(data.activities,activePeriod).filter(a=>a.type==='question').length}</strong> questões no período</span><button className="btn primary" onClick={addQuestion}>+ 1 questão</button></div>
          </Panel><Panel>
            <div className="panel-heading"><h2>Progresso {activePeriod==='daily'?'de hoje':activePeriod==='weekly'?'da semana':'do mês'}</h2></div>
            <div className="big-progress">{selectedGoalsProgress}<span>%</span></div><Progress tone="blue" value={selectedGoalsProgress}/>
            <p className="subtle">Média de conclusão das quatro metas do período.</p><div className="section-separator"/>
            {GOAL_FIELDS.map(item=><div className="review-stat goal-period-stat" key={item.key}><span>{item.title}</span><strong>{currentGoalProgress[item.key].display}</strong></div>)}
            {data.goals[activePeriod].reviews.mode==='percent'&&<p className="small-help">Revisões: {currentGoalProgress.reviews.done} dos {currentGoalProgress.reviews.denominator??0} cartões elegíveis concluídos. Objetivo: {data.goals[activePeriod].reviews.value}% ({currentGoalProgress.reviews.target} cartões).</p>}
          </Panel></div>
        </>}

        {page === 'metricas' && detailed && <>
          <PageTitle eyebrow="ANÁLISE REAL DE APRENDIZAGEM" title="Métricas e memória" desc="Desempenho registrado, estimativas FSRS, calendário e previsão de carga futura. Sem dados inventados."/>
          <div className="metrics-row metrics-advanced">
            <div className="metric-tile"><div className="metric-label">Retenção estimada (FSRS)</div><strong>{detailed.meanRetention===null?'—':`${detailed.meanRetention}%`}</strong><small>{detailed.learned} cartões com histórico</small></div>
            <div className="metric-tile"><div className="metric-label">Avaliações positivas (30 dias)</div><strong>{detailed.correctRate===null?'—':`${detailed.correctRate}%`}</strong><small>{detailed.observed} notas autorrelatadas</small></div>
            <div className="metric-tile"><div className="metric-label">Dias ativos (30 dias)</div><strong>{detailed.uniqueDays}</strong><small>Sem punir dias de descanso</small></div>
            <div className="metric-tile"><div className="metric-label">Para revisar agora</div><strong>{reviewedDue}</strong><small>+ {newDue} cartões novos</small></div>
          </div>
          <div className="metric-note-objective">Pontuação objetiva (imagem e múltipla escolha): <strong>{detailed.objectiveAccuracy===null?'Sem dados ainda':`${detailed.objectiveAccuracy}%`}</strong> · {detailed.objectiveCount} tentativas avaliadas. Em cartões de frente e verso e lacunas, a avaliação continua sendo do próprio estudante.</div>
          <div className="analytics-dual"><Panel><div className="panel-heading"><h2>Atividade nos últimos 30 dias</h2><span className="pill blue">Novos + revisados</span></div><div className="analytics-bars">{detailed.byDay.map(day=><div className="analytics-bar" title={`${day.key}: ${day.newCards} novos, ${day.reviews} revisões`} key={day.key}><div style={{height:`${Math.max(4,day.count/Math.max(1,...detailed.byDay.map(x=>x.count))*100)}%`}}/><small>{day.date.getDate()}</small></div>)}</div><p className="small-help">Passe o mouse nas barras para ver a atividade de cada dia.</p></Panel>
          <Panel><div className="panel-heading"><h2>Próximos 7 dias</h2></div><p className="subtle">Previsão a partir das datas atualmente agendadas; pode mudar conforme você revisa.</p><div className="forecast-list">{detailed.upcoming.map((day,i)=><div key={i}><span>{day.label}</span><div className="forecast-track"><i style={{width:`${day.count/Math.max(1,...detailed.upcoming.map(x=>x.count))*100}%`}}/></div><b>{day.count}</b></div>)}</div></Panel></div>
          <div className="analytics-dual"><Panel><div className="panel-heading"><h2>Desempenho por baralho</h2></div><div className="analytics-table"><div className="analytics-table-head"><span>Baralho</span><span>Cartões</span><span>Retenção</span><span>Vencidos</span></div>{detailed.byDeck.map(item=><div className="analytics-table-row" key={item.id}><strong>{item.name}</strong><span>{item.count}</span><span>{item.retention===null?'—':`${item.retention}%`}</span><span>{item.due}</span></div>)}</div></Panel><Panel><div className="panel-heading"><h2>Tipos de flashcard</h2></div>{detailed.formats.map(t=><div className="analytics-format-row" key={t.format}><span>{formatLabels[t.format]}</span><strong>{t.count}</strong></div>)}<div className="section-separator"/><p className="subtle">A retenção FSRS é uma previsão probabilística, não uma medição de precisão garantida. O percentual de acertos usa respostas reais.</p></Panel></div>
        </>}

        {page === 'duelo' && <div className="duel-study-entry"><span>🧠 <b>Quer testar a Oficina com os nossos flashcards?</b> Temos {practicePackCardCount} perguntas reais de SIP, RTP, QoS e Segurança.</span><button className="btn secondary" type="button" onClick={importOurFlashcards}>Abrir coleção de estudos</button></div>}
        {page === 'duelo' && <MemoryDuel cards={data.cards} decks={data.decks} quickDeck={quickDeck} freePractice={!!quickDeck&&arenaPractice} journey={data.arenaJourney??freshJourney()}
          update={fn=>change(d=>({...d,arenaJourney:fn(d.arenaJourney??freshJourney())}))}
          onWin={match=>change(d=>({...d,arenaJourney:winMatch(d.arenaJourney??freshJourney(),match)}))}
          onExitSession={()=>{setQuickDeck('');setArenaBattleIds([]);}}
          onAnswer={(candidate,rating,seconds,matchId)=>{
          const success=rating!==Rating.Again;
          const timestamp=new Date();
          change(d=>{
            const current=d.cards.find(card=>card.id===candidate.id);
            const before=d.arenaJourney??freshJourney();
            if(!current||before.match?.id!==matchId||before.match.answered.includes(current.id))return d;
            const arenaJourney=scoreAnswer(before,matchId,current.id,success,timestamp.toDateString());
            if(!before.match.reviewIds.includes(current.id))return {...d,arenaJourney};

            const wasNew=current.srs.state===0;
            const updated=reviewCard(current,rating,d.studySettings);
            const updatedCards=d.cards.map(card=>card.id===current.id?updated:card);
            const reward=success?(wasNew?7:3):0;
            return {...d,arenaJourney,cards:updatedCards,
              summaries:syncLinkedSummaries(d.summaries,updatedCards,current.deckId,timestamp,d.decks),
              leaves:d.leaves+reward,
              activities:[...d.activities,{id:id(),timestamp:timestamp.toISOString(),type:wasNew?'new':'review',rating,cardId:current.id}],
              reviewRecords:[...(d.reviewRecords??[]),{
                id:id(),cardId:current.id,timestamp:timestamp.toISOString(),rating,
                format:cardFormat(current),wasNew,seconds,
                objectiveCorrect:current.format==='choice'||current.format==='image'||current.format==='cloze'?success:undefined,
                dueBefore:current.srs.due,dueAfter:updated.srs.due,
                stabilityBefore:current.srs.stability,stabilityAfter:updated.srs.stability,difficultyAfter:updated.srs.difficulty,
              }],
            };
          });
        }}/>}

        {page === 'floresta' && <ForestDefense tiles={data.tiles} leaves={data.leaves} progress={data.forestProgress??{wave:1,heartHp:20,enemiesDefeated:0,wavesWon:0}} onPlant={placeDefense} onDestroyed={destroyDefense} onOutcome={settleBattle} onRepair={repairHeart} onUnlock={unlockForestRegion}/>}

      </div>
    </main>
    {notice && <div className="toast" role="status">✦ {notice}</div>}
  </div>;
}

function PageTitle({ eyebrow, title, desc }: { eyebrow:string; title:string; desc:string }) {
  return <div className="page-title"><div className="eyebrow muted">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>;
}
