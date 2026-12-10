import './LookArt.css';
import {petSprite} from './arenaLooks.js';
export default function LookArt({art}:{art:string}){
 const style=petSprite(art,import.meta.env.BASE_URL+'bichinhos');
 if(style)return <span aria-hidden="true" className="pet-sprite" style={style}/>;
 const [main,badge,theme]=art.split('|');
 return <span className="arena-glyph">{main}{badge&&<i>{badge}</i>}{theme&&<i>{theme}</i>}</span>;
}
