import React, {useState} from 'react';
import type {CharacterGroup, CharacterProfile} from '../types';
import FriendFeedCharacterPicker, {FriendFeedGroupedList} from './FriendFeedGroupedList';
import {createLocalId} from '../utils/localId.js';
import type {FriendFeedSettings, FriendIdentity} from '../utils/friendFeedSettings';
import FriendFeedUserAccounts from './FriendFeedUserAccounts';
import {packageHas} from '../utils/iosPackage';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

const tags = (text: string) => text.split(/[,，、\n]/).map(t => t.trim()).filter(Boolean).slice(0, 8);
export default function FriendFeedAccounts({value, onChange, characters, groups = [], disabled, section}: {
    value: FriendFeedSettings; onChange: (next: FriendFeedSettings) => void; characters: CharacterProfile[]; groups?: CharacterGroup[]; disabled: boolean; section: 'profile' | 'weights' | 'accounts';
}) {
  const { t } = useLanguage();
    const [selected, setSelected] = useState(characters[0]?.id || '');
    const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
    const char = characters.find(c => c.id === selected) || characters[0];
    const identity = value.identities[char?.id] || {tags: [], accounts: []};
    const update = (patch: Partial<FriendIdentity>) => char && onChange({...value, identities: {...value.identities, [char.id]: {...identity, ...patch}}});
    return <>
        {section === 'profile' && <FriendFeedUserAccounts value={value} onChange={onChange} disabled={disabled}/>}
        {section === 'weights' && <section className="ff-preferences-section" tabIndex={-1} aria-label={t('auto_b7133acd')}>
            <p className="friend-feed-settings-hint">{packageHas('weibo')?t('auto_19eb4a5d'):''}{tx('评论区只刷新当前帖子的讨论。每次抽一位角色、抽一种内容，只调用这位角色的 API。数值越大越容易被抽中，0 表示不参与；角色权重也用于用户评论后的接话。')}</p>
            <fieldset disabled={disabled} className="ff-weight-list"><legend>{t('auto_7346267e')}</legend>
                <FriendFeedGroupedList items={characters.map(c=>({...c,searchText:`${c.name} ${value.identities[c.id]?.nickname??''}`}))} groups={groups} label={t('auto_7346267e')} disabled={disabled} renderItem={c => <label key={c.id}><span>{c.name}</span><input aria-label={t('auto_fbf6797e').split('{name}').join(String(c.name))} type="number" min={0} max={100}
                    value={value.characterWeights[c.id] ?? 10} onChange={e => onChange({...value, characterWeights: {...value.characterWeights, [c.id]: Math.max(0, Math.min(100, Number(e.target.value)))}})}/></label>}/>
                {!characters.length && <p>{t('auto_0b918dbe')}</p>}
            </fieldset>
            <fieldset disabled={disabled} className="ff-weight-list"><legend>{t('auto_bccd324e')}</legend>
                {([['self', '角色本人'], ['related', '身边的路人 / NPC'], ['stranger', '无关的陌生网友']] as const).map(([key, label]) => <label key={key}><span>{label}</span>
                    <input aria-label={t('auto_4f215754').split('{label}').join(String(label))} type="number" min={0} max={100} disabled={key !== 'self' && !value.npcEnabled}
                        value={value.contentWeights[key]} onChange={e => onChange({...value, contentWeights: {...value.contentWeights, [key]: Math.max(0, Math.min(100, Number(e.target.value)))}})}/></label>)}
            </fieldset>
            <p className="friend-feed-settings-hint">{tx('评论可有 3–6 位路人。关闭路人串场后，只抽角色本人')}{packageHas('weibo')?t('auto_1e382b35'):''}。</p>
        </section>}
        {section === 'accounts' && <section className="ff-preferences-section" data-setup-section="accounts" tabIndex={-1} aria-label={t('auto_37f3864c')}>
            <p className="friend-feed-settings-hint">{t('auto_4f765ee2')}</p>
            {char && <><FriendFeedCharacterPicker characters={characters} groups={groups} label={t('auto_3f544c95')} value={char.id} onChange={(id) => { setSelected(id); setConfirmingRemoveId(null); }} disabled={disabled}/>
                <label className="ff-setting-field">{t('auto_08354478')}<input aria-label={t('auto_17769386')} value={identity.nickname||''} maxLength={40} disabled={disabled} placeholder={char.name} onChange={e=>update({nickname:e.target.value})}/></label>
                <label className="ff-setting-field">{t('auto_caee347c')}<textarea value={identity.bio||''} maxLength={1000} rows={2} disabled={disabled} placeholder={t('auto_44f53aa8')} onChange={e=>update({bio:e.target.value})}/></label>
                <label className="ff-setting-field">{t('auto_4e15624f')}<textarea value={identity.purpose||''} maxLength={300} rows={2} disabled={disabled} placeholder={t('auto_e737b038')} onChange={e=>update({purpose:e.target.value})}/></label>
                <label className="ff-setting-field">{t('auto_bec316d9')}<input key={`${char.id}:${identity.tags.join(',')}`} disabled={disabled} defaultValue={identity.tags.join('，')} maxLength={240}
                    placeholder={t('auto_e7938b92')} onBlur={e => update({tags: tags(e.target.value)})}/></label>
                {identity.accounts.map((account, index) => <fieldset className="ff-account-editor" key={account.id} disabled={disabled}>
                    <legend>{tx('小号 {p}', { p: index + 1 })}</legend>
                    <label className="ff-setting-field">{t('auto_ad9e56ef')}<input value={account.name} maxLength={40} required onChange={e => update({accounts: identity.accounts.map(a => a.id === account.id ? {...a, name: e.target.value} : a)})}/></label>
                    <label className="ff-setting-field">{t('auto_f204879d')}<textarea value={account.purpose} maxLength={300} rows={2} placeholder={t('auto_d09a1833')}
                        onChange={e => update({accounts: identity.accounts.map(a => a.id === account.id ? {...a, purpose: e.target.value} : a)})}/></label>
                    <label className="ff-setting-field">{t('auto_573cc329')}<textarea value={account.bio||''} maxLength={1000} rows={2} placeholder={t('auto_2f24d24f')} onChange={e=>update({accounts:identity.accounts.map(a=>a.id===account.id?{...a,bio:e.target.value}:a)})}/></label>
                    <label className="ff-setting-field">{t('auto_ae0a7afe')}<input key={account.tags.join(',')} defaultValue={account.tags.join('，')} maxLength={240} placeholder={t('auto_63b46f38')}
                        onBlur={e => update({accounts: identity.accounts.map(a => a.id === account.id ? {...a, tags: tags(e.target.value)} : a)})}/></label>
                    {confirmingRemoveId === account.id ? (
                        <div className="ff-setting-actions">
                            <button className="ff-setting-button ff-setting-secondary" type="button" onClick={() => { setConfirmingRemoveId(null); update({accounts: identity.accounts.filter(a => a.id !== account.id)}); }}>{t('auto_10eb3b72')}</button>
                            <button className="ff-setting-link" type="button" onClick={() => setConfirmingRemoveId(null)}>{t('cancel')}</button>
                        </div>
                    ) : (
                        <button className="ff-setting-link" type="button" onClick={() => setConfirmingRemoveId(account.id)}>{t('auto_fbf42ebc')}</button>
                    )}
                </fieldset>)}
                <button className="ff-setting-button ff-setting-secondary" type="button" disabled={disabled || identity.accounts.length >= 3}
                    onClick={() => update({accounts: [...identity.accounts, {id: createLocalId(), name: `未命名账号 ${identity.accounts.length + 1}`, purpose: '', tags: []}]})}>{tx('添加小号 · {length}/3', { length: identity.accounts.length })}</button>
                <p className="friend-feed-settings-hint">{t('auto_e0759130')}</p>
                <p className="friend-feed-settings-hint">{t('auto_cee834ea')}</p>
            </>}
        </section>}
    </>;
}
