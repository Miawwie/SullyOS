import { ApiInput } from './ApiInput';
import React, { useMemo, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { buildModelPickerView } from '../../utils/modelPickerView';
import { useLanguage } from '../../context/LanguageContext';

export default function ModelPicker({ availableModels, localModel, setLocalModel, confirmModelPicker }: {
 availableModels: string[]; localModel: string; setLocalModel: (model: string) => void; confirmModelPicker: (model: string) => void;
}) {
  const { t } = useLanguage();
 const [modelFilter, setModelFilter] = useState('');
 const modelPickerView = useMemo(() => buildModelPickerView(availableModels, modelFilter), [availableModels, modelFilter]);
 return <>
        {(() => {
            const { filtered, commonPrefix } = modelPickerView;
            return (
                <div className="space-y-3 p-1">
                    <div className="flex gap-2">
                        <ApiInput
                            type="text"
                            aria-label={t('auto_3581f7b5')}
                            value={localModel}
                            onChange={(e) => setLocalModel(e.target.value)}
                            placeholder={t('auto_553f6712')}
                            className="min-w-0 flex-1 bg-white/50 border border-slate-200/60 rounded-xl px-4 py-2.5 text-sm font-mono focus:outline-primary focus:bg-white transition-all"
                        />
                        <button
                            onClick={() => confirmModelPicker(localModel)}
                            className="px-4 py-2.5 bg-primary text-white text-sm font-bold rounded-xl active:scale-95 transition-all"
                        >{t('auto_f526c899')}</button>
                    </div>
                    {availableModels.length > 0 && (
                        <div className="relative">
                            <MagnifyingGlass size={16} aria-hidden="true"
                                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <ApiInput
                                type="text"
                                aria-label={t('auto_df558627')}
                                value={modelFilter}
                                onChange={(e) => setModelFilter(e.target.value)}
                                placeholder={t('auto_50ca5ee5').split('{length}').join(String(availableModels.length))}
                                className="w-full bg-slate-50 border border-slate-200/60 rounded-xl pl-9 pr-9 py-2 text-xs focus:outline-primary focus:bg-white transition-all"
                            />
                            {modelFilter && (
                                <button
                                    aria-label={t('auto_2a73ffdf')}
                                    onClick={() => setModelFilter('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs px-2"
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    )}
                    {commonPrefix && (
                        <div className="text-[10px] text-slate-400 px-1 flex items-center gap-1 flex-wrap">
                            <span>{t('auto_bd198a45')}</span>
                            <code className="font-mono bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded break-all">{commonPrefix}</code>
                            <span className="text-slate-300">{t('auto_418edee4')}</span>
                        </div>
                    )}
                    <div className="max-h-[40vh] overflow-y-auto no-scrollbar space-y-2">
                        {filtered.length > 0 ? filtered.map(m => {
                            const suffix = commonPrefix && m.startsWith(commonPrefix) ? m.slice(commonPrefix.length) : m;
                            const selected = m === localModel;
                            return (
                                <button
                                    key={m}
                                    onClick={() => confirmModelPicker(m)}
                                    title={m}
                                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-mono flex justify-between items-start gap-2 ${selected ? 'bg-primary/10 text-primary font-bold ring-1 ring-primary/20' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                >
                                    <span className="break-all min-w-0 flex-1 leading-relaxed">
                                        {commonPrefix && suffix !== m && (
                                            <span className={selected ? 'text-primary/40 font-normal' : 'text-slate-400 font-normal'}>{commonPrefix}</span>
                                        )}
                                        <span>{suffix}</span>
                                    </span>
                                    {selected && <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0"></div>}
                                </button>
                            );
                        }) : (
                            <div className="text-center text-slate-400 py-8 text-xs [overflow-wrap:anywhere]">
                                {availableModels.length === 0
                                    ? t('auto_d9767809')
                                    : t('auto_8b9f363d').split('{modelFilter}').join(String(modelFilter))}
                            </div>
                        )}
                    </div>
                </div>
            );
        })()}

 </>;
}
