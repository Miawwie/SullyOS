import React, { useEffect, useState } from 'react';
import { isDevDebugAvailable, subscribeDevDebugAvailability, unlockDevDebug } from '../../utils/devDebug';
import { useLanguage } from '../../context/LanguageContext';

/**
 * 设置「关于」里的调试工具入口，只在 iOS 安装包里出现。
 * iOS 包不用连点版本号这种隐藏手势（审核指南 2.3.1(a) 不允许隐藏、未写明的功能），
 * 改成看得见的一行；打开后和连点解锁一样只在这次运行有效。见 docs/ios-package.md「调试工具」。
 */
const DevDebugAboutRow: React.FC = () => {
  const { t } = useLanguage();
    const [available, setAvailable] = useState<boolean>(() => isDevDebugAvailable());
    useEffect(() => subscribeDevDebugAvailability(setAvailable), []);

    const open = () => {
        if (available) return;
        unlockDevDebug();
    };

    return (
        <button type="button" onClick={open} disabled={available} className="flex w-full items-center justify-between border-t border-slate-100 py-3 text-left text-sm text-slate-700 active:opacity-60 disabled:active:opacity-100">
            <span>{t('auto_957d8ef1')}<span className="mt-0.5 block text-xs text-slate-400">{t('auto_3703a620')}</span>
            </span>
            <span className="text-xs text-slate-400">{available ? t('auto_17230fa8') : t('auto_65fc81e1')}</span>
        </button>
    );
};

export default DevDebugAboutRow;
