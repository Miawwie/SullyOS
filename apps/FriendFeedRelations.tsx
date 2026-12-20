import React,{useState} from 'react';
import type {CharacterGroup,CharacterProfile,UserProfile} from '../types';
import FriendFeedCharacterPicker, {FriendFeedGroupedList} from './FriendFeedGroupedList';
import type {FriendFeedState} from '../utils/friendFeed';
import {updateFriendRelation} from '../utils/friendFeed';
import {activeFriendAccounts,friendAccountName,friendAccountRef,knowsFriendAccount} from '../utils/friendFeedGraph';
import FriendFeedAvatar from './FriendFeedAvatar';
import './friendFeedRelations.css';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedRelations({feed,characters,groups=[],user,onProfile,onChange=updateFriendRelation,initialOwner='user',onOwnerChange}:{feed:FriendFeedState;characters:CharacterProfile[];groups?:CharacterGroup[];user:UserProfile;onProfile?:(id:string)=>void;onChange?:typeof updateFriendRelation;initialOwner?:string;onOwnerChange?:(id:string)=>void}) {
  const { t } = useLanguage();
    const [selectedOwner,setOwner]=useState(initialOwner),[selected,setSelected]=useState(''),[preview,setPreview]=useState(false);
    const owner=selectedOwner==='user'||characters.some(c=>c.id===selectedOwner)?selectedOwner:'user';
    const [busy,setBusy]=useState(false),[error,setError]=useState('');
    const accounts=activeFriendAccounts(feed,characters),own=accounts.filter(a=>a.ownerId===owner);
    const source=own.find(a=>a.id===selected)||own[0],graph=feed.accountGraph;
    const name=(a:typeof accounts[number])=>friendAccountName(feed,a,characters,user.name);
    const ownerName=(id:string)=>id==='user'?'用户':characters.find(c=>c.id===id)?.name||'已移除角色';
    const published=new Set(feed.posts.flatMap(p=>[p,...p.comments]).map(p=>friendAccountRef(feed,p)?.id));
    const targets=accounts.filter(a=>a.ownerId!==owner&&(!preview||a.accountId==='main'||published.has(a.id)||knowsFriendAccount(feed,owner,a)||!!source&&graph?.follows[source.id]?.includes(a.id)))
        .sort((a,b)=>name(a).localeCompare(name(b),'zh-CN'));
    const characterMap=new Map(characters.map(c=>[c.id,c]));
    const targetRows=targets.map(a=>({...a,groupId:a.ownerId==='user'?'__bibi_user__':characterMap.get(a.ownerId)?.groupId,
        searchText:name(a)+(!preview?` ${ownerName(a.ownerId)}`:'')}));
    const change=async(value:Parameters<typeof updateFriendRelation>[0])=>{
        if(busy)return;setBusy(true);setError('');
        try{await onChange(value);}catch(e){setError(e instanceof Error?e.message:t('auto_40525a73'));}finally{setBusy(false);}
    };
    return <div className="ff-relations">
        <FriendFeedCharacterPicker label={t('auto_0b338001')} characters={characters} groups={groups} value={owner} includeUser disabled={busy}
            onChange={id=>{setOwner(id);onOwnerChange?.(id);setSelected('');setPreview(false);}}/>
        {own.length>1&&<label className="ff-setting-field">{t('auto_6b5d8226')}<select aria-label={t('auto_49cb603e')} value={source?.id||''} onChange={e=>setSelected(e.target.value)}>
            {own.map(a=><option value={a.id} key={a.id}>{name(a)}{a.accountId==='main'?t('auto_b6145453'):''}</option>)}
        </select></label>}
        {owner!=='user'&&<div className="ff-relation-modes" role="group" aria-label={t('auto_a0734718')}>
            <button type="button" aria-pressed={!preview} onClick={()=>setPreview(false)}>{t('auto_8744fd83')}</button>
            <button type="button" aria-pressed={preview} onClick={()=>setPreview(true)}>{tx('以 {p} 视角查看', { p: ownerName(owner) })}</button>
        </div>}
        <p className="ff-relation-caption">{preview?t('auto_3a48929d'):t('auto_1c586306')}</p>
        {error&&<p role="alert" className="friend-feed-error">{error}</p>}
        {owner==='user'&&source&&<section className="ff-preferences-section" aria-label={t('auto_e1afa4dd')}>
            <h3>{tx('谁知道「{p}」是我', { p: name(source) })}</h3>
            <p className="ff-relation-caption">{t('auto_a48fb4be')}</p>
            <FriendFeedGroupedList items={characters.map(c=>({...c,searchText:c.name}))} groups={groups} label={t('auto_9107223f')} searchLabel={tx('搜索知情角色')} disabled={busy} renderItem={char=><label className="ff-toggle-row" key={char.id}>
                <span>{char.name}</span><input type="checkbox" aria-label={t('auto_c34b383a').split('{name}').join(String(char.name)).split('{p}').join(String(name(source)))} disabled={busy} checked={knowsFriendAccount(feed,char.id,source)} onChange={e=>void change({kind:'known',viewerId:char.id,targetId:source.id,value:e.target.checked})}/>
            </label>}/>
        </section>}
        <div className="ff-relation-list" aria-label={preview?t('auto_955cab06'):t('auto_e2201c04')}>
            {source&&<h3>{preview?t('auto_a911c513').split('{p}').join(String(ownerName(owner))):t('auto_e8a4c477').split('{p}').join(String(name(source)))}</h3>}
            {source&&<FriendFeedGroupedList key={`${owner}:${preview}`} stateKey={`relations:${owner}:${preview}`} items={targetRows} groups={[{id:'__bibi_user__',name:'我',order:-1},...groups]}
                label={t('auto_a49b473c')} searchLabel={tx('搜索账号')} showGroups={!preview} disabled={busy} renderItem={a=>{
                const following=graph?.follows[source.id]?.includes(a.id)===true,back=graph?.follows[a.id]?.includes(source.id)===true,known=knowsFriendAccount(feed,owner,a);
                return <article className="ff-relation-item" key={a.id}>
                    <div className="ff-relation-person"><FriendFeedAvatar name={name(a)} avatar={a.accountId==='main'?(a.ownerId==='user'?user.avatar:characterMap.get(a.ownerId)?.avatar):undefined}/>
                        <div><strong>{name(a)}</strong><small>{preview?(known?t('auto_477802ba').split('{p}').join(String(ownerName(a.ownerId))):t('auto_b0cb6fbe')):`${ownerName(a.ownerId)} · ${a.accountId==='main'?'主号':'小号'}`}</small></div>
                        {onProfile&&!preview&&<button type="button" className="ff-setting-link" onClick={()=>onProfile(a.id)}>{t('auto_4036c56e')}</button>}
                    </div>
                    <div className="ff-relation-edges">
                        {preview?<><span>{following?t('auto_f1f896b6'):t('auto_ec6e98fe')}{following&&back?t('auto_c8d5418d'):''}</span><span>{known?t('auto_a4bd1ed4'):t('auto_d2911c5b')}</span></>:<>
                            <label><input type="checkbox" role="switch" aria-label={t('auto_82736c12').split('{p}').join(String(name(a)))} checked={following} disabled={busy} onChange={e=>void change({kind:'follow',sourceId:source.id,targetId:a.id,value:e.target.checked})}/>{following&&back?t('auto_29b6397b'):t('auto_41e913af')}</label>
                            {owner!=='user'&&<label><input type="checkbox" role="switch" aria-label={t('auto_e2361deb').split('{p}').join(String(name(a)))} checked={known} disabled={busy} onChange={e=>void change({kind:'known',viewerId:owner,targetId:a.id,value:e.target.checked})}/>{tx('知道是 {p}', { p: ownerName(a.ownerId) })}</label>}
                        </>}
                    </div>
                </article>;
            }}/>}
        </div>
        {!targets.length&&<p className="ff-relation-caption">{t('auto_2ee0c0aa')}</p>}
        {owner!=='user'&&<p className="ff-relation-caption">{t('auto_df702ec6')}</p>}
    </div>;
}
