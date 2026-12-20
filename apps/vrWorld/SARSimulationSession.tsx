import { trackSARFeature } from '../../utils/sarAnalytics';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArrowLeft, ArrowDown, ArrowUp, BookOpenText, CircleNotch, DotsThree, DownloadSimple, Moon, SealCheck, ShareNetwork, Sun, X } from '@phosphor-icons/react';
import type { APIConfig, CharacterProfile, Message, UserProfile } from '../../types';
import './sarReading.css';
import { SARIdentityDetails } from './SARIdentityDetails';
import { findSARPendingReply, isSARDeletedReply, replaceSARSimulationReply, replaceSARSimulationUserMessage } from '../../utils/vrWorld/sarSimulationEdits';
import { shareOrDownloadBlob } from '../../utils/shareExport';
import {
    archiveSARSimulationRun,
    buildSARArchiveMarkdown,
    getSARArchiveFilename,
    getSARSimulationPhase,
    getSARWorldNarration,
    loadSARSimulationMessages,
    resolveSARWorldlineProfile,
    runSARSimulationTurn,
    shareSARArchiveWithCharacter,
    type SARIdentityCard,
    type SARSimulationRun,
} from '../../utils/vrWorld/sarSimulation';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export const SAR_SESSION_THEME_KEY = 'vr_sar_session_theme_v1';
export type SARSessionTheme = 'light' | 'dark';

