/**
 * 今天是什么日子：今天是节日就显示节日名，不是就显示「距离 XX 还有 N 天」。
 * 节日表和角色提示词里用的是同一份（公历节日 + 2026–2035 的农历节日），不显示完整农历日期。按设备时区，跨过午夜自动换天。
 * 点击打开时光契约。
 */
import React, { useMemo } from 'react';
import { CalendarBlank } from '@phosphor-icons/react';
import { AppID } from '../../../types';
import { useOS } from '../../../context/OSContext';
import type { LauncherWidgetProps } from '../widgetTypes';
import { WidgetCard, WidgetPlaceholder } from '../WidgetCard';
import { useLocalDateKey } from '../../../hooks/useLocalDateKey';
import { formatSpecialDayHeading, specialDayInfo } from '../../../utils/launcherWidgetData/extra';
import { SystemWidgetHeader } from './ExtraWidgetParts';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';

const KIND = 'todaySpecial';

const TodaySpecialWidget: React.FC<LauncherWidgetProps> = ({ size, editing }) => {
  const { t } = useLanguage();
    const { openApp } = useOS();
    const todayKey = useLocalDateKey();
    const { today, next } = useMemo(() => specialDayInfo(todayKey), [todayKey]);
    const compact = size.h < 2;
    const header = <SystemWidgetHeader icon={<CalendarBlank className="w-full h-full" weight="bold" />} title={formatSpecialDayHeading(todayKey)} />;
    const open = () => openApp(AppID.Schedule);

    if (compact) {
        return (
            <WidgetCard kind={KIND} size={size} editing={editing} onClick={open} className="flex flex-col justify-center gap-1 px-3.5">
                {header}
                {today.length ? (
                    <span className="sully-widget-value block text-[16px] font-bold truncate">{tx('今天是{p}', { p: today.join('、') })}</span>
                ) : next ? (
                    <span className="sully-widget-row flex items-baseline gap-1 min-w-0">
                        <span className="sully-widget-label flex-1 min-w-0 truncate text-[11px] font-semibold opacity-65">{tx('距离{name}还有', { name: next.name })}</span>
                        <span className="sully-widget-value shrink-0 text-[20px] font-bold leading-none tabular-nums">{next.days}</span>
                        <span className="sully-widget-label shrink-0 text-[11px] font-semibold opacity-65">{t('auto_c3304d1e')}</span>
                    </span>
                ) : <WidgetPlaceholder>{t('auto_298c4521')}</WidgetPlaceholder>}
            </WidgetCard>
        );
    }

    return (
        <WidgetCard kind={KIND} size={size} editing={editing} onClick={open} className="flex flex-col p-3.5">
            {header}
            {today.length ? (
                <>
                    <span className="sully-widget-label block mt-2 text-[11px] font-semibold opacity-65">{t('auto_f719544a')}</span>
                    <span className="sully-widget-value block text-[24px] font-bold leading-tight line-clamp-2 break-words">{today.join('、')}</span>
                    <span className="flex-1" />
                    {next && <span className="sully-widget-meta block text-[10.5px] opacity-60 truncate">{tx('下一个：{name}，{days} 天后', { name: next.name, days: next.days })}</span>}
                </>
            ) : next ? (
                <>
                    <span className="sully-widget-label block mt-2 text-[11px] font-semibold opacity-65">{t('auto_b3480678')}</span>
                    <span className="sully-widget-title block text-[16px] font-bold leading-snug truncate">{next.name}</span>
                    <span className="flex-1" />
                    <span className="flex items-baseline gap-1 leading-none">
                        <span className="sully-widget-label text-[11px] font-semibold opacity-65">{t('auto_1cb39e38')}</span>
                        <span className="sully-widget-value text-[34px] font-bold tabular-nums">{next.days}</span>
                        <span className="sully-widget-label text-[11px] font-semibold opacity-65">{t('auto_c3304d1e')}</span>
                    </span>
                </>
            ) : <WidgetPlaceholder className="mt-2">{t('auto_298c4521')}</WidgetPlaceholder>}
        </WidgetCard>
    );
};

export default TodaySpecialWidget;
