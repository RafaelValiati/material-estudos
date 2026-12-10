export type Page = 'hoje' | 'flashcards' | 'revisar' | 'resumos' | 'metas' | 'metricas' | 'floresta' | 'duelo';

export type GoalPeriod = 'daily' | 'weekly' | 'monthly';
export type ReviewGoal = { mode: 'percent' | 'count'; value: number };
export type GoalSet = { newCards: number; reviews: ReviewGoal; questions: number; summaries: number };
export type GoalPlans = Record<GoalPeriod, GoalSet>;
export type DueSnapshot = { day: string; cardIds: string[] };
export type ActivityType = 'new' | 'review' | 'question' | 'summary';
export type Activity = {
  id: string;
  type: ActivityType;
  timestamp: string;
  cardId?: string;
  rating?: number;
  summaryId?: string;
};
/** Uma árvore de baralhos: parentId ausente representa a raiz. */
export type Deck = {
  id: string;
  name: string;
  subject: string;
  /** Pastas organizam, decks armazenam cartões. Legados sem kind são decks. */
  kind?: 'collection' | 'deck';
  createdAt: string;
  color: string;
  icon?: string;
  parentId?: string | null;
};
/** Pastas para resumos, independentes da árvore de baralhos. */
export type SummaryFolder = {
  id: string;
  name: string;
  createdAt: string;
  color?: string;
  icon?: string;
  parentId?: string | null;
};
export type SummaryImage = {
  id: string;
  filename: string;
  dataUrl: string;
  size: number;
};

/** Campos persistidos no formato ts-fsrs v5, com datas serializadas em ISO. */
export type StoredSrs = {
  due: string;
  last_review?: string | null;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number;
  learning_steps?: number;
};
export type CardFormat = 'basic' | 'cloze' | 'image' | 'choice';
export type Hotspot = { x: number; y: number; radius: number; label: string };
export type ReviewRecord = {
  id: string; cardId: string; timestamp: string; rating: number; format: CardFormat;
  wasNew: boolean; seconds: number; objectiveCorrect?: boolean; dueBefore: string; dueAfter: string;
  stabilityBefore: number; stabilityAfter: number; difficultyAfter: number;
};
export type StudySettings = { retention: number; maxInterval: number };
export type Flashcard = {
  id: string;
  deckId: string;
  front: string;
  back: string;
  /** Campos opcionais preservam todos os cartões antigos da biblioteca. */
  format?: CardFormat;
  image?: SummaryImage;
  hotspots?: Hotspot[];
  choices?: string[];
  correctIndex?: number;
  createdAt: string;
  srs: StoredSrs;
};
export type Summary = {
  id: string;
  deckId: string;
  title: string;
  /** Mantido para a migração dos resumos antigos em texto. */
  content: string;
  folderId?: string | null;
  images?: SummaryImage[];
  createdAt: string;
  lastReadAt?: string;
  nextReadAt: string;
  /** Horas antes do próximo vencimento FSRS; padrão 8h. */
  leadHours?: number;
  /** Releitura de segurança quando não há revisões agendadas. */
  fallbackDays?: number;
};
export type PlantKind = 'tree' | 'shrub' | 'flower' | 'mushroom';
export type Tile = { kind: 'empty' | PlantKind; stage: number; hp?: number; plantedAt?: number };
export type ForestProgress = { wave: number; heartHp: number; enemiesDefeated: number; wavesWon: number; unlockedRegions?: string[] };

export type Database = {
  arenaJourney?:import('./arenaJourney').Journey;
  version: 1;
  /** Versão do pacote de flashcards de demonstração já importado. */
  studyPackVersion?: number;
  decks: Deck[];
  cards: Flashcard[];
  summaries: Summary[];
  summaryFolders?: SummaryFolder[];
  activities: Activity[];
  reviewRecords?: ReviewRecord[];
  studySettings?: StudySettings;
  goals: GoalPlans;
  dueSnapshots?: DueSnapshot[];
  leaves: number;
  tiles: Tile[];
  forestProgress?: ForestProgress;
};
