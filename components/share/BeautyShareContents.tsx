import React,{useState} from 'react';
import BeautyConfirmDialog from './BeautyConfirmDialog';
import Checkbox from '../os/Checkbox';
import {beautyShareContents,type BeautyShareContent,type BeautyShareSelection} from '../../utils/beautyShareContents';
import { useLanguage } from '../../context/LanguageContext';
/** share：分享、导出、投稿前勾选要带出去的内容。apply：应用外观预设前勾选要换上的内容，没勾的保留本机现有的。 */
type ContentsMode='share'|'apply';
/** 美化面板的样式表给所有 button 加了边框、底色和最小高度，勾选框本身也是 button，要压回去；外面仍包 label，点文字也能勾 */
export const BEAUTY_CHECKBOX_CLASS='!mx-0 !mb-0 !mt-0.5 !min-h-0 !w-auto !rounded-[5px] !border-0 !bg-transparent !p-0 !shadow-none !transform-none';
export default function BeautyShareContents({pack,selection,onChange,mode='share'}:{pack:unknown;selection:BeautyShareSelection;onChange:(next:BeautyShareSelection)=>void;mode?:ContentsMode}){
  const { t } = useLanguage();
  const contents=beautyShareContents(pack);
  if(!contents.length)return null;
  const apply=mode==='apply',verb=apply?'应用':'分享';
  const has=(key:string)=>contents.some(item=>item.key===key);
  // 照片是自己的图，分享时要主动勾才带；应用时和其他内容一样默认勾上
  const checked=(item:BeautyShareContent)=>!apply&&item.optIn?selection[item.key]===true:selection[item.key]!==false;
  return <fieldset className="beauty-share-contents"><legend>{apply?t('auto_41bfb756'):t('auto_d73464cf')}</legend>
    <p>{apply?t('auto_b99a6da0'):`作品包含以下内容，默认全部勾选${contents.some(item=>item.optIn)?'（照片组件里的照片除外）':''}。请取消不想分享的部分，本机原预设不变。`}</p>
    {contents.map(item=><label className="beauty-share-check" key={item.key}><Checkbox className={BEAUTY_CHECKBOX_CLASS} disabled={item.required} checked={checked(item)} onChange={next=>onChange({...selection,[item.key]:next})}/>{apply?t('auto_4562024d'):t('auto_f896fb37')}{item.label}{!apply&&item.key==='sound'?t('auto_adba5a47'):''}{!apply&&item.optIn?t('auto_2bcf75a4'):''}</label>)}
    <small>{has('css')||has('bubbles')?t('auto_07ecce06').split('{verb}').join(String(verb)):''}{apply&&has('templates')?t('auto_b6675d8d'):''}</small>
  </fieldset>;
}
/** 导出或应用一份外观预设前的确认框：列出预设里的内容，勾选后把结果交给 onConfirm。 */
export function BeautyContentsDialog({title,confirm,pack,mode,onConfirm,onClose}:{title:string;confirm:string;pack:unknown;mode:ContentsMode;onConfirm:(selection:BeautyShareSelection)=>Promise<void>;onClose:()=>void}){
  const [selection,setSelection]=useState<BeautyShareSelection>({});
  return <BeautyConfirmDialog title={title} confirm={confirm} onConfirm={()=>onConfirm(selection)} onClose={onClose}><BeautyShareContents pack={pack} mode={mode} selection={selection} onChange={setSelection}/></BeautyConfirmDialog>;
}