export const readSARSessionTheme = (): SARSessionTheme => {
    try { return localStorage.getItem(SAR_SESSION_THEME_KEY) === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
};

const messageScene = (message: Message) => `第 ${Number(message.metadata?.sarTurn) || 0} 幕`;

export const SARSimulationSession: React.FC<{
    card: SARIdentityCard;
    run: SARSimulationRun;
    char?: CharacterProfile;
    apiConfig: APIConfig;
    userProfile: UserProfile;
    onRunChange: (run: SARSimulationRun) => void;
    onThemeChange?: (theme: SARSessionTheme) => void;
    onBack: () => void;
}> = ({ card, run, char, apiConfig, userProfile, onRunChange, onThemeChange, onBack }) => {
  const { t } = useLanguage();
    useEffect(() => { trackSARFeature('simulation'); }, []);
    const [messages, setMessages] = useState<Message[]>([]);
    const [draft, setDraft] = useState('');
    const [replyAction, setReplyAction] = useState<{ message: Message; mode: 'menu' | 'edit' | 'delete' | 'regenerate' } | null>(null);
    const [editText, setEditText] = useState('');
    const [editNarration, setEditNarration] = useState('');
    const busyRef = useRef(false);
    const pendingReply = findSARPendingReply(messages);
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [pendingText, setPendingText] = useState('');
    const [streamText, setStreamText] = useState('');
    const [page, setPage] = useState<'story' | 'details'>('story');
    const [hasNewText, setHasNewText] = useState(false);
    const followEndRef = useRef(true);
    const [error, setError] = useState('');
    const [archiveConfirm, setArchiveConfirm] = useState(false);
    const [theme, setTheme] = useState<SARSessionTheme>(readSARSessionTheme);
    const [archiveAction, setArchiveAction] = useState('');
    const [sharing, setSharing] = useState(false);
    const logRef = useRef<HTMLDivElement>(null);
    const draftRef = useRef<HTMLTextAreaElement>(null);
    const textStateRef = useRef('');
    const active = run.status === 'active' && run.interactionsUsed < run.maxInteractions;

    const worldline = useMemo(() => resolveSARWorldlineProfile(card), [card]);
    const phase = useMemo(() => getSARSimulationPhase(run.interactionsUsed), [run.interactionsUsed]);

    useLayoutEffect(() => {
        const input = draftRef.current;
        if (!input || page !== 'story') return;
        const fit = () => {
            input.style.height = 'auto';
            const limit = Math.max(44, parseFloat(getComputedStyle(input).maxHeight) || 136);
            input.style.height = `${Math.min(input.scrollHeight, limit)}px`;
            input.style.overflowY = 'auto';
        };
        fit();
        let width = input.clientWidth;
        const observer = new ResizeObserver(() => {
            if (input.clientWidth !== width) { width = input.clientWidth; fit(); }
        });
        observer.observe(input);
        return () => observer.disconnect();
    }, [draft, page, active]);

    textStateRef.current = JSON.stringify({
        app: 'sar-simulation',
        identity: card.profile.title,
        character: card.charName,
        world: worldline.worldName,
        storyPhase: phase.label,
        page,
        activeCrisis: worldline.activeCrisis,
        sharedObjective: worldline.sharedObjective,
        countdown: worldline.countdown,
        status: run.status,
        archiveReason: run.archiveReason || null,
        progress: { used: run.interactionsUsed, max: run.maxInteractions },
        interactionMode: 'offline',
        readingTheme: theme,
        sending,
        archiveConfirm,
        archiveActions: active ? [] : ['reread', 'download', run.sharedAt ? 'shared' : 'share-to-character'],
        visibleMessages: messages.slice(-4).map(message => ({ role: message.role, scene: messageScene(message), worldNarration: getSARWorldNarration(message).slice(0, 140) || null, text: message.content.slice(0, 180) })),
        input: { enabled: active && Boolean(char) && !sending, draftLength: draft.length },
    });

    useEffect(() => {
        const target = window as Window & { render_game_to_text?: () => string; advanceTime?: (ms: number) => void };
        const previous = target.render_game_to_text;
        const previousAdvance = target.advanceTime;
        const renderState = () => textStateRef.current;
        target.render_game_to_text = renderState;
        target.advanceTime = () => undefined;
        return () => {
            if (target.render_game_to_text === renderState) {
                if (previous) target.render_game_to_text = previous;
                else delete target.render_game_to_text;
            }
            target.advanceTime = previousAdvance;
        };
    }, []);

    useEffect(() => {
        try { localStorage.setItem(SAR_SESSION_THEME_KEY, theme); } catch { /* 主题持久化失败不影响阅读。 */ }
        onThemeChange?.(theme);
    }, [theme, onThemeChange]);

    useEffect(() => {
        let live = true;
        setLoading(true);
        loadSARSimulationMessages(run.id)
            .then(items => { if (live) setMessages(items); })
            .catch(cause => { if (live) setError(cause?.message || t('auto_eef3db6a')); })
            .finally(() => { if (live) setLoading(false); });
        return () => { live = false; };
    }, [run.id]);

    useEffect(() => {
        const node = logRef.current;
        if (!node) return;
        if (followEndRef.current) { node.scrollTop = node.scrollHeight; setHasNewText(false); }
        else setHasNewText(true);
    }, [messages, pendingText, streamText, sending]);

    useEffect(() => {
        if (active || loading) return;
        const node = logRef.current;
        if (node) node.scrollTop = node.scrollHeight;
    }, [active, loading, messages.length, run.id]);

    const send = async (retryReplyId?: number) => {
        const retryId = retryReplyId ?? pendingReply?.id;
        const text = retryId !== undefined ? '' : draft.trim();
        if ((!text && retryId === undefined) || !char || (!active && retryId === undefined) || busyRef.current) return;
        busyRef.current = true;
        setReplyAction(null);
        followEndRef.current = true;
        setSending(true);
        setError('');
        setPendingText(text);
        setStreamText('');
        if (retryId === undefined) setDraft('');
        try {
            const result = await runSARSimulationTurn({
                card,
                run,
                char,
                apiConfig,
                userProfile,
                userText: text,
                retryReplyId: retryId,
                onDelta: setStreamText,
            });
            setMessages(result.messages);
            onRunChange(result.run);
        } catch (cause: any) {
            setError(cause?.message || t('auto_fe8e2537'));
            if (retryId === undefined) setDraft(text);
        } finally {
            setPendingText('');
            setStreamText('');
            setSending(false);
            busyRef.current = false;
        }
    };

    const saveReply = async (deleted = false) => {
        if (!replyAction || busyRef.current || (!deleted && !editText.trim())) return;
        busyRef.current = true; setSending(true); setError('');
        try {
            if (replyAction.message.role === 'user') {
                await replaceSARSimulationUserMessage(run.id, replyAction.message, editText);
            } else {
                await replaceSARSimulationReply(run.id, replyAction.message, { content: editText.trim(), worldNarration: editNarration.trim(), deleted });
            }
            setMessages(await loadSARSimulationMessages(run.id));
            setReplyAction(null);
            setArchiveAction(deleted ? '回复已删除，可从这一幕重新生成' : '修改已保存');
        } catch (cause: any) { setError(cause?.message || t('auto_be48fd70')); }
        finally { busyRef.current = false; setSending(false); }
    };
    const copyReply = async (message: Message) => {
        try {
            await navigator.clipboard.writeText([getSARWorldNarration(message), message.content].filter(Boolean).join('\n\n'));
            setArchiveAction('已复制这条回复'); setReplyAction(null);
        } catch { setError(t('auto_a47e6383')); }
    };

    const archive = () => {
        try {
            const archived = archiveSARSimulationRun(run.id);
            onRunChange(archived);
            setArchiveConfirm(false);
        } catch (cause: any) {
            setError(cause?.message || t('auto_a5806ba9'));
        }
    };

    const reread = () => {
        followEndRef.current = false;
        logRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        setArchiveAction('已回到档案开头');
    };

    const downloadArchive = async () => {
        try {
            const text = buildSARArchiveMarkdown(card, run, messages, userProfile.name);
            const result = await shareOrDownloadBlob({
                blob: new Blob([text], { type: 'text/markdown;charset=utf-8' }),
                fileName: getSARArchiveFilename(card, run),
                shareTitle: `${card.profile.title} · SAR 封存档案`,
                preferDownloadOnWeb: true,
            });
            setArchiveAction(result === 'shared' ? '已打开系统文件保存/分享' : result === 'downloaded' ? '完整档案已下载' : '已取消导出');
        } catch (cause: any) {
            setError(cause?.message || t('auto_5b4ff598'));
        }
    };

    const shareToCharacter = async () => {
        if (sharing || run.sharedAt) return;
        setSharing(true);
        setError('');
        try {
            const updated = await shareSARArchiveWithCharacter({ card, run, messages, userName: userProfile.name });
            onRunChange(updated);
            setArchiveAction(`返航简报已分享给${card.charName}`);
        } catch (cause: any) {
            setError(cause?.message || t('auto_e9e92820'));
        } finally {
            setSharing(false);
        }
    };


    const latest = () => { followEndRef.current = true; logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); setHasNewText(false); };
    return (
        <main className={`sars-session is-${theme}`}>
            <header className="sars-reader-header" data-statusbar-tone={theme === 'dark' ? 'light' : undefined}>
                <button type="button" disabled={page==='story'&&sending} aria-label={page==='details'?t('auto_cc89211c'):t('auto_ad760694')} onClick={page==='details'?()=>setPage('story'):onBack}><ArrowLeft size={21}/></button>
                <div><h1>{page==='details'?t('auto_80c15a75'):card.profile.title}</h1><p>{worldline.worldName} · {card.charName}</p></div>
                {page==='story'&&<button type="button" aria-label={t('auto_2a0244aa')} onClick={()=>setPage('details')}><DotsThree size={25} weight="bold"/></button>}
            </header>
            <div className="sars-reader-body" hidden={page!=='story'}>
                <div className="sars-log" ref={logRef} onScroll={()=>{const el=logRef.current;if(el){followEndRef.current=el.scrollHeight-el.scrollTop-el.clientHeight<72;if(followEndRef.current)setHasNewText(false);}}}>
                    <div className="sars-reading-column">
                        <p className="sars-opening-label">{t('auto_664e01aa')}</p>
                        <article className="sars-narration"><p>{card.profile.openingScene}</p></article>
                        <article className="sars-message is-assistant"><header>{card.charName}</header><p>{card.profile.openingLine}</p></article>
                        {loading?<div className="sars-loading"><CircleNotch size={17} className="animate-spin"/>{t('auto_0cfdf991')}</div>:messages.map(message=>isSARDeletedReply(message)
                            ? <div key={message.id} className="sars-deleted-reply"><span>{tx('{p} · 回复已删除', { p: messageScene(message) })}</span><button type="button" disabled={sending||!char} onClick={()=>void send(message.id)}>{t('auto_05ac3754')}</button></div>
                            : <React.Fragment key={message.id}>
                            {message.role==='assistant'&&getSARWorldNarration(message)&&<article className="sars-narration" aria-label={t('auto_979de78b')}><p>{getSARWorldNarration(message)}</p></article>}
                            <article className={`sars-message is-${message.role}`} data-sar-message-id={message.id}><header>{message.role==='user'?userProfile.name:card.charName}<span>{messageScene(message)}</span>{(message.role==='assistant'||message.role==='user')&&<button type="button" className="sars-reply-menu" aria-label={messageScene(message)+(message.role==='user'?'我的消息操作':'回复操作')} disabled={sending} onClick={()=>setReplyAction({message,mode:'menu'})}>{message.role==='user'?<span>{t('auto_c9c77517')}</span>:<DotsThree size={19}/>}</button>}</header><p>{message.content}</p></article>
                        </React.Fragment>)}
                        {pendingText&&<article className="sars-message is-user is-pending"><header>{userProfile.name}</header><p>{pendingText}</p></article>}
                        {sending&&<div className="sars-loading" role="status"><CircleNotch size={16} className="animate-spin"/>{streamText||t('auto_41a93df4')}</div>}
                        {!active&&!pendingReply&&<section className="sars-sealed">
                            <SealCheck size={28} weight="light"/><h2>{run.archiveReason==='completed'?t('auto_9d305911'):t('auto_3b0e2150')}</h2>
                            <p>{run.archiveReason==='completed'?t('auto_cf9c9723'):t('auto_74ebd919').split('{interactionsUsed}').join(String(run.interactionsUsed))}</p>
                            <div className="sars-archive-actions"><button type="button" onClick={reread}><BookOpenText size={17}/>{t('auto_c6c0bf9a')}</button><button type="button" onClick={()=>void downloadArchive()}><DownloadSimple size={17}/>{t('auto_f4182bdf')}</button><button type="button" disabled={sharing||!!run.sharedAt} onClick={()=>void shareToCharacter()}><ShareNetwork size={17}/>{run.sharedAt?t('auto_7bba0381'):sharing?t('auto_47a528c4'):t('auto_5cc53d44').split('{charName}').join(String(card.charName))}</button></div>
                            {archiveAction&&<output role="status">{archiveAction}</output>}
                        </section>}
                    </div>
                </div>
                <footer className="sars-composer">
                    {hasNewText&&<button type="button" className="sars-new-text" onClick={latest}><ArrowDown size={14}/>{t('auto_9ef3113d')}</button>}
                    {error&&<p role="alert" className="sars-error">{error}</p>}
                    {archiveAction&&<output className="sars-action-status" role="status">{archiveAction}</output>}
                    {pendingReply&&<p className="sars-action-status">{tx('{p}等待重新生成，沿用当时的输入。', { p: messageScene(pendingReply) })}</p>}
                    {active||pendingReply?<div className="sars-compose-row">
                        <textarea ref={draftRef} rows={1} aria-label={t('auto_194c01dc')} value={draft} maxLength={4000} disabled={sending||!char||!!pendingReply} placeholder={pendingReply?t('auto_d568448c'):char?t('auto_26ddb7ed'):t('auto_2a1a5ace')} onChange={event=>setDraft(event.target.value)}/>
                        <button type="button" aria-label={pendingReply?t('auto_4aa23063'):t('auto_1214d633')} disabled={(!draft.trim()&&!pendingReply)||sending||!char} onClick={()=>void send()}>{sending?<CircleNotch size={19} className="animate-spin"/>:<ArrowUp size={21} weight="bold"/>}</button>
                    </div>:<div className="sars-readonly">{tx('已封存 · {interactionsUsed} 次互动', { interactionsUsed: run.interactionsUsed })}</div>}
                </footer>
            </div>
            {page==='details'&&<section className="sars-details">
                <div className="sars-reading-column">
                    <div className="sars-progress"><span>{t('auto_6c74eddb')}</span><strong>{run.interactionsUsed}<small> / {run.maxInteractions}</small></strong></div>
                    <p className="sars-detail-note">{active?t('auto_40f1271e'):t('auto_8471d63f')}</p>
                    <button type="button" className="sars-setting-row" onClick={()=>setTheme(value=>value==='light'?'dark':'light')} aria-label={theme==='light'?t('auto_481a804a'):t('auto_1c49a630')}><span>{theme==='light'?<Moon size={18}/>:<Sun size={18}/>}{tx('阅读外观')}</span><span>{theme==='light'?t('auto_80ec9e2b'):t('auto_30b2c979')}</span></button>
                    <SARIdentityDetails card={card} />
                    {active&&<div className="sars-end-section"><button type="button" disabled={sending} onClick={()=>setArchiveConfirm(true)}><Archive size={17}/>{t('auto_b811840e')}</button><p>{t('auto_22ea9bad')}</p></div>}
                    {error&&<p role="alert" className="sars-error">{error}</p>}
                </div>
            </section>}
            {replyAction&&<div className="sars-confirm" role="dialog" aria-modal="true" aria-label={t('auto_41ea5512')}><section>
                <button type="button" className="sars-confirm-close" aria-label={t('auto_30407040')} disabled={sending} onClick={()=>setReplyAction(null)}><X size={18}/></button>
                <h2>{messageScene(replyAction.message)} · {replyAction.message.role==='user'?(replyAction.mode==='edit'?t('auto_743c9726'):t('auto_a190e2cc')):replyAction.mode==='edit'?t('auto_38ea9604'):replyAction.mode==='delete'?t('auto_e135cded'):replyAction.mode==='regenerate'?t('auto_1788ed54'):t('auto_41ea5512')}</h2>
                {replyAction.mode==='menu'?<div className="sars-reply-actions">
                    <button type="button" onClick={()=>void copyReply(replyAction.message)}>{t('auto_4edd1d00')}</button>
                    <button type="button" onClick={()=>{setEditText(replyAction.message.content);setEditNarration(getSARWorldNarration(replyAction.message));setReplyAction({...replyAction,mode:'edit'});}}>{t('auto_c9c77517')}</button>
                    {replyAction.message.role==='assistant'&&<><button type="button" disabled={!char} onClick={()=>setReplyAction({...replyAction,mode:'regenerate'})}>{t('auto_2e190570')}</button>
                    <button type="button" onClick={()=>setReplyAction({...replyAction,mode:'delete'})}>{t('auto_3755f56f')}</button></>}
                </div>:replyAction.mode==='edit'?<>
                    {replyAction.message.role==='assistant'&&<label className="sars-edit-label">{t('auto_979de78b')}<textarea aria-label={t('auto_6dcb8430')} value={editNarration} maxLength={2400} disabled={sending} onChange={e=>setEditNarration(e.target.value)}/></label>}
                    <label className="sars-edit-label">{replyAction.message.role==='user'?t('auto_746cf22b'):t('auto_81f9f54d')}<textarea aria-label={replyAction.message.role==='user'?t('auto_743c9726'):t('auto_6f4050c3')} value={editText} maxLength={replyAction.message.role==='user'?4000:12000} disabled={sending} onChange={e=>setEditText(e.target.value)}/></label>
                    <p>{t('auto_57565c98')}</p><button type="button" className="sars-reply-submit" disabled={sending||!editText.trim()} onClick={()=>void saveReply()}>{t('auto_60b4ae90')}</button>
                </>:replyAction.mode==='regenerate'?<>
                    <p>{t('auto_38f88d52')}</p>
                    <div><button type="button" disabled={sending} onClick={()=>setReplyAction(null)}>{t('cancel')}</button><button type="button" disabled={sending||!char} onClick={()=>void send(replyAction.message.id)}>{t('auto_8b330eee')}</button></div>
                </>:<><p>{t('auto_81157b86')}</p><button type="button" className="sars-reply-submit" disabled={sending} onClick={()=>void saveReply(true)}>{t('auto_56567b38')}</button></>}
                {error&&<p role="alert" className="sars-error">{error}</p>}
            </section></div>}
            {archiveConfirm&&<div className="sars-confirm" role="alertdialog" aria-modal="true" aria-label={t('auto_4f9f0f86')}><section><button type="button" className="sars-confirm-close" aria-label={t('auto_94967081')} onClick={()=>setArchiveConfirm(false)}><X size={18}/></button><h2>{t('auto_ab26e8bf')}</h2><p>{tx('已完成 {interactionsUsed} 次互动。原文会完整保留，封存后当前无法直接续写。', { interactionsUsed: run.interactionsUsed })}</p><div><button type="button" onClick={()=>setArchiveConfirm(false)}>{t('auto_7bb8ce24')}</button><button type="button" onClick={()=>{archive();setPage('story');}}>{t('auto_3a5768af')}</button></div></section></div>}
        </main>
    );
};
