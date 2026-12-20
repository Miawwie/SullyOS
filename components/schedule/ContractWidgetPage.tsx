import AnniversaryChoices from './AnniversaryChoices';
import React, { useState } from 'react';
import { CaretDown, Check } from '@phosphor-icons/react';
import type { Anniversary } from '../../types';
import { useOS } from '../../context/OSContext';
import { availableLauncherWidgets, setWidgetConfigPatch } from '../../utils/launcherLayout';
import { usePhotoPicker } from '../launcher/widgets/PhotoWidget';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import AnniversaryWidget from '../launcher/widgets/AnniversaryWidget';
import { trackDiaryEvent } from '../../utils/analytics';
import { homeWidgetPatch, homeWidgetTheme, isSpecialHome } from '../../utils/homeWidgetPage';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

function CardAppearance({config,onSave}: {config:Readonly<Record<string,string>>; onSave:(config:Record<string,string>)=>Promise<void>}) {
  const { t } = useLanguage();
    const {addToast} = useOS();
    const {requestConfirm,confirmDialog} = useConfirmDialog();
    async function patch(value:Record<string,string>) {
        try { await onSave({...config,...value}); }
        catch { addToast(t('auto_6a08ff14'),'error'); }
    }
    const picker = usePhotoPicker(image=>void patch({image}));
    const isClassic = config.style === 'classic';
    const showAvatars = config.showAvatars === '1';
    return <div className="tc-card-rows">
        <div className="tc-card-row">
            <span className="tc-card-row-label">{t('auto_9bffe7d2')}</span>
            <div className="tc-card-seg" role="group" aria-label={t('auto_9bffe7d2')}>
                <button type="button" aria-pressed={!isClassic} onClick={() => void patch({style: 'paper'})}>{t('auto_846cba38')}</button>
                <button type="button" aria-pressed={isClassic} onClick={() => void patch({style: 'classic'})}>{t('auto_77dadf41')}</button>
            </div>
        </div>
        <div className="tc-card-row">
            <span className="tc-card-row-label">{t('auto_9a91e243')}</span>
            <button type="button" role="switch" aria-checked={showAvatars} className="tc-switch"
                onClick={() => void patch({showAvatars: showAvatars ? '' : '1'})}>
                <span className="tc-switch-thumb" />
            </button>
        </div>
        <div className="tc-card-row">
            <span className="tc-card-row-label">{t('auto_ca836f69')}<small>{config.image ? t('auto_07c896ad') : t('auto_8e45ec3e')}</small></span>
            <div className="tc-card-photo-ops">
                {config.image && <button type="button" className="tc-card-remove" onClick={async()=>{if(await requestConfirm({title:tx('移除独立配图？'),message:tx('小卡将跟随纪念日配图。'),confirmText:tx('移除')})) await patch({image:''});}}>{t('auto_2f752c00')}</button>}
                <button type="button" className="tc-card-pick" onClick={picker.open}>{config.image ? t('auto_90dcbc9c') : t('auto_89258eac')}</button>
            </div>
            {picker.input}
        </div>
        {confirmDialog}
    </div>;
}

export default function ContractWidgetPage({ events }: { events: Anniversary[] }) {
  const { t } = useLanguage();
    // 日程页只管理当前皮肤上的小卡。两个桌面可以有完全相同的实例 id。
    const { theme: stored, updateTheme, addToast } = useOS();
    const special = isSpecialHome(stored.skin);
    const theme = special ? homeWidgetTheme(stored) : stored;
    function saveCard(id:string, config:Record<string,string>) {
        const patch = setWidgetConfigPatch(theme, id, config);
        return updateTheme(special ? homeWidgetPatch(stored, patch) : patch);
    }
    const cards = availableLauncherWidgets(theme).filter(id => id.split('#')[0] === 'widget:anniversary');
    const [opened, setOpened] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    return <section className="tc-widget-page"><h2 className="tc-section">{t('auto_abca42ce')}</h2>
        {!cards.length && <p className="tc-empty">{t('auto_cfefe572')}</p>}
        {cards.map((id,index) => {
            const config = theme.launcherWidgetInstances?.[id]?.config ?? {};
            const current = config.anniversaryId || '';
            const compact = theme.launcherLayouts?.portrait?.items?.find(item => item.id === id)?.h === 1;
            const list = 'tc-card-options-' + index;
            async function choose(value: string) {
                if (saving) return;
                const next = { ...config };
                if (value) next.anniversaryId = value; else delete next.anniversaryId;
                setSaving(true);
                try {
                    await saveCard(id,next);
                    setOpened(null);
                    trackDiaryEvent('选择纪念日小卡内容',{ mode:value ? 'pinned' : 'auto' });
                } catch { addToast(t('auto_0e87b05b'),'error'); }
                finally { setSaving(false); }
            }
            const boundEvent = current ? events.find(e => e.id === current) : undefined;
            return <div className="tc-widget-setting" key={id}>
                <div className="tc-widget-stage" data-classic={config.style === 'classic' && !config.image && !boundEvent?.coverImage}>
                    <div className="tc-widget-proof" data-compact={compact}><AnniversaryWidget id={id} size={{w:2,h:compact ? 1 : 2}} config={config} editing={false} staticPreview={false}
                        onSettings={() => setOpened(id)} /></div>
                </div>
                <CardAppearance config={config} onSave={value => saveCard(id, value)} />
                <div className="tc-picker">
                    <button className="tc-picker-toggle" aria-controls={list} aria-expanded={opened === id} disabled={saving} onClick={() => setOpened(opened === id ? null : id)}>
                        <span className="tc-picker-label">
                            <strong>{tx('第 {p} 张小卡', { p: index + 1 })}</strong>
                            <small>{!current ? t('auto_33edeefc') : boundEvent ? boundEvent.title : t('auto_eb4ed7c4')}</small>
                        </span>
                        <span className="tc-picker-action">{!current ? t('auto_9741bc8c') : boundEvent ? t('auto_6ce27154') : t('auto_eb4ed7c4')} <CaretDown size={14} weight="bold" className={opened === id ? 'is-open' : ''} /></span>
                    </button>
                    {opened === id && <div id={list} role="group" aria-label={t('auto_c631e938')} className="tc-picker-list">
                        <button aria-pressed={!current} disabled={saving} onClick={()=>void choose('')}>{t('auto_33edeefc')}</button>
                        <AnniversaryChoices events={events}>{e => <button key={e.id} aria-pressed={current === e.id} disabled={saving} onClick={() => void choose(e.id)}>
                            <span>{e.title}</span>{current === e.id && <Check size={15} weight="bold" />}
                        </button>}</AnniversaryChoices>
                    </div>}
                </div>
            </div>;
        })}
    </section>;
}
