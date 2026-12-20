import React from 'react';
import type { MemoryNode } from '../utils/memoryPalace/types';
import { MemoryTimeText } from './MemoryTimeText';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export function MemoryContentEditor({ node, value, onChange, enabled, className }: {
    node: MemoryNode; value: string; onChange: (value: string) => void; enabled: boolean; className?: string;
}) {
  const { t } = useLanguage();
    const showDates = enabled && !node.archived && !node.isBoxSummary;
    return <>
        <textarea aria-label={t('auto_5f5b69f3')} value={value} onChange={e => onChange(e.target.value)} className={className}
            style={{ minHeight: 100, resize: 'vertical', fontFamily: 'inherit' }} />
        {showDates && <div style={{ marginTop: 10, fontSize: 12, lineHeight: 1.7 }}>
            <div style={{ color: '#6b7280' }}>
                {node.relativeTimeAnchor
                    ? t('auto_51624dc2')
                    : t('auto_37457198')}
            </div>
            {node.relativeTimeAnchor && <div style={{ marginTop: 10, padding: 12, borderRadius: 8, background: '#f5f3ff' }}>
                <div style={{ color: '#7c3aed', fontWeight: 600, marginBottom: 6 }}>{t('auto_0bd8e376')}</div>
                <div aria-label={t('auto_3a019c19')} aria-live="polite" style={{ whiteSpace: 'pre-wrap', color: '#374151' }}>
                    <MemoryTimeText enabled node={{ ...node, content: value }} />
                </div>
                <div style={{ color: '#6b7280', marginTop: 6, fontSize: 11 }}>{tx('固定参照日：{dateKey}（原消息日期）', { dateKey: node.relativeTimeAnchor.dateKey })}</div>
            </div>}
        </div>}
    </>;
}
