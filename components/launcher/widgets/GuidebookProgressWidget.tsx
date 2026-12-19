/**
 * 攻略进度：某个角色最近一局攻略本。好感从开局到现在的变化、第几回合；结束了显示结局卡的标题。
 * 只有 2×2。点击打开攻略本。
 */
import React from 'react';
import { AppID } from '../../../types';
import { useOS } from '../../../context/OSContext';
import type { LauncherWidgetProps } from '../widgetTypes';
import { WidgetAppHeader, WidgetAvatar, WidgetCard, WidgetPlaceholder, useWidgetAccent } from '../WidgetCard';
import { useWidgetCharacter } from '../widgetData';
import { useGuidebookProgress } from '../widgetData/archive';
import { useLanguage } from '../../../context/LanguageContext';

const KIND = 'guidebookProgress';
const DIVIDER: React.CSSProperties = { borderColor: 'color-mix(in srgb, currentColor 14%, transparent)' };

const GuidebookProgressWidget: React.FC<LauncherWidgetProps> = ({ size, config, editing, staticPreview }) => {
  const { t } = useLanguage();
    const { openApp } = useOS();
    const char = useWidgetCharacter(config);
    const view = useGuidebookProgress(char?.id, staticPreview);
    const accent = useWidgetAccent(AppID.Guidebook);

    if (!char) {
        return (
            <WidgetCard kind={KIND} size={size} label={t('auto_7cf8b2dd')} editing={editing} onClick={() => openApp(AppID.Character)}
                className="flex flex-col items-center justify-center gap-2 p-4 text-center">
                <WidgetAvatar char={null} className="w-10 h-10 text-base" />
                <WidgetPlaceholder>{t('auto_e1aa9d66')}</WidgetPlaceholder>
            </WidgetCard>
        );
    }

    const open = () => openApp(AppID.Guidebook);
    const header = <WidgetAppHeader app={AppID.Guidebook} title={char.name} />;

    if (!view) {
        return (
            <WidgetCard kind={KIND} size={size} label={t('auto_0f40f04a').split('{name}').join(String(char.name))} editing={editing} onClick={open}
                className="flex flex-col gap-2 p-3.5">
                {header}
                {view === null && <WidgetPlaceholder className="flex-1 flex items-center">{t('auto_16b87cef')}</WidgetPlaceholder>}
            </WidgetCard>
        );
    }

    return (
        <WidgetCard kind={KIND} size={size} editing={editing} onClick={open}
            className="flex flex-col gap-1 p-3.5">
            {header}
            <span className="sully-widget-label block mt-1 text-[10.5px] font-semibold opacity-65">{t('auto_5c8bf670')}</span>
            <span className="sully-widget-value flex items-baseline gap-1.5 leading-none tabular-nums">
                <span className="text-[14px] font-semibold opacity-60">{view.initialAffinity}</span>
                <span className="text-[12px] opacity-50">→</span>
                <span className="text-[28px] font-bold" style={{ color: accent }}>{view.currentAffinity}</span>
            </span>
            <span className="flex-1" />
            <span className="sully-widget-row flex items-baseline gap-2 min-w-0 pt-1.5 border-t" style={DIVIDER}>
                {view.ended ? (
                    <>
                        <span className="sully-widget-label shrink-0 text-[10.5px] font-semibold opacity-65">{t('auto_2de9b97a')}</span>
                        <span className="sully-widget-text flex-1 min-w-0 truncate text-right text-[12px] font-semibold">{view.endTitle || t('auto_20391328')}</span>
                    </>
                ) : (
                    <>
                        <span className="sully-widget-label shrink-0 text-[10.5px] font-semibold opacity-65">{t('auto_52d27a21')}</span>
                        <span className="sully-widget-value flex-1 min-w-0 truncate text-right text-[13px] font-semibold tabular-nums">{view.round}/{view.maxRounds}</span>
                    </>
                )}
            </span>
        </WidgetCard>
    );
};

export default GuidebookProgressWidget;
