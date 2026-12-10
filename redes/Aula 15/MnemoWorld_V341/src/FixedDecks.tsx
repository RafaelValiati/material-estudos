import {useState} from 'react';
import type {Deck,Flashcard} from './types';
import type {ArenaOption} from './arenaDraft';
import {formation,guardian,skinChoices,type Journey} from './arenaJourney';
import {isDue} from './srs';
import LookArt from './LookArt';
import ManaCurve from './ManaCurve';

type Props={decks:Deck[];cards:Flashcard[];picks:Record<string,ArenaOption>;journey:Journey;update:(fn:(j:Journey)=>Journey)=>void;
 play:(deck:string,ids:string[])=>void;forge:(id:string)=>void};
export default function FixedDecks({decks,cards,picks,journey:j,update,play,forge}:Props){
 const [folder,setFolder]=useState(''),[editing,setEditing]=useState(''),[chosen,setChosen]=useState<string[]>([]);
 const level=guardian(j.xp);
 const groups=decks.filter(d=>d.kind==='collection');
 function inside(d:Deck){let cur=d;const seen=new Set<string>();while(cur.parentId&&!seen.has(cur.id)){if(cur.parentId===folder)return true;seen.add(cur.id);const parent=decks.find(p=>p.id===cur.parentId);if(!parent)break;cur=parent;}return !folder;}
 return <section className="fixed-decks"><header><h2>Meus decks</h2><strong>Guardião · nível {level.level}</strong><progress value={level.current} max={level.goal}/><small>{level.current} / {level.goal} XP</small></header>
 {(Math.floor(level.level/5)>0)&&<details><summary>Versos do Guardião</summary>{skinChoices(level.level).map(skin=>{const owns=j.skins.includes(skin);return <button key={skin} disabled={skin===j.skin||(!owns&&j.skins.length>=Math.floor(level.level/5))} onClick={()=>update(v=>({...v,skin,skins:v.skins.includes(skin)?v.skins:[...v.skins,skin]}))}>{owns?skin:'Desbloquear '+skin}</button>})}</details>}
 {groups.length>0&&<label>Coleção <select value={folder} onChange={e=>setFolder(e.target.value)}><option value="">Todas</option>{groups.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
 <div className="fixed-grid">{decks.filter(d=>d.kind!=='collection'&&inside(d)).map(d=>{
 const pool=cards.filter(c=>c.deckId===d.id&&picks[c.id]),ids=formation(pool.map(c=>c.id),j.formations[d.id]);
 const cover=pool.find(c=>c.id===j.favorites[d.id])??pool.find(c=>ids.includes(c.id));
 return <article key={d.id}><div className="fixed-cover">{cover?<LookArt art={picks[cover.id].art}/>: '🃏'}</div><h3>{d.name}</h3><p>{ids.length} cartas · {pool.filter(c=>ids.includes(c.id)&&isDue(c)).length} para revisar</p><ManaCurve cards={ids.map(id=>picks[id])}/>
 <div className="fixed-actions"><button className="md-primary" disabled={!ids.length} onClick={()=>play(d.id,ids)}>Jogar</button><button className="md-ghost" onClick={()=>{setEditing(editing===d.id?'':d.id);setChosen(ids)}}>Editar formação</button><button className="md-ghost" onClick={()=>forge(d.id)}>Oficina</button></div>
 {editing===d.id&&<section className="fixed-edit"><strong>Formação · {chosen.length}/30</strong>{pool.map(c=><div key={c.id}><label><input type="checkbox" checked={chosen.includes(c.id)} disabled={!chosen.includes(c.id)&&chosen.length>=30} onChange={e=>setChosen(e.target.checked?[...chosen,c.id]:chosen.filter(i=>i!==c.id))}/>{j.pets[c.id]?.nickname||picks[c.id].name} <small>{c.front}</small></label><button title="Usar na capa" aria-label={'Usar '+picks[c.id].name+' na capa'} onClick={()=>update(v=>({...v,favorites:{...v.favorites,[d.id]:c.id}}))}>{j.favorites[d.id]===c.id?'★':'☆'}</button>{j.pets[c.id]?.days>=3&&<button onClick={()=>{const name=window.prompt('Apelido do bichinho',j.pets[c.id].nickname||'');if(name!==null)update(v=>({...v,pets:{...v.pets,[c.id]:{...v.pets[c.id],nickname:name.trim().slice(0,32)}}}));}}>Apelido</button>}</div>)}
 <button className="md-primary" disabled={!chosen.length} onClick={()=>{update(v=>({...v,formations:{...v.formations,[d.id]:formation(pool.map(c=>c.id),chosen)}}));setEditing('')}}>Salvar formação</button></section>}</article>;
 })}</div></section>;
}
