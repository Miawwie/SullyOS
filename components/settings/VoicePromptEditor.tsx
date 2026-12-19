import { ApiTextarea } from './ApiInput';
import React, { useId } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export default function VoicePromptEditor({ title, hint, value, template, onChange, onBlur, onApply }: {
  title: string;
  hint: string;
  value: string;
  template: string;
  onChange: (text: string) => void;
  onBlur: () => void;
  onApply: (text: string) => void;
}) {
  const { t } = useLanguage();
  const inputId = useId();
  return (
    // 保留 <details> 语义，藏掉浏览器默认三角，换成设置页统一的折叠箭头
    <details className="group rounded-xl border border-slate-200/70 px-3 py-2.5">
      <summary className="cursor-pointer text-xs font-semibold text-slate-600 [&::-webkit-details-marker]:hidden list-none flex items-center gap-1.5">{title}<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true" className="w-3 h-3 text-slate-300 shrink-0 transition-transform group-open:rotate-180"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg></summary>
      <div className="mt-3 space-y-2">
        <label htmlFor={inputId} className="block text-[11px] text-slate-500">{hint}</label>
        <ApiTextarea id={inputId} aria-label={title} value={value}
          placeholder={t('auto_441a88ef')} rows={6}
          onChange={event => onChange(event.target.value)} onBlur={onBlur}
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-xs leading-relaxed" />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-500">{value.trim() ? t('auto_85736de4').split('{length}').join(String(value.length)) : t('auto_4b0e162c')}</span>
          <div className="flex gap-3">
            <button type="button" onClick={() => onApply(template)} className="font-semibold text-slate-600">{t('auto_aff666b1')}</button>
            <button type="button" onClick={() => onApply('')} disabled={!value.trim()}
              className="text-rose-600 disabled:opacity-40">{t('auto_a3f82a7d')}</button>
          </div>
        </div>
      </div>
    </details>
  );
}
