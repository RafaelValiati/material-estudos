export function showBattleAim(source:Element|null,targets:{id:string;hp:number;maxHp:number;attack?:number}[],mode:'attack'|'damage'|'heal',power:number,caption:string):()=>void;
import type {DuelState} from './duelEngine';
export function aimFromBoard(game:DuelState,source:Element|null,mode:'attack'|'damage'|'heal',power:number,heroAllowed?:boolean):()=>void;
