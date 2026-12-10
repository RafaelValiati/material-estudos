import {validJourney} from './arenaJourney';
import type { Database } from './types';
import { DEFAULT_STUDY_SETTINGS } from './srs';
import { createStarterData, MAP_SIZE } from './sample';
import { importReviewedStudyCards, PRACTICE_PACK_VERSION } from './reviewedStudyCards';
import { normalizeGoals } from './goals';
import { INITIAL_REGIONS, regionKey, regionAt } from './forestRegions';
import type { Tile } from './types';

const DB_NAME = 'mnemoworld-v1';
const DB_STORE = 'app';
const DATA_KEY = 'data';
const FALLBACK_KEY = 'mnemoworld_backup_v1';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB indisponível')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function fetchIdb(): Promise<Database | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).get(DATA_KEY);
    req.onsuccess = () => resolve(req.result as Database | undefined);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function saveIdb(data: Database): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(data, DATA_KEY);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/** Aceita dados da V0.1 e fornece as novas coleções sem apagar progresso. */
export function migrate(data: Database): Database {
  // V0.1–V0.6: 12 × 12; V0.7: 25 × 25; V0.8: 49 × 49.
  // Recentrar o mapa preserva as plantas e o progresso existente.
  let tiles = data.tiles;
  const oldSide = Array.isArray(tiles) ? Math.sqrt(tiles.length) : 0;
  if ((oldSide === 12 || oldSide === 25) && oldSide !== MAP_SIZE) {
    const offset = Math.floor((MAP_SIZE-oldSide)/2);
    const migrated: Tile[] = Array.from({length: MAP_SIZE*MAP_SIZE}, () => ({kind:'empty',stage:0}));
    for(let y=0;y<oldSide;y++)for(let x=0;x<oldSide;x++){
      const oldTile=tiles[y*oldSide+x];
      if(oldTile) migrated[(y+offset)*MAP_SIZE+x+offset]=oldTile;
    }
    tiles=migrated;
  }
  if (!Array.isArray(tiles) || tiles.length !== MAP_SIZE*MAP_SIZE) tiles=createStarterData().tiles;
  const regions=new Set(data.forestProgress?.unlockedRegions?.length ? data.forestProgress.unlockedRegions : INITIAL_REGIONS);
  // Inclui regiões com plantas de saves antigos, para nunca esconder um plantio salvo.
  for(let i=0;i<tiles.length;i++)if(tiles[i].kind!=='empty'){
    const {rx,ry}=regionAt(i%MAP_SIZE,Math.floor(i/MAP_SIZE));
    regions.add(regionKey(rx,ry));
  }
  const result:Database = {
    ...data,
    tiles,
    forestProgress: {...(data.forestProgress ?? {wave:1,heartHp:20,enemiesDefeated:0,wavesWon:0}),unlockedRegions:[...regions]},
    goals: normalizeGoals(data.goals),
    studySettings: {
      retention: typeof data.studySettings?.retention === 'number' ? Math.max(.7, Math.min(.97, data.studySettings.retention)) : DEFAULT_STUDY_SETTINGS.retention,
      maxInterval: typeof data.studySettings?.maxInterval === 'number' ? Math.max(1, Math.min(36500,data.studySettings.maxInterval)) : DEFAULT_STUDY_SETTINGS.maxInterval,
    },
    reviewRecords: Array.isArray(data.reviewRecords) ? data.reviewRecords : [],
    cards: data.cards.map(card=>({...card,format:card.format??'basic'})),
    dueSnapshots: Array.isArray(data.dueSnapshots) ? data.dueSnapshots : [],
    summaryFolders: (data.summaryFolders ?? []).map(folder=>({...folder,color:folder.color??'#7bb8f5',icon:folder.icon??'folder'})),
    decks: data.decks.map(deck => ({ ...deck, color:deck.color??'#7bb8f5',icon:deck.icon??'folder',kind:deck.kind??'deck',parentId: deck.parentId ?? null })),
    summaries: data.summaries.map(summary => ({ ...summary, folderId: summary.folderId ?? null, images: summary.images ?? [], leadHours: summary.leadHours??8, fallbackDays:summary.fallbackDays??3 })),
  };
  return (data.studyPackVersion??0)<PRACTICE_PACK_VERSION ? importReviewedStudyCards(result) : result;
}

export async function load(): Promise<Database> {
  let fallback: Database | undefined;
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved?.pendingSync === true && isValidBackup(saved.data)) return migrate(saved.data);
      if (isValidBackup(saved)) fallback = saved;
    }
  } catch { /* IndexedDB pode continuar disponível. */ }
  try {
    const previous = await fetchIdb();
    if (previous?.version === 1) return migrate(previous);
  } catch { /* fallback para armazenamento local */ }
  return migrate(fallback ?? createStarterData());
}

// Eventos rápidos de revisão precisam ser gravados na mesma ordem em que ocorreram.
let pendingSave: Promise<void> = Promise.resolve();
export function save(data: Database): Promise<void> {
  const write = async () => {
    try { await saveIdb(data); }
    catch {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify({pendingSync:true, data}));
      return;
    }
    try { localStorage.removeItem(FALLBACK_KEY); } catch { /* IndexedDB já confirmou. */ }
  };
  pendingSave = pendingSave.then(write, write);
  return pendingSave;
}

export function isValidBackup(data: unknown): data is Database {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Partial<Database>;
  return obj.version === 1 && Array.isArray(obj.decks) && Array.isArray(obj.cards) && Array.isArray(obj.summaries)
    && obj.cards.every(card => card && typeof card.id==='string' && typeof card.front==='string'
      && typeof card.back==='string' && card.srs && Number.isFinite(Date.parse(card.srs.due)))
    && obj.decks.every(deck => deck && typeof deck.id==='string' && typeof deck.name==='string')
    && (obj.arenaJourney===undefined || validJourney(obj.arenaJourney))
    && Array.isArray(obj.activities) && Array.isArray(obj.tiles) && obj.goals !== undefined;
}
