import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { AppID, type CharacterProfile } from '../types';
import BackButton from '../components/os/BackButton';
import { DB } from '../utils/db';
import { ContextBuilder } from '../utils/context';
import { extractContent, safeFetchJson } from '../utils/safeApi';
import { resolveDialogueApi } from '../utils/characterApi';
import { isRunnableLlmApi, resolveGlobalMainApi } from '../utils/apiSlots';
import { withReasoningEffort } from '../utils/reasoningEffort';
import { formatRecentChat } from '../utils/momentsLook';
import { trackEvent } from '../utils/analytics';
import { parseWatchComments, personaOf, type WatchComment } from '../utils/worldApps';

const MAX_GUESTS = 3;
const AUTO_MS = 2 * 60_000;
const card = 'rounded-2xl bg-white p-3 shadow-sm';
const primary = 'min-h-[44px] rounded-2xl bg-indigo-600 px-4 text-sm font-bold text-white active:scale-95 disabled:opacity-40';
const secondary = 'min-h-[44px] rounded-2xl border border-indigo-200 bg-white px-4 text-sm font-bold text-indigo-700 active:scale-95 disabled:opacity-40';

/** Potret adegan yang sedang tampil, dikecilkan. Kosong kalau video belum siap. */
const grabFrame = (video: HTMLVideoElement | null): string => {
    if (!video || !video.videoWidth || video.readyState < 2) return '';
    try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(512, video.videoWidth);
        canvas.height = Math.round(video.videoHeight * canvas.width / video.videoWidth);
        canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.7);
    } catch (error) {
        console.warn('[nonton] gagal memotret adegan', error);
        return '';
    }
};

