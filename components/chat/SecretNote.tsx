import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

export default function SecretNote({text}: {text: string}) {
  const { t } = useLanguage();
    return <aside aria-label={t('auto_57caf776')} className="my-2 rounded-sm border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-stone-700 shadow-sm">
        <div className="mb-2 text-xs font-medium text-amber-800">{t('auto_c67ea8d7')}</div>
        <p className="whitespace-pre-wrap break-words leading-relaxed">{text}</p>
    </aside>;
}
