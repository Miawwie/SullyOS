import React, { useState } from 'react';
import type { CharacterGroup, CharacterProfile } from '../../types';
import Modal from '../os/Modal';
import TokenImg from '../os/TokenImg';
import { CharacterGroupFilterBar, filterCharactersByGroup, GROUP_FILTER_ALL } from '../character/CharacterGroupFilter';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    /** 可转发给的角色（私聊排除当前角色，群聊是全部角色）。 */
    candidates: CharacterProfile[];
    characterGroups: CharacterGroup[];
    selectedCount: number;
    onPick: (charId: string) => void;
}

/** 私聊和群聊共用的「转发聊天记录」选角色弹窗。 */
export default function ForwardTargetModal({ isOpen, onClose, candidates, characterGroups, selectedCount, onPick }: Props) {
  const { t } = useLanguage();
    const [groupId, setGroupId] = useState(GROUP_FILTER_ALL);
    const forwardChars = filterCharactersByGroup(candidates, characterGroups, groupId);
    return (
        <Modal isOpen={isOpen} title={t('auto_a0566dd7')} onClose={onClose}>
            <div className="space-y-2 max-h-64 overflow-y-auto">
                <p className="text-xs text-slate-400 mb-3">{tx('选择要转发给的角色 (已选 {selectedCount} 条消息)', { selectedCount })}</p>
                <CharacterGroupFilterBar characters={candidates} groups={characterGroups} value={groupId} onChange={setGroupId} className="mb-2 -mx-1 px-1" />
                {forwardChars.map(c => (
                    <button
                        key={c.id}
                        onClick={() => onPick(c.id)}
                        className="w-full flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 active:scale-[0.98] transition-all border border-slate-100"
                    >
                        <TokenImg value={c.avatar} className="w-10 h-10 rounded-xl object-cover" />
                        <div className="flex-1 text-left">
                            <div className="font-bold text-sm text-slate-700">{c.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{c.description}</div>
                        </div>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-300"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                    </button>
                ))}
                {forwardChars.length === 0 && (
                    <div className="text-center text-xs text-slate-400 py-8">{candidates.length === 0 ? t('auto_6e8a7440') : t('auto_7d5f5e8c')}</div>
                )}
            </div>
        </Modal>
    );
}
