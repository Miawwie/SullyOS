import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

/** Keep the signature and the next date within reach, including for multiline replies. */
export default function ContractNote({ text }: { text: string }) {
  const { t } = useLanguage();
    const excerpt = Array.from(text.split(/\r?\n/).slice(0, 2).join('\n')).slice(0, 64).join('').trimEnd();
    if (excerpt === text) return <blockquote>{text}</blockquote>;
    return <details className="tc-long-note">
        <summary><span className="tc-excerpt">{excerpt}…</span>
            <span className="tc-read-note">{t('auto_7f3b6bd0')}</span><span className="tc-fold-note">{t('auto_d9daf07b')}</span>
        </summary>
        <blockquote>{text}</blockquote>
    </details>;
}
