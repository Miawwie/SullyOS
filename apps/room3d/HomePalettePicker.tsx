import React from 'react';
import {ROOM_PALETTES} from './roomPalettes.js';
import { useLanguage } from '../../context/LanguageContext';
const labels:Record<string,string>={sage:'鼠尾草绿！',lilac:'淡紫色！',blush:'奶油粉！',aqua:'水蓝色！',cyber:'黑白紫！'};
export function HomePalettePicker({onChoose,busy=false}:{onChoose:(id:string)=>void;busy?:boolean}){
  const { t } = useLanguage();
 return <section className="home-palette-picker"><h1>{t('auto_4c984dd9')}</h1><div className="home-palette-options">{Object.entries(ROOM_PALETTES).map(([id,p])=><button key={id} disabled={busy} onClick={()=>onChoose(id)} aria-label={labels[id]}><span className="home-palette-house" style={{background:p.wall,borderColor:p.trim}}><i style={{background:p.accent}}/><i style={{background:p.soft}}/><i style={{background:p.floor}}/></span><strong>{labels[id]}</strong></button>)}</div><p>{t('auto_702d858b')}</p>{busy&&<p role="status">{t('auto_69175e4f')}</p>}</section>;
}
