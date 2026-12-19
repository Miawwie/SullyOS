import React from 'react';
import { X } from '@phosphor-icons/react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * 求助卡片：挂在 .sully-chat-root 之外，自带浅底深字，任何聊天美化下都清晰可读。
 * 不进聊天记录、不发给模型、不埋点；号码的核实来源见 docs/in-use-notices.md。
 */
export default function SelfHarmNoticeCard({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
    return (
        <section
            role="status"
            aria-live="polite"
            aria-label={t('auto_71c5ff97')}
            className="sully-system-ui absolute inset-x-3 z-[190] mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl animate-fade-in"
            style={{ top: 'calc(var(--safe-top, 0px) + 64px)' }}
        >
            <div className="flex items-start gap-3">
                <p className="flex-1 text-sm leading-relaxed">{t('auto_263eb8e1')}</p>
                <button type="button" aria-label={t('auto_68b948c2')} onClick={onClose}
                    className="-m-1 shrink-0 rounded-full p-1 text-slate-500 hover:bg-slate-100">
                    <X size={18} />
                </button>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
                <li>{t('auto_bd2dfbda')}{' '}<a href="tel:12356" className="font-bold text-slate-900 underline">12356</a></li>
                <li>{t('auto_d1314617')}{' '}<a href="tel:120" className="font-bold text-slate-900 underline">120</a></li>
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">{t('auto_f7ebcec5')}</p>
        </section>
    );
}
