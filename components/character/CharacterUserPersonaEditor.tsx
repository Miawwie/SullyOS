import React from 'react';
import type { CharacterUserPersona } from '../../utils/userPersona';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const FIELDS = [
    { key: 'name', label: tx('名字 / 称呼'), placeholder: tx('留空沿用档案里的名字') },
    { key: 'appearance', label: tx('外貌'), placeholder: tx('在 TA 面前的样子') },
    { key: 'supplement', label: tx('补充设定'), placeholder: tx('只对这个角色补充的设定') },
] as const;

export default function CharacterUserPersonaEditor({ value = {}, onChange }: { value?: CharacterUserPersona; onChange: (value: CharacterUserPersona) => void }) {
  const { t } = useLanguage();
    const fieldClass = 'block w-full rounded-lg bg-slate-50 mt-1 p-2 text-slate-800 placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-primary/40';
    return <section className="border-t border-slate-100 pt-4 mt-4">
        <h3 className="text-sm font-bold text-slate-700">{t('auto_b2f16d7b')}</h3>
        <p className="text-xs text-slate-400 my-3">{t('auto_c7aeb5a0')}</p>
        {FIELDS.map(({ key, label, placeholder }) => <label key={key} className="block text-xs text-slate-500 my-2">{label}
            {/* 名字是单行内容，用单行输入框；外貌和补充设定可能写几行，用不可拉伸的多行框 */}
            {key === 'name'
                ? <input value={value[key] || ''} onChange={e => onChange({ ...value, [key]: e.target.value })} placeholder={placeholder} className={fieldClass} />
                : <textarea value={value[key] || ''} onChange={e => onChange({ ...value, [key]: e.target.value })} placeholder={placeholder} rows={3} className={`${fieldClass} resize-none`} />}
        </label>)}
        <p className="text-[10px] text-slate-400 mt-3">{t('auto_ae68663a')}</p>
    </section>;
}
