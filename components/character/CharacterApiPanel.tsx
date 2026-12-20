import React, { useState } from 'react';
import type { CharacterProfile, DialogueApiConfig } from '../../types';
import { useOS } from '../../context/OSContext';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { describeDialogueApi } from '../../utils/characterApi';
import Modal from '../os/Modal';
import ApiSlotEditor from '../settings/ApiSlotEditor';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function CharacterApiPanel({
  character,
  onChange,
}: {
  character: CharacterProfile;
  onChange: (api: DialogueApiConfig | undefined) => void;
}) {
  const { t } = useLanguage();
  const { apiConfig, apiPresets } = useOS();
  const [isOpen, setIsOpen] = useState(false);

  // 高于私聊角色名片 <dialog>（优先级 30），按返回键或 Escape 只关闭本弹窗，不误关名片。
  useLocalBackHandler(() => {
    setIsOpen(false);
    return true;
  }, 80, isOpen);

  return (
    <section className="bg-white rounded-3xl p-4 shadow-sm border border-slate-100 space-y-3 text-slate-800">
      <h3 className="text-xs font-bold text-slate-700">{t('auto_cbaed2ee')}</h3>
      <p className="text-xs text-slate-600 break-words" data-testid="character-api-status">
        {character.dialogueApi ? t('auto_423e8d9a') : t('auto_69dda6ae')}
        {describeDialogueApi(character.dialogueApi || apiConfig, apiPresets)}
      </p>
      <p className="text-[11px] text-slate-400 leading-relaxed">{t('auto_687537af')}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="px-3 py-2 text-xs font-bold rounded-xl bg-primary/10 text-primary active:scale-95 transition-transform"
        >
          {character.dialogueApi ? t('auto_113ee238') : t('auto_775afb99')}
        </button>
        {character.dialogueApi && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="px-3 py-2 text-xs text-slate-500 rounded-xl bg-slate-100 active:scale-95 transition-transform"
          >{t('auto_8c28f8a8')}</button>
        )}
      </div>

      <Modal isOpen={isOpen} title={t('auto_3373f0c6')} onClose={() => setIsOpen(false)}>
        <ApiSlotEditor
          slotName="角色独立"
          value={character.dialogueApi}
          onCommit={(next) => onChange(next)}
          followButtonLabel={tx('跟随设置中的 API')}
          followSummary={describeDialogueApi(apiConfig, apiPresets)}
          helperText={t('auto_5b5d147a')}
          meta={{
            appId: 'character',
            appName: '神经链接',
            charId: character.id,
            charName: character.name,
          }}
        />
      </Modal>
    </section>
  );
}
