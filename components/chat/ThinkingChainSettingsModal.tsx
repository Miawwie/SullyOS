import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ApiPreset, DialogueApiConfig, UserProfile } from '../../types';
import { getThinkingChainSettings, type ThinkingPromptCharacter } from '../../utils/thinkingChainPrompt';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import ThinkingTranslationSettings from './ThinkingTranslationSettings';
import './thinkingSettings.css';
import { useLanguage } from '../../context/LanguageContext';

interface Props {
    isOpen: boolean; onClose: () => void;
    character: ThinkingPromptCharacter;
    sharedPrompt?: UserProfile['thinkingChainPrompt'];
    onChangeCharacter: (patch: Partial<ThinkingPromptCharacter>) => void;
    onChangeSharedPrompt: (patch: NonNullable<UserProfile['thinkingChainPrompt']>) => void;
    translationApi?: DialogueApiConfig; dialogueApi?: DialogueApiConfig; apiPresets?: ApiPreset[];
    onChangeTranslationApi?: (api: DialogueApiConfig | undefined) => void;
    onAddApiPreset?: (name: string, api: DialogueApiConfig) => void;
}
const HELP_SEEN_KEY = 'os_thinking_help_seen_v1';

const ThinkingChainSettingsModal: React.FC<Props> = ({ isOpen, onClose, character, sharedPrompt, onChangeCharacter, onChangeSharedPrompt,
    translationApi, dialogueApi, apiPresets, onChangeTranslationApi, onAddApiPreset }) => {
  const { t } = useLanguage();
    const value = getThinkingChainSettings(character, { thinkingChainPrompt: sharedPrompt });
    const [draftPrompt, setDraftPrompt] = useState(value.customPrompt);
    const changeScope = (scope: 'character' | 'space') => {
        if (scope === value.scope) return;
        // A native picker can change before the text field blurs. Save the draft to its original scope.
        if (scope === 'space') {
            onChangeCharacter({ thinkingChainPromptScope: scope, thinkingChainPromptMode: value.mode, thinkingChainCustomPrompt: draftPrompt });
            return;
        }
        if (draftPrompt !== value.customPrompt) onChangeSharedPrompt({ customPrompt: draftPrompt });
        const hasPersonalCopy = character.thinkingChainPromptMode !== undefined || !!character.thinkingChainCustomPrompt?.trim();
        onChangeCharacter(hasPersonalCopy ? { thinkingChainPromptScope: scope } : {
            thinkingChainPromptScope: scope, thinkingChainPromptMode: value.mode, thinkingChainCustomPrompt: draftPrompt,
        });
    };
    const editPrompt = (patch: NonNullable<UserProfile['thinkingChainPrompt']>) => {
        if (value.scope === 'space') onChangeSharedPrompt(patch);
        else onChangeCharacter({
            thinkingChainPromptScope: 'character',
            thinkingChainPromptMode: patch.mode ?? value.mode,
            ...(patch.customPrompt !== undefined ? { thinkingChainCustomPrompt: patch.customPrompt } : {}),
        });
    };
    const [helpOpen, setHelpOpen] = useState(false);
    const done = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    useEffect(() => { if (isOpen) setDraftPrompt(value.customPrompt || ''); }, [isOpen, value.scope, value.customPrompt]);
    useLayoutEffect(() => {
        if (!isOpen) return;
        try {
            setHelpOpen(localStorage.getItem(HELP_SEEN_KEY) !== '1');
            localStorage.setItem(HELP_SEEN_KEY, '1');
        } catch { setHelpOpen(true); }
    }, [isOpen]);
    const commitPrompt = () => { if (draftPrompt !== value.customPrompt) editPrompt({ customPrompt: draftPrompt }); };
    const close = () => { commitPrompt(); onClose(); };
    useLocalBackHandler(() => { close(); return true; }, 50, isOpen);
    useLayoutEffect(() => {
        if (!isOpen) return;
        const previous = document.activeElement as HTMLElement | null;
        done.current?.focus({ preventScroll: true });
        return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
    }, [isOpen]);
    if (!isOpen) return null;
    return <div className="thinking-settings-overlay" onClick={close}>
        <div ref={panel} role="dialog" aria-modal="true" aria-label={t('auto_f09b043f')} className="thinking-settings-panel"
            onClick={event => event.stopPropagation()} onKeyDown={event => {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
                if (event.key !== 'Tab') return;
                const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, summary') || []).filter(el => el.getClientRects().length);
                if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
                if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
            }}>
            <header className="thinking-settings-header"><h2>{t('auto_f09b043f')}</h2><button ref={done} type="button" onClick={close}>{t('auto_33246f6a')}</button></header>
            <div className="thinking-settings-content">
                <section>
                    <div className="thinking-setting-heading"><h3>{t('auto_1871532c')}</h3>
                        <button type="button" role="switch" aria-label={t('auto_1871532c')} aria-checked={value.enabled} className="thinking-switch" onClick={() => onChangeCharacter({ showThinkingChain: !value.enabled })}><span /></button>
                    </div>
                    <p className="thinking-setting-hint">{t('auto_a2b956ad')}</p>
                </section>
                {onChangeTranslationApi && dialogueApi && <ThinkingTranslationSettings value={translationApi} dialogueApi={dialogueApi}
                    presets={apiPresets} onChange={onChangeTranslationApi} onAddPreset={onAddApiPreset} />}
                <section>
                    <div className="thinking-setting-heading">
                        <h3><label htmlFor="thinking-prompt-scope">{t('auto_3b46635a')}</label></h3>
                        <select id="thinking-prompt-scope" value={value.scope}
                            onChange={event => changeScope(event.target.value === 'character' ? 'character' : 'space')}>
                            <option value="space">{t('auto_62422288')}</option>
                            <option value="character">{t('auto_56a31129')}</option>
                        </select>
                    </div>
                    <p className="thinking-setting-hint">{value.scope === 'character'
                        ? t('auto_b5db0ae3')
                        : t('auto_fd8b4149')}</p>
                </section>
                <section>
                    <div className="thinking-setting-heading">
                        <h3><label htmlFor="thinking-prompt-mode">{t('auto_6b4104f7')}</label></h3>
                        <select id="thinking-prompt-mode" value={value.mode === 'replace' ? 'replace' : 'append'}
                            onChange={event => editPrompt({ mode: event.target.value === 'replace' ? 'replace' : 'append' })}>
                            <option value="append">{t('auto_aec344de')}</option>
                            <option value="replace">{t('auto_9c913fbb')}</option>
                        </select>
                    </div>
                    <p className="thinking-setting-hint">{value.mode === 'replace'
                        ? t('auto_df09f89a')
                        : t('auto_a873a017')}</p>
                    <textarea aria-label={t('auto_d6473fbd')} value={draftPrompt} onChange={event => setDraftPrompt(event.target.value)} onBlur={commitPrompt}
                        placeholder={t('auto_74b90520')} />
                </section>
                <details className="thinking-help" open={helpOpen} onToggle={event => setHelpOpen(event.currentTarget.open)}>
                    <summary>{t('auto_8113a3ef')}</summary>
                    <p>{t('auto_018a8407')}</p>
                    <p>{t('auto_34b90295')}</p>
                    <p>{t('auto_a4110573')}</p>
                    <h4>{t('auto_fcc5654f')}</h4>
                    <p>{t('auto_6d756924')}</p>
                    <h4>{t('auto_90770984')}</h4>
                    <p>{t('auto_dda1f6aa')}</p>
                    <h4>{t('auto_f03966e2')}</h4>
                    <p>{t('auto_a6a13ed5')}</p>
                </details>
            </div>
        </div>
    </div>;
};
export default ThinkingChainSettingsModal;
