import React, {useState} from 'react';
import {HOME_DEFINITIONS, type HomeDefinition, type HomeDefinitionKind} from './homeDefinition';
import './homeDefinition.css';
import {House,Intersect,Robot} from '@phosphor-icons/react';
import HomeScheduleTip from './HomeScheduleTip';
import BackButton from '../../components/os/BackButton';
import { useLanguage } from '../../context/LanguageContext';

export default function HomeDefinitionForm({value, onSave, onBack, recommendSchedule=false, style}: {value?: HomeDefinition; onSave: (value: HomeDefinition) => void; onBack: () => void; recommendSchedule?: boolean; style?: React.CSSProperties}) {
  const { t } = useLanguage();
  const [kind, setKind] = useState<HomeDefinitionKind | undefined>(value?.kind);
  const [notes, setNotes] = useState(value?.notes ?? '');
  const selected = HOME_DEFINITIONS.find(option => option.kind === kind);
  return <section className="home-definition" style={style} aria-labelledby="home-definition-title">
    <div className="home-definition-content">
      <BackButton onClick={onBack} className="home-definition-back" aria-label={value ? t('auto_11eecf50') : t('back')} />
      <p className="home-definition-eyebrow">{t('auto_343b28ff')}</p>
      <h1 id="home-definition-title">{t('auto_60f0868d')}</h1>
      <p className="home-definition-intro">{t('auto_d46bb8b1')}</p>
      <form onSubmit={event => {event.preventDefault(); if (kind) onSave({kind, notes: notes.trim()});}}>
        <fieldset>
          <legend className="home-definition-sr">{t('auto_67bcf120')}</legend>
          {HOME_DEFINITIONS.map((option,index) => <label key={option.kind} className="home-definition-option">
            <input type="radio" name="home-definition" value={option.kind} checked={kind === option.kind} onChange={() => setKind(option.kind)} required />
            <span className="home-definition-symbol" aria-hidden="true">{index===0?<House/>:index===1?<Intersect/>:<Robot/>}</span><span><strong>{option.title}</strong><span>{index===0?t('auto_5bcd6294'):index===1?t('auto_fa5c32d8'):t('auto_c447fe7f')}</span></span>
          </label>)}
        </fieldset>
        <details className="home-definition-extra"><summary>{t('auto_075e4faf')}</summary>{selected && <p className="home-definition-detail">{selected.detail}</p>}<label className="home-definition-notes">{t('auto_142b88f3')}<textarea value={notes} onChange={event => setNotes(event.target.value)} rows={3} maxLength={2000} placeholder={t('auto_e3b2166b')} />
        </label></details>
        {!value&&recommendSchedule&&<HomeScheduleTip/>}
        <button className="home-definition-submit" type="submit" disabled={!kind}>{value ? t('auto_392c3093') : t('auto_ea0ef2ae')}</button>
        <p className="home-onboarding-footnote">{t('auto_9a8cb271')}</p>
      </form>
    </div>
  </section>;
}
