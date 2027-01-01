import React, { useState } from 'react';
import { ArrowLeft } from '@phosphor-icons/react';
import { useOS } from '../context/OSContext';
import { AppID } from '../types';
import { DB } from '../utils/db';
import { safeFetchJson } from '../utils/safeApi';
import { resolveDialogueApi } from '../utils/characterApi';
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from '../utils/userSpaces';

interface Recipe {
    id: string;
    charId: string;
    dish: string;
    emoji: string;
    ingredients: string[];
    steps: string[];
    comment: string;
    stars: number;
    createdAt: number;
}

const PANTRY = ['🍚 Nasi', '🍜 Mie', '🥚 Telur', '🍗 Ayam', '🦐 Udang', '🧀 Keju', '🥔 Kentang', '🍅 Tomat', '🧄 Bawang', '🌶️ Cabai', '🥬 Sayur', '🍄 Jamur', '🥛 Susu', '🍫 Cokelat', '🍓 Stroberi', '🍞 Roti'];
const storage = (): Storage => {
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; }
};
const readBook = (): Recipe[] => {
    try { const value = JSON.parse(storage().getItem('dapur:resep') || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
};
const writeBook = (book: Recipe[]) => { try { storage().setItem('dapur:resep', JSON.stringify(book.slice(0, 60))); } catch { /* penyimpanan penuh */ } };

const card = 'rounded-2xl bg-white p-4 shadow-sm';
const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-xs ${on ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-900'}`;

const DapurApp: React.FC = () => {
    const { characters, userProfile, apiConfig, closeApp, addToast } = useOS();
    const [charId, setCharId] = useState(characters[0]?.id || '');
    const [picked, setPicked] = useState<string[]>([]);
    const [extra, setExtra] = useState('');
    const [cooking, setCooking] = useState(false);
    const [book, setBook] = useState(readBook);
    const [openId, setOpenId] = useState('');
    const char = characters.find(item => item.id === charId);

    const toggle = (item: string) => setPicked(current => current.includes(item) ? current.filter(x => x !== item) : [...current, item]);

    const cook = async () => {
        if (!char || cooking) return;
        const ingredients = [...picked, ...extra.split(',').map(x => x.trim()).filter(Boolean)];
        if (!ingredients.length) { addToast('Pilih bahannya dulu', 'info'); return; }
        const api = resolveDialogueApi(apiConfig, char);
        if (!api.baseUrl || !api.apiKey || !api.model) { addToast('Atur API percakapan terlebih dahulu di Settings', 'error'); return; }
        setCooking(true);
        try {
            const personality = [char.description, char.systemPrompt, char.worldview].filter(Boolean).join('; ').slice(0, 1800);
            const prompt = `${userProfile.name} dan karakter fiksi "${char.name}" memasak bersama. Bahan: ${ingredients.join(', ')}.\nKepribadian/konteks karakter: ${personality || 'ikuti namanya'}\nCeritakan dalam bahasa Indonesia. Hasil boleh gagal lucu kalau bahannya aneh.\nBalas HANYA JSON valid: {"dish":"nama masakan","emoji":"satu emoji","steps":["3 sampai 5 langkah singkat, sebut siapa melakukan apa"],"comment":"komentar karakter setelah mencicipi, sesuai kepribadiannya","stars":4}`;
            const data = await safeFetchJson(`${api.baseUrl.replace(/\/+$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${api.apiKey}` }, body: JSON.stringify({ model: api.model, messages: [{ role: 'user', content: prompt }], temperature: 0.9, max_tokens: 2000, stream: false }) }, 0, 60000, { appId: AppID.Dapur, appName: 'Dapur bareng', charId: char.id, charName: char.name, purpose: 'Masak bareng' });
            const json = String(data?.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/)?.[0];
            if (!json) throw new Error('AI tidak mengembalikan resep yang valid');
            const parsed = JSON.parse(json);
            const recipe: Recipe = {
                id: `RSP-${Date.now().toString(36)}`, charId: char.id, ingredients, createdAt: Date.now(),
                dish: String(parsed.dish || 'Masakan misterius').slice(0, 80), emoji: String(parsed.emoji || '🍳').slice(0, 8),
                steps: (Array.isArray(parsed.steps) ? parsed.steps : []).map(String).slice(0, 6),
                comment: String(parsed.comment || ''), stars: Math.min(5, Math.max(1, Math.round(Number(parsed.stars) || 3))),
            };
            const next = [recipe, ...readBook()];
            writeBook(next); setBook(next); setOpenId(recipe.id); setPicked([]); setExtra('');
        } catch (error) {
            console.warn('[dapur] gagal memasak', error);
            addToast(error instanceof Error ? error.message : 'Gagal memasak', 'error');
        } finally {
            setCooking(false);
        }
    };

    const share = async (recipe: Recipe) => {
        await DB.saveMessage({ charId: recipe.charId, role: 'user', type: 'text', content: `Tadi kita masak ${recipe.emoji} ${recipe.dish} bareng (bahan: ${recipe.ingredients.join(', ')}). Katamu: "${recipe.comment}"` });
        window.dispatchEvent(new CustomEvent('tokomi:chat-updated', { detail: { charId: recipe.charId } }));
        addToast('Dikirim ke chat', 'success');
    };
    const remove = (id: string) => { const next = book.filter(item => item.id !== id); writeBook(next); setBook(next); };

    return (
        <div className="flex h-full flex-col bg-orange-50 text-slate-800">
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-orange-100 bg-white px-4">
                <button type="button" aria-label="Kembali" onClick={closeApp}><ArrowLeft size={20} /></button>
                <b>Dapur bareng</b>
            </header>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-10">
                <section className={card + ' space-y-3'}>
                    <select value={charId} onChange={e => setCharId(e.target.value)} className="w-full rounded-xl bg-orange-50 p-2.5 text-sm">
                        {characters.map(item => <option key={item.id} value={item.id}>Masak bareng {item.name}</option>)}
                    </select>
                    <div className="flex flex-wrap gap-2">
                        {PANTRY.map(item => <button key={item} type="button" aria-pressed={picked.includes(item)} onClick={() => toggle(item)} className={chip(picked.includes(item))}>{item}</button>)}
                    </div>
                    <input value={extra} onChange={e => setExtra(e.target.value)} placeholder="Bahan lain, pisahkan dengan koma" className="w-full rounded-xl bg-orange-50 p-2.5 text-sm outline-none" />
                    <button type="button" disabled={cooking || !char} onClick={() => void cook()} className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{cooking ? 'Lagi masak…' : 'Masak!'}</button>
                </section>
                <b className="block text-sm">Buku resep kita</b>
                {book.map(recipe => (
                    <section key={recipe.id} className={card}>
                        <button type="button" onClick={() => setOpenId(openId === recipe.id ? '' : recipe.id)} className="flex w-full items-center gap-3 text-left">
                            <span className="text-3xl">{recipe.emoji}</span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold">{recipe.dish}</span>
                                <span className="block text-xs text-slate-500">{characters.find(c => c.id === recipe.charId)?.name} · {'★'.repeat(recipe.stars)}</span>
                            </span>
                        </button>
                        {openId === recipe.id && (
                            <div className="mt-3 space-y-2 text-sm">
                                <p className="text-xs text-slate-500">{recipe.ingredients.join(', ')}</p>
                                <ol className="list-decimal space-y-1 pl-5">{recipe.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
                                <p className="rounded-xl bg-orange-50 p-3">“{recipe.comment}”</p>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => void share(recipe)} className={chip(true)}>Kirim ke chat</button>
                                    <button type="button" onClick={() => remove(recipe.id)} className={chip(false)}>Hapus</button>
                                </div>
                            </div>
                        )}
                    </section>
                ))}
                {!book.length && <p className="py-6 text-center text-sm text-slate-400">Belum ada masakan.</p>}
            </div>
        </div>
    );
};

export default DapurApp;
