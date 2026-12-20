import {COLLABORATION_UI_THEMES} from '../../features/collaboration/appearance';
import {AVATAR_FRAME_TARGETS,setAvatarFrameSlot,type AvatarFrameTarget} from '../../utils/avatarFrameTarget';
import type {WardrobeUsageReader} from '../../utils/wardrobeUsage';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import Switch from '../os/Switch';
import {MEETING_APPEARANCES} from '../../utils/meetingAppearance';
import {PROFILE_SELECTORS} from '../../utils/chatProfileAppearance';
import CssCodeEditor from './CssCodeEditor';
import AvatarFrameImageEditor from './AvatarFrameImageEditor';
import {trackBeauty,trackWhiteboxSave} from '../../utils/beautyAnalytics';
import OutfitCollection from './OutfitCollection';
import {usePreviewDraft} from '../../hooks/usePreviewDraft';
import {JOURNAL_APPEARANCE_PRESETS} from '../../utils/journalAppearance';
import {SCHEDULE_CARD_PRESETS} from '../../utils/scheduleAppearance';
import {embeddedWhiteboxParts,mergeWhiteboxSelection,withdrawWhiteboxParts,type WhiteboxPart} from '../../utils/whiteboxParts';
import {keepBubbleFrames} from '../../utils/bubbleAvatarFrames';
import {parseWhiteboxSound,stripWhiteboxSoundDirective} from '../../utils/whiteboxSound';
import React,{useMemo,useState} from 'react';
import {createPortal,flushSync} from 'react-dom';
import {type DecorationPreset,LAYOUT_DEFAULTS,validateDecoration} from '../../utils/chatDecoration';
import {canEditDecoration,canUpdateDecorationOriginal,remixOrigin,readDecorationOrigin,saveLibraryDecoration,saveLibraryDecorationWithList,type LibraryDecoration,deleteLibraryDecoration,combineDecorationOrigins,type DecorationOrigin} from '../../utils/decorationLibrary';
import BeautyConfirmDialog from '../share/BeautyConfirmDialog';
import BeautyPresetPreview from '../share/BeautyPresetPreview';
import type {WardrobeEntry} from '../appearance/BeautyWardrobe';
import ChatLayoutSettings from './ChatLayoutSettings';
import {ChatAvatarControls} from './ChatFineTunePanel';
import {WHITEBOX_AI_PROMPT} from '../../utils/chatWhitebox';
import {PRESET_THEMES} from './ChatConstants';
import WhiteboxSoundEditor from './WhiteboxSoundEditor';
import DecorationPresetThumb,{DecorationMiniPreview} from './DecorationPresetThumb';
import type {ChatAvatarChoice,OSTheme} from '../../types';
import './DecorationDraftEditor.css';
import {DECORATION_WORKSHOPS,workshopCss,replaceWorkshopCss,projectWorkshopPreset,checkWorkshopCss,workshopPrompt,type DecorationWorkshop} from '../../utils/decorationWorkshop';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
type Shelf=DecorationWorkshop;
const shelves=DECORATION_WORKSHOPS;
interface Props {getUsage?:WardrobeUsageReader;outfits?:WardrobeEntry[];onOutfitsChange?:()=>Promise<void>;preset:DecorationPreset;origin:DecorationOrigin;initialOrigins?:Record<string,DecorationOrigin>;originalKey?:string;theme:OSTheme;sources:WardrobeEntry[];onOpenWorkshop:()=>void;onClose:()=>void;onSaved:(preset:LibraryDecoration,list:LibraryDecoration[])=>void;onShareSaved?:(id:string)=>Promise<void>;maker?:Shelf;characterName?:string;onApply?:(preset:DecorationPreset,origin:DecorationOrigin)=>void|Promise<void>
 onPersonalAvatarChange?:(choice:ChatAvatarChoice)=>void;
}
export default function DecorationDraftEditor({getUsage,outfits=[],onOutfitsChange,preset,origin,initialOrigins,originalKey,theme,sources,onOpenWorkshop,onClose,onSaved,onShareSaved,maker,characterName,onApply,onPersonalAvatarChange}:Props){
  const { t } = useLanguage();
 const [draft,setDraft]=useState(()=>structuredClone(preset));
 const [extraCss,setExtraCss]=useState('');
 const [origins,setOrigins]=useState<Record<string,DecorationOrigin>>(()=>initialOrigins!==undefined?{...initialOrigins}:Object.fromEntries(Object.keys(preset.parts).map(key=>[key,origin])));
 const [labels,setLabels]=useState<Partial<Record<Shelf,string>>>({});
 const [avatarShelfTarget,setAvatarShelfTarget]=useState<AvatarFrameTarget>('both');
 const [avatarSideLabels,setAvatarSideLabels]=useState<{user?:string;ai?:string}>({});
 const [outfitOpen,setOutfitOpen]=useState(false);const [deleteOutfit,setDeleteOutfit]=useState<WardrobeEntry|null>(null);
 const [sideOpen,setSideOpen]=useState(false);const [saveOpen,setSaveOpen]=useState(false);
 const [layoutOpen,setLayoutOpen]=useState(false);
 const [personalAvatar,setPersonalAvatar]=useState<ChatAvatarChoice>();
 const [editCurrentPsyche,setEditCurrentPsyche]=useState(false);
 const [category,setCategory]=useState<Shelf>(maker||'whitebox');
 const [shelf,setShelf]=useState<Shelf|null>(null);
 const [query,setQuery]=useState('');const [page,setPage]=useState(0);
 const canOverwriteOriginal=Boolean(originalKey&&canUpdateDecorationOriginal(origin));
 const [update,setUpdate]=useState(canOverwriteOriginal);const [loadedOutfit,setLoadedOutfit]=useState<{id:string;canUpdate:boolean}|null>(null);const [updateOutfit,setUpdateOutfit]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const combinedOrigin=useMemo(()=>combineDecorationOrigins(Object.values(origins)),[origins]);
 useLocalBackHandler(()=>{
   if(busy)return true;
   if(editCurrentPsyche)setEditCurrentPsyche(false);
   else if(saveOpen)setSaveOpen(false);
   else if(layoutOpen)setLayoutOpen(false);
   else if(outfitOpen)setOutfitOpen(false);
   else if(sideOpen)setSideOpen(false);
   else if(shelf)setShelf(null);
   else onClose();
   return true;
 }, 30);
 const locked=!canEditDecoration(combinedOrigin);
 const personalOnly=locked&&!maker&&!!onPersonalAvatarChange;
 const applyPersonalAvatar=(patch:ChatAvatarChoice)=>{
   const layout={...LAYOUT_DEFAULTS,...draft.parts.layout,...personalAvatar,...patch};
   const choice={chatAvatarLayoutManual:true,chatAvatarPlacement:layout.chatAvatarPlacement,chatAvatarVisibility:layout.chatAvatarVisibility,chatSnapToEdge:layout.chatSnapToEdge};
   onPersonalAvatarChange?.(choice);
   setPersonalAvatar(choice);
 };
 const backgroundBlock=/\/\* sully-composer:background \*\/\n?([\s\S]*?)\/\* end-sully-composer:background \*\//;
 const categoryCss=workshopCss(draft,category);
 const setCategoryCss=(css:string)=>setDraft(old=>{
   if(category==='date'||category==='story')return {...old,parts:{[category]:{preset:'novel',...old.parts[category],customCss:css}}};
   if(category==='collaboration')return {...old,parts:{collaboration:{uiTheme:'sully',avatarMode:'theme',avatarStyle:'circle',...old.parts.collaboration,customCss:css}}};
   if(category==='profile')return {...old,parts:{...old.parts,profile:{customCss:css}}};
   if(category==='journal')return {...old,parts:{...old.parts,journal:{...old.parts.journal,customCss:css}}};
   if(category==='schedule')return {...old,parts:{...old.parts,schedule:{...old.parts.schedule,customCss:css}}};
   if(category==='bubbles')return {...old,parts:{...old.parts,bubbles:{...(old.parts.bubbles||structuredClone(PRESET_THEMES.default)),customCss:css}}};
   if(category==='psyche')return {...old,parts:{...old.parts,psyche:{styleId:'echo',...old.parts.psyche,customCss:css}}};
   if(category==='background'||category==='avatar')return {...old,parts:{...old.parts,css:replaceWorkshopCss(old.parts.css||'',category,css)}};
   return {...old,parts:{...old.parts,css}};
 });
 const preview=useMemo(()=>({...draft,parts:{...draft.parts,...(extraCss.trim()?{css:[draft.parts.css,extraCss].filter(Boolean).join('\n')}: {})}}),[draft,extraCss]);
 const settledPreview=usePreviewDraft(preview,!!maker);
 const renderedPreview=personalOnly&&personalAvatar?{...settledPreview,parts:{...settledPreview.parts,layout:{...settledPreview.parts.layout,...personalAvatar}}}:settledPreview;
 const save=async(apply=false,share=false)=>{if(busy)return;
   let saveStage:'validation'|'write'|'done'='validation';
   if(maker==='whitebox')trackWhiteboxSave('start');
   // Release both WebKit previews before validating the current CSS and writing the library.
   if(maker==='whitebox')flushSync(()=>setBusy(true));else setBusy(true);
   setError('');try{
   if(!canEditDecoration(combinedOrigin))throw Error('作者禁止二改');
   if(share&&combinedOrigin.allowRedistribute===false)throw Error('作者禁止二次传播，这份作品不能投稿分享');
   if(!draft.name.trim())throw Error('请填写预设名称');
   const checkedCss=maker?checkWorkshopCss(maker,maker==='whitebox'?preview.parts.css||'':categoryCss):undefined;
   if(maker==='avatar'&&!categoryCss.trim())throw Error('请先选择头像框图片或填写头像框 CSS');
   const result=maker?projectWorkshopPreset({...preview,name:draft.name.trim()},maker):{...preview,name:draft.name.trim()};
   if(maker==='whitebox')result.parts.css=checkedCss;
   if(apply&&onApply){await onApply(result,combinedOrigin);return;}
   saveStage='write';
   const {item,list}=await saveLibraryDecorationWithList(result,remixOrigin(combinedOrigin),update?originalKey:undefined,maker?undefined:'outfit');
   saveStage='done';
   trackBeauty('save',maker||'outfit');
   if(share&&onShareSaved)await onShareSaved(item._libraryId);else onSaved(item,list);
 }catch(e){
   if(maker==='whitebox'&&saveStage!=='done')trackWhiteboxSave(saveStage);
   setError(e instanceof Error?e.message:t('auto_40525a73'));
 }finally{setBusy(false);}};
 const choose=async(entry:WardrobeEntry)=>{if(!shelf)return;setBusy(true);setError('');try{
   const nextOrigin=await readDecorationOrigin(await entry.attributionKey());
   if(!canEditDecoration(nextOrigin))throw Error('作者禁止二改，请回到装扮库整套应用这份作品。');
   const next=validateDecoration(await (entry.readLocal || entry.read)());
   const embedded=embeddedWhiteboxParts(next.parts.css||'');
   const frameParts=(['user','ai'] as const).filter(side=>(shelf==='whitebox'&&embedded.has(side==='user'?'avatar:user':'avatar:ai')) || next.parts.bubbles?.[side].avatarDecoration);
   const included=[...Object.keys(next.parts),...embedded];
   if(shelf==='whitebox'){
    setDraft(old=>{
     const personalReading={
      ...(old.parts.layout?.chatBubbleFontSize!==undefined?{chatBubbleFontSize:old.parts.layout.chatBubbleFontSize}:{}),
      ...(old.parts.layout?.chatBubbleLineHeight!==undefined?{chatBubbleLineHeight:old.parts.layout.chatBubbleLineHeight}:{}),
      ...(old.parts.layout?.chatEmojiSize!==undefined?{chatEmojiSize:old.parts.layout.chatEmojiSize}:{}),
      ...(old.parts.layout?.chatHideHeaderBuffs!==undefined?{chatHideHeaderBuffs:old.parts.layout.chatHideHeaderBuffs}:{}),
      ...(old.parts.layout?.chatHideToolTrace!==undefined?{chatHideToolTrace:old.parts.layout.chatHideToolTrace}:{}),
     };
     const parts={...old.parts,...next.parts,layout:{...LAYOUT_DEFAULTS,...personalReading,...next.parts.layout}};
     for(const part of embedded){
      if(part!=='avatar:user'&&part!=='avatar:ai'&&part!=='layout'&&next.parts[part]===undefined)delete parts[part];
     }
     const chosen=Object.keys(next.parts).filter(key=>key!=='css'&&key!=='sound') as WhiteboxPart[];
     const pair=next.parts.layout&&next.parts.bubbles&&frameParts.length>0;
     parts.css=mergeWhiteboxSelection(stripWhiteboxSoundDirective(old.parts.css),next.parts.css||'',pair?[...chosen,'avatar:user','avatar:ai']:chosen);
     const sound=parseWhiteboxSound(next.parts.css);
     if(sound && next.parts.sound===undefined)parts.sound=sound;
     const baseBubble=next.parts.bubbles||PRESET_THEMES.default;
     parts.bubbles=keepBubbleFrames(baseBubble,old.parts.bubbles,pair?['user','ai']:frameParts);
     return {...old,parts};
    });
   }
   else if(shelf==='avatar'){
    const css=workshopCss(next,'avatar');
    const fields=['avatarDecoration','avatarDecorationX','avatarDecorationY','avatarDecorationScale','avatarDecorationRotate'] as const;
    if(maker){
     setDraft(old=>{const bubbles=structuredClone(old.parts.bubbles||PRESET_THEMES.default);if(next.parts.bubbles)for(const side of ['user','ai'] as const)for(const field of fields)(bubbles[side] as any)[field]=next.parts.bubbles[side][field];return {...old,parts:{...old.parts,...(next.parts.bubbles?{bubbles}:{}),css:replaceWorkshopCss(old.parts.css||'','avatar',css)}};});
    }else{
     const hasBubbleFrame=Boolean(next.parts.bubbles?.user.avatarDecoration||next.parts.bubbles?.ai.avatarDecoration);
     if(!css.trim()&&!hasBubbleFrame)throw Error('这份预设没有头像框');
     const targetSides=avatarShelfTarget==='both'?(['user','ai'] as const):([avatarShelfTarget] as const);
     setDraft(old=>{
      let bubbles=old.parts.bubbles?structuredClone(old.parts.bubbles):undefined;
      if(css.trim()){
       if(bubbles)for(const side of targetSides)for(const field of fields)delete (bubbles[side] as any)[field];
       return {...old,parts:{...old.parts,...(bubbles?{bubbles}:{}),css:setAvatarFrameSlot(withdrawWhiteboxParts(old.parts.css||'',targetSides.map(side=>side==='user'?'avatar:user':'avatar:ai')),avatarShelfTarget,css)}};
      }
      bubbles=bubbles||structuredClone(PRESET_THEMES.default);
      if(next.parts.bubbles){
       for(const side of targetSides){
        const sourceSide=next.parts.bubbles[side].avatarDecoration?next.parts.bubbles[side]:avatarShelfTarget!=='both'?(next.parts.bubbles.ai.avatarDecoration?next.parts.bubbles.ai:next.parts.bubbles.user):next.parts.bubbles[side];
        for(const field of fields){if(sourceSide[field]!==undefined)(bubbles[side] as any)[field]=sourceSide[field];else delete (bubbles[side] as any)[field];}
       }
      }
      return {...old,parts:{...old.parts,bubbles,css:setAvatarFrameSlot(withdrawWhiteboxParts(old.parts.css||'',targetSides.map(side=>side==='user'?'avatar:user':'avatar:ai')),avatarShelfTarget,'')}};
     });
    }
   }
   else if(shelf==='background'){
    const cssBlock=(next.parts.css||'').match(backgroundBlock)?.[0];
    if(!next.parts.background&&!cssBlock)throw Error('这份预设没有聊天背景');
    setDraft(old=>({...old,parts:{...old.parts,background:next.parts.background||{image:null,style:'plain'},css:[withdrawWhiteboxParts(old.parts.css||'',['background']).trim(),cssBlock].filter(Boolean).join('\n')}}));
   }
   else if(shelf==='bubbles'&&next.parts.bubbles){
    const input=next.parts.bubbles;
    const owned:WhiteboxPart[]=['bubbles',...frameParts.map(side=>side==='user'?'avatar:user' as const:'avatar:ai' as const)];
    setDraft(old=>({...old,parts:{...old.parts,...(old.parts.css?{css:withdrawWhiteboxParts(old.parts.css,owned)}:{}),bubbles:keepBubbleFrames(input,old.parts.bubbles)}}));
   }
   else {const part=next.parts[shelf];if(part===undefined)throw Error('这份预设没有对应内容');setDraft(old=>({...old,parts:{...old.parts,...(old.parts.css?{css:shelf==='sound'?stripWhiteboxSoundDirective(old.parts.css):withdrawWhiteboxParts(old.parts.css,[shelf])}:{}),[shelf]:part}}));}
   if(!maker&&shelf==='avatar'){
    setOrigins(old=>{
     const copy={...old};
     if(avatarShelfTarget==='both'){copy['avatar:user']=nextOrigin;copy['avatar:ai']=nextOrigin;delete copy.avatar;}
     else{if(copy.avatar){copy['avatar:user']??=copy.avatar;copy['avatar:ai']??=copy.avatar;delete copy.avatar;}copy['avatar:'+avatarShelfTarget]=nextOrigin;}
     return copy;
    });
    const nextSideLabels=avatarShelfTarget==='both'?{user:entry.name,ai:entry.name}:{...avatarSideLabels,[avatarShelfTarget]:entry.name};
    const summary=nextSideLabels.user&&nextSideLabels.ai&&nextSideLabels.user===nextSideLabels.ai?nextSideLabels.user:[nextSideLabels.user?`我：${nextSideLabels.user}`:'',nextSideLabels.ai?`TA：${nextSideLabels.ai}`:''].filter(Boolean).join(' · ');
    setAvatarSideLabels(nextSideLabels);
    setLabels(prev=>({...prev,avatar:summary||entry.name}));
   }else{
    setOrigins(old=>{
     const copy={...old,...Object.fromEntries((shelf==='whitebox'?included:[shelf]).map(key=>[key,nextOrigin]))};
     if(shelf==='whitebox'){
      for(const side of ['user','ai'] as const)if(old.bubbles&&draft.parts.bubbles?.[side].avatarDecoration&&!frameParts.includes(side))copy['avatar:'+side]??=old.bubbles;
      if(!included.includes('bubbles'))delete copy.bubbles;
      if(!included.includes('layout'))delete copy.layout;
      for(const side of frameParts)copy['avatar:'+side]=nextOrigin;
      if(frameParts.length===2)delete copy.avatar;
      if(embedded.has('background')||next.parts.background)delete copy['background:css'];
     }
     if(shelf==='background')delete copy['background:css'];
     return copy;
    });
    if(shelf==='whitebox'){
     setAvatarSideLabels(old=>({...old,...Object.fromEntries(frameParts.map(side=>[side,entry.name]))}));
     setLabels(old=>({...old,bubbles:undefined,...Object.fromEntries(included.map(part=>[part,entry.name])),...(frameParts.length?{avatar:entry.name}:{}),whitebox:entry.name}));
    }else setLabels(old=>({...old,[shelf]:entry.name}));
   }
   setShelf(null);setNotice(t('auto_77924baa'));setSideOpen(false);
 }catch(e){setError(e instanceof Error?e.message:t('auto_9e25d3bf'));}finally{setBusy(false);}};
 const matches=sources.filter(entry=>entry.kind==='chat-decoration'&&(!shelf||entry.categories?.includes(shelf))&&entry.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 const pageCount=Math.max(1,Math.ceil(matches.length/8));const currentPage=Math.min(page,pageCount-1);
 const loadOutfit=async(entry:WardrobeEntry)=>{setBusy(true);setError('');try{const nextOrigin=await readDecorationOrigin(await entry.attributionKey());if(!canEditDecoration(nextOrigin))throw Error('作者禁止二改');const next=validateDecoration(await (entry.readLocal || entry.read)());setDraft(next);setExtraCss('');setOrigins(Object.fromEntries(Object.keys(next.parts).map(key=>[key,nextOrigin])));setLabels({});setAvatarSideLabels({});const canReplace=entry.id.startsWith('local-chat-')&&canUpdateDecorationOriginal(nextOrigin);setLoadedOutfit(canReplace?{id:entry.id,canUpdate:true}:null);setUpdateOutfit(canReplace);setSideOpen(false);setOutfitOpen(false);setNotice(t('auto_bff1c218'));}catch(e){setError(e instanceof Error?e.message:t('auto_d9f607a2'));}finally{setBusy(false);}};
 return createPortal(<div data-dress-guide={!maker?'outfit':undefined} className={`decoration-draft ${maker?'decoration-maker':'decoration-current'}`} role="dialog" aria-modal="true" aria-label={maker?`${shelves.find(([id])=>id===maker)?.[1]}制作器`:t('auto_e9566743')}>
  <header><button data-dress-guide={!maker?'outfit-back':undefined} disabled={busy} onClick={onClose}>{t('auto_9c73b755')}</button><strong>{maker?`${shelves.find(([id])=>id===maker)?.[1]}制作器`:t('auto_e9566743')}</strong><button disabled={busy||locked} onClick={()=>save(!maker)}>{busy?t('auto_6644f061'):maker?t('auto_ce135198'):t('auto_27535356')}</button></header>
  <div className="decoration-composer-body"><div className="decoration-composer-preview">
   {!(busy && maker==='whitebox') && <BeautyPresetPreview data={renderedPreview} sceneScope={!maker||maker==='whitebox'?'all':'preset'}/>}
   {(!maker||maker==='whitebox')&&<button className="decoration-layout-orb" disabled={busy||(locked&&!personalOnly)} aria-label={personalOnly?t('auto_e0e31379'):t('auto_2a253bed')} aria-expanded={layoutOpen} onClick={()=>setLayoutOpen(!layoutOpen)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 7h16M4 17h16"/><rect x="7" y="4" width="4" height="6" rx="2"/><rect x="14" y="14" width="4" height="6" rx="2"/></svg><span>{personalOnly?t('auto_4ceeeb31'):t('auto_b0961e17')}</span></button>}
   {layoutOpen&&<aside className="decoration-layout-popover" aria-label={t('auto_50789aa3')}><header><div><strong>{personalOnly?t('auto_3ec4271d'):t('auto_1340bd96')}</strong><small>{personalOnly?`仅对 ${characterName||'当前角色'} 生效，点选即保存`:t('auto_e50f9389')}</small></div><button aria-label={t('auto_1b7fe85c')} onClick={()=>setLayoutOpen(false)}>×</button></header><div className="decoration-layout-fields">
    {personalOnly?<ChatAvatarControls value={renderedPreview.parts.layout||{}} onChange={applyPersonalAvatar}/>
     :<ChatLayoutSettings theme={{...theme,...LAYOUT_DEFAULTS,...draft.parts.layout}} updateTheme={patch=>setDraft(old=>({...old,parts:{...old.parts,layout:{...old.parts.layout,...patch}}}))}/>}
   </div></aside>}
  </div>
  {!maker&&<button className="decoration-side-toggle" aria-expanded={sideOpen} onClick={()=>setSideOpen(!sideOpen)}>{t('auto_35d7c795')}{' '}<span aria-hidden="true">☷</span></button>}
  {!maker&&<button className="decoration-outfit-toggle" aria-label={t('auto_9a877b7c')} aria-expanded={outfitOpen} onClick={()=>{setSideOpen(false);setLayoutOpen(false);setError('');setOutfitOpen(true);}}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 4h14v17l-7-4-7 4z"/><path d="M9 8h6"/></svg><span>{t('auto_d07cee78')}</span></button>}
  {!maker&&sideOpen&&<button className="decoration-side-scrim" aria-label={t('auto_7aa8b263')} onClick={()=>setSideOpen(false)}/>}
  <aside className="decoration-composer-controls" data-open={sideOpen}>{!maker&&<header className="decoration-side-header"><strong>{t('auto_7877a71b')}</strong><button aria-label={t('auto_c1b50f56')} onClick={()=>setSideOpen(false)}>×</button></header>}{locked&&<p role="status">{tx('当前搭配包含禁止二改的作品。')}{personalOnly?t('auto_a1eb91ed'):t('auto_0edd6c05')}</p>}
   {!maker&&<p className="decoration-current-character">{tx('当前角色：')}{characterName||t('auto_9723b382')}{' '}{tx('· 点选预设搭配')}</p>}
   {maker&&<label className="decoration-name">{t('auto_1be7ae4f')}<input disabled={busy} value={draft.name} maxLength={60} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>}
   {(maker==='story'||maker==='date')&&onShareSaved&&<div><button className="decoration-save-outfit" disabled={busy||locked||combinedOrigin.allowRedistribute===false} onClick={()=>void save(false,true)}>{t('auto_6f7ed2a4')}</button><p>{t('auto_e28eccbd')}</p></div>}
   {canOverwriteOriginal
    ?<label className="decoration-update-toggle flex items-center gap-2"><Switch size="sm" disabled={busy} checked={update} onChange={setUpdate}/>{t('auto_e0c33679')}</label>
    :maker&&canEditDecoration(origin)&&(origin.kind==='imported'
     ?<p className="decoration-save-hint">{t('auto_0308c961')}</p>
     :!originalKey&&origin.kind==='legacy'
      ?<p className="decoration-save-hint">{t('auto_d360c7db')}</p>
      :null)}
   {!maker&&<button className="decoration-save-outfit" disabled={busy||locked} onClick={()=>setSaveOpen(true)}>{t('auto_30c17e9a')}</button>}
   {!maker&&<div className="decoration-current-grid">{shelves.filter(([id])=>id!=='schedule'&&id!=='journal'&&id!=='date'&&id!=='story'&&id!=='collaboration').map(([id,label])=><button key={id} disabled={busy||locked} onClick={()=>{setShelf(id);setQuery('');setPage(0);setError('');}}><span className="decoration-current-image"><DecorationMiniPreview preset={renderedPreview} category={id}/></span><small>{labels[id]||t('auto_297318c2')}</small><strong>{label}</strong></button>)}</div>}
   {maker&&<div key={category} className="decoration-category-panel" aria-label={`${shelves.find(([id])=>id===category)?.[1]}设置`}>
    <details open className="decoration-composer-section"><summary>{t('auto_87d1a91b')}</summary><button className="decoration-preset-choice" disabled={busy} onClick={()=>{setShelf(category);setQuery('');setPage(0);setError('');}}><span className="decoration-selected-thumb">{!(busy && maker==='whitebox') && <DecorationMiniPreview preset={renderedPreview} category={category}/>}</span><span className="decoration-selected-copy"><small>{labels[category]?t('auto_e057e3f8'):t('auto_67d03ddd')}</small><strong>{labels[category]||`选择${shelves.find(([id])=>id===category)?.[1]}预设`}</strong><em>{t('auto_052b2f34')}</em></span><span className="decoration-choice-arrow" aria-hidden="true">›</span></button></details>
    <details open className="decoration-composer-section"><summary>{category==='date'||category==='story'?t('auto_e055d183'):category==='sound'?t('auto_0c20c9ad'):`${shelves.find(([id])=>id===category)?.[1]} CSS`}</summary>
     {category==='collaboration'&&<><p>{t('auto_88b115af')}</p><label>{t('auto_8afe08d0')}<select value={draft.parts.collaboration?.uiTheme||'sully'} onChange={e=>setDraft(old=>({...old,parts:{collaboration:{customCss:'',avatarMode:'theme',avatarStyle:'circle',...old.parts.collaboration,uiTheme:e.target.value as any}}}))}>{COLLABORATION_UI_THEMES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label></>}
     {category==='journal'&&<label>{t('auto_fb3b2989')}<select aria-label={t('auto_fb3b2989')} value={draft.parts.journal?.preset||'original'} onChange={e=>setDraft(old=>({...old,parts:{...old.parts,journal:{...old.parts.journal,preset:e.target.value as any}}}))}>{JOURNAL_APPEARANCE_PRESETS.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
     {category==='schedule'&&<div><p>{t('auto_52f5ad94')}</p><label>{t('auto_8e775588')}<select aria-label={t('auto_8e775588')} value={draft.parts.schedule?.preset||'original'} onChange={e=>setDraft(old=>({...old,parts:{...old.parts,schedule:{...old.parts.schedule,preset:e.target.value as any}}}))}>{SCHEDULE_CARD_PRESETS.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}<option value="custom">{t('auto_18f8a67d')}</option></select></label>{draft.parts.schedule?.preset==='custom'&&(['background','textColor','accentColor'] as const).map((key,index)=><label key={key}>{['背景（颜色或渐变）','文字颜色','强调色'][index]}<input value={draft.parts.schedule?.[key]||''} onChange={e=>setDraft(old=>({...old,parts:{...old.parts,schedule:{...old.parts.schedule,[key]:e.target.value}}}))}/></label>)}</div>}
     {(category==='date'||category==='story')&&<label>{t('auto_e055d183')}<select value={draft.parts[category]?.preset||'none'} onChange={e=>setDraft(old=>({...old,parts:{[category]:{...old.parts[category],preset:e.target.value}}} as DecorationPreset))}>{MEETING_APPEARANCES.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><small>{t('auto_3dd009f8')}</small></label>}
     {category==='sound'?<WhiteboxSoundEditor sound={draft.parts.sound||null} bound={false} showBind={false} onChangeSound={sound=>setDraft(old=>({...old,parts:{...old.parts,sound}}))} onChangeBound={()=>{}}/>:<>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(workshopPrompt(category));setNotice(t('auto_bd4f7b2c'));}catch{setError(t('auto_f2c6b516'));}}}>{t('auto_af2548dc')}</button>
      {category==='avatar'&&<AvatarFrameImageEditor css={categoryCss} disabled={busy} onChange={setCategoryCss} onBusy={setBusy} onError={setError}/>}
      {category==='background'&&<label>{t('auto_554fed01')}<input type="file" accept="image/*" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>12*1024*1024)throw Error('请选择 12 MB 以内的图片');const {blobToDataUrl}=await import('../../utils/blobRef');const image=await blobToDataUrl(file);setDraft(old=>({...old,parts:{...old.parts,background:{image,style:old.parts.background?.style||'plain'}}}));}catch(e){setError(e instanceof Error?e.message:t('auto_7b96a416'));}}}/></label>}
      {category==='profile'&&<details><summary>{t('auto_0921d36f')}</summary><code style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{PROFILE_SELECTORS.join('\n')}</code></details>}
      <CssCodeEditor disabled={busy} aria-label={`${shelves.find(([id])=>id===category)?.[1]} CSS`} spellCheck={false} value={categoryCss} onChange={setCategoryCss} placeholder={category==='psyche'?'.sully-psyche-card { }':category==='background'?'.sully-chat-root { background: #f5f5f5; }':t('auto_93b32ab5')}/>
      {category==='whitebox'&&<div className="decoration-extra-css"><span className="decoration-extra-css-title">{t('auto_63af3c2b')}</span><CssCodeEditor disabled={busy} aria-label={t('auto_63af3c2b')} spellCheck={false} value={extraCss} onChange={setExtraCss}/></div>}
     </>}
    </details>
   </div>}

   {combinedOrigin.credit&&<p>{tx('来源署名：{credit}', { credit: combinedOrigin.credit })}</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </aside></div>
  {!maker&&outfitOpen&&<OutfitCollection getUsage={getUsage} entries={outfits} busy={busy} error={error} onClose={()=>setOutfitOpen(false)} onChoose={entry=>void loadOutfit(entry)} onDelete={setDeleteOutfit} onSave={()=>setSaveOpen(true)}/> }
  {deleteOutfit&&<BeautyConfirmDialog title={t('auto_260af41e')} confirm="删除" danger onClose={()=>setDeleteOutfit(null)} onConfirm={async()=>{await deleteLibraryDecoration(deleteOutfit.id);await onOutfitsChange?.();}}><p>{t('auto_f43f52dd')}</p></BeautyConfirmDialog>}
  {saveOpen&&<BeautyConfirmDialog title={t('auto_30c17e9a')} confirm={tx('保存到搭配栏')} onClose={()=>setSaveOpen(false)} onConfirm={async()=>{if(!canEditDecoration(combinedOrigin))throw Error("作者禁止二改");if(!draft.name.trim())throw Error("请填写搭配名称");const result={...preview,name:draft.name.trim()};await saveLibraryDecoration(result,remixOrigin(combinedOrigin),loadedOutfit?.canUpdate&&updateOutfit?loadedOutfit.id:undefined,'outfit');trackBeauty('save','outfit');await onOutfitsChange?.();setNotice(loadedOutfit?.canUpdate&&updateOutfit?t('auto_736851e7'):t('auto_85a77f64'));}}><p>{t('auto_c29b97e7')}</p><label>{t('auto_a070cb93')}<input aria-label={t('auto_a070cb93')} maxLength={60} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>{loadedOutfit?.canUpdate&&<label className="flex items-center gap-2 mt-2"><Switch size="sm" disabled={busy} checked={updateOutfit} onChange={setUpdateOutfit}/>{t('auto_d106006f')}</label>}</BeautyConfirmDialog>}
  {editCurrentPsyche&&<DecorationDraftEditor preset={projectWorkshopPreset({...draft,name:'当前心象'},'psyche')} origin={combinedOrigin} theme={theme} sources={sources} maker="psyche" onOpenWorkshop={onOpenWorkshop} onClose={()=>setEditCurrentPsyche(false)} onSaved={next=>{setDraft(old=>({...old,parts:{...old.parts,...(old.parts.css?{css:withdrawWhiteboxParts(old.parts.css,['psyche'])}:{}),psyche:next.parts.psyche}}));setEditCurrentPsyche(false);setShelf(null);void onOutfitsChange?.().catch(()=>setError(t('auto_095978c9')));setNotice(t('auto_642f1c7d'));}}/>}
  {shelf&&<div className="decoration-shelf-overlay"><section role="dialog" aria-modal="true" aria-label={t('auto_5232f5b0')}><header><strong>{shelves.find(([id])=>id===shelf)?.[1]}</strong><button disabled={busy} onClick={()=>setShelf(null)}>{t('auto_6c14bd7f')}</button></header>{!maker&&shelf==='avatar'&&<div className="decoration-avatar-target" role="group" aria-label={t('auto_fe4cd4dc')}>{AVATAR_FRAME_TARGETS.map(([id,label])=><button key={id} type="button" disabled={busy} aria-pressed={avatarShelfTarget===id} onClick={()=>setAvatarShelfTarget(id)}>{label}</button>)}</div>}{!maker&&shelf==='psyche'&&<button disabled={busy||locked} onClick={()=>setEditCurrentPsyche(true)}>{t('auto_3fbb7f42')}</button>}<input type="search" aria-label={t('auto_529ebc9d')} placeholder={t('auto_35d4af71')} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/><div className="decoration-shelf-results decoration-shelf-grid">{matches.slice(currentPage*8,currentPage*8+8).map(entry=><DecorationPresetThumb getUsage={getUsage} key={entry.id} entry={entry} category={shelf} disabled={busy} onChoose={()=>{void choose(entry);}}/>)}{!matches.length&&<p>{t('auto_7b199140')}</p>}</div>{error&&<p role="alert">{error}</p>}<footer><button disabled={busy||currentPage===0} onClick={()=>setPage(currentPage-1)}>{t('auto_b41561d8')}</button><span>{currentPage+1} / {pageCount}</span><button disabled={busy||currentPage+1>=pageCount} onClick={()=>setPage(currentPage+1)}>{t('auto_67a246a3')}</button></footer></section></div>}
 </div>,document.body);
}
