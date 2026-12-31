export type SullyLineEffect = "snow" | "rain" | "heart" | "leaf" | "butterfly" | "star" | "bubble" | "glow" | "paw";
export interface LineEffectConfig { enabled:boolean; effects:SullyLineEffect[]; keyColor:string; density:number; speed:number; }
export const DEFAULT_LINE_EFFECT_CONFIG:LineEffectConfig={enabled:false,effects:[],keyColor:"#9bbce2",density:2,speed:2};
export const LINE_EFFECT_OPTIONS:readonly {id:SullyLineEffect;label:string;glyph:string}[]=[
{id:"snow",label:"Snow",glyph:"❄"},{id:"rain",label:"Rain",glyph:"☂"},{id:"heart",label:"Love",glyph:"♡"},{id:"leaf",label:"Leaves",glyph:"❧"},{id:"butterfly",label:"Butterfly",glyph:"🦋"},{id:"star",label:"Stardust",glyph:"✧"},{id:"glow",label:"Fireflies",glyph:"☼"},{id:"bubble",label:"Bubbles",glyph:"◌"},{id:"paw",label:"Cat paw prints",glyph:"🐾"}];
export const LINE_EFFECT_COLORS=[{name:"Clear Blue",value:"#9bbce2"},{name:"Cherry Pink",value:"#d99bad"},{name:"Wisteria",value:"#b8a5d5"},{name:"Tide Green",value:"#91c7b8"},{name:"Honey Amber",value:"#d6b477"},{name:"Paper Rose",value:"#c98787"}] as const;
export function normalizeLineEffectConfig(value?:Partial<LineEffectConfig>|null):LineEffectConfig{
const allowed=new Set(LINE_EFFECT_OPTIONS.map(x=>x.id));
return {enabled:value?.enabled===true,effects:Array.isArray(value?.effects)?[...new Set(value.effects.filter((x):x is SullyLineEffect=>allowed.has(x as SullyLineEffect)))]:[],keyColor:typeof value?.keyColor==="string"&&/^#[0-9a-f]{6}$/i.test(value.keyColor)?value.keyColor:DEFAULT_LINE_EFFECT_CONFIG.keyColor,density:Math.max(1,Math.min(20,Math.round(Number(value?.density)||2))),speed:Math.max(1,Math.min(5,Math.round(Number(value?.speed)||2)))};
}
