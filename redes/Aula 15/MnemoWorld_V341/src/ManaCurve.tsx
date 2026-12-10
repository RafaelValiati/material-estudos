import {manaCounts} from './arenaBalance';
export default function ManaCurve({cards}:{cards:{cost:number}[]}){
 const counts=manaCounts(cards),peak=Math.max(1,...counts);
 return <figure className="mana-curve"><figcaption>Curva de mana</figcaption>
 {counts.map((n,i)=><div key={i} aria-label={`Custo ${i+1}: ${n} cartas`}><strong>{n}</strong><i style={{height:3+24*n/peak}}/><small>{i+1}</small></div>)}</figure>;
}
