import React from 'react';
import './NovemberWorkStats.css';
import { useLanguage } from '../../context/LanguageContext';

const figures = [
    ['306', '次提交'],
    ['30+', '项新功能'],
    ['111', '次优化与修复'],
    ['192', '个 DC 答疑区新帖'],
] as const;

export function NovemberWorkStats() {
  const { t } = useLanguage();
    return <dl className="november-work-stats" aria-label={t('auto_d45a5968')}>
        {figures.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>;
}
