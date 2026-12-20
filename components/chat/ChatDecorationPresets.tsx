import {readLibraryDecorations,saveLibraryDecoration,deleteLibraryDecoration,type LibraryDecoration} from '../../utils/decorationLibrary';
import React,{useEffect,useRef,useState} from 'react';
import BeautyConfirmDialog from '../share/BeautyConfirmDialog';
import Checkbox from '../os/Checkbox';
import BeautySharePanel from '../share/BeautySharePanel';
import { useOS } from '../../context/OSContext';
import { AppID } from '../../types';
import { requestBeautyReceive } from '../../utils/beautyNavigation';
import { rememberBeautySource, decorationSourceKey } from '../../utils/beautyUsage';
import {FileOrImageImport} from '../share/FileOrImageImport';
import {DB} from '../../utils/db';
import {shareOrDownloadFile} from '../../utils/shareExport';
import {safeShareFileName} from '../../utils/pngShare';
import {readDecorationFile,validateDecoration,PART_LABELS,DecorationPart,DecorationPreset,DecorationImport} from '../../utils/chatDecoration';
import type {ChatTheme} from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
const STORE='chat_decoration_presets_v1';
interface Props{onBusyChange:(busy:boolean)=>void;target:string;scope:'character'|'global';currentBubble:ChatTheme;exportCurrent:(name:string)=>Promise<DecorationPreset>;onApply:(preset:DecorationPreset,parts:DecorationPart[])=>Promise<void>}
export default function ChatDecorationPresets({target,scope,currentBubble,exportCurrent,onApply,onBusyChange}:Props){
  const { t } = useLanguage();
 const { openApp } = useOS();
 const [name,setName]=useState('我的聊天装扮');const [saved,setSaved]=useState<LibraryDecoration[]>([]);const [pending,setPending]=useState<DecorationImport|null>(null);const [parts,setParts]=useState<DecorationPart[]>([]);const [imageUse,setImageUse]=useState<'background'|'user'|'ai'>('background');const [deletingPreset,setDeletingPreset]=useState<LibraryDecoration|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');const saveReady=useRef(false);
 useEffect(()=>{let alive=true;readLibraryDecorations().then(list=>{if(!alive)return;setSaved(list);saveReady.current=true;}).catch(()=>{if(alive)setError(t('auto_18a8f7c4'));});return()=>{alive=false;};},[]);
 const run=async(work:()=>Promise<void>)=>{setBusy(true);onBusyChange(true);setError('');setNotice('');try{await work();}catch(e){setError(e instanceof Error?e.message:t('auto_51d3cb57'));}finally{setBusy(false);onBusyChange(false);}};
 const stage=(item:DecorationImport)=>{setPending(item);setError('');setNotice('');if(item.kind==='preset')setParts(Object.keys(item.preset.parts) as DecorationPart[]);else setImageUse('background');};
 const save=()=>run(async()=>{if(!saveReady.current)throw Error('预设列表尚未加载，请稍后再试');const preset=await exportCurrent(name.trim()||'我的聊天装扮');await saveLibraryDecoration(preset,{kind:'self'});setSaved(await readLibraryDecorations());setNotice(t('auto_13782f4e'));});
 const share=()=>run(async()=>{const preset=await exportCurrent(name.trim()||'我的聊天装扮');await shareOrDownloadFile({content:JSON.stringify(preset,null,2),fileName:safeShareFileName(preset.name)+'.json',mimeType:'application/json',card:{kind:'chat-decoration',title:preset.name}});setNotice(t('auto_b1cda363'));});
 const apply=()=>run(async()=>{
  if(!pending)return;
  let preset:DecorationPreset;let selected=parts;
  if(pending.kind==='preset')preset=pending.preset;
  else if(imageUse==='background'){preset={format:'sullyos-chat-decoration',version:1,name:pending.name,parts:{background:{image:pending.image,style:'plain'}}};selected=['background'];}
  else{const bubble=(await exportCurrent(name)).parts.bubbles!;bubble.name=pending.name;bubble[imageUse].backgroundImage=pending.image;bubble[imageUse].backgroundImageOpacity=1;preset={format:'sullyos-chat-decoration',version:1,name:pending.name,parts:{bubbles:bubble}};selected=['bubbles'];}
  if(!selected.length)throw Error('请至少选择一项内容');await onApply(preset,selected);setPending(null);setNotice(t('auto_3c9af31a').split('{target}').join(String(target)));
 });
 return <div className="chat-decoration-presets">
  <h3>{t('auto_9a0158b4')}</h3><p className="chat-decoration-note">{t('auto_ce2691c0')}</p><p className="chat-decoration-note">{t('auto_133ffb3f')}{' '}<b>{target}</b>{t('auto_9140e7be')}</p>
  <FileOrImageImport className="chat-decoration-import" disabled={busy} imageAccept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>stage(await readDecorationFile(file)));}}/>
  <BeautySharePanel initialTab="submit" onOpenReceiver={() => { requestBeautyReceive(); openApp(AppID.Appearance); }} kind="chat-decoration" onBusyChange={onBusyChange} sources={[{id:'current',name:'当前整套装扮',read:()=>exportCurrent(name.trim()||'我的聊天装扮')},...saved.map((preset,index)=>({id:preset._libraryId,bindingId:preset._libraryId,kind:'chat-decoration' as const,name:preset.name,revision:preset,read:async()=>preset}))]} onReceive={async(data,share)=>{const preset=validateDecoration(data);await rememberBeautySource(await decorationSourceKey(preset),share);stage({kind:'preset',preset});}}/>
  {error&&<p role="alert" className="chat-decoration-error">{error}</p>}{notice&&<p role="status" className="chat-decoration-note">{notice}</p>}
  {pending&&<section className="chat-decoration-import-review">
   <h3>{pending.kind==='image'?t('auto_c89ba203'):pending.preset.name}</h3>
   {pending.kind==='image'?<><img src={pending.image} className="chat-decoration-background" alt={t('auto_8cdd2eca')}/><div className="chat-decoration-image-choices">{([['background','聊天背景'],['user','我的气泡贴图'],['ai','角色气泡贴图']] as const).map(([id,label])=><button disabled={busy} key={id} aria-pressed={imageUse===id} onClick={()=>setImageUse(id)}>{label}</button>)}</div></>:<>
    {(Object.keys(pending.preset.parts) as DecorationPart[]).map(key=><Checkbox key={key} className="chat-decoration-part" disabled={busy} checked={parts.includes(key)} onChange={()=>setParts(value=>value.includes(key)?value.filter(k=>k!==key):[...value,key])} label={<>{PART_LABELS[key]} <small>{pending.preset.parts[key]===null?t('auto_18a4dc2f'):key==='css'&&!pending.preset.parts.css?t('auto_904cdcd5'):t('auto_94fb5663')}</small></>}/>)}
    <details className="chat-decoration-sources"><summary>{t('auto_25dcbf8e')}</summary>{pending.preset.parts.background?.image&&<img className="chat-decoration-background" alt={t('auto_d24956d4')} src={pending.preset.parts.background.image}/>}<p>{tx('布局：')}{pending.preset.parts.layout?Object.keys(pending.preset.parts.layout).length+' 项':t('auto_199e333f')}<br/>{tx('气泡：')}{pending.preset.parts.bubbles?.name||t('auto_199e333f')}<br/>{tx('提示音：')}{pending.preset.parts.sound?.src?.startsWith('data:')?t('auto_1a5c3f67'):pending.preset.parts.sound?.src||t('auto_4ca1ba3d')}</p>{pending.preset.parts.css!==undefined&&<pre className="chat-decoration-code-preview">{pending.preset.parts.css||t('auto_c6db2737')}</pre>}</details>
   </>}
   <p className="chat-decoration-note">{tx('应用范围：{target}', { target })}{scope==='global'?t('auto_9542865e'):''}</p>
   <div className="chat-decoration-preset-actions"><button disabled={busy||(pending.kind==='preset'&&!parts.length)} onClick={apply}>{busy?t('auto_1cac8ac7'):t('auto_3849da62')}</button><button disabled={busy} onClick={()=>setPending(null)}>{t('cancel')}</button></div>
  </section>}
  <section className="chat-decoration-preset-save"><h3>{t('auto_cd24d9f5')}</h3><label className="chat-decoration-field">{t('auto_a32b088c')}<input value={name} maxLength={60} onChange={e=>setName(e.target.value)} aria-label={t('auto_6f50ebdc')}/></label><p className="chat-decoration-note">{t('auto_207c90bc')}</p><div className="chat-decoration-preset-actions"><button disabled={busy} onClick={save}>{t('auto_738e5e3b')}</button><button disabled={busy} onClick={share}>{t('auto_4d75f3e6')}</button></div></section>
  <section className="chat-decoration-preset-save"><h3>{t('auto_7c663572')}</h3>{saved.length?saved.map((preset,index)=><div key={index} className="chat-decoration-saved"><button disabled={busy} onClick={()=>stage({kind:'preset',preset})}>{preset.name}<small>{t('auto_5197b259')}</small></button><button aria-label={t('auto_07aebff9').split('{name}').join(String(preset.name))} disabled={busy} onClick={()=>setDeletingPreset(preset)}>{t('auto_3755f56f')}</button></div>):<p className="chat-decoration-note">{t('auto_080a9595')}</p>}</section>
  {deletingPreset && (
   <BeautyConfirmDialog
    title={t('auto_eddbcd20')}
    confirm="删除"
    danger
    onClose={() => setDeletingPreset(null)}
    onConfirm={async () => {
     onBusyChange(true);
     setBusy(true);
     setError('');
     setNotice('');
     try {
      await deleteLibraryDecoration(deletingPreset._libraryId);
      setSaved(await readLibraryDecorations());
     } finally {
      setBusy(false);
      onBusyChange(false);
     }
    }}
   >
    <p>{tx('将从「我的预设」中删除「{name}」，删除后不可恢复。', { name: deletingPreset.name })}</p>
   </BeautyConfirmDialog>
  )}
 </div>;
}
