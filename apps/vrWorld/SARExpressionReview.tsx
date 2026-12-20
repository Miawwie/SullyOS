import React, { useEffect, useMemo, useState } from 'react';
import { Copy, DownloadSimple, X, ArrowLeft, ArrowCounterClockwise } from '@phosphor-icons/react';
import { SAR_EXPRESSIONS, SAR_NPC_NAMES, type SARCastExpressions, type SARExpression } from '../../utils/vrWorld/sarArt';
import { dialogueSentences } from '../../utils/vrWorld/sarFamiliarity/dialogueText';
import type { FamiliarityNpc, FamiliarityScene } from '../../utils/vrWorld/sarFamiliarity/types';
import { exportExpressionEdits, resetExpressionEdit, writeExpressionEdit, type ExpressionEdit } from '../../utils/vrWorld/sarFamiliarity/expressionReview';
import { SARPortrait } from './SARNpcArt';
import './sar-expression-review.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const LABELS: Record<SARExpression,string> = {normal:'平常',happy:'开心',curious:'好奇',embarrassed:'尴尬',serious:'认真',shy:'害羞',aboutaster:'回忆 Aster','Enduring Pain':'忍痛',avoidant:'回避',normal2:'平常 2',warm:'温柔',interested:'感兴趣',sad:'低落',sleeping:'困倦'};

export function SARExpressionExport({edits}:{edits:ExpressionEdit[]}) {
  const { t } = useLanguage();
    const [message,setMessage]=useState(''),[manual,setManual]=useState(false);
    const serialized=useMemo(()=>exportExpressionEdits(edits),[edits]);
    useEffect(()=>setMessage(''),[serialized]);
    const copy=async()=>{try{await navigator.clipboard.writeText(serialized);setMessage(t('auto_2b78c923'));setManual(false);}catch{setManual(true);setMessage(t('auto_8ab379ad'));}};
    const download=()=>{
        const url=URL.createObjectURL(new Blob([serialized],{type:'application/json;charset=utf-8'}));
        const a=document.createElement('a');a.href=url;a.download='SAR-两人表情修改.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage(t('auto_0efb5c5a'));
    };
    return <div className="sar-expression-export">
        <span>{t('auto_e05fda58')}{' '}<b>{edits.length}</b>{' '}{t('auto_c06405f7')}</span>
        <div><button type="button" onClick={()=>void copy()}><Copy size={15}/>{t('auto_1094794f')}</button><button type="button" onClick={download}><DownloadSimple size={15}/>{t('auto_e3d96db9')}</button></div>
        {message&&<small role="status">{message}</small>}
        {manual&&<textarea aria-label={t('auto_27edc72a')} readOnly value={serialized} onFocus={e=>e.currentTarget.select()}/>}
    </div>;
}

