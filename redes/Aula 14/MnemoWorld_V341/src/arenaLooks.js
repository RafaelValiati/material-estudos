import baseLooks from './arenaLooks.json';
const packKey = 'mnemoworld.arena.cosmetics.v1';
let additions = [];
const groups = Object.keys(baseLooks);
const emoji = /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D)+$/u;
function checkedPack(input) {
 if (!input || typeof input !== 'object' || !groups.some(k => input[k]?.length)) throw Error('Coleção vazia.');
 const clean = {};
 for (const k of groups) {
  const rows = input[k] ?? [];
  if (!Array.isArray(rows) || rows.length > 500 || rows.some(row => !Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' || row[0].length > 16 || !emoji.test(row[0]) || typeof row[1] !== 'string' || !/^[\p{L}][\p{L} ’-]{0,39}$/u.test(row[1]))) throw Error('Use pares de emoji e nome, como no arquivo de exemplo.');
  clean[k] = rows;
 }
 return clean;
}
try { additions = JSON.parse(localStorage.getItem(packKey) || '[]').map(checkedPack); } catch {}
function merged(packs) {
 const result = {};
 for (const k of groups) {
  const rows = [...baseLooks[k]];
  for (const pack of packs) for (const row of pack[k]) {
   if (!rows.some(old => old[0] === row[0] || old[1] === row[1])) rows.push(row);
  }
  result[k] = rows;
 }
 return result;
}
let looks = merged(additions);
export function addLookPack(input) {
 const packs = [...additions, checkedPack(input)];
 const next = merged(packs);
 if (groups.every(k => next[k].length === looks[k].length)) return 'Esta coleção já está disponível.';
 localStorage.setItem(packKey, JSON.stringify(packs));
 additions = packs;
 looks = next;
 return 'Coleção disponível nas próximas ofertas.';
}
export function varyLook(card, rng) {
 const sample = rows => rows[Math.floor(rng() * rows.length)];
 const [main, noun] = sample(card.kind === 'spell' ? looks.spells : looks.creatures);
 const species = baseLooks.creatures.findIndex(row => row[0] === main);
 if (card.kind === 'minion' && species >= 0) {
  const variant = Math.floor(rng() * 250);
  const stems = ['Aru','Bel','Cora','Dra','Eli','Fae','Gri','Halu','Iri','Jas','Koa','Lumi','Miri','Nebu','Ori','Piru','Quila','Ravi','Sora','Taru','Umi','Veli','Wara','Xuri','Zali'];
  const endings = ['luz','mar','lim','ris','vento','sol','mir','nox','flor','til'];
  const alias = stems[Math.floor(variant / 10)] + endings[variant % 10];
  return {...card, name: noun + ' ' + alias, art: main + '|bicho:' + (species * 250 + variant)};
 }
 const [badge, title] = sample(looks.titles);
 const [realm, theme] = sample(looks.themes);
 return {...card, name: [noun,title,theme].join(' '), art: [main,badge,realm].join('|')};
}
export function petSprite(art, directory) {
 const match = /\|bicho:(\d{1,5})$/.exec(art);
 if (!match) return;
 const id = Number(match[1]);
 if (id >= 15000) return;
 const cell = id % 250;
 return {backgroundImage:'url('+directory+'/'+Math.floor(id/250)+'.webp)',backgroundPosition:(cell%10)*100/9+'% '+Math.floor(cell/10)*100/24+'%'};
}
