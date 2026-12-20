/**
 * TA 在期待：记忆宫殿里角色正盼着的事（状态是「期待中」的那些），新的在前。2×2 列两条，4×2 列三条。
 * 角色没开记忆宫殿时不读库，显示一句占位。期待写入没有专门事件，挂载和窗口回到前台时读。点击进这个角色的记忆宫殿。
 */
import React from 'react';
import { AppID } from '../../../types';
import { useOS } from '../../../context/OSContext';
import type { LauncherWidgetProps } from '../widgetTypes';
import { WidgetAppHeader, WidgetAvatar, WidgetCard, WidgetPlaceholder, useWidgetAccent } from '../WidgetCard';
import { useWidgetCharacter } from '../widgetData';
import { useActiveAnticipations, useOpenWidgetShortcut } from '../widgetData/social';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';

const KIND = 'palaceAnticipation';

const PalaceAnticipationWidget: React.FC<LauncherWidgetProps> = ({ size, config, editing, staticPreview }) => {
  const { t } = useLanguage();
    const { openApp } = useOS();
    const char = useWidgetCharacter(config);
    const openShortcut = useOpenWidgetShortcut();
    const accent = useWidgetAccent(AppID.MemoryPalace);
    const enabled = staticPreview || !!char?.memoryPalaceEnabled;
    const list = useActiveAnticipations(enabled ? char?.id : undefined, staticPreview);

    if (!char) {
        return (
            <WidgetCard kind={KIND} size={size} label={t('auto_7cf8b2dd')} editing={editing} onClick={() => openApp(AppID.Character)}
                className="flex flex-col items-center justify-center gap-2 p-4 text-center">
                <WidgetAvatar char={null} className="w-10 h-10 text-base" />
                <WidgetPlaceholder>{t('auto_e1aa9d66')}</WidgetPlaceholder>
            </WidgetCard>
        );
    }

    const wide = size.w >= 4;
    const shown = list?.slice(0, wide ? 3 : 2) || [];
    const more = list ? list.length - shown.length : 0;
    const body = !enabled
        ? <WidgetPlaceholder>{t('auto_0d5b4977')}</WidgetPlaceholder>
        : list === undefined
            ? null
            : !list.length
                ? <WidgetPlaceholder>{t('auto_f43fba49')}</WidgetPlaceholder>
                : (
                    <span className="flex flex-col">
                        {shown.map((text, index) => (
                            <span key={index} className="sully-widget-row flex items-start gap-2 min-w-0 py-1 border-t first:border-t-0"
                                style={{ borderColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}>
                                <span className="shrink-0 mt-[0.45em] w-1.5 h-1.5 rounded-full" style={{ background: accent ?? 'currentColor' }} aria-hidden="true" />
                                <span className={`sully-widget-text flex-1 min-w-0 text-[12px] leading-snug break-words ${wide ? 'line-clamp-1' : 'line-clamp-2'}`}>{text}</span>
                            </span>
                        ))}
                    </span>
                );

    return (
        <WidgetCard kind={KIND} size={size} editing={editing}
            onClick={() => openShortcut({ appId: AppID.MemoryPalace, characterId: char.id })}
            className="flex flex-col gap-1.5 p-3.5">
            <WidgetAppHeader app={AppID.MemoryPalace} title={t('auto_b4e4a56b').split('{name}').join(String(char.name))}
                right={more > 0 ? <span className="sully-widget-meta shrink-0 text-[10px] font-semibold opacity-60 tabular-nums">{tx('还有 {more} 件', { more })}</span> : undefined} />
            <span className="flex-1 min-h-0 flex flex-col justify-center">{body}</span>
        </WidgetCard>
    );
};

export default PalaceAnticipationWidget;
