import React, {useState} from 'react';
import {createLocalId} from '../utils/localId.js';
import type {FriendFeedSettings} from '../utils/friendFeedSettings';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedUserAccounts({value,onChange,disabled}:{value:FriendFeedSettings;onChange:(value:FriendFeedSettings)=>void;disabled:boolean}) {
  const { t } = useLanguage();
    const accounts=value.userAccounts||[];
    const [confirmingRemoveId,setConfirmingRemoveId]=useState<string|null>(null);
    return <section className="ff-preferences-section" aria-label={t('auto_10e45917')}>
        <p className="friend-feed-settings-hint">{t('auto_92e330f9')}</p>
        <label className="ff-setting-field">{t('auto_f52d5dfe')}<input aria-label={t('auto_caca2532')} value={value.userNickname||''} maxLength={40} disabled={disabled} placeholder={t('auto_794c3431')} onChange={e=>onChange({...value,userNickname:e.target.value})}/></label>
        <label className="ff-setting-field">{t('auto_3df62420')}<textarea aria-label={t('auto_7bc37186')} value={value.userBio||''} maxLength={1000} rows={3} disabled={disabled} placeholder={t('auto_ef36bbc9')} onChange={e=>onChange({...value,userBio:e.target.value})}/></label>
        {accounts.map((account,index)=><fieldset className="ff-account-editor" key={account.id} disabled={disabled}>
            <legend>{tx('我的小号 {p}', { p: index+1 })}</legend>
            <label className="ff-setting-field">{t('auto_ad9e56ef')}<input aria-label={t('auto_d837ea7e').split('{p}').join(String(index+1))} value={account.name} required maxLength={40} onChange={e=>onChange({...value,userAccounts:accounts.map(a=>a.id===account.id?{...a,name:e.target.value}:a)})}/></label>
            <label className="ff-setting-field">{t('auto_283b4d9d')}<textarea aria-label={t('auto_53d3bd1e').split('{p}').join(String(index+1))} value={account.bio||''} maxLength={1000} rows={3} placeholder={t('auto_04146fb3')} onChange={e=>onChange({...value,userAccounts:accounts.map(a=>a.id===account.id?{...a,bio:e.target.value}:a)})}/></label>
            <label className="ff-setting-field">{t('auto_51dd61a8')}<input value={account.tags.join('，')} maxLength={240} placeholder={t('auto_a57668d4')} onChange={e=>onChange({...value,userAccounts:accounts.map(a=>a.id===account.id?{...a,tags:e.target.value.split(/[,，、]/).slice(0,8)}:a)})}/></label>
            {confirmingRemoveId===account.id?(
                <div className="ff-setting-actions">
                    <button className="ff-setting-button ff-setting-secondary" type="button" onClick={()=>{setConfirmingRemoveId(null);onChange({...value,userAccounts:accounts.filter(a=>a.id!==account.id)});}}>{t('auto_10eb3b72')}</button>
                    <button className="ff-setting-link" type="button" onClick={()=>setConfirmingRemoveId(null)}>{t('cancel')}</button>
                </div>
            ):(
                <button className="ff-setting-link" type="button" onClick={()=>setConfirmingRemoveId(account.id)}>{t('auto_fbf42ebc')}</button>
            )}
        </fieldset>)}
        <button className="ff-setting-button ff-setting-secondary" type="button" disabled={disabled||accounts.length>=3} onClick={()=>onChange({...value,userAccounts:[...accounts,{id:createLocalId(),name:`我的小号 ${accounts.length+1}`,bio:'',purpose:'',tags:[]}]})}>{tx('添加我的小号 · {length}/3', { length: accounts.length })}</button>
        <p className="friend-feed-settings-hint">{t('auto_381f9244')}</p>
        <p className="friend-feed-settings-hint">{t('auto_68194e0b')}</p>
    </section>;
}
