import React, { useState } from 'react';
import Modal from '../os/Modal';
import type { CharacterProfile } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export const memorySelfCheckKey = (id: string) => `memory-context-self-check:v1:${id}`;
export const activeLegacyMonths = (char: Pick<CharacterProfile, 'memoryPalaceEnabled' | 'activeMemoryMonths'>) =>
    char.memoryPalaceEnabled ? [...new Set(char.activeMemoryMonths || [])].sort() : [];

export default function MemoryContextSelfCheck({ character, active, onDisable }: {
    character: CharacterProfile;
    active: boolean;
    onDisable: (months: string[]) => void;
}) {
  const { t } = useLanguage();
    const [answered, setAnswered] = useState(() => {
        try { return localStorage.getItem(memorySelfCheckKey(character.id)) === 'done'; } catch { return false; }
    });
    const [help, setHelp] = useState(false);
    const months = activeLegacyMonths(character);
    const finish = () => {
        setAnswered(true);
        try { localStorage.setItem(memorySelfCheckKey(character.id), 'done'); } catch { /* Keep the session decision if storage is unavailable. */ }
    };
    const label = months.map(month => {
        const match = /^(\d{4})-(\d{2})$/.exec(month);
        return match ? `${match[1]}年${Number(match[2])}月` : month;
    }).join('、');
    return <>
        <Modal isOpen={active && !answered && months.length > 0} title={t('auto_8a7e194a')} onClose={finish} footer={
            <div className="flex w-full flex-col gap-2">
                <button type="button" className="w-full py-3 rounded-2xl bg-primary text-white font-bold" onClick={() => { onDisable(months); finish(); }}>{t('auto_30160a21')}</button>
                <button type="button" className="w-full py-3 rounded-2xl bg-slate-100 text-slate-600 font-bold" onClick={() => { finish(); setHelp(true); }}>{t('auto_93cd2c60')}</button>
                <button type="button" className="w-full py-3 rounded-2xl bg-slate-100 text-slate-600 font-bold" onClick={finish}>{t('auto_8bf5c10a')}</button>
            </div>
        }>
            <p className="text-sm leading-relaxed text-slate-700 break-words">{tx('检测到{name}已启用记忆宫殿，而神经链接中目前打开了{label}的全局记忆进入上下文，是否需要关闭？', { name: character.name, label })}</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">{t('auto_901d90d6')}</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">{t('auto_f203afe6')}</p>
        </Modal>
        <Modal isOpen={active && help} title={t('auto_60a82a1f')} onClose={() => setHelp(false)} footer={<button type="button" className="w-full py-3 rounded-2xl bg-primary text-white font-bold" onClick={() => setHelp(false)}>{t('auto_f526c899')}</button>}>
            <p className="text-sm leading-relaxed text-slate-600">{t('auto_f5264a04')}</p>
        </Modal>
    </>;
}