export function SARExpressionReview({scene,nodeId,lineIndex,sentence,text,speaker,cast,originalCast,edits,canBack,onBack,onJump,onClose,choices}:{
    scene:FamiliarityScene;nodeId:string;lineIndex:number;sentence:number;text:string;speaker:FamiliarityNpc;
    cast:Partial<SARCastExpressions>;originalCast:Partial<SARCastExpressions>;edits:ExpressionEdit[];canBack:boolean;
    onBack:()=>void;onJump:(nodeId:string,line:number,sentence:number)=>void;onClose:()=>void;
    choices?:Array<{label:string;onSelect:()=>void}>;
}) {
  const { t } = useLanguage();
    const [target,setTarget]=useState<FamiliarityNpc>(speaker),[error,setError]=useState('');
    useEffect(()=>{setTarget(speaker);setError('');},[scene.id,nodeId,lineIndex,sentence,speaker]);
    const options=useMemo(()=>Object.entries(scene.nodes).flatMap(([id,node])=>node.lines.flatMap((line,i)=>dialogueSentences(line.text).map((sentence,j)=>({key:`${id}:${i}:${j}`,node:id,line:i,sentence:j,label:`${line.speaker==='caian'?'凯恩':line.speaker==='aiven'?'艾文':line.speaker==='sully'?'Sully':'旁白'} · ${sentence}`})))),[scene]);
    const address={sceneId:scene.id,nodeId,line:lineIndex,sentence,npc:target};
    const changed=edits.some(e=>e.sceneId===scene.id&&e.nodeId===nodeId&&e.line===lineIndex&&e.sentence===sentence&&e.npc===target);
    const selected=cast[target]||'normal',original=originalCast[target]||'normal';
    const hasLine=!!scene.nodes[nodeId]?.lines[lineIndex];
    const canEdit=scene.nodes[nodeId]?.lines[lineIndex]?.speaker===target;
    const change=(expression:SARExpression)=>{try{writeExpressionEdit(address,original,expression);setError('');}catch(e){setError(e instanceof Error?e.message:t('auto_e4d5ec49'));}};
    const reset=()=>{try{resetExpressionEdit(address);setError('');}catch(e){setError(e instanceof Error?e.message:t('auto_91014c24'));}};
    return <aside className="sar-expression-review" aria-label={t('auto_cb0956fc')} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}}}>
        <header><div><small>{t('auto_10c6ab4b')}</small><strong>{t('auto_f499a07d')}</strong></div><button type="button" onClick={onClose} aria-label={t('auto_fbb60b22')}><X size={19}/></button></header>
        <div className="sar-expression-review-scroll">
            <div className="sar-expression-navigation"><button type="button" onClick={onBack} disabled={!canBack}><ArrowLeft size={15}/>{t('auto_9127a914')}</button><select aria-label={t('auto_c2549e9e')} value={hasLine?`${nodeId}:${lineIndex}:${sentence}`:''} onChange={e=>{const value=options.find(o=>o.key===e.target.value);if(value)onJump(value.node,value.line,value.sentence);}}><option value="" disabled>{t('auto_9b641e4d')}</option>{options.map((o,i)=><option key={o.key} value={o.key}>{i+1}. {o.label}</option>)}</select></div>
            <p className="sar-expression-current">{text}</p>
            <small className="sar-expression-address">{tx('{id} / {nodeId} · 第 {p} 行，第 {p2} 句', { id: scene.id, nodeId, p: lineIndex+1, p2: sentence+1 })}</small>
            <nav aria-label={t('auto_ba51fcf7')}>{(['caian','aiven'] as const).map(npc=><button type="button" key={npc} aria-label={t('auto_968aac48').split('{p}').join(String(SAR_NPC_NAMES[npc]))} aria-pressed={target===npc} onClick={()=>setTarget(npc)}>{SAR_NPC_NAMES[npc]}</button>)}</nav>
            {!canEdit&&<small>{t('auto_cf560102')}</small>}
            <div className="sar-expression-options">{SAR_EXPRESSIONS[target].map(expression=><button key={expression} type="button" aria-label={t('auto_68e8335e').split('{expression}').join(String(expression))} aria-pressed={selected===expression} disabled={!canEdit} onClick={()=>change(expression)}><div><SARPortrait who={target} expression={expression}/></div><span>{LABELS[expression]}</span><small>{expression}</small></button>)}</div>
            <div className="sar-expression-reset"><small>{changed?t('auto_2a5f853f'):'当前：'+LABELS[selected]}</small><button type="button" disabled={!changed} onClick={reset}><ArrowCounterClockwise size={14}/>{t('auto_46bb7f1d')}</button></div>
            {!hasLine&&<small>{t('auto_c407bdca')}</small>}
            {error&&<p className="sar-expression-error" role="alert">{error}</p>}
            {!!choices?.length&&<details className="sar-expression-choices"><summary>{tx('选择回应 · {length}', { length: choices.length })}</summary><div role="group" aria-label={t('auto_1e35ca8a')}>{choices.map((choice,i)=><button type="button" key={i} onClick={choice.onSelect}>{choice.label}</button>)}</div></details>}
            <SARExpressionExport edits={edits}/>
            <p className="sar-expression-footnote">{t('auto_eaea466d')}</p>
        </div>
    </aside>;
}
