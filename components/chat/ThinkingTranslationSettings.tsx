import React from 'react';
import type { ApiPreset, DialogueApiConfig } from '../../types';
import { describeDialogueApi } from '../../utils/characterApi';
import ApiSlotEditor from '../settings/ApiSlotEditor';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function ThinkingTranslationSettings({ value, dialogueApi, presets, onChange }: {
    value?: DialogueApiConfig;
    dialogueApi: DialogueApiConfig;
    presets?: ApiPreset[];
    onChange: (api: DialogueApiConfig | undefined) => void;
    onAddPreset?: (name: string, api: DialogueApiConfig) => void;
}) {
  const { t } = useLanguage();
    return (
        <section className="thinking-translation-settings">
            <div className="thinking-setting-heading mb-2">
                <h3>{t('auto_9656be5f')}</h3>
            </div>
            <ApiSlotEditor
                slotName="心象翻译"
                value={value}
                onCommit={(next) => onChange(next)}
                followButtonLabel={tx('清空并回退主 API')}
                followSummary={describeDialogueApi(dialogueApi, presets)}
                globalScopeNotice={tx('全局共用 · 所有角色共用，译文保存后不重复调用')}
                helperText={t('auto_4300cf68')}
                meta={{ appId: 'chat', appName: '心象翻译' }}
            />
        </section>
    );
}
