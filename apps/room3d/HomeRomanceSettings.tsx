import React,{useState} from 'react';
import type {HomeEditor} from './editor.js';
import {hasRomanticPair} from './homeRomance';
import { useLanguage } from '../../context/LanguageContext';

export function HomeRomanceSettings({editor,members}:{editor:HomeEditor;members:Array<{id:string;label:string}>}){
  const { t } = useLanguage();
 const [,refresh]=useState(0),[error,setError]=useState('');
 const pairs=members.flatMap((a,i)=>members.slice(i+1).map(b=>({a,b})));
 return <fieldset><legend>{t('auto_bc1c11fe')}</legend><p>{t('auto_2632fdee')}</p>
 {pairs.map(({a,b})=><label key={JSON.stringify([a.id,b.id])}><input type="checkbox" checked={hasRomanticPair(editor.getState(),a.id,b.id)} onChange={e=>{try{editor.setRomanticRelation(a.id,b.id,e.target.checked);setError('');refresh(n=>n+1);}catch(error){setError(error instanceof Error?error.message:t('auto_62a4eb0f'));}}}/>{a.label} ↔ {b.label}</label>)}
 {!pairs.length&&<p>{t('auto_2896e95a')}</p>}{error&&<p role="alert">{error}</p>}</fieldset>;
}
