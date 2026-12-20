import React from 'react';
import Modal from '../os/Modal';
import { useOS } from '../../context/OSContext';
import { AppID } from '../../types';
import { requestHolidaySettings } from '../../utils/userHolidays';
import { syncAmsgToolConfigAndPrompts } from '../../utils/amsgStateSync';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function UserHolidayIntro({ onDone, onExit }: { onDone: () => void; onExit: () => void }) {
  const { t } = useLanguage();
    const { realtimeConfig, updateRealtimeConfig, openApp, characters, userProfile, groups } = useOS();
    const choose = (wantsSetup: boolean) => {
        const userHolidays = { ...realtimeConfig.userHolidays, countryCode: realtimeConfig.userHolidays?.countryCode || '', enabled: false,
            introChoice: wantsSetup ? 'configure' as const : 'declined' as const };
        updateRealtimeConfig({ userHolidays });
        syncAmsgToolConfigAndPrompts({ ...realtimeConfig, userHolidays }, { characters, userProfile, groups });
        if (wantsSetup) { requestHolidaySettings(); openApp(AppID.Settings); onExit(); }
        else onDone();
    };
    return <Modal isOpen title={t('auto_9ac2be0d')} onClose={() => choose(false)} footer={<div className="mx-auto grid w-full max-w-xs grid-cols-2 gap-3">
        <button onClick={() => choose(false)} className="flex min-h-11 items-center justify-center rounded-2xl bg-slate-100 px-3 py-3 text-center text-xs text-slate-600">{t('auto_2ac6dd77')}</button>
        <button onClick={() => choose(true)} className="flex min-h-11 items-center justify-center rounded-2xl bg-primary px-3 py-3 text-center text-sm font-bold text-white">{t('auto_919e5d65')}</button>
    </div>}>
        <div className="space-y-4 text-sm leading-relaxed text-slate-600">
            <p>{t('auto_8ca1c834')}</p>
            <div className="rounded-2xl bg-slate-50 p-4 text-slate-700">{tx('例如：今天是')}{userProfile.name || t('auto_5630b886')}{tx('所在地的中秋假期，实际休息以自己的日程为准。')}</div>
            <p>{t('auto_12304111')}</p>
        </div>
    </Modal>;
}
