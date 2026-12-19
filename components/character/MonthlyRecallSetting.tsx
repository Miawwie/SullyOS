import React, { useState } from 'react';
import Modal from '../os/Modal';
import Switch from '../os/Switch';
import { useLanguage } from '../../context/LanguageContext';

const MemoryEyeExplanation = () => {
  const { t } = useLanguage();
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-600">
        <p><strong className="text-slate-800">{t('auto_3f3eab86')}</strong>{t('auto_6d1a6191')}</p>
        <p><strong className="text-slate-800">{t('auto_b47e70bb')}</strong>{t('auto_f37d8258')}</p>
        <p>{t('auto_b1ef6f60')}</p>
    </div>
);
};

export const MemoryEyeHelpButton = () => {
  const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    return <>
        <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500 active:scale-95 transition-transform">{t('auto_a367c18c')}</button>
        <Modal isOpen={open} title={t('auto_3e77cfe8')} onClose={() => setOpen(false)}><MemoryEyeExplanation /></Modal>
    </>;
};

export default function MonthlyRecallSetting({ enabled, onChange }: { enabled?: boolean; onChange: (enabled: boolean) => void }) {
  const { t } = useLanguage();
    const [help, setHelp] = useState<'recall' | 'eye' | null>(null);
    return <>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-3">
            <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-700">{t('auto_c2802194')}</span>
                    <button type="button" aria-label={t('auto_46a64b75')} onClick={() => setHelp('recall')} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary/40">?</button>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{t('auto_c0f78dc8')}</p>
            </div>
            <Switch aria-label={t('auto_c2802194')} checked={enabled !== false} onChange={next => onChange(next)} />
        </div>
        <Modal isOpen={help !== null} title={help === 'eye' ? t('auto_3e77cfe8') : t('auto_2b9d8882')} onClose={() => setHelp(null)} footer={help === 'eye' ? <button type="button" onClick={() => setHelp('recall')} className="w-full rounded-2xl bg-slate-100 py-3 font-bold text-slate-500">{t('auto_6513de89')}</button> : undefined}>
            {help === 'eye' ? <MemoryEyeExplanation /> : <div className="space-y-3 text-sm leading-relaxed text-slate-600">
                <p><strong className="text-slate-800">{t('auto_68acf014')}</strong>{t('auto_8ac67bbd')}</p>
                <p>{t('auto_4f8c2bfb')}<button type="button" onClick={() => setHelp('eye')} className="mx-1 font-semibold text-primary">{t('auto_3c596288')}</button>{t('auto_1d7373b0')}</p>
                <p><strong className="text-slate-800">{t('auto_03f00249')}</strong></p>
                <p>{t('auto_450a7256')}</p>
                <p className="text-xs text-slate-400">{t('auto_319d9b44')}</p>
            </div>}
        </Modal>
    </>;
}
