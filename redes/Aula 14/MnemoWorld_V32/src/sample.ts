import type { Database, Tile } from './types';
import { freshSrs } from './srs';
import { importReviewedStudyCards } from './reviewedStudyCards';
import { INITIAL_GOALS } from './goals';
import { MAP_SIZE, INITIAL_REGIONS } from './forestRegions';
export { MAP_SIZE } from './forestRegions';

export const id = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const now = () => new Date().toISOString();


function startForest(): Tile[] {
  const tiles: Tile[] = Array.from({ length: MAP_SIZE * MAP_SIZE }, () => ({ kind: 'empty', stage: 0 }));
  const seeded: [number, number, Tile['kind']][] = [
    [21,22,'tree'], [26,22,'tree'], [22,27,'tree'], [27,26,'tree'],
    [20,25,'shrub'], [29,24,'shrub'], [24,20,'flower'], [23,28,'flower'],
    [19,20,'tree'], [29,29,'tree'], [21,30,'flower'], [28,20,'flower'],
    [18,24,'tree'], [30,22,'tree'], [30,27,'shrub'], [19,28,'shrub'],
    [23,23,'mushroom'], [26,25,'mushroom'],
  ];
  seeded.forEach(([x,y,kind]) => { tiles[y*MAP_SIZE+x] = {kind,stage:2}; });
  return tiles;
}

export function createStarterData(): Database {
  const deckId = id();
  const childDeckId = id();
  const folderId = id();
  return importReviewedStudyCards({
    version: 1,
    decks: [
      { id: deckId, name: 'Tecnologia da Informação', subject: 'Estudos • Exemplo', createdAt: now(), color: '#7bb8f5', icon: 'folder', kind: 'collection' },
      { id: childDeckId, parentId: deckId, name: 'Segurança da Informação', subject: 'TI • Exemplo', createdAt: now(), color: '#b49bf2', icon: 'cards', kind: 'deck' },
    ],
    cards: [
      { id: id(), deckId: childDeckId, front: 'Qual é a principal função do TLS?', back: 'Proteger a comunicação, oferecendo confidencialidade, integridade e autenticação.', createdAt: now(), srs: freshSrs() },
      { id: id(), deckId: childDeckId, front: 'Qual é a diferença entre AH e ESP no IPsec?', back: 'AH autentica e protege a integridade; ESP também pode cifrar os dados.', createdAt: now(), srs: freshSrs() },
      { id: id(), deckId: childDeckId, front: 'Qual protocolo transporta mídia em VoIP?', back: 'RTP, normalmente sobre UDP.', createdAt: now(), srs: freshSrs() },
      { id: id(), deckId: childDeckId, format:'cloze', front: 'O protocolo {{RTP}} normalmente usa {{UDP}} para transportar mídia.', back: 'RTCP monitora qualidade, mas não transporta a mídia.', createdAt: now(), srs: freshSrs() },
      { id: id(), deckId: childDeckId, format:'choice', front: 'Qual protocolo fornece sinalização para chamadas VoIP?',back:'SIP estabelece, modifica e encerra sessões.', choices:['RTP','SIP','RTCP','SRTP'],correctIndex:1,createdAt:now(),srs:freshSrs()},
    ],
    summaryFolders: [
      { id: folderId, name: 'Segurança da Informação', createdAt: now(), color: '#7fcec5', icon: 'book' },
    ],
    summaries: [{ id: id(), folderId, deckId: childDeckId, title: 'Revisão inicial • Segurança (exemplo em texto)', content: 'TLS protege a comunicação. No IPsec, AH oferece autenticação e integridade; ESP pode oferecer cifragem. RTP transporta mídia em tempo real.', images: [], createdAt: now(), nextReadAt: now() }],
    activities: [],
    goals: INITIAL_GOALS,
    dueSnapshots: [],
    leaves: 230,
    forestProgress: { wave: 1, heartHp: 20, enemiesDefeated: 0, wavesWon: 0, unlockedRegions: [...INITIAL_REGIONS] },
    tiles: startForest(),
  });
}
