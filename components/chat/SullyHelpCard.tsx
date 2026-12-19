import { trackEvent } from '../../utils/analytics';
import React from 'react';
import { useOS } from '../../context/OSContext';
import { AppID } from '../../types';
import { appShortcutLaunch } from '../../utils/appShortcutLaunch';
import { SULLY_HELP_DESK_AVATAR, SULLY_HELP_DESK_ID } from '../../utils/sullyIdentity';
import { useLanguage } from '../../context/LanguageContext';

export function SullyHelpCard() {
  const { t } = useLanguage();
    const { openApp } = useOS();
    return (
        <button type="button" className="sully-chat-card-face flex items-center gap-3 rounded-2xl bg-white p-3 text-left text-slate-800 shadow-sm"
            onClick={() => {
                trackEvent('打开 Sully-11', { 入口: '聊天转接卡' });
                appShortcutLaunch.request({ appId: AppID.FAQ, entryId: SULLY_HELP_DESK_ID });
                openApp(AppID.FAQ);
            }}>
            <img src={SULLY_HELP_DESK_AVATAR} alt="" className="h-10 w-10 rounded-xl" />
            <span><strong className="block text-sm">{t('auto_77d3dadd')}</strong>
                <span className="text-xs text-slate-500">{t('auto_e9dd9c2a')}</span></span>
        </button>
    );
}
