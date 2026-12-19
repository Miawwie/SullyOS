import React from 'react';
import { ArrowsLeftRight, Cpu } from '@phosphor-icons/react';
import './sar-speech.css';
import { useLanguage } from '../../context/LanguageContext';

export function SARSpeechSwitch({ truth, onToggle, moduleTitle, className = '' }: {
    truth: boolean; onToggle: () => void; moduleTitle?: string; className?: string;
}) {
  const { t } = useLanguage();
    return <button type="button" className={`sar-speech-switch control-panel ${className}`} data-sar-view={truth ? 'truth' : 'surface'}
        aria-label={truth ? t('auto_0a6d3512') : t('auto_806e4ff9')} aria-pressed={truth}
        title={`${moduleTitle || '临时模块'} · 当前${truth ? '原台词' : '污染台词'}`}
        onPointerDown={event => event.stopPropagation()} onTouchStart={event => event.stopPropagation()}
        onClick={event => { event.stopPropagation(); event.preventDefault(); onToggle(); }}>
        <Cpu size={13}/><strong>{truth ? t('auto_09d3c3f4') : t('auto_b4dc4bfe')}</strong><ArrowsLeftRight size={11}/>
        <span>{truth ? t('auto_9995fc0d') : t('auto_7c21f353')}</span>
    </button>;
}
