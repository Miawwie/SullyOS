import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import BeautyConfirmDialog from '../share/BeautyConfirmDialog';
import Switch from '../os/Switch';
import PsycheAppearanceEditor from './PsycheAppearanceEditor';
import {resolvePsycheAppearance} from '../../utils/psycheAppearance';
import React, {useState} from 'react';
import { startBeautyUsage, decorationSourceKey } from '../../utils/beautyUsage';
import {createPortal} from 'react-dom';
import type {CharacterProfile, ChatTheme, OSTheme} from '../../types';
import ChatLayoutSettings from './ChatLayoutSettings';
import ChromeCssEditor from './ChromeCssEditor';
import WhiteboxSoundEditor from './WhiteboxSoundEditor';
import {mergeChatFineTune,CHAT_FINE_TUNE_KEYS} from '../../utils/chatFineTuneCss';
import {parseWhiteboxSound,upsertWhiteboxSound,stripWhiteboxSoundDirective,WhiteboxSound} from '../../utils/whiteboxSound';
import './ChatDecorationPanel.css';
import ChatDecorationPresets from './ChatDecorationPresets';
import {exportDecoration,decorationPatches,resolveDecorationTheme,decorationCssPatch,type DecorationPreset,type DecorationPart} from '../../utils/chatDecoration';
import {useBlobRefUrl,putImageBlob} from '../../utils/blobRef';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export type DecorationTab = 'library'|'layout'|'bubbles'|'background'|'sound'|'css'|'presets'|'psyche';
const tabs: {id:DecorationTab;name:string}[] = [{id:'layout',name:'布局'},{id:'bubbles',name:'气泡'},{id:'background',name:'背景'},{id:'psyche',name:'心象'},{id:'sound',name:'声音'},{id:'css',name:'白框'},{id:'presets',name:'预设'}];
interface Props {
 character: CharacterProfile; theme: OSTheme; themes: ChatTheme[];
 updateCharacter: (patch:Partial<CharacterProfile>)=>void|Promise<void>;
 onSaveBubble:(bubble:ChatTheme)=>void|Promise<void>;
 updateTheme:(patch:Partial<OSTheme>)=>void|Promise<void>;
 onBgUpload:(file:File)=>void; backgroundUrl?:string|null;
 onOpenWorkshop:()=>void; onClose:()=>void; initialTab?:DecorationTab;
}
export default function ChatDecorationPanel({character:char,theme,themes,updateCharacter,updateTheme,onBgUpload,backgroundUrl,onOpenWorkshop,onClose,onSaveBubble,initialTab='layout'}:Props){
  const { t } = useLanguage();
 const [tab,setTab]=useState<DecorationTab>(initialTab);
 const [scope,setScope]=useState<'character'|'global'>('character');
 const [collapsed,setCollapsed]=useState(false);
 const [presetBusy,setPresetBusy]=useState(false);
 const [panelOpacity,setPanelOpacity]=useState(100);
 const [confirmAction,setConfirmAction]=useState<'resetPsyche'|'removeBackground'|null>(null);
 useLocalBackHandler(()=>{if(!presetBusy)onClose();return true;}, 20);
 const global=scope==='global';
 const override=char.chatFineTune;
 const customized=override?.enabled===true;
 const characterTheme=resolveDecorationTheme(theme,char);
 const effective=global?theme:{...characterTheme,...mergeChatFineTune(characterTheme,override)};
 const displayedBackground=useBlobRefUrl(global?theme.chatBackground:(char.chatBackground??theme.chatBackground));
 const css=global?theme.chatChromeCustomCss:char.chromeCustomCss;
 const boundSound=parseWhiteboxSound(css);
 const bound=global?!!boundSound:!!char.chatSoundBound||!!boundSound;
 const sound:WhiteboxSound|null=bound?boundSound:((global?theme.chatSound:char.chatSound)||null);
 const setCss=(value:string,reset=false)=>{const patch=decorationCssPatch(value,scope,char,theme,reset);return global?updateTheme(patch):updateCharacter(patch);};
 const changeSound=(value:WhiteboxSound|null)=>{
   if(global) updateTheme(bound?{chatChromeCustomCss:upsertWhiteboxSound(css||'',value),chatSound:undefined}:{chatSound:value||undefined});
   else updateCharacter(bound?{chromeCustomCss:upsertWhiteboxSound(css||'',value),chatSound:undefined}:{chatSound:value||undefined});
 };
 const changeBound=(value:boolean)=>updateCharacter(value
   ?{chromeCustomCss:upsertWhiteboxSound(css||'',sound),chatSound:undefined,chatSoundBound:true}
   :{chromeCustomCss:stripWhiteboxSoundDirective(css||''),chatSound:sound||undefined,chatSoundBound:false});
 const activeBubble=themes.find(t=>t.id===((global?theme.chatDefaultBubbleStyle:char.bubbleStyle||theme.chatDefaultBubbleStyle)||'default'))||themes[0];
 const applyPreset=async(preset:DecorationPreset,parts:DecorationPart[])=>{
   const changes=await decorationPatches(preset,parts,scope,char,theme,'apply',true,activeBubble);
   if(changes.bubble)await onSaveBubble(changes.bubble);
   if(global)await updateTheme(changes.theme);else await updateCharacter(changes.character);
 };
 const switchTab=(next:DecorationTab)=>setTab(next);
 return createPortal(<>
  {collapsed&&<button type="button" className="chat-decoration-return" onClick={()=>setCollapsed(false)}>{t('auto_4f04e2f1')}</button>}
  <aside className={`chat-decoration ${collapsed?'is-collapsed':''}`} aria-label={t('auto_a19ba6ff')} style={{backgroundColor:`rgba(250,249,252,${panelOpacity/100})`}}>
   <header className="chat-decoration-heading">
    <div><small>CHATAPP</small><h2>{t('auto_7a63717a')}</h2></div>
    <label className="chat-decoration-opacity"><span>{t('auto_61b101b5')}{' '}<output>{panelOpacity}%</output></span><input type="range" aria-label={t('auto_cb884672')} min="30" max="100" step="5" value={panelOpacity} style={{['--slider-fill' as string]:`${(panelOpacity-30)/70*100}%`}} onChange={event=>setPanelOpacity(Number(event.target.value))}/></label>
    <div className="chat-decoration-tools"><button type="button" disabled={presetBusy} onClick={()=>setCollapsed(!collapsed)}>{collapsed?t('auto_b0e24833'):t('auto_ecae8268')}</button><button type="button" disabled={presetBusy} onClick={onClose}>{t('auto_33246f6a')}</button></div>
   </header>
   {!collapsed&&<>
    <div className="chat-decoration-scope"><span>{t('auto_187887c7')}</span><div className="chat-decoration-scope-buttons" role="group" aria-label={t('auto_187887c7')}><button type="button" aria-pressed={!global} disabled={presetBusy} onClick={()=>setScope('character')} title={t('auto_b2453013').split('{name}').join(String(char.name))}>{tx('{name}专属', { name: char.name })}</button><button type="button" aria-pressed={global} disabled={presetBusy} onClick={()=>setScope('global')}>{t('auto_e0523a66')}</button></div></div>
    <p className="chat-decoration-summary">{global?t('auto_52dc83c1'):`布局${customized?'已单独定制':'跟随全局'} · 气泡 ${activeBubble?.name||'默认'}`}</p>
    <nav className="chat-decoration-tabs" aria-label={t('auto_41c2508e')}>{tabs.map(item=><button key={item.id} type="button" aria-pressed={tab===item.id} disabled={presetBusy} onClick={()=>switchTab(item.id)}>{item.name}</button>)}</nav>
    <div className="chat-decoration-body" key={tab}>
     {tab==='presets'&&<ChatDecorationPresets onBusyChange={setPresetBusy} target={global?'全局默认':`${char.name}专属`} scope={scope} currentBubble={activeBubble} exportCurrent={name=>exportDecoration(name,theme,global?undefined:char,activeBubble)} onApply={async(preset,parts)=>{await applyPreset(preset,parts);await startBeautyUsage(await decorationSourceKey(preset),global?'chat:global':'chat:'+char.id);}}/>}
     {tab==='layout'&&<>
      <h3>{t('auto_efd1307c')}</h3>
      {!global&&<label className="chat-decoration-toggle"><span>{tx('为 {name} 单独调整布局', { name: char.name })}<small>{t('auto_877cbcce')}</small></span><Switch aria-label={t('auto_756be0b1').split('{name}').join(String(char.name))} checked={customized} onChange={()=>updateCharacter({chatFineTune:{...override,enabled:!customized}})}/></label>}
      {(global||customized)?<ChatLayoutSettings theme={effective} updateTheme={patch=>{
        if(global){void updateTheme(patch);return;}
        const fine=Object.fromEntries(Object.entries(patch).filter(([key])=>(CHAT_FINE_TUNE_KEYS as readonly string[]).includes(key)));
        void updateCharacter({chatAppearance:{...char.chatAppearance,...patch},chatFineTune:{...override,...fine,enabled:true}});
      }}/>:<p className="chat-decoration-note">{t('auto_ca440fff')}</p>}
      <p className="chat-decoration-note">{t('auto_0807ae1c')}</p>
     </>}
     {tab==='bubbles'&&<>
      <h3>{t('auto_4dce8fae')}</h3>
      {!global&&<button className="chat-decoration-link" onClick={()=>updateCharacter({bubbleStyle:undefined})}>{t('auto_67d27d0c')}</button>}
      {<div className="chat-decoration-bubbles">{themes.map(item=><button key={item.id} type="button" aria-pressed={activeBubble?.id===item.id} onClick={()=>global?updateTheme({chatDefaultBubbleStyle:item.id}):updateCharacter({bubbleStyle:item.id})}><span className="chat-decoration-bubble-sample" style={{background:item.user.backgroundColor,color:item.user.textColor,borderRadius:Math.min(item.user.borderRadius,16)}}>{t('auto_06161148')}</span><span>{item.name}</span></button>)}</div>}
      <button className="chat-decoration-link" onClick={onOpenWorkshop}>{t('auto_e4da0799')}</button>
     </>}
     {tab==='background'&&<>
      <h3>{t('auto_7e9e1587')}</h3>
      {global&&<label className="chat-decoration-field">{t('auto_f7ef7013')}<select value={theme.chatBackgroundStyle||'plain'} onChange={e=>updateTheme({chatBackgroundStyle:e.target.value as OSTheme['chatBackgroundStyle']})}>{[['plain','纯色'],['grid','网格'],['paper','纸张'],['mesh','柔光']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
       {displayedBackground?<img className="chat-decoration-background" src={displayedBackground} alt={t('auto_f369baea')}/>:<p className="chat-decoration-note">{t('auto_579ea46f')}</p>}
       <label className="chat-decoration-upload">{t('auto_097a50cb')}<input aria-label={t('auto_097a50cb')} type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(f){if(global)void putImageBlob(f).then(ref=>updateTheme({chatBackground:ref}));else onBgUpload(f);}e.target.value='';}}/></label>
       {(global?theme.chatBackground:char.chatBackground!==undefined)&&<button className="chat-decoration-link" onClick={()=>setConfirmAction('removeBackground')}>{global?t('auto_96518389'):t('auto_b927838d')}</button>}
     </>}
     {tab==='psyche'&&<> {!global&&<button className="chat-decoration-link" onClick={()=>{if(char?.thinkingChainStyle||char?.thinkingChainCustomColors||char?.thinkingChainCustomCss){setConfirmAction('resetPsyche');}else{void updateCharacter({thinkingChainStyle:undefined,thinkingChainCustomColors:undefined,thinkingChainCustomCss:undefined});}}}>{t('auto_ec65c5c1')}</button>}<PsycheAppearanceEditor appearance={resolvePsycheAppearance(theme,global?undefined:char)} onChange={patch=>{const next={...resolvePsycheAppearance(theme,global?undefined:char),...patch};if(global)void updateTheme({chatPsyche:next});else void updateCharacter({thinkingChainStyle:next.styleId,thinkingChainCustomColors:{bg:'#1f2937',accent:'#fbbf24',text:'#f1f5f9',...next.customColors},thinkingChainCustomCss:next.customCss||''});}}/></>}
     {tab==='sound'&&<>
      <h3>{t('auto_fb5f4a7f')}</h3>
      <WhiteboxSoundEditor key={scope} sound={sound} bound={bound} showBind={!global} onChangeSound={changeSound} onChangeBound={changeBound} hint={global?t('auto_38dfcca8'):t('auto_ce373467')}/>
     </>}
     {tab==='css'&&<>
      <h3>{t('auto_c55ee5c1')}{' '}<span className="chat-decoration-former">{t('auto_e342b1e5')}</span></h3>
      <p className="chat-decoration-note">{global?t('auto_6231f567'):char.chatDecorationCssIsolated?t('auto_b13ec488'):t('auto_338cccd0')}</p>
      <details className="chat-decoration-sources"><summary>{t('auto_73919ac2')}</summary><p>{tx('全局 CSS：')}{theme.chatChromeCustomCss?.trim()?t('auto_c7424765'):t('auto_55a04b58')}<br/>{tx('角色 CSS：')}{char.chromeCustomCss?.trim()?t('auto_c7424765'):t('auto_55a04b58')}<br/>{tx('气泡主题：')}{activeBubble?.name||t('auto_c8d09cf9')}{activeBubble?.customCss?t('auto_efb64d97'):''}</p></details>
      <fieldset className="min-w-0 border-0 p-0" disabled={presetBusy} aria-busy={presetBusy}>
       <ChromeCssEditor key={scope} value={css||''} onChange={value=>setCss(value)} onSelectPreset={async value=>{
        setPresetBusy(true);
        try{await applyPreset({format:'sullyos-chat-decoration',version:1,name:'白框',parts:{css:value}},['css']);}
        finally{setPresetBusy(false);}
       }}/>
      </fieldset>
     </>}
    </div>
   </>}
  </aside>
  {confirmAction === 'resetPsyche' && (
   <BeautyConfirmDialog
    title={t('auto_a1cd1dd7')}
    confirm={tx('确认恢复')}
    danger
    onClose={() => setConfirmAction(null)}
    onConfirm={async () => {
     await updateCharacter({ thinkingChainStyle: undefined, thinkingChainCustomColors: undefined, thinkingChainCustomCss: undefined });
    }}
   >
    <p>{tx('将清除 {name} 的专属心象风格、配色和自定义 CSS，改用全局默认设置。', { name: char.name })}</p>
   </BeautyConfirmDialog>
  )}
  {confirmAction === 'removeBackground' && (
   <BeautyConfirmDialog
    title={t('auto_642a6849')}
    confirm={tx('确认移除')}
    danger
    onClose={() => setConfirmAction(null)}
    onConfirm={async () => {
     await (global ? updateTheme({ chatBackground: undefined }) : updateCharacter({ chatBackground: undefined }));
    }}
   >
    <p>{global ? t('auto_b804ff0b') : t('auto_21011ca5').split('{name}').join(String(char.name))}</p>
   </BeautyConfirmDialog>
  )}
  {tab==='css'&&<>
   <style>{`#sully-safe-reset{position:fixed!important;top:calc(var(--chrome-top, var(--safe-top,0px)) + 6px)!important;left:50%!important;transform:translateX(-50%)!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;display:flex!important;z-index:2147483647!important;}`}</style>
   <button id="sully-safe-reset" style={{padding:'7px 12px',borderRadius:20,background:'#272537',color:'#fff',border:'1px solid #fff6',fontSize:11}} onClick={()=>setCss('',true)}>还原{global?t('auto_a5644f4b'):t('auto_04d85f41')} CSS</button>
  </>}
 </>,document.body);
}
