import AwarenessSwitch from './AwarenessSwitch';
import React, { useEffect, useState } from 'react';
import { browserHolidayCache, deviceTimeZone, HOLIDAY_COUNTRIES, holidayCountryName, loadHolidayCalendar, renderUserHoliday, type HolidayCalendar, type UserHolidayConfig } from '../../utils/userHolidays';
import { getLocalDateKey } from '../../utils/localDate';
import { MALAYSIA_HOLIDAY_REGIONS, malaysiaHolidayRegion } from '../../utils/malaysiaHolidayRegions';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const countryOptions = HOLIDAY_COUNTRIES.map(c => ({ code: c.countryCode, name: c.name, label: holidayCountryName(c.countryCode) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));

export default function UserHolidaySettings({ value, onChange }: { value: UserHolidayConfig; onChange: (value: UserHolidayConfig) => void }) {
  const { t } = useLanguage();
    const [calendar, setCalendar] = useState<HolidayCalendar | null>(null);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    useEffect(() => {
        let active = true;
        setCalendar(null);
        if (!value.enabled || !value.countryCode) { setLoading(false); return; }
        setLoading(true);
        loadHolidayCalendar(value.countryCode, new Date().getFullYear(), browserHolidayCache).then(data => {
            if (active) { setCalendar(data); setLoading(false); }
        }).catch(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [value.enabled, value.countryCode]);
    const regions = value.countryCode === 'MY' ? MALAYSIA_HOLIDAY_REGIONS.map(r => r.code)
        : [...new Set(calendar?.days.flatMap(d => d.regions || []) || [])].sort();
    const today = calendar ? renderUserHoliday(value, getLocalDateKey(new Date()), calendar.days) : '';
    const needle = search.trim().toLowerCase();
    return <section className="space-y-3">
        <label className="flex items-center justify-between gap-3 text-sm font-bold text-amber-800">
            <span>{t('auto_285f807d')}</span>
            <AwarenessSwitch aria-label={t('auto_cd237695')} checked={value.enabled} onChange={e => onChange({ ...value, enabled: e.target.checked })} />
        </label>
        {value.enabled && <>
            <p className="text-xs text-amber-800/70 leading-relaxed">{t('auto_d20aec99')}</p>
            <input aria-label={t('auto_36ecfc5c')} placeholder={t('auto_8e823037')} value={search} onChange={e => setSearch(e.target.value)} className="w-full bg-white border border-amber-100 rounded-xl px-3 py-2 text-sm" />
            <select aria-label={t('auto_eddabd9d')} value={value.countryCode} onChange={e => onChange({ ...value, countryCode: e.target.value, subdivisionCode: undefined, timeZone: deviceTimeZone() })} className="w-full bg-white border border-amber-100 rounded-xl px-3 py-2 text-sm">
                <option value="">{t('auto_5e6ceae9')}</option>
                {countryOptions.filter(c => c.code === value.countryCode || c.label.toLowerCase().includes(needle) || c.name.toLowerCase().includes(needle) || c.code.toLowerCase().includes(needle)).map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
            {regions.length > 0 && <label className="block text-xs text-amber-900 space-y-1">
                <span>{value.countryCode === 'MY' ? t('auto_63bb478d') : t('auto_f96fa7ff')}</span>
                <select aria-label={t('auto_387cad1a')} value={value.subdivisionCode || ''} onChange={e => onChange({ ...value, subdivisionCode: e.target.value || undefined })} className="w-full bg-white rounded-xl px-3 py-2 text-sm">
                    <option value="">{t('auto_5a5fd8b5')}</option>
                    {value.subdivisionCode && !regions.includes(value.subdivisionCode) && <option value={value.subdivisionCode}>{tx('{subdivisionCode}（已保存）', { subdivisionCode: value.subdivisionCode })}</option>}
                    {regions.map(code => {
                        const region = value.countryCode === 'MY' ? malaysiaHolidayRegion(code) : undefined;
                        return <option key={code} value={code}>{region ? `${region.name} · ${region.english}` : code}</option>;
                    })}
                </select>
            </label>}
            <p className="text-xs text-amber-800/70 leading-relaxed">{tx('日期跟随你的设备时区（{p}），与角色时区分开。实际休息以你的排班、日程为准；角色关闭时间感知时也不会收到这条提醒。', { p: deviceTimeZone() })}</p>
            {value.countryCode && <div role="status" className="text-xs text-amber-900 leading-relaxed">
                {loading ? t('auto_8535fc8a') : calendar ? <>
                    <div>{tx('已载入 {year} 年日历', { year: calendar.year })}{value.countryCode === 'CN' ? t('auto_e677e260') : ''}</div>
                    <div className="mt-1">{today || t('auto_2de63319')}</div>
                </> : <div>{t('auto_77adf47b')}</div>}
            </div>}
            <p className="text-[10px] text-amber-800/60">{value.countryCode === 'MY'
                ? t('auto_1e069531')
                : t('auto_c2d6142d')}</p>
        </>}
    </section>;
}
