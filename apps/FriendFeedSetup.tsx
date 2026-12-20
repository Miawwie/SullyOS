import React, {useEffect, useRef, useState} from 'react';
import BibiIcon from '../components/os/BibiIcon';
import type {APIConfig, CharacterProfile, DialogueApiConfig} from '../types';
import type {FriendFeedSettings} from '../utils/friendFeedSettings';
import {resolveDialogueApi} from '../utils/characterApi';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedSetup({characters,api,appApi,settings,onApi,onCharacters,onPreferences,onWeibo,onDone,busy}: {
    characters:CharacterProfile[];api?:APIConfig;appApi?:DialogueApiConfig|null;settings:FriendFeedSettings;busy:boolean;
    onApi:()=>void;onCharacters:()=>void;onPreferences:(section:'accounts'|'interaction')=>void;onWeibo?:()=>void;onDone:()=>void;
}) {
  const { t } = useLanguage();
    const deadline=useRef(performance.now()+10_000);
    const [remaining,setRemaining]=useState(10);
    useEffect(()=>{
        const tick=()=>{const seconds=Math.max(0,Math.ceil((deadline.current-performance.now())/1000));setRemaining(seconds);return seconds;};
        const timer=setInterval(()=>{if(tick()===0)clearInterval(timer);},250);
        return()=>clearInterval(timer);
    },[]);
    const participants=characters.filter(c=>(settings.characterWeights[c.id]??10)>0);
    const ready=participants.filter(c=>{const config=resolveDialogueApi(api||{} as APIConfig,c,appApi);return !!config.baseUrl?.trim()&&!!config.model?.trim();}).length;
    const emotion=participants.filter(c=>c.emotionConfig?.enabled).length;
    return <section className="ff-setup" aria-label={t('auto_a597dc4d')}>
        <header><BibiIcon size={60}/><div><small>{t('auto_71e7f247')}</small><h2>{t('auto_a0ba669e')}</h2></div></header>
        <p>{t('auto_4e3b0307')}</p>
        <ol>
            <li><div><strong>{t('auto_4a2ca97c')}</strong><span>{appApi?t('auto_46b4c426'):t('auto_fe5a3c31')}{participants.length?t('auto_5dd27d7d').split('{ready}').join(String(ready)).split('{length}').join(String(participants.length)):t('auto_0e547933')}{tx('，尚未测试连通性。可以在这里单独选一份。')}</span></div><button type="button" onClick={onApi}>{t('auto_39d1100b')}</button></li>
            <li><div><strong>{t('auto_5744ab14')}</strong><span>{tx('当前 {length} 位角色参与。可以设置抽取权重、话题标签、小号和路人比例；权重为 0 的角色不参与抽取。', { length: participants.length })}</span></div><button type="button" onClick={characters.length?()=>onPreferences('accounts'):onCharacters}>{characters.length?t('auto_062fbc1f'):t('auto_a02d1c92')}</button></li>
            <li><div><strong>{t('auto_8f075574')}</strong><span>{tx('刷新首页、发表评论会调用一次对话 API。自主刷帖搭情绪副 API 的便车，概率 20%；当前 {emotion} 位参与角色已开启情绪功能。在自己发的图帖下接话时，评论模型会收到原帖配图；开启聊天的独立识图后，首次会逐图识别。', { emotion })}</span></div><button type="button" onClick={()=>onPreferences('interaction')}>{t('auto_9f3fc49b')}</button></li>
            {onWeibo&&<li><div><strong>{t('auto_fb060072')}</strong><span>{t('auto_9a20c096')}</span></div><button type="button" onClick={onWeibo}>{t('auto_85277c00')}</button></li>}
        </ol>
        <p className="ff-setup-note">{t('auto_e07f9c09')}</p>
        <button type="button" className="friend-feed-primary" disabled={busy||remaining>0} onClick={()=>{if(!busy&&performance.now()>=deadline.current)onDone();}}>{busy?t('auto_9ca32f98'):remaining>0?t('auto_ee6833fe').split('{remaining}').join(String(remaining)):t('auto_5ba94827')}</button>
        <small>{t('auto_b0f672e8')}</small>
    </section>;
}
