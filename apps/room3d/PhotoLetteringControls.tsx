import React from 'react';
import {photoFonts,type PhotoLettering} from './photoLettering';
import { useLanguage } from '../../context/LanguageContext';

export default function PhotoLetteringControls({value,onChange,onReset}:{value:PhotoLettering;onChange:(value:PhotoLettering)=>void;onReset:()=>void}){
  const { t } = useLanguage();
 return <details className="photo-lettering">
  <summary>{t('auto_4ee6739f')}</summary>
  <label>{t('auto_519504bb')}<input aria-label={t('auto_3637598b')} value={value.title} maxLength={40} placeholder={t('auto_24bf4e41')} onChange={e=>onChange({...value,title:e.target.value})}/></label>
  <label>{t('auto_9de47ff2')}<input aria-label={t('auto_4ae9060b')} value={value.footer} maxLength={64} placeholder={t('auto_24bf4e41')} onChange={e=>onChange({...value,footer:e.target.value})}/></label>
  <label>{t('auto_b50d4d83')}<select aria-label={t('auto_6a19e7ed')} value={value.font} onChange={e=>onChange({...value,font:e.target.value as PhotoLettering['font']})}>{Object.entries(photoFonts).map(([id,font])=><option key={id} value={id}>{font.label}</option>)}</select></label>
  <p>{t('auto_7ea03405')}</p>
  <button onClick={onReset}>{t('auto_d745ba22')}</button>
 </details>;
}
