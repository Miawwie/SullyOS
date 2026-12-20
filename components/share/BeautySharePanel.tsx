import BeautyShareContents,{BEAUTY_CHECKBOX_CLASS} from './BeautyShareContents';
import Checkbox from '../os/Checkbox';
import {DEFAULT_SHARE_SELECTION,selectBeautyShareContents,type BeautyShareSelection} from '../../utils/beautyShareContents';
import {trackBeauty, trackBeautyInbox, trackBeautyWithdraw} from '../../utils/beautyAnalytics';
import BeautyRepoInbox from './BeautyRepoInbox';
import {readRememberedBeautyAuthor,rememberBeautyAuthor,forgetBeautyAuthor} from '../../utils/beautyAuthorBackup';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { APP_VERSION } from '../../utils/buildInfo';
import { BEAUTY_PLATFORMS, validateBeautyMetadata, validateBeautyPassword, type BeautyKind, type BeautyMetadata, type BeautyShare, type BeautySubmission } from '../../utils/beautyShareContract';
import { beautyRequest, downloadBeauty, normalizeBeautyPackage, readBeautyPackage, readBeautySession, saveBeautySession, type BeautySession } from '../../utils/beautyShareClient';
import { confirmExportSafety } from '../../utils/exportGuard';
import { shareOrDownloadFile } from '../../utils/shareExport';
import BeautyConfirmDialog from './BeautyConfirmDialog';
import {beautyFingerprint,readBeautyBinding,bindBeautySource} from '../../utils/beautySourceBinding';
import BeautyPresetPicker from './BeautyPresetPicker';
import BeautyPresetPreview from './BeautyPresetPreview';
import BeautyCatalogConsent from './BeautyCatalogConsent';
import BeautyTermsEditor from './BeautyTermsEditor';
import {validateCatalogCover} from '../../utils/beautyCatalogContract';
import './BeautySharePanel.css';
import type { BeautyCategory } from '../../utils/beautyCategories';
import { packageHas } from '../../utils/iosPackage';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export interface BeautySource { id: string; name: string; bindingId?:string; kind?: BeautyKind; categories?: BeautyCategory[]; revision?: unknown; read: () => Promise<unknown>; readCurrent?:()=>Promise<unknown>; beforeSubmit?:()=>Promise<void> }
interface Props {
  kind: BeautyKind;
  sources: BeautySource[];
  onReceive: (data: any, share: BeautyShare) => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
  defaultOpen?: boolean;
  initialSource?: string;
  initialTab?: 'receive' | 'submit' | 'mine';
  receivedMessage?: string;
  embedded?: boolean;
  unified?: boolean;
  onOpenReceiver?: () => void;
  surface?:'receive'|'author';
}
const DEFAULTS = 'sully-beauty-author-defaults-v1';
function initialMetadata(): BeautyMetadata {
  let saved: Partial<BeautyMetadata> = {};
  try { saved = JSON.parse(localStorage.getItem(DEFAULTS) || '{}'); } catch { /* Fresh form */ }
  return { name: '', allowPublicListing:false, credit: typeof saved.credit === 'string' ? saved.credit : '', platforms: Array.isArray(saved.platforms) ? saved.platforms.filter(p => BEAUTY_PLATFORMS.includes(p as any)) : [], contact: saved.contact || '', allowRemix: saved.allowRemix === true, allowRedistribute: saved.allowRedistribute === true, exportVersion: APP_VERSION, bugFeedback: saved.bugFeedback === 'self-fix' ? 'self-fix' : 'welcome', message: saved.message || '' };
}
function Terms({ metadata: m }: { metadata: BeautyMetadata }) {
  const { t } = useLanguage();
  return <div className="beauty-share-terms"><strong>{m.name}</strong><p>{tx('署名：{credit}', { credit: m.credit })}</p><p>{tx('Repo 平台：{p}', { p: m.platforms.join('、') })}{m.contact && ` · ${m.contact}`}</p><p>{m.allowRemix ? t('auto_3e01c2ea') : t('auto_0c62bc58')} · {m.allowRedistribute ? t('auto_c8851d2a') : t('auto_c6f40e4e')}</p><p>{tx('导出版本：{exportVersion}', { exportVersion: m.exportVersion })}</p><p>{m.bugFeedback === 'welcome' ? t('auto_31e46e75') : t('auto_e18a2392')}</p>{m.message && <p className="beauty-share-message">{m.message}</p>}</div>;
}

