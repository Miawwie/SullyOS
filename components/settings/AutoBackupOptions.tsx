/**
 * 自动备份的三项设置：开关、频率、保留份数。设置页和 iOS 包的首次设置弹窗共用。
 */
import React from 'react';
import Switch from '../os/Switch';
import {
    AUTO_BACKUP_INTERVALS, AUTO_BACKUP_INTERVAL_LABELS, AUTO_BACKUP_MAX_KEEP, AUTO_BACKUP_MIN_KEEP,
    type AutoBackupSettings,
} from '../../utils/autoBackupState';
import { useLanguage } from '../../context/LanguageContext';

/** 「文件」App 里的位置。中间那段是 App 在主屏上的名字（Info.plist 的 CFBundleDisplayName）。 */
export const AUTO_BACKUP_LOCATION_TEXT = '文件 › 我的 iPhone › 糯米机 › 自动备份';

const stepButton = 'w-8 h-8 rounded-lg bg-slate-100 text-slate-600 text-base font-bold leading-none active:scale-95 transition-all disabled:opacity-40';

const AutoBackupOptions: React.FC<{
    value: AutoBackupSettings;
    onChange: (patch: Partial<AutoBackupSettings>) => void;
}> = ({ value, onChange }) => {
  const { t } = useLanguage();
  return (
    <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-600">{t('auto_256783b7')}</span>
            <Switch aria-label={t('auto_64c37620')} checked={value.enabled} onChange={enabled => onChange({ enabled })} />
        </div>
        <div className={`space-y-3 transition-opacity ${value.enabled ? '' : 'opacity-50 pointer-events-none'}`} aria-disabled={!value.enabled}>
            <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-600 shrink-0">{t('auto_33b52730')}</span>
                <div role="radiogroup" aria-label={t('auto_33b52730')} className="flex bg-slate-50 border border-slate-200 rounded-xl p-1 gap-1">
                    {AUTO_BACKUP_INTERVALS.map(days => (
                        <button key={days} type="button" role="radio" aria-checked={value.intervalDays === days}
                            onClick={() => onChange({ intervalDays: days })}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${value.intervalDays === days ? 'bg-primary text-white shadow-sm' : 'text-slate-600 active:bg-white/60'}`}>
                            {AUTO_BACKUP_INTERVAL_LABELS[days]}
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-600 shrink-0">{t('auto_2f756396')}</span>
                <div className="flex items-center gap-2">
                    <button type="button" aria-label={t('auto_c9f88849')} className={stepButton} disabled={value.keep <= AUTO_BACKUP_MIN_KEEP}
                        onClick={() => onChange({ keep: value.keep - 1 })}>−</button>
                    <span className="w-6 text-center text-sm font-bold text-slate-700 tabular-nums" aria-live="polite">{value.keep}</span>
                    <button type="button" aria-label={t('auto_d54b454d')} className={stepButton} disabled={value.keep >= AUTO_BACKUP_MAX_KEEP}
                        onClick={() => onChange({ keep: value.keep + 1 })}>+</button>
                </div>
            </div>
        </div>
    </div>
);
};

export default AutoBackupOptions;
