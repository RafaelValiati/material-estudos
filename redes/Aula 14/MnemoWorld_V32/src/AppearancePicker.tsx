import type {CSSProperties} from 'react';
import AppIcon, {type IconName} from './AppIcon';
export const COLOR_CHOICES=[
  {name:'Azul',hex:'#83bff7'}, {name:'Violeta',hex:'#b69cf4'}, {name:'Turquesa',hex:'#75d8cc'},
  {name:'Âmbar',hex:'#ecc277'}, {name:'Coral',hex:'#ee9ba5'}, {name:'Verde',hex:'#91d39b'},
  {name:'Lavanda',hex:'#d6aef4'}, {name:'Azul profundo',hex:'#789eec'},
];
export const ICON_CHOICES:{name:IconName;label:string}[]=[
  {name:'folder',label:'Pasta'}, {name:'cards',label:'Cartões'}, {name:'book',label:'Livro'},
  {name:'target',label:'Meta'}, {name:'forest',label:'Árvore'}, {name:'sparkles',label:'Estrelas'},
  {name:'layers',label:'Camadas'}, {name:'summary',label:'Documento'}, {name:'review',label:'Revisões'},
  {name:'calendar',label:'Calendário'}, {name:'leaf',label:'Folha'}, {name:'chart',label:'Gráfico'},
];
export function safeIcon(name?:string):IconName {
  return ICON_CHOICES.find(x=>x.name===name)?.name??'folder';
}
export function safeColor(color?:string):string {
  return COLOR_CHOICES.some(x=>x.hex===color)?color??COLOR_CHOICES[0].hex:COLOR_CHOICES[0].hex;
}
export function AppearancePicker({color,icon,onColor,onIcon}:{color:string;icon:string;onColor:(color:string)=>void;onIcon:(icon:IconName)=>void}) {
  return <div className="appearance-picker">
    <div className="appearance-label">Cor da coleção</div>
    <div className="color-choices">{COLOR_CHOICES.map(c=><button key={c.hex} type="button" className={`color-swatch ${color===c.hex?'chosen':''}`} style={{'--choice-color':c.hex} as CSSProperties} title={c.name} aria-label={`Cor ${c.name}`} aria-pressed={color===c.hex} onClick={()=>onColor(c.hex)}><span style={{backgroundColor:c.hex}}/>{color===c.hex&&<AppIcon name="check" size={15}/>}</button>)}</div>
    <div className="appearance-label">Ícone</div>
    <div className="icon-choices">{ICON_CHOICES.map(c=><button key={c.name} type="button" className={`icon-choice ${icon===c.name?'chosen':''}`} style={{'--choice-color':color} as CSSProperties} title={c.label} aria-label={`Ícone ${c.label}`} aria-pressed={icon===c.name} onClick={()=>onIcon(c.name)}><AppIcon name={c.name} size={22}/></button>)}</div>
  </div>;
}
