import React, {useEffect, useState} from 'react';
import {CaretDown} from '@phosphor-icons/react';
import type {CharacterGroup, CharacterProfile} from '../types';
import FriendFeedAccounts from './FriendFeedAccounts';
import {FriendFeedTikHubSettings} from './FriendFeedTikHub';
import {defaultFriendFeedSettings, DEFAULT_FRIEND_FEED_PROMPT, DEFAULT_FRIEND_NPC_PROMPT, type FriendFeedSettings} from '../utils/friendFeedSettings';
import type {PreferenceSection} from './FriendFeedSettingsMenu';
import {IS_IOS_PACKAGE} from '../utils/iosPackage';
import { useLanguage } from '../context/LanguageContext';

export default function FriendFeedPreferences({value, onChange, disabled, embedded = false, characters = [], groups = [], section}: {
    value: FriendFeedSettings; onChange: (next: FriendFeedSettings) => void; disabled: boolean; embedded?: boolean; characters?: CharacterProfile[]; groups?: CharacterGroup[]; section: PreferenceSection;
}) {
  const { t } = useLanguage();
    const [confirmingAction, setConfirmingAction] = useState<null | 'npcPrompt' | 'all'>(null);
    useEffect(() => { setConfirmingAction(null); }, [section]);
    const change = (patch: Partial<FriendFeedSettings>) => onChange({...value, ...patch});
    return <div className="ff-preferences">
        {section === 'appearance' && <section className="ff-preferences-section" aria-label={t('auto_4373b82f')}>
        {embedded ? <p className="friend-feed-home-theme">{t('auto_038b2c73')}</p> : <fieldset className="friend-feed-theme-options" disabled={disabled}><legend>{t('auto_31472ea4')}</legend>
            <div>{([
                ['island', '森间手记', '奶油纸与薄荷绿'],
                ['moments', IS_IOS_PACKAGE ? '白底留言' : '微信朋友圈', '熟悉的头像与留言'],
                ['insta', IS_IOS_PACKAGE ? '黑白特写' : 'Ins 风格', '黑白界面，日常特写'],
                ['journal', '蓝墨杂志', '钴蓝刊头与黑字短讯'],
                ['weibo', IS_IOS_PACKAGE ? '暖橙新鲜事' : '微博风格', '暖橙导航，熟悉的新鲜事'],
                ['twitter', IS_IOS_PACKAGE ? '蓝白时间线' : '推特风格', '蓝白时间线，轻快短动态'],
            ] as const).map(([theme, label, hint]) => <label key={theme} data-sample={theme}>
                <input type="radio" name="feed-theme" value={theme} checked={value.theme === theme} onChange={() => change({theme})}/>
                <span className="friend-feed-theme-sample" aria-hidden="true"><i className="sample-cover"/><i className="sample-face"/><i className="sample-copy"/><i className="sample-note"/></span>
                <strong>{label}</strong><small>{hint}</small>
            </label>)}</div>
        </fieldset>}
        <fieldset className="friend-feed-layout-options" disabled={disabled}><legend>{t('auto_ac303ffa')}</legend>
            <div>{([
                ['paper', '舒展', '保留主题原有排版'],
                ['timeline', '时间线', '顺着时间往下看'],
                ['compact', '紧凑', '一屏多看几条'],
            ] as const).map(([layout, label, hint]) => <label key={layout}>
                <input type="radio" name="feed-layout" value={layout} checked={value.layout === layout} onChange={() => change({layout})}/>
                <span className={`friend-feed-layout-sample sample-${layout}`} aria-hidden="true"><i/><i/><i/></span>
                <strong>{label}</strong><small>{hint}</small>
            </label>)}</div>
        </fieldset>
        <fieldset className="friend-feed-font-options" disabled={disabled}><legend>{t('auto_76cbea4d')}</legend>
            <div>{([14, 16, 18] as const).map((fontSize, i) => <label key={fontSize}>
                <input type="radio" name="feed-font-size" checked={value.fontSize === fontSize} onChange={() => change({fontSize})}/>
                <span>{['标准', '舒展', '大字'][i]}</span>
            </label>)}</div>
        </fieldset>
        <label className="ff-toggle-row"><span>{t('auto_78a654ab')}<small>{t('auto_25aa93e1')}</small></span><input type="checkbox" checked={value.showCover} disabled={disabled}
            onChange={e => change({showCover: e.target.checked})}/></label>
        <div className="friend-feed-layout-preview" aria-label={t('auto_9c006519')}><small>{t('auto_9c006519')}</small>
            <article className="friend-feed-post"><div className="friend-feed-post-heading"><span className="friend-feed-avatar">{t('auto_6cca7a3e')}</span><div><strong>{t('auto_85b6a0bb')}</strong><time>{t('auto_9e636642')}</time></div></div>
                <p className="friend-feed-post-body">{t('auto_e21656f1')}<br/>{t('auto_222f4de5')}</p>
                <div className="friend-feed-comments"><p><strong>{t('auto_57f92d23')}</strong>{t('auto_ab60be8c')}</p></div>
            </article>
        </div>
        </section>}
        {section === 'interaction' && <section className="ff-preferences-section" data-setup-section="interaction" tabIndex={-1} aria-label={t('auto_839f4f2d')}>
        <p className="friend-feed-settings-hint">{t('auto_33cb5264')}</p>
        <label className="ff-toggle-row"><span>{t('auto_53717d77')}<small>{t('auto_b3609b98')}</small></span><input type="checkbox" checked={value.npcEnabled} disabled={disabled}
            onChange={e => change({npcEnabled: e.target.checked})}/></label>
        <label className="ff-setting-field">{t('auto_7a22aad1')}<textarea value={value.interactionPrompt} disabled={disabled} rows={5} maxLength={3000}
            placeholder={DEFAULT_FRIEND_FEED_PROMPT} onChange={e => change({interactionPrompt: e.target.value})}/></label>
        <p className="friend-feed-settings-hint">{t('auto_89c63f75')}</p>
        <details className="ff-disclosure ff-npc-prompt"><summary><span>{t('auto_86a2cc1b')}</span><CaretDown size={16} aria-hidden="true"/></summary>
            <div className="ff-disclosure-body">
            <p className="friend-feed-settings-hint">{t('auto_b6e19179')}</p>
            <label className="ff-setting-field">{t('auto_b9900c6a')}<textarea value={value.npcPrompt} disabled={disabled} rows={9} maxLength={3000} placeholder={DEFAULT_FRIEND_NPC_PROMPT} onChange={e=>change({npcPrompt:e.target.value})}/></label>
            {confirmingAction === 'npcPrompt' ? (
                <div className="ff-setting-actions">
                    <button type="button" className="ff-setting-button ff-setting-secondary" disabled={disabled} onClick={()=>{setConfirmingAction(null);change({npcPrompt:DEFAULT_FRIEND_NPC_PROMPT});}}>{t('auto_56ec2b9e')}</button>
                    <button type="button" className="ff-setting-link" disabled={disabled} onClick={()=>setConfirmingAction(null)}>{t('cancel')}</button>
                </div>
            ) : (
                <button type="button" className="ff-setting-link" disabled={disabled} onClick={()=>setConfirmingAction('npcPrompt')}>{t('auto_d576dcae')}</button>
            )}
            </div>
        </details>
        </section>}
        {section === 'content' && <section className="ff-preferences-section" aria-label={t('auto_bed1dbd9')}>
            <label className="ff-toggle-row"><span>{t('auto_78989220')}<small>{t('auto_c32c89f1')}</small></span><input type="checkbox" disabled={disabled} checked={value.realContentEnabled} onChange={e => change({realContentEnabled: e.target.checked})}/></label>
            <label className="ff-toggle-row"><span>{t('auto_2ec6211d')}<small>{t('auto_65dfdfaf')}</small></span><input type="checkbox" disabled={disabled} checked={value.shareImagesEnabled} onChange={e=>change({shareImagesEnabled:e.target.checked})}/></label>
            <label className="ff-toggle-row"><span>{t('auto_32d71620')}<small>{t('auto_f4c358f5')}</small></span><input type="checkbox" disabled={disabled} checked={value.hideRealPosts} onChange={e => change({hideRealPosts: e.target.checked})}/></label>
        </section>}
        {(section === 'profile' || section === 'weights' || section === 'accounts') && <FriendFeedAccounts section={section} value={value} onChange={onChange} characters={characters} groups={groups} disabled={disabled}/>}
        {section === 'advanced' && <><FriendFeedTikHubSettings/>
        {confirmingAction === 'all' ? (
            <div className="ff-setting-actions">
                <button type="button" className="ff-setting-button ff-setting-secondary" disabled={disabled} onClick={() => { setConfirmingAction(null); onChange({...defaultFriendFeedSettings(),userNickname:value.userNickname,userBio:value.userBio,userAccounts:value.userAccounts,weiboProfile:value.weiboProfile,identities:value.identities,coverImages:value.coverImages, ...(embedded ? {theme: value.theme} : {})}); }}>{t('auto_d15cc80d')}</button>
                <button type="button" className="ff-setting-link" disabled={disabled} onClick={() => setConfirmingAction(null)}>{t('cancel')}</button>
            </div>
        ) : (
            <button type="button" className="friend-feed-reset" disabled={disabled} onClick={() => setConfirmingAction('all')}>{t('auto_1ee21ad2')}</button>
        )}
        <p className="friend-feed-settings-hint">{t('auto_f1b5b2eb')}</p></>}
    </div>;
}
