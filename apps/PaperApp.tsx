import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { AppID } from '../types';
import BackButton from '../components/os/BackButton';
import Switch from '../components/os/Switch';
import { DB } from '../utils/db';
import { ContextBuilder } from '../utils/context';
import { extractContent, safeFetchJson } from '../utils/safeApi';
import { isRunnableLlmApi, resolveGlobalMainApi } from '../utils/apiSlots';
import { withReasoningEffort } from '../utils/reasoningEffort';
import { formatRecentChat } from '../utils/momentsLook';
import { trackEvent } from '../utils/analytics';
import { parseEdition, personaOf, readEditions, writeEditions, type Edition, type PaperArticle } from '../utils/worldApps';

const MAX_CAST = 6;
const chip = (on: boolean) => `min-h-[40px] rounded-full px-3 text-xs font-bold ${on ? 'bg-stone-800 text-white' : 'border border-stone-300 bg-white text-stone-700'}`;

const PaperApp: React.FC = () => {
    const { closeApp, characters, userProfile, apiConfig, apiPresets, addToast } = useOS();
    const [editions, setEditions] = useState(readEditions);
    const [openId, setOpenId] = useState(() => editions[0]?.id || '');
    const [castIds, setCastIds] = useState<string[]>(() => characters.slice(0, MAX_CAST).map(c => c.id));
    const [useChats, setUseChats] = useState(true);
    const [busy, setBusy] = useState(false);
    const [shareTo, setShareTo] = useState('');
    const abortRef = useRef<AbortController | null>(null);
    const cast = characters.filter(c => castIds.includes(c.id));
    const edition = editions.find(e => e.id === openId);
    const you = userProfile.name || 'Aku';
    const target = characters.find(c => c.id === shareTo) || cast[0];

    useEffect(() => () => abortRef.current?.abort(), []);

    const publish = async () => {
        if (busy || !cast.length) return;
        const api = resolveGlobalMainApi(apiConfig, apiPresets);
        if (!isRunnableLlmApi(api)) { addToast('Atur API dulu di Pengaturan', 'error'); return; }
        const abort = new AbortController();
        abortRef.current = abort;
        setBusy(true);
        try {
            const blocks = await Promise.all(cast.map(async c => {
                const recent = useChats ? formatRecentChat((await DB.getMessagesByCharId(c.id)).slice(-10), you, c.name) : '';
                return `## ${c.name}\n${personaOf(c, 800)}${recent ? `\nKejadian terbaru:\n${recent}` : ''}`;
            }));
            const old = editions.slice(0, 3).flatMap(e => e.articles.map(a => a.title));
            const system = `Kamu redaksi koran harian di dunia fiksi tempat orang-orang berikut tinggal, bersama ${you}.\n\n${blocks.join('\n\n')}\n\n`
                + `Tulis edisi hari ini (${new Date().toLocaleDateString('id-ID', { dateStyle: 'full' })}) dalam Bahasa Indonesia, gaya koran lokal yang jenaka: 3 sampai 5 artikel (berita utama, gosip, ramalan atau rubrik lain), masing-masing 2 sampai 4 kalimat, plus 2 iklan baris lucu.`
                + (old.length ? `\nJangan mengulang judul lama: ${old.join('; ')}.` : '')
                + `\nBalas HANYA JSON: {"name":"nama koran","headline":"judul besar","articles":[{"section":"rubrik","title":"judul","body":"isi"}],"ads":["iklan"]}`;
            const data = await safeFetchJson(`${api.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${api.apiKey || 'sk-none'}` },
                body: JSON.stringify(withReasoningEffort({
                    model: api.model, temperature: 0.95, max_tokens: 8000, stream: false,
                    messages: ContextBuilder.buildGroupWorldbookRequest<{ role: string; content: string }>({
                        scene: 'apps.newspaper', members: cast, user: userProfile,
                        history: [{ role: 'user', content: 'Terbitkan edisi hari ini.' }],
                        scanMessages: [{ role: 'user', content: blocks.join('\n') }],
                        render: (slots, rows) => [{ role: 'system', content: slots.before + system + slots.after }, ...rows],
                    }),
                }, api)),
                signal: abort.signal,
            }, 0, 0, { appId: AppID.Newspaper, appName: 'Koran Harian', purpose: 'Terbitan koran' });
            const next = parseEdition(extractContent(data) || '');
            if (abort.signal.aborted) return;
            const list = [next, ...readEditions()];
            setEditions(list);
            setOpenId(next.id);
            trackEvent('生成每日报纸', { result: 'ok' });
            try { writeEditions(list); }
            catch (error) {
                console.error('[koran] gagal menyimpan edisi', error);
                addToast('Koran terbit, tapi gagal disimpan (penyimpanan penuh?)', 'error');
            }
        } catch (error) {
            if (abort.signal.aborted) return;
            console.error('[koran] gagal menerbitkan', error);
            addToast(error instanceof Error ? error.message : 'Gagal menerbitkan koran', 'error');
            trackEvent('生成每日报纸', { result: 'failed' });
        } finally {
            if (abortRef.current === abort) { abortRef.current = null; setBusy(false); }
        }
    };

    const share = async (paper: Edition, article: PaperArticle) => {
        if (!target) return;
        try {
            await DB.saveMessage({ charId: target.id, role: 'user', type: 'text', content: `Baca deh, di ${paper.name}: "${article.title}" — ${article.body}` });
            addToast(`Terkirim ke chat ${target.name}`, 'success');
        } catch (error) {
            console.error('[koran] gagal mengirim artikel ke chat', error);
            addToast('Gagal mengirim ke chat', 'error');
        }
    };

    return (
        <div className="flex h-full flex-col bg-stone-100 text-stone-800">
            <div className="flex shrink-0 items-center gap-2 px-4 py-2">
                <BackButton onClick={closeApp} />
                <span className="font-bold">Koran Harian</span>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <div className="space-y-2 rounded-2xl bg-white p-3">
                    <div className="text-xs font-bold">Siapa yang bisa masuk berita? (maks. {MAX_CAST})</div>
                    <div className="flex flex-wrap gap-2">
                        {characters.map(c => <button key={c.id} className={chip(castIds.includes(c.id))} aria-pressed={castIds.includes(c.id)}
                            onClick={() => setCastIds(ids => ids.includes(c.id) ? ids.filter(x => x !== c.id) : ids.length < MAX_CAST ? [...ids, c.id] : ids)}>{c.name}</button>)}
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                        <span>Pakai obrolan terakhir mereka sebagai bahan berita</span>
                        <Switch size="sm" checked={useChats} onChange={setUseChats} aria-label="Pakai obrolan terakhir" />
                    </div>
                    <button className="min-h-[44px] w-full rounded-2xl bg-stone-800 text-sm font-bold text-white disabled:opacity-40" disabled={busy || !cast.length} onClick={() => void publish()}>
                        {busy ? 'Sedang dicetak…' : 'Terbitkan edisi baru'}
                    </button>
                </div>
                {editions.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">
                    {editions.map(e => <button key={e.id} className={`${chip(e.id === openId)} shrink-0`} onClick={() => setOpenId(e.id)}>{new Date(e.createdAt).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</button>)}
                </div>}
                {edition && <article className="space-y-4 rounded-2xl bg-[#fbf8f0] p-4 font-serif shadow-sm">
                    <header className="border-b-4 border-double border-stone-700 pb-2 text-center">
                        <div className="text-xs uppercase tracking-widest">{edition.name}</div>
                        <h1 className="text-2xl font-bold">{edition.headline}</h1>
                        <div className="text-[11px] opacity-60">{new Date(edition.createdAt).toLocaleDateString('id-ID', { dateStyle: 'full' })}</div>
                    </header>
                    {characters.length > 0 && <label className="flex items-center gap-2 font-sans text-xs">
                        Kirim artikel ke
                        <select value={target?.id || ''} onChange={e => setShareTo(e.target.value)} className="min-h-[36px] rounded-xl border border-stone-300 bg-white px-2 text-stone-800">
                            {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </label>}
                    {edition.articles.map((a, i) => <section key={i} className="border-b border-stone-300 pb-3">
                        <div className="text-[11px] uppercase opacity-60">{a.section}</div>
                        <h2 className="font-bold">{a.title}</h2>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{a.body}</p>
                        <button className="mt-2 min-h-[36px] font-sans text-xs font-bold underline disabled:opacity-40" disabled={!target} onClick={() => void share(edition, a)}>Bahas di chat</button>
                    </section>)}
                    {edition.ads.map((ad, i) => <div key={i} className="border border-dashed border-stone-500 p-2 text-center text-xs">{ad}</div>)}
                </article>}
            </div>
        </div>
    );
};

export default PaperApp;
