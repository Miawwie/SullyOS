import PhotoLookLibrary from './PhotoFilterPresets';
import PhotoLetteringControls from './PhotoLetteringControls';
import {defaultPhotoLettering,loadPhotoFont,readPhotoLettering,writePhotoLettering,type PhotoLettering} from './photoLettering';
import {PhotoActions} from './PhotoActions';
import React,{useEffect,useRef,useState} from 'react';
import {Camera,X,DownloadSimple,ArrowCounterClockwise} from '@phosphor-icons/react';
import type {HomeEditor} from './editor';
import {photoLooks,type PhotoLook} from './photoEffects';
import {shareOrDownloadBlob} from '../../utils/shareExport';
import './homePhoto.css';
import {useLocalBackHandler} from '../../hooks/useLocalBackHandler';
import {photoFrames,photoDrag,type PhotoFrame} from './photoFrame';
import {composePhoto,photoCaptureAspect,photoWindows,isPhotoPaper} from './photoComposition';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type PhotoFace=Parameters<HomeEditor['setPhotoFace']>[1];
const expressions={original:'原表情',neutral:'自然',smile:'微笑',happy:'开心',closed:'闭眼笑',surprised:'惊讶'} as const;
const names={natural:'原片',neon:'霓虹失眠',dream:'粉蓝梦游',afterglow:'末班余光',watercolor:'夏日手绘',daylight:'晴空物语'};
const focusedTextField='input:not([type]):focus,input[type=text]:focus,input[type=search]:focus,textarea:focus';
export default function HomePhotoMode({editor,onClose}:{editor:HomeEditor;onClose:()=>void}){
  const { t } = useLanguage();
 useLocalBackHandler(()=>{onClose();return true;},60);
 const canvas=useRef<HTMLCanvasElement>(null),[actors,setActors]=useState<Array<{id:string;label:string}>>([]),[actor,setActor]=useState('');
 const [tab,setTab]=useState('镜头'),[look,setLook]=useState<PhotoLook>({...photoLooks.daylight}),[camera,setCamera]=useState({yaw:0,pitch:4,zoom:1,height:1.2,pan:0});
 const [gap,setGap]=useState(.85),[poses,setPoses]=useState<Record<string,{motion:string;time:number;turn:number}>>({}),[revision,refresh]=useState(0),[shot,setShot]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false),[hidden,setHidden]=useState(false);
 const [compactActions,setCompactActions]=useState(false);
 const shell=useRef<HTMLDivElement>(null),[bounds,setBounds]=useState({w:0,h:0,portrait:true}),[sideways,setSideways]=useState(false);
 const dock=useRef<HTMLDivElement>(null),[dockHeight,setDockHeight]=useState(330);
 const [format,setFormat]=useState<PhotoFrame>('portrait'),[grid,setGrid]=useState(false),[moving,setMoving]=useState(false),[shooting,setShooting]=useState(false);
 const [letteringLibrary,setLetteringLibrary]=useState(readPhotoLettering);
 const lettering=letteringLibrary[format]||defaultPhotoLettering(format);
 const changeLettering=(value:PhotoLettering)=>{const next={...letteringLibrary,[format]:value};setLetteringLibrary(next);try{writePhotoLettering(next);}catch{setError(t('auto_c4887267'));}};
 const previewSource=useRef<HTMLCanvasElement>();
 const settle=useRef<ReturnType<typeof setTimeout>>();
 const rotated=sideways&&bounds.portrait,viewW=rotated?bounds.h:bounds.w,viewH=rotated?bounds.w:bounds.h,aspect=photoFrames[format].aspect;
 const sidePanel=viewW>=800||((rotated||!bounds.portrait)&&viewW>=520);
 const short=viewH<=520;
 const dockBottom=short?64:viewH<=650?82:98;
 const frameTop=sidePanel?68:short?36:78;
 const availableW=Math.max(1,viewW-(sidePanel&&!hidden?(short?310:380):24));
 const availableH=Math.max(1,sidePanel?viewH-156:viewH-frameTop-dockBottom-dockHeight-24);
 const frameW=Math.min(availableW,availableH*aspect),frameH=frameW/aspect;
 const frameStyle={width:frameW,height:frameH,left:sidePanel?12+(availableW-frameW)/2:(viewW-frameW)/2,top:frameTop+(availableH-frameH)/(sidePanel||hidden?2:3)};
 const [faces,setFaces]=useState<Record<string,PhotoFace>>({});
 const face=faces[actor]||{};
 const changeFace=(value:PhotoFace)=>{setFaces(prev=>({...prev,[actor]:{...prev[actor],...value}}));editor.setPhotoFace(actor,value);refresh(n=>n+1);};
 const [dragMode,setDragMode]=useState<'orbit'|'pan'>('orbit');
 const [original,setOriginal]=useState(false);
 const cameraRef=useRef(camera);cameraRef.current=camera;const pointers=useRef(new Map<number,{x:number;y:number}>());
 const shotRef=useRef(''),alive=useRef(true);
 useEffect(()=>{alive.current=true;const a=editor.beginPhotoMode();setActors(a);setActor(a[0]?.id||'');editor.setPhotoCamera(camera);refresh(n=>n+1);return()=>{alive.current=false;editor.endPhotoMode();if(shotRef.current)URL.revokeObjectURL(shotRef.current);};},[editor]);
 useEffect(()=>editor.subscribePhoto?.(()=>refresh(n=>n+1)),[editor]);
 useEffect(()=>{
  const element=shell.current!;
  const measure=()=>{
   const w=element.clientWidth,h=element.clientHeight;
   const editing=element.querySelector(focusedTextField);
   // A keyboard can shorten either the visual viewport or the whole WebView without turning the phone.
   setBounds(previous=>({w,h,portrait:h>w||Boolean(editing&&previous.w===w&&previous.portrait)}));
  };
  measure();
  const observer=new ResizeObserver(measure);observer.observe(element);
  return()=>{observer.disconnect();clearTimeout(settle.current);};
 },[]);
 useEffect(()=>{
  const element=dock.current;if(!element)return;
  const measure=()=>{
   setDockHeight(element.offsetHeight);
   const settings=element.querySelector<HTMLElement>('.photo-settings');
   const field=settings?.querySelector(focusedTextField);
   if(!settings||!field)return;
   const visible=settings.getBoundingClientRect(),input=field.getBoundingClientRect();
   if(element.closest('[data-sideways=true]')){
    if(input.left<visible.left)settings.scrollTop+=visible.left-input.left;
    else if(input.right>visible.right)settings.scrollTop-=input.right-visible.right;
   }else if(input.bottom>visible.bottom)settings.scrollTop+=input.bottom-visible.bottom;
   else if(input.top<visible.top)settings.scrollTop+=input.top-visible.top;
  };
  measure();
  const observer=new ResizeObserver(measure);observer.observe(element);
  return()=>observer.disconnect();
 },[!!shot]);
 useEffect(()=>{const frame=requestAnimationFrame(()=>{if(canvas.current)try{
  const source=previewSource.current ||= document.createElement('canvas'),quality=moving?'moving':'preview';
  editor.renderPhoto(source,original?photoLooks.natural:look,{aspect:photoCaptureAspect(format),quality});composePhoto(source,canvas.current,format,quality,lettering);
 }catch{setError(t('auto_648ee545'));}});return()=>cancelAnimationFrame(frame);},[editor,look,camera,revision,original,format,moving,letteringLibrary]);
 useEffect(()=>{if(!isPhotoPaper(format))return;let active=true;loadPhotoFont(lettering).then(()=>{if(active)refresh(n=>n+1);}).catch(()=>{if(active)setError(t('auto_e951fa79'));});return()=>{active=false;};},[format,letteringLibrary]);
 useEffect(()=>{const resize=()=>refresh(n=>n+1);window.addEventListener('resize',resize);const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}};window.addEventListener('keydown',esc);return()=>{window.removeEventListener('resize',resize);window.removeEventListener('keydown',esc);};},[onClose]);
 const pose=poses[actor]||{motion:'original',time:1,turn:0};
 const changePose=(v:Partial<typeof pose>)=>{const next={...pose,...v};setPoses(p=>({...p,[actor]:next}));editor.setPhotoTurn(actor,next.turn);refresh(n=>n+1);};
 const movingPreview=()=>{setMoving(true);clearTimeout(settle.current);settle.current=setTimeout(()=>setMoving(false),160);};
 const applyCamera=(next:typeof camera)=>{cameraRef.current=next;setCamera(next);editor.setPhotoCamera(next);};
 const cameraChange=(key:keyof typeof camera,value:number)=>{movingPreview();applyCamera({...cameraRef.current,[key]:value});};
 const bringTogether=()=>{if(actors.length>1){editor.setPhotoTogether(gap);setPoses({});refresh(n=>n+1);}};
 const compose=(pan:number)=>{if(pan===0)bringTogether();applyCamera({...cameraRef.current,pan,zoom:pan===0?1:.78,pitch:2,height:1.25});};
 const chooseFormat=(value:PhotoFrame)=>{setFormat(value);if(value==='sticker'||value==='collage'){bringTogether();applyCamera({...cameraRef.current,pan:0,zoom:1.65,pitch:2,height:1.75});}else if(value==='tall'||format==='sticker'||format==='collage')applyCamera({...cameraRef.current,pan:0,zoom:1,pitch:4,height:1.2});};
 const moveCamera=(e:React.PointerEvent<HTMLCanvasElement>)=>{const old=pointers.current.get(e.pointerId);if(!old)return;const next={x:e.clientX,y:e.clientY},delta=photoDrag(next.x-old.x,next.y-old.y,rotated),others=[...pointers.current.entries()].filter(([id])=>id!==e.pointerId);let c={...cameraRef.current};if(others.length){const other=others[0][1],before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(next.x-other.x,next.y-other.y);if(before>1)c.zoom=Math.max(.4,Math.min(3,c.zoom*after/before));}else if(dragMode==='pan'){c.pan=Math.max(-5,Math.min(5,c.pan-delta.dx*.012/c.zoom));c.height=Math.max(.2,Math.min(3,c.height+delta.dy*.008/c.zoom));}else{c.yaw=((c.yaw-delta.dx*.35+540)%360)-180;c.pitch=Math.max(-20,Math.min(55,c.pitch+delta.dy*.2));}pointers.current.set(e.pointerId,next);movingPreview();applyCamera(c);};
 const shoot=async()=>{setError('');setShooting(true);const output=document.createElement('canvas'),source=document.createElement('canvas');try{if(isPhotoPaper(format))await loadPhotoFont(lettering);if(!alive.current)return;editor.renderPhoto(source,original?photoLooks.natural:look,{aspect:photoCaptureAspect(format),quality:'export'});composePhoto(source,output,format,'export',lettering);source.width=source.height=1;output.toBlob(blob=>{output.width=output.height=1;if(!alive.current)return;setShooting(false);if(!blob){setError(t('auto_df53e611'));return;}if(shotRef.current)URL.revokeObjectURL(shotRef.current);shotRef.current=URL.createObjectURL(blob);setShot(shotRef.current);},'image/png');}catch{output.width=output.height=source.width=source.height=1;if(alive.current){setShooting(false);setError(t('auto_f8966887'));}}};
 const slider=(label:string,value:number,min:number,max:number,step:number,onChange:(v:number)=>void)=><label className="photo-slider">{label}<input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>{movingPreview();onChange(Number(e.target.value));}}/><output>{value.toFixed(step<1?2:0)}</output></label>;
 return <div ref={shell} className="photo-shell" data-statusbar-tone="light"><section className="home-photo-mode" data-sideways={rotated} data-wide={sidePanel} data-short={short} aria-label={t('auto_ae557114')} style={{'--photo-height':`${viewH}px`,'--photo-dock-bottom':`${dockBottom}px`,...(rotated?{width:bounds.h,height:bounds.w,left:'50%',top:'50%',right:'auto',bottom:'auto',transform:'translate(-50%, -50%) rotate(90deg)'}:{})} as React.CSSProperties}>
  <div className="photo-frame" style={frameStyle}>
  <canvas ref={canvas} className="photo-view" aria-label={t('auto_bbd94446')} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});}} onPointerMove={moveCamera} onPointerUp={e=>pointers.current.delete(e.pointerId)} onPointerCancel={e=>pointers.current.delete(e.pointerId)} onWheel={e=>{cameraChange('zoom',Math.max(.4,Math.min(3,cameraRef.current.zoom*Math.exp(-e.deltaY*.001))));}}/>
  {grid&&photoWindows(format).map((r,i)=><div key={i} className="photo-thirds" style={{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'}} aria-hidden="true"/>)}<span className="photo-format-label">{photoFrames[format].label}</span></div>
  <header><div><small>HOME / PHOTO</small><strong>{t('auto_0fb17132')}</strong></div><button className="photo-exit" aria-label={t('auto_a86c632c')} onClick={onClose}><X size={22}/><span>{t('auto_a86c632c')}</span></button></header>
  {shot&&<div className="photo-result"><img src={shot} alt={t('auto_660c2611')}/><div><button onClick={()=>setShot('')}><ArrowCounterClockwise/>{t('auto_737d0ddb')}</button><button disabled={saving} onClick={async()=>{setSaving(true);try{const blob=await (await fetch(shot)).blob();await shareOrDownloadBlob({blob,fileName:'家园合影.png',shareTitle:'家园合影',preferDownloadOnWeb:true});}catch{setError(t('auto_18b4e26f'));}finally{if(alive.current)setSaving(false);}}}><DownloadSimple/>{t('auto_8d9caa93')}</button></div></div>}
  <div hidden={!!shot}>
   <div ref={dock} className="photo-dock" data-preview={tab==='动作'&&compactActions}><div className="photo-dock-tools"><button onClick={()=>setDragMode(dragMode==='orbit'?'pan':'orbit')}>{dragMode==='orbit'?t('auto_153f1b95'):t('auto_77ab5d69')}</button><button aria-pressed={original} onClick={()=>setOriginal(!original)}>{original?t('auto_68f4650b'):t('auto_45d179d2')}</button><button className="photo-clean" aria-expanded={!hidden} onClick={()=>setHidden(!hidden)}>{hidden?t('auto_3c1ec618'):t('auto_4b702c2f')}</button></div>
   <div className="photo-controls" hidden={hidden}><nav hidden={tab==='动作'&&compactActions}>{['镜头','人物','动作','氛围'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setCompactActions(false);}}>{t}</button>)}</nav>
    <div className="photo-settings overflow-y-auto">
    {tab==='镜头'&&<><div className="photo-options photo-formats" aria-label={t('auto_8de77d4e')}>{Object.entries(photoFrames).map(([id,f])=><button key={id} aria-pressed={format===id} onClick={()=>chooseFormat(id as PhotoFrame)}>{f.label}</button>)}</div>{isPhotoPaper(format)&&<PhotoLetteringControls value={lettering} onChange={changeLettering} onReset={()=>changeLettering(defaultPhotoLettering(format))}/>}<div className="photo-options" aria-label={t('auto_249a4c65')}><button onClick={()=>compose(0)}>{t('auto_233b7240')}</button><button onClick={()=>compose(-2)}>{t('auto_ef672bef')}</button><button onClick={()=>compose(2)}>{t('auto_fe34e010')}</button><button aria-pressed={grid} onClick={()=>setGrid(!grid)}>{t('auto_208a3400')}</button></div>{slider('左右平移',camera.pan,-5,5,.05,v=>cameraChange('pan',v))}{slider('左右环绕',camera.yaw,-180,180,1,v=>cameraChange('yaw',v))}{slider('俯仰',camera.pitch,-20,55,1,v=>cameraChange('pitch',v))}{slider('拉近',camera.zoom,.4,3,.05,v=>cameraChange('zoom',v))}{slider('取景高度',camera.height,.2,3,.05,v=>cameraChange('height',v))}</>}
    {tab==='人物'&&<><div className="photo-options"><button disabled={actors.length<2} onClick={()=>{editor.setPhotoTogether(gap);setPoses({});refresh(n=>n+1);}}>{t('auto_c1eb2d14')}</button>{actors.map(a=><button key={a.id} aria-pressed={actor===a.id} onClick={()=>setActor(a.id)}>{a.label}</button>)}</div>{actors.length<2&&<p>{t('auto_24764c31')}</p>}{slider('两人间距',gap,.55,2,.05,v=>{setGap(v);editor.setPhotoTogether(v);setPoses({});refresh(n=>n+1);})}{slider('人物转向',pose.turn,-180,180,1,v=>changePose({turn:v}))}<div className="photo-options" aria-label={t('auto_722899fb')}>{Object.entries(expressions).map(([key,label])=><button key={key} aria-pressed={(face.expression||'original')===key} onClick={()=>changeFace({expression:key as NonNullable<PhotoFace['expression']>})}>{label}</button>)}</div><div className="photo-options"><button aria-pressed={face.lookCamera===true} onClick={()=>changeFace({lookCamera:!face.lookCamera})}>{tx('看镜头：')}{face.lookCamera?t('auto_b4217093'):t('auto_a3332f1c')}</button></div></>}
    <div hidden={tab!=='动作'}><PhotoActions editor={editor} actors={actors} refresh={()=>refresh(n=>n+1)} compact={compactActions} onPreview={()=>setCompactActions(true)} onExpand={()=>setCompactActions(false)}/></div>
    {tab==='氛围'&&<><div className="photo-options photo-presets">{Object.entries(names).map(([key,label])=><button key={key} aria-pressed={look.preset===key} onClick={()=>setLook({...photoLooks[key as PhotoLook['preset']]})}>{label}</button>)}</div>{slider('光晕',look.glow,0,3,.05,v=>setLook({...look,glow:v}))}{slider('色差',look.fringe,0,1,.05,v=>setLook({...look,fringe:v}))}{slider('暗角',look.vignette,0,1,.05,v=>setLook({...look,vignette:v}))}{slider('曝光',look.exposure,.5,1.6,.05,v=>setLook({...look,exposure:v}))}<PhotoLookLibrary look={look} onApply={value=>{setLook(value);setOriginal(false);}}/></>}
    </div></div></div>
   <footer>{bounds.portrait?<button aria-pressed={rotated} onClick={()=>{pointers.current.clear();setSideways(!sideways);}}>{rotated?t('auto_cb3ead84'):t('auto_1b2177a3')}</button>:<span>{dragMode==='orbit'?t('auto_b38be253'):t('auto_ef038e25')}</span>}<button className="photo-shutter" disabled={shooting} aria-label={t('auto_0b6c68d6')} onClick={shoot}><Camera size={28}/></button><span>{shooting?t('auto_98e18085'):isPhotoPaper(format)?t('auto_318cbee9'):t('auto_def6cda9')}</span></footer>
  </div>{error&&<p role="alert" className="photo-error">{error}</p>}
 </section></div>;
}
