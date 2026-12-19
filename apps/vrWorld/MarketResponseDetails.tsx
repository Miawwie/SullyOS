import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export function MarketResponseDetails({ text }: { text: string }) {
  const { t } = useLanguage();
    const [notice, setNotice] = useState('');
    return <details className="mt-2 w-full min-w-0 text-xs">
        <summary className="cursor-pointer py-2">{t('auto_40e896bd')}</summary>
        <textarea aria-label={t('auto_e07bc55d')} readOnly value={text} className="mt-2 w-full min-h-48 rounded-lg border border-current/20 bg-transparent p-3 font-mono text-xs" />
        <button className="mt-2 underline underline-offset-4" onClick={async () => {
            try { await navigator.clipboard.writeText(text); setNotice(t('auto_e381a576')); }
            catch { setNotice(t('auto_395193fc')); }
        }}>{t('auto_185834ae')}</button>
        <span className="ml-2" role="status">{notice}</span>
    </details>;
}