export default function BeautySharePanel(props: Props) {
  // iOS 包不带美化投稿（原因见 docs/ios-package.md）：作者页整块不渲染，其余入口只留用码领取。
  // 备份带来的作者身份也走不到登录、投稿和「我的提交」。
  if (!packageHas('beautySubmission')) return props.surface === 'author' ? null : <BeautySharePanelBody {...props} surface="receive" initialTab="receive"/>;
  return <BeautySharePanelBody {...props}/>;
}
function BeautySharePanelBody({ kind, sources, onReceive, onBusyChange, defaultOpen = false, initialTab = 'receive', receivedMessage, embedded = false, unified = false, onOpenReceiver, surface, initialSource }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<'receive' | 'submit' | 'mine' | 'inbox'>(initialTab);
  const [session, setSession] = useState(readBeautySession);
  const [remembered,setRemembered]=useState(readRememberedBeautyAuthor);
  const [remember,setRemember]=useState(!!remembered);
  const [memoryPassword,setMemoryPassword]=useState('');
  const [loginMode, setLoginMode] = useState(!!remembered);
  const [authorCode, setAuthorCode] = useState(remembered?.authorCode||'');
  const [password, setPassword] = useState(remembered?.password||'');
  const [repeat, setRepeat] = useState('');
  const [mustSave, setMustSave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [metadata, setMetadata] = useState(() => ({ ...initialMetadata(), name: sources.find(s=>s.id===initialSource)?.name || sources[0]?.name || '' }));
  const [source, setSource] = useState(initialSource || sources[0]?.id || 'file');
  const [fileKind, setFileKind] = useState(kind);
  const submissionKind = unified ? sources.find(s => s.id === source)?.kind || fileKind : kind;
  const [file, setFile] = useState<File | null>(null);
  const [withdrawItem, setWithdrawItem] = useState<BeautySubmission | null>(null);
  const [editing, setEditing] = useState<BeautySubmission | null>(null);
  const [submissions, setSubmissions] = useState<BeautySubmission[]>([]);
  const [selectedTerms,setSelectedTerms]=useState<BeautySubmission[]>([]);
  const [termsItems,setTermsItems]=useState<BeautySubmission[]|null>(null);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState({ offset: 0, total: 0, pageSize: 12, nextOffset: null as number | null });
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [updateCandidate,setUpdateCandidate]=useState<{item:BeautySubmission;source:BeautySource;pack:unknown;selection:BeautyShareSelection}|null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [share, setShare] = useState<BeautyShare | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [previewPack, setPreviewPack] = useState<unknown>(null);
  const [submissionPreview,setSubmissionPreview]=useState<unknown>(null);
  const [confirmedWork,setConfirmedWork]=useState<{pack:unknown;kind:BeautyKind;name:string;source:string;selection:BeautyShareSelection}|null>(null);
  const selectedWork=useMemo(()=>confirmedWork?selectBeautyShareContents(confirmedWork.pack,confirmedWork.selection):null,[confirmedWork]);
  const selectedCandidate=useMemo(()=>updateCandidate?selectBeautyShareContents(updateCandidate.pack,updateCandidate.selection):null,[updateCandidate]);
  useLocalBackHandler(()=>{
    if(busy||mustSave)return true;
    if(deleteId)setDeleteId(null);
    else if(updateCandidate)setUpdateCandidate(null);
    else if(termsItems)setTermsItems(null);
    else if(confirmedWork)setConfirmedWork(null);
    else if(editing)setEditing(null);
    else if(previewPack)setPreviewPack(null);
    else return false;
    return true;
  }, 30, open);
  const [catalogCover,setCatalogCover]=useState('');
  const [candidateCover,setCandidateCover]=useState('');
  useEffect(()=>setCatalogCover(''),[confirmedWork]);
  useEffect(()=>setCandidateCover(''),[updateCandidate]);
  const flowRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(tab==='submit'&&confirmedWork){flowRef.current?.scrollIntoView?.({block:'start'});flowRef.current?.focus({preventScroll:true});}},[confirmedWork,tab]);
  const confirmWork=()=>{
    if(!submissionPreview)return;
    const name=sources.find(s=>s.id===source)?.name||file?.name||'我的美化';
    setConfirmedWork({pack:structuredClone(submissionPreview),kind:submissionKind,name,source,selection:{...DEFAULT_SHARE_SELECTION}});
    setError('');setNotice('');
  };
  const field = <K extends keyof BeautyMetadata>(key: K, value: BeautyMetadata[K]) => setMetadata(m => ({ ...m, [key]: value }));
  const run = async (work: () => Promise<void>) => {
    setBusy(true); onBusyChange?.(true); setError(''); setNotice('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : t('auto_51d3cb57')); }
    finally { setBusy(false); onBusyChange?.(false); }
  };
  const refresh = async (auth = session, offset = page.offset, status = filter, search = appliedQuery) => {
    if (!auth) return;
    const result = await beautyRequest<{ submissions: BeautySubmission[]; total: number; offset: number; pageSize: number; nextOffset: number | null }>(`/submissions?offset=${offset}&status=${status}&q=${encodeURIComponent(search)}`, { token: auth.token });
    setSubmissions(result.submissions); setPage(result); setLoaded(true); setDeleteId(null);
  };
  const authenticate = () => run(async () => {
    validateBeautyPassword(password);
    if (!loginMode && password !== repeat) throw Error('两次输入的密码不一致');
    const next = await beautyRequest<BeautySession>(loginMode ? '/auth/login' : '/auth/register', { method: 'POST', body: loginMode ? { authorCode, password } : { password } });
    if(remember)rememberBeautyAuthor(next.authorCode,password);else forgetBeautyAuthor();setRemembered(readRememberedBeautyAuthor());
    saveBeautySession(next); setSession(next); setPassword(''); setRepeat(''); setMustSave(!loginMode);
    await refresh(next, 0);
  });
  const submit = () => run(async () => {
    if (!session || mustSave) throw Error('请先保存作者码和密码');
    if (!confirmedWork) throw Error('请先确认要分享的作品');
    const m = validateBeautyMetadata({ ...metadata, exportVersion: APP_VERSION });
    const selected = sources.find(s => s.id === confirmedWork.source);
    if(confirmedWork.source!=='file')await selected?.beforeSubmit?.();
    const pack = normalizeBeautyPackage(selectedWork, confirmedWork.kind);
    if (!(await confirmExportSafety(pack))) return;
    const fingerprint=await beautyFingerprint(pack,confirmedWork.kind);
    const result=await beautyRequest<{id:string;revision:string}>(editing ? `/submissions/${editing.id}` : '/submissions', { method: 'POST', token: session.token, body: { metadata: m, package: pack, ...(m.allowPublicListing?{catalogCover:validateCatalogCover(catalogCover)}:{}), ...(editing ? { expectedRevision: editing.latestRevision } : {}) } });
    if(selected?.bindingId&&result?.id){try{await bindBeautySource(session.authorCode,result.id,{sourceId:selected.bindingId,kind:confirmedWork.kind,fingerprint,revision:result.revision,selection:confirmedWork.selection});}catch{setError(t('auto_228d8b6a'));}}
    trackBeauty('submit',editing?'revision':'new');
    localStorage.setItem(DEFAULTS, JSON.stringify({ ...m, name: '' }));
    setMetadata(m=>({...m,allowPublicListing:false}));setEditing(null);setConfirmedWork(null); setTab('mine'); setFilter('all'); setQuery(''); setAppliedQuery(''); setNotice(t('auto_06a63e8e'));await refresh(session, 0, 'all', '');
  });

  const checkOriginal=(item:BeautySubmission)=>run(async()=>{
    if(!session||item.pendingRevision)throw Error('请等待当前版本审核完成');
    const binding=await readBeautyBinding(session.authorCode,item.id);
    const original=binding&&sources.find(s=>s.bindingId===binding.sourceId&&s.kind===binding.kind);
    if(!binding||!original)throw Error('本机没有关联的原始装扮，请用「选择文件更新」重新选择并关联作品。');
    if(binding.revision!==item.latestRevision)throw Error('此作品已在其他地方更新，请用「选择文件更新」确认并重新关联。');
    await original.beforeSubmit?.();
    const pack=normalizeBeautyPackage(await (original.readCurrent||original.read)(),item.kind);
    const selection=binding.selection||{...DEFAULT_SHARE_SELECTION};
    const fingerprint=await beautyFingerprint(selectBeautyShareContents(pack,selection),item.kind);
    if(fingerprint===binding.fingerprint&&item.status!=='withdrawn'){setNotice(t('auto_20035b94'));return;}
    setUpdateCandidate({item,source:original,pack:structuredClone(pack),selection});
  });
  useEffect(() => { if (open && session && surface !== 'receive') void run(() => refresh(session, 0)); }, [open]);
  return <section className="beauty-share-panel">
    {!embedded && <button type="button" className="beauty-share-heading" disabled={busy} aria-expanded={open} onClick={() => setOpen(v => !v)}>{t('auto_747d5886')}{' '}<span>{open ? t('auto_5d581564') : surface === 'receive' ? t('auto_b714eb1d') : t('auto_e14bc9cf')}</span></button>}
    {open && <>
      {surface !== 'receive' && <nav aria-label={t('auto_868a19bc')}>
        {surface !== 'author' && <button disabled={busy} aria-pressed={tab === 'receive'} onClick={() => onOpenReceiver ? onOpenReceiver() : setTab('receive')}>{t('auto_b714eb1d')}</button>}
        <button disabled={busy} aria-pressed={tab === 'submit'} onClick={() => setTab('submit')}>{t('auto_c1e4d1c1')}</button>
        <button disabled={busy} aria-pressed={tab === 'mine'} onClick={() => { setTab('mine'); void run(() => refresh()); }}>{t('auto_87fb32d6')}</button>
        <button disabled={busy} aria-pressed={tab === 'inbox'} onClick={() => {
          if (tab === 'inbox') return;
          setError(''); setNotice(''); setTab('inbox');
          if (!session) setLoginMode(true);
          trackBeautyInbox('open');
        }}>{t('auto_9fff4246')}</button>
      </nav>}
      {error && <p role="alert" className="beauty-share-error">{error}</p>}{notice && <p role="status">{notice}</p>}
      <fieldset disabled={busy}>
        {tab === 'submit' && <div className="beauty-submit-flow" ref={flowRef} tabIndex={-1}>
          <ol className="beauty-submit-steps" aria-label={t('auto_2a879fb6')}><li aria-current={!confirmedWork?'step':undefined}><span>{confirmedWork?'✓':'01'}</span>{t('auto_45b0ebbe')}</li><li aria-current={confirmedWork?'step':undefined}><span>02</span>{t('auto_f8b773df')}</li></ol>
          <div className="beauty-submit-intro"><small>{editing?t('auto_e0115623'):t('auto_820acf1d')}</small><h3>{confirmedWork?t('auto_989d5679'):`先看看，是这份${submissionKind==='appearance'?'桌面主题':'美化作品'}吗？`}</h3><p>{confirmedWork?t('auto_7fea1735'):t('auto_77411862')}</p></div>
          {!confirmedWork?<>
            {unified && source === 'file' && <label>{t('auto_66ac6c13')}<select value={fileKind} onChange={e => setFileKind(e.target.value as BeautyKind)}><option value="appearance">{t('auto_c30c520c')}</option><option value="chat-decoration">{t('auto_3044414b')}</option></select></label>}
            <BeautyPresetPicker kind={submissionKind} sources={sources} source={source} file={file} onPreview={setSubmissionPreview} onFile={setFile} onSource={id=>{setSource(id);setSubmissionPreview(null);const s=sources.find(s=>s.id===id);if(s&&!editing)field('name',s.name);}}/>
            <div className="beauty-submit-next"><p>{t('auto_5faf309f')}</p><button className="beauty-submit-primary" disabled={!submissionPreview} onClick={confirmWork}>{t('auto_cd02eed3')}{' '}<span aria-hidden="true">→</span></button></div>
          </>:<div className="beauty-confirmed-work"><div><small>{tx('已确认 ·')}{' '}{confirmedWork.kind==='appearance'?t('auto_c30c520c'):t('auto_1253209a')}</small><strong>{confirmedWork.name}</strong></div><button onClick={()=>{setConfirmedWork(null);setSubmissionPreview(null);}}>{t('auto_23381f3a')}</button><BeautyShareContents pack={confirmedWork.pack} selection={confirmedWork.selection} onChange={selection=>setConfirmedWork({...confirmedWork,selection})}/><details><summary>{t('auto_cb7b090e')}</summary><BeautyPresetPreview data={selectedWork}/></details></div>}
        </div>}
        {tab === 'receive' ? <>
          {unified && <p>{t('auto_be042c70')}</p>}
          <label>{t('auto_dc5ef25a')}<input value={code} maxLength={20} placeholder="S-…" autoCapitalize="characters" onChange={e => { setCode(e.target.value); setShare(null); setAccepted(false); setPreviewPack(null); }}/></label>
          <button onClick={() => run(async () => {
            const normalized = code.trim().toUpperCase();
            if (!/^S-[A-F0-9]{12}$/.test(normalized)) throw Error('请输入完整的美化码（S- 开头）');
            setShare(null); setAccepted(false); setPreviewPack(null);
            const result = await beautyRequest<BeautyShare>(`/shares/${normalized}`);
            if (!unified && result.kind !== kind) throw Error(kind === 'appearance' ? '这是聊天装扮，请到外观 App 的统一用码领取入口领取' : '这是桌面主题，请到外观 App 的统一用码领取入口领取');
            setShare(result);
          })}>{t('auto_30cdea8c')}</button>
          {share && <><Terms metadata={share.metadata}/>{previewPack ? <BeautyPresetPreview data={previewPack}/> : <button onClick={() => run(async () => { setPreviewPack(await downloadBeauty(share, unified ? share.kind : kind)); })}>{t('auto_953f44ec')}</button>}<label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={accepted} onChange={next => setAccepted(next)}/>{t('auto_7c2836db')}</label><button disabled={!accepted} onClick={() => run(async () => { const pack = await downloadBeauty(share, unified ? share.kind : kind); await onReceive(pack, share); trackBeauty('import','code'); setNotice(receivedMessage || (kind === 'appearance' ? t('auto_2a380cee') : t('auto_5fecaf43'))); })}>{t('auto_d344c8a2')}</button></>}
        </> : (tab!=='submit'||confirmedWork) && <>
          {!session ? <div>
            <p>{tab === 'inbox' ? t('auto_48eb5ed0') : t('auto_36ea7631')}</p>
            <div className="beauty-share-actions"><button aria-pressed={!loginMode} onClick={() => setLoginMode(false)}>{t('auto_b728b509')}</button><button aria-pressed={loginMode} onClick={() => setLoginMode(true)}>{t('auto_f315d8f9')}</button></div>
            {loginMode && <label>{t('auto_92fc85a8')}<input value={authorCode} maxLength={20} autoComplete="username" onChange={e => setAuthorCode(e.target.value)}/></label>}
            <label>{t('auto_179052e9')}<input type="password" value={password} minLength={12} maxLength={128} autoComplete={loginMode ? 'current-password' : 'new-password'} onChange={e => setPassword(e.target.value)}/></label>
            {!loginMode && <label>{t('auto_f27a1530')}<input type="password" value={repeat} maxLength={128} autoComplete="new-password" onChange={e => setRepeat(e.target.value)}/></label>}
            <label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={remember} onChange={next=>setRemember(next)}/>{t('auto_80459f1e')}</label>
            <button onClick={authenticate}>{loginMode ? t('auto_21f1e882') : t('auto_45bc7013')}</button>
          </div> : <>
            <p>{t('auto_ac3f08f6')}<strong className="beauty-share-code">{session.authorCode}</strong></p>
            <div className="beauty-share-actions"><button onClick={() => run(async () => { await shareOrDownloadFile({ content: `糯米机美化作者码：${session.authorCode}\n请另行妥善保存您设置的密码。恢复身份需要作者码和密码；本文件不是美化分享码。`, fileName: '糯米机-作者码.txt', mimeType: 'text/plain' }); })}>{t('auto_9fc50f22')}</button><button onClick={() => run(async () => { await beautyRequest('/auth/logout', { method: 'POST', token: session.token }); saveBeautySession(null);forgetBeautyAuthor();setRemembered(null);setRemember(false);setPassword('');setAuthorCode(''); setSession(null); if (tab === 'inbox') setLoginMode(true); setSubmissions([]); setLoaded(false); setMustSave(false); })}>{t('auto_094774b4')}</button></div>
            <details className="beauty-author-backup"><summary>{t('auto_44832298')}</summary>{remembered?.authorCode===session.authorCode?<><p>{t('auto_67f97e7e')}</p><button onClick={()=>{forgetBeautyAuthor();setRemembered(null);setRemember(false);}}>{t('auto_49310c67')}</button></>:<><p>{t('auto_bb955338')}</p><label>{t('auto_dbb2622c')}<input type="password" maxLength={128} autoComplete="current-password" value={memoryPassword} onChange={e=>setMemoryPassword(e.target.value)}/></label><button onClick={()=>run(async()=>{validateBeautyPassword(memoryPassword);const next=await beautyRequest<BeautySession>('/auth/login',{method:'POST',body:{authorCode:session.authorCode,password:memoryPassword}});rememberBeautyAuthor(next.authorCode,memoryPassword);saveBeautySession(next);setSession(next);setRemembered(readRememberedBeautyAuthor());setMemoryPassword('');setNotice(t('auto_560d5a77'));})}>{t('auto_57ae769d')}</button></>}</details>
            {mustSave && <label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={false} onChange={() => setMustSave(false)}/>{t('auto_86d20ffc')}</label>}
            {tab === 'inbox' ? <BeautyRepoInbox key={session.token} token={session.token}/> : tab === 'submit' ? <>
              {editing && <><h3>{tx('更新：{name}', { name: editing.metadata.name })}</h3><button onClick={() => { setEditing(null);setConfirmedWork(null);setSubmissionPreview(null); setMetadata(initialMetadata()); }}>{t('auto_719c8403')}</button></>}
              <label>{t('auto_59c126fb')}<input value={metadata.name} maxLength={80} onChange={e => field('name', e.target.value)}/></label>
              <label>{t('auto_eb5b27ac')}<input value={metadata.credit} maxLength={60} onChange={e => field('credit', e.target.value)}/></label>
              <p>{t('auto_a35774ad')}</p>{BEAUTY_PLATFORMS.map(p => <label className="beauty-share-check" key={p}><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={metadata.platforms.includes(p)} onChange={next => field('platforms', next ? [...metadata.platforms, p] : metadata.platforms.filter(v => v !== p))}/>{p}</label>)}
              <label>{t('auto_9cd7ca18')}<input value={metadata.contact} maxLength={160} placeholder={t('auto_455a987c')} onChange={e => field('contact', e.target.value)}/></label>
              <label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={metadata.allowRemix} onChange={next => field('allowRemix', next)}/>{t('auto_3e01c2ea')}</label><label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={metadata.allowRedistribute} onChange={next => field('allowRedistribute', next)}/>{t('auto_c8851d2a')}</label>
              <label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={metadata.allowPublicListing===true} onChange={next=>field('allowPublicListing',next)}/>{t('auto_6bc83ef6')}</label>
              {metadata.allowPublicListing&&confirmedWork&&<BeautyCatalogConsent key={confirmedWork.source} pack={selectedWork} cover={catalogCover} onCover={setCatalogCover}/>}
              <p>{tx('糯米机版本：{APP_VERSION}（当前导出版本）', { APP_VERSION })}</p>
              <label>{t('auto_029604c3')}<select value={metadata.bugFeedback} onChange={e => field('bugFeedback', e.target.value as BeautyMetadata['bugFeedback'])}><option value="welcome">{t('auto_b8fd1c66')}</option><option value="self-fix">{t('auto_e18a2392')}</option></select></label>
              <label>{t('auto_9c9fcbbe')}<textarea rows={4} value={metadata.message} maxLength={2000} onChange={e => field('message', e.target.value)}/></label>
              <div className="beauty-submit-next"><p>{tx('人工审核通常需要 1–2 天，审核前仅你和管理员可见。')}{editing?t('auto_c5ae779d'):t('auto_995c3299')}{tx('文件最多 20 MB。')}</p><button className="beauty-submit-primary" disabled={mustSave} onClick={submit}>{t('auto_7fa258a4')}{' '}<span aria-hidden="true">→</span></button></div>
            </> : <>
              <div className="beauty-list-tools"><label>{t('auto_9cbd6ea4')}<select value={filter} onChange={e => { setFilter(e.target.value); void run(() => refresh(session, 0, e.target.value)); }}><option value="all">{t('auto_778fc8f9')}</option><option value="pending">{t('auto_1cfc38c8')}</option><option value="approved">{t('auto_4b3c9650')}</option><option value="rejected">{t('auto_87c08063')}</option><option value="withdrawn">{t('auto_c05f5feb')}</option></select></label><label>{t('auto_44dd836c')}<input value={query} maxLength={80} placeholder={t('auto_7f3f370d')} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setAppliedQuery(query); void run(() => refresh(session, 0, filter, query)); } }}/></label></div>
              <div className="beauty-share-actions"><button onClick={() => { setAppliedQuery(query); void run(() => refresh(session, 0, filter, query)); }}>{t('auto_6cb005a6')}</button><button onClick={() => run(() => refresh())}>{t('auto_7cc7f07a')}</button><span className="beauty-list-count">{tx('共 {total} 份作品', { total: page.total })}</span></div>
              <div className="beauty-share-actions"><button disabled={!submissions.some(item=>item.shareCode&&!item.pendingRevision)} onClick={()=>setSelectedTerms(current=>[...current,...submissions.filter(item=>item.shareCode&&!item.pendingRevision&&!current.some(x=>x.id===item.id))])}>{t('auto_75cab06d')}</button><button disabled={!selectedTerms.length} onClick={()=>setTermsItems(selectedTerms)}>{tx('批量修改协议（{length}）', { length: selectedTerms.length })}</button>{selectedTerms.length>0&&<button onClick={()=>setSelectedTerms([])}>{t('auto_a6d3de0e')}</button>}</div>
              {loaded && !submissions.length && <p className="beauty-empty">{filter !== 'all' || appliedQuery ? t('auto_3e046af5') : t('auto_c189902a')}</p>}
              {submissions.map(item => <article key={item.id}>{item.shareCode&&!item.pendingRevision&&<label className="beauty-share-check"><Checkbox className={BEAUTY_CHECKBOX_CLASS} checked={selectedTerms.some(x=>x.id===item.id)} onChange={next=>setSelectedTerms(current=>next?[...current.filter(x=>x.id!==item.id),item]:current.filter(x=>x.id!==item.id))}/>{t('auto_7f065a9e')}</label>}<strong>{item.metadata.name}</strong><p className="beauty-item-meta">{item.kind === 'appearance' ? t('auto_c30c520c') : t('auto_2016afe8')} <span className={`beauty-status is-${item.status}`}>{item.status === 'pending' ? t('auto_1cfc38c8') : item.status === 'approved' ? t('auto_637104b3') : item.status === 'withdrawn' ? t('auto_c05f5feb') : t('auto_87c08063')}</span></p>{item.status === 'pending' && <p className="beauty-share-message">{t('auto_94812438')}</p>}{item.reviewNote && <p className="beauty-share-message">{tx('审核说明：{reviewNote}', { reviewNote: item.reviewNote })}</p>}{item.shareCode && <><p className="beauty-share-code">{item.shareCode}</p>{item.status !== 'approved' && <p>{t('auto_ec11d7ee')}</p>}<button onClick={() => run(async () => { await shareOrDownloadFile({ content: `${item.shareCode}\n在糯米机「聊天装扮」或「外观装扮」的「导入装扮 → 用码领取」输入此码，自动识别美化类型。`, fileName: '美化分享码.txt', mimeType: 'text/plain' }); })}>{t('auto_29fda119')}</button><button onClick={() => run(async () => { await navigator.clipboard.writeText(item.shareCode!); setNotice(t('auto_b2cfedcd')); })}>{t('auto_d2199107')}</button></>}
                <div className="beauty-share-actions">{item.shareCode && <button onClick={() => run(async () => { const { openBeautyPoster } = await import('./BeautyPosterDialog'); await openBeautyPoster(item.shareCode!); })}>{t('auto_c09faf9f')}</button>}<button disabled={!!item.pendingRevision || (!unified && item.kind !== kind)} onClick={() => { setEditing(item);setConfirmedWork(null);setSubmissionPreview(null); if (unified) { setFileKind(item.kind); setSource(sources.find(s => s.kind === item.kind)?.id || 'file'); setFile(null); } setMetadata({ ...item.metadata, allowPublicListing:!item.catalogHidden&&item.metadata.allowPublicListing===true, exportVersion: APP_VERSION }); setTab('submit'); }}>{t('auto_ea7a6ae8')}</button><button disabled={!!item.pendingRevision} onClick={()=>checkOriginal(item)}>{t('auto_59fd86ee')}</button>{item.shareCode&&<button disabled={!!item.pendingRevision} onClick={()=>setTermsItems([item])}>{t('auto_c54c5478')}</button>}{!item.catalogHidden&&(item.catalogPublic||item.metadata.allowPublicListing)&&<button onClick={()=>run(async()=>{await beautyRequest(`/submissions/${item.id}/hide-catalog`,{method:'POST',token:session.token});await refresh();setNotice(t('auto_51f80e0f'));})}>{t('auto_ef445088')}</button>}<button onClick={() => setDeleteId(item.id)}>{t('auto_3755f56f')}</button>{item.pendingRevision && <button onClick={() => setWithdrawItem(item)}>{t('auto_ff72a79e')}</button>}</div>{!unified && item.kind !== kind && <p>{tx('请到')}{item.kind === 'appearance' ? t('auto_c30c520c') : t('auto_2016afe8')}{tx('更新此作品。')}</p>}
              {deleteId === item.id && <div className="beauty-delete-confirm"><p>{tx('删除「{name}」？分享码立即失效，已下载的副本无法收回。', { name: item.metadata.name })}</p><button onClick={() => run(async () => { await beautyRequest(`/submissions/${item.id}`, { method: 'DELETE', token: session.token }); if (editing?.id === item.id) setEditing(null); await refresh(); setNotice(t('auto_d146a4cc')); })}>{t('auto_3c06abe1')}</button><button onClick={() => setDeleteId(null)}>{t('cancel')}</button></div>}</article>)}
              {page.total > 0 && <div className="beauty-pagination" aria-label={t('auto_23797f28')}><button disabled={!page.offset} onClick={() => run(() => refresh(session, Math.max(0, page.offset - page.pageSize)))}>{t('auto_b41561d8')}</button><span>{tx('第 {p} / {p2} 页', { p: Math.floor(page.offset / page.pageSize) + 1, p2: Math.max(1, Math.ceil(page.total / page.pageSize)) })}</span><button disabled={page.nextOffset === null} onClick={() => run(() => refresh(session, page.nextOffset!))}>{t('auto_67a246a3')}</button></div>}
            </>}
          </>}
        </>}
      </fieldset>
      {busy && <p role="status">{t('auto_51b8ec4c')}</p>}
    </>}
    {withdrawItem&&session&&<BeautyConfirmDialog title={t('auto_ff72a79e')} confirm={tx('确认撤回')} onClose={()=>setWithdrawItem(null)} onConfirm={async()=>{
      try {
        await beautyRequest(`/submissions/${withdrawItem.id}/withdraw`,{method:'POST',token:session.token,body:{expectedRevision:withdrawItem.pendingRevision}});
      } catch (error) {
        trackBeautyWithdraw('failure');
        try { await refresh(); } catch { /* Keep the withdrawal error visible. */ }
        throw error;
      }
      trackBeautyWithdraw('success');
      setNotice(withdrawItem.publishedRevision?t('auto_ad4fc3aa'):t('auto_b5504757'));
      try { await refresh(); } catch { setError(t('auto_98f0e9f5')); }
    }}><p>{tx('撤回「{name}」的待审版本？', { name: withdrawItem.metadata.name })}</p><p>{withdrawItem.publishedRevision?t('auto_9807f9d6'):t('auto_6cca7d76')}</p><p>{t('auto_b213f2b9')}</p></BeautyConfirmDialog>}
    {termsItems&&session&&<BeautyTermsEditor items={termsItems} session={session} onClose={()=>setTermsItems(null)} onDone={async()=>{setSelectedTerms([]);await refresh();}}/>}
    {updateCandidate&&<BeautyConfirmDialog title={updateCandidate.item.status==='withdrawn'?t('auto_1cdec6fa'):t('auto_f637b0ec')} confirm={tx('提交审核')} onClose={()=>setUpdateCandidate(null)} onConfirm={async()=>{
      if(!session)throw Error('请重新登录作者身份');
      const candidate=updateCandidate;
      const pack=normalizeBeautyPackage(selectedCandidate,candidate.item.kind);
      const fingerprint=await beautyFingerprint(pack,candidate.item.kind);
      await candidate.source.beforeSubmit?.();
      if(!(await confirmExportSafety(pack)))throw Error('尚未确认文件分享');
      const result=await beautyRequest<{id:string;revision:string}>(`/submissions/${candidate.item.id}`,{method:'POST',token:session.token,body:{metadata:{...candidate.item.metadata,allowPublicListing:!candidate.item.catalogHidden&&candidate.item.metadata.allowPublicListing===true,exportVersion:APP_VERSION},...(!candidate.item.catalogHidden&&candidate.item.metadata.allowPublicListing?{catalogCover:validateCatalogCover(candidateCover)}:{}),package:pack,expectedRevision:candidate.item.latestRevision}});
      trackBeauty('submit','revision');
      // A submitted snapshot, not a later edit, becomes the comparison baseline.
      try{await bindBeautySource(session.authorCode,candidate.item.id,{sourceId:candidate.source.bindingId!,kind:candidate.item.kind,fingerprint,revision:result.revision,selection:candidate.selection});}catch{setError(t('auto_4827e99e'));}
      setNotice(t('auto_c9be7c1c'));
      setUpdateCandidate(null);
      try{await refresh();}catch{setError(t('auto_0124b8a5'));}
    }}><p>{updateCandidate.item.status==='withdrawn'?t('auto_8d0afd9b'):t('auto_56e3660f')}</p><p>「{updateCandidate.source.name}」</p><BeautyShareContents pack={updateCandidate.pack} selection={updateCandidate.selection} onChange={selection=>setUpdateCandidate({...updateCandidate,selection})}/><p>{t('auto_4bc335a3')}</p>{!updateCandidate.item.catalogHidden&&updateCandidate.item.metadata.allowPublicListing&&<BeautyCatalogConsent pack={selectedCandidate} cover={candidateCover} onCover={setCandidateCover}/>}<details><summary>{t('auto_ea3b42e1')}</summary><BeautyPresetPreview data={selectedCandidate}/></details></BeautyConfirmDialog>}
  </section>;
}
