import React from 'react';
import { useOS } from '../context/OSContext';
import {
    hasGuideApi,
    hasGuideSecondaryApi,
    setGuideStep,
    setGuideUseMainApi,
    setVectorGuideSkipped,
    useFirstUseGuideStep,
    useGuideUseMainApi,
} from '../utils/firstUseGuide';
import { useLanguage } from '../context/LanguageContext';

export function MainApiMemoryChoice() {
  const { t } = useLanguage();
    const step = useFirstUseGuideStep();
    const useMainApi = useGuideUseMainApi();
    const { apiConfig, memoryPalaceConfig, updateMemoryPalaceConfig } = useOS();
    if (step !== 1) return null;
    const followingMain = useMainApi && !hasGuideApi(memoryPalaceConfig.lightLLM) && hasGuideApi(apiConfig);
    return <div className="mb-3 rounded-xl bg-white/80 p-3 text-xs leading-relaxed text-emerald-800">
        <button data-guide="use-main-api" type="button" disabled={!hasGuideApi(apiConfig)} className="font-bold underline disabled:opacity-40" onClick={() => {
            updateMemoryPalaceConfig({
                lightLLM: { baseUrl: '', apiKey: '', model: '' },
            });
            setGuideUseMainApi(true);
        }}>{t('auto_f34cd2fa')}</button>
        {followingMain && <span className="ml-2 text-[11px] font-semibold text-emerald-700">{t('auto_ae9f7cff')}</span>}
        <p className="mt-1">{t('auto_30ec5a7b')}</p>
    </div>;
}

export function SkipVectorMemoryChoice() {
  const { t } = useLanguage();
    const step = useFirstUseGuideStep();
    const useMainApi = useGuideUseMainApi();
    const { apiConfig, memoryPalaceConfig } = useOS();
    if (step !== 1) return null;
    const canSkip = hasGuideSecondaryApi(memoryPalaceConfig.lightLLM, apiConfig, useMainApi);
    return <div className="mt-3 border-t border-violet-200 pt-3 text-xs leading-relaxed text-slate-600">
        <button type="button" disabled={!canSkip} className="font-bold text-violet-700 underline disabled:opacity-40" onClick={() => {
            setVectorGuideSkipped(true);
            setGuideStep(3);
        }}>{t('auto_eccf55ed')}</button>
        <p className="mt-1">{t('auto_f0c39c96')}</p>
    </div>;
}
