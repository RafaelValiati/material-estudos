export function addLookPack(input:unknown):string;
export function varyLook<T extends {kind:string}>(card:T,rng:()=>number):T & {name:string;art:string};
export function petSprite(art:string,directory:string):{backgroundImage:string;backgroundPosition:string}|undefined;