const WatchApp: React.FC = () => {
    const { closeApp, characters, userProfile, apiConfig, apiPresets, addToast } = useOS();
    const [guestIds, setGuestIds] = useState<string[]>([]);
    const [title, setTitle] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [watching, setWatching] = useState(false);
    const [comments, setComments] = useState<WatchComment[]>([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [auto, setAuto] = useState(false);
    const [note, setNote] = useState('');
    const videoRef = useRef<HTMLVideoElement>(null);
    const abortRef = useRef<AbortController | null>(null);
    const askRef = useRef<(trigger: 'manual' | 'auto', said?: string) => void>(() => {});
    const guests = guestIds.map(id => characters.find(c => c.id === id)).filter(Boolean) as CharacterProfile[];
    const you = userProfile.name || 'Aku';

    useEffect(() => () => abortRef.current?.abort(), []);
    useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);
    useEffect(() => {
        if (!auto || !watching) return;
        const timer = window.setInterval(() => {
            // Video dijeda berarti belum ada yang baru untuk dikomentari
            if (videoRef.current && !videoRef.current.paused) askRef.current('auto');
        }, AUTO_MS);
        return () => window.clearInterval(timer);
    }, [auto, watching]);

    const ask = async (trigger: 'manual' | 'auto', said = '') => {
        if (abortRef.current || !guests.length) return;
        const solo = guests.length === 1 ? guests[0] : null;
        const api = solo ? resolveDialogueApi(apiConfig, solo, undefined, apiPresets) : resolveGlobalMainApi(apiConfig, apiPresets);
        if (!isRunnableLlmApi(api)) { addToast('Atur API dulu di Pengaturan', 'error'); setAuto(false); return; }
        const abort = new AbortController();
        abortRef.current = abort;
        setBusy(true);
        const history = said ? [...comments, { name: you, text: said }] : comments;
        if (said) { setComments(history); setInput(''); }
        try {
            // Obrolan pribadi hanya dibawa saat menonton berdua, supaya tidak bocor ke karakter lain
            const recent = solo ? formatRecentChat((await DB.getMessagesByCharId(solo.id)).slice(-12), you, solo.name) : '';
            const frame = grabFrame(videoRef.current);
            const seconds = Math.floor(videoRef.current?.currentTime || 0);
            const system = `Kalian sedang nonton bareng ${you}. Judul: ${title || '(tanpa judul)'}.\n\n`
                + guests.map(c => `## ${c.name}\n${personaOf(c, 1500)}`).join('\n\n')
                + (recent ? `\n\n## Obrolan terakhir\n${recent}` : '')
                + `\n\nBeri komentar singkat seperti orang yang sedang nonton bareng: reaksi, tebakan, celetukan, atau menanggapi satu sama lain. Satu sampai dua kalimat per komentar, Bahasa Indonesia santai. Jangan mengarang adegan yang tidak kamu lihat atau tidak diceritakan.\nBalas HANYA JSON: [{"name":"nama karakter","text":"komentar"}]`;
            const turn = (history.length ? `Percakapan sejauh ini:\n${history.slice(-20).map(c => `${c.name}: ${c.text}`).join('\n')}\n\n` : '')
                + (videoRef.current ? `Posisi video: menit ${Math.floor(seconds / 60)} detik ${seconds % 60}.` : '')
                + (frame ? ' Gambar terlampir adalah adegan saat ini.' : '');
            const userText = turn || 'Filmnya baru mulai.';
            const send = (withFrame: boolean) => safeFetchJson(`${api.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${api.apiKey || 'sk-none'}` },
                body: JSON.stringify(withReasoningEffort({
                    model: api.model, temperature: 0.9, max_tokens: 4000, stream: false,
                    messages: ContextBuilder.buildGroupWorldbookRequest<{ role: string; content: any }>({
                        scene: 'apps.watchTogether', members: guests, user: userProfile,
                        history: [{ role: 'user', content: userText }],
                        render: (slots, rows) => [
                            { role: 'system', content: slots.before + system + slots.after },
                            // Gambar hanya ditempel ke pesan giliran ini, bukan ke sisipan world book
                            ...rows.map(row => withFrame && row.role === 'user' && row.content === userText ? { ...row, content: [{ type: 'text', text: userText }, { type: 'image_url', image_url: { url: frame } }] } : row),
                        ],
                    }),
                }, api)),
                signal: abort.signal,
            }, 0, 0, { appId: AppID.Watch, appName: 'Nonton Bareng', ...(solo ? { charId: solo.id, charName: solo.name } : {}), purpose: 'Komentar nonton' });
            let data;
            try {
                data = await send(!!frame);
                if (frame) setNote('');
            } catch (error) {
                if (!frame || abort.signal.aborted) throw error;
                console.warn('[nonton] kirim gambar gagal, dicoba tanpa gambar', error);
                data = await send(false);
                setNote('Gambar adegan gagal dikirim (mungkin model tidak bisa melihat gambar). Ceritakan adegannya lewat kolom ketik.');
            }
            const next = parseWatchComments(extractContent(data) || '', guests.map(c => c.name));
            if (!next.length) throw new Error('Jawaban model tidak bisa dibaca');
            if (abort.signal.aborted) return;
            setComments(current => [...current, ...next]);
            trackEvent('一起看评论', { trigger, result: 'ok' });
        } catch (error) {
            if (abort.signal.aborted) return;
            console.error('[nonton] gagal meminta komentar', error);
            addToast(error instanceof Error ? error.message : 'Gagal meminta komentar', 'error');
            trackEvent('一起看评论', { trigger, result: 'failed' });
            setAuto(false);
        } finally {
            if (abortRef.current === abort) { abortRef.current = null; setBusy(false); }
        }
    };
    askRef.current = (trigger, said) => { void ask(trigger, said); };

    const finish = async (remember: boolean) => {
        if (remember) {
            try {
                for (const guest of guests) {
                    const lines = comments.filter(c => c.name === guest.name).slice(-3).map(c => `"${c.text}"`).join(' ');
                    await DB.saveMessage({ charId: guest.id, role: 'user', type: 'text', content: `Tadi kita nonton ${title || 'video'} bareng.${lines ? ` Komentarmu: ${lines}` : ''}` });
                }
                addToast('Disimpan ke chat', 'success');
            } catch (error) {
                console.error('[nonton] gagal menyimpan ke chat', error);
                addToast('Gagal menyimpan ke chat', 'error');
                return;
            }
        }
        abortRef.current?.abort();
        abortRef.current = null;
        setBusy(false); setAuto(false); setWatching(false); setComments([]); setNote(''); setVideoUrl('');
    };

    const toggle = (id: string) => setGuestIds(ids => ids.includes(id) ? ids.filter(x => x !== id) : ids.length < MAX_GUESTS ? [...ids, id] : ids);

    return (
        <div className="flex h-full flex-col bg-indigo-50 text-slate-700">
            <div className="flex shrink-0 items-center gap-2 px-4 py-2">
                <BackButton onClick={closeApp} />
                <span className="font-bold">Nonton Bareng</span>
            </div>
            {!watching ? (
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    <div className="text-sm font-bold">Ajak siapa? (maks. {MAX_GUESTS})</div>
                    <div className="flex flex-wrap gap-2">
                        {characters.map(c => <button key={c.id} className={guestIds.includes(c.id) ? primary : secondary} aria-pressed={guestIds.includes(c.id)} onClick={() => toggle(c.id)}>{c.name}</button>)}
                    </div>
                    <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Judul tontonan" className="min-h-[44px] w-full rounded-2xl bg-white px-3 text-sm" />
                    <label className={`${secondary} flex cursor-pointer items-center justify-center`}>
                        {videoUrl ? 'Ganti video' : 'Pilih video dari HP (opsional)'}
                        <input type="file" accept="video/*" hidden onChange={e => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setVideoUrl(URL.createObjectURL(file));
                            if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
                        }} />
                    </label>
                    <button className={`${primary} w-full`} disabled={!guests.length || (!title.trim() && !videoUrl)} onClick={() => setWatching(true)}>Mulai nonton</button>
                </div>
            ) : (
                <>
                    {videoUrl && <video ref={videoRef} src={videoUrl} controls playsInline className="max-h-[40%] w-full shrink-0 bg-black" />}
                    <div className="flex-1 space-y-2 overflow-y-auto p-3">
                        {comments.map((c, i) => <div key={i} className={`${card} text-sm`}><b>{c.name}</b><div className="whitespace-pre-wrap">{c.text}</div></div>)}
                        {busy && <div className="text-xs opacity-60">Lagi ngetik…</div>}
                        {note && <div className="text-xs text-amber-700">{note}</div>}
                    </div>
                    <div className="shrink-0 space-y-2 p-3">
                        <div className="flex gap-2">
                            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ngomong atau ceritakan adegannya" className="min-h-[44px] min-w-0 flex-1 rounded-2xl bg-white px-3 text-sm" />
                            <button className={primary} disabled={busy || !input.trim()} onClick={() => void ask('manual', input.trim())}>Kirim</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button className={secondary} disabled={busy} onClick={() => void ask('manual')}>Minta komentar</button>
                            {videoUrl && <button className={auto ? primary : secondary} aria-pressed={auto} onClick={() => setAuto(v => !v)}>Otomatis tiap 2 menit</button>}
                            <button className={secondary} disabled={!comments.length} onClick={() => void finish(true)}>Selesai & simpan</button>
                            <button className={secondary} onClick={() => void finish(false)}>Selesai</button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default WatchApp;
