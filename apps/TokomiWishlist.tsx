import React, { useEffect, useState } from 'react';
import { safeFetchJson } from '../utils/safeApi';
import { AppID, type APIConfig, type CharacterProfile } from '../types';
import { addWish, isWishFulfilled, readWishes, removeWish, WISHLIST_CHANGED_EVENT, type WishItem } from '../utils/wishlist';

interface Props {
    characters: CharacterProfile[];
    apiConfig: APIConfig;
    notify: (message: string) => void;
    onBuy: (wish: WishItem, character: CharacterProfile) => void;
}

/** Halaman wishlist karakter di Tokomi. */
const TokomiWishlist: React.FC<Props> = ({ characters, apiConfig, notify, onBuy }) => {
    const [wishes, setWishes] = useState(readWishes);
    const [asking, setAsking] = useState('');

    useEffect(() => {
        const refresh = () => setWishes(readWishes());
        window.addEventListener(WISHLIST_CHANGED_EVENT, refresh);
        return () => window.removeEventListener(WISHLIST_CHANGED_EVENT, refresh);
    }, []);

    const ask = async (character: CharacterProfile) => {
        if (asking) return;
        if (!apiConfig.baseUrl || !apiConfig.apiKey || !apiConfig.model) { notify('Atur API percakapan terlebih dahulu di Settings'); return; }
        setAsking(character.id);
        try {
            const personality = [character.description, character.systemPrompt, character.worldview].filter(Boolean).join('；').slice(0, 1800);
            const existing = readWishes().filter(item => item.charId === character.id).map(item => item.name).join(', ');
            const prompt = `Sebutkan SATU barang yang sedang diinginkan karakter fiksi ini, spesifik dan sesuai kepribadiannya.${existing ? ` Jangan mengulang: ${existing}.` : ''}\nKarakter: ${character.name}\nKepribadian/konteks: ${personality || 'Ikuti nama dan persona karakter.'}\nBalas HANYA JSON valid: {"name":"nama barang","price":150000}`;
            const data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` }, body: JSON.stringify({ model: apiConfig.model, messages: [{ role: 'user', content: prompt }], temperature: 0.95, max_tokens: 2000, stream: false }) }, 0, 45000, { appId: AppID.Tokomi, appName: 'Tokomi', charId: character.id, charName: character.name, purpose: 'Tanya wishlist' });
            const json = String(data?.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/)?.[0];
            if (!json) throw new Error('AI tidak mengembalikan data yang valid');
            const parsed = JSON.parse(json);
            if (!addWish(character.id, String(parsed.name || ''), parsed.price)) notify('Barang itu sudah ada atau wishlist penuh');
        } catch (error) {
            console.error('[Tokomi] wishlist failed', error);
            notify(error instanceof Error ? error.message : 'Gagal menanyakan wishlist');
        } finally {
            setAsking('');
        }
    };

    return (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-24">
            {characters.map(character => {
                const mine = wishes.filter(item => item.charId === character.id);
                return (
                    <section key={character.id} className="space-y-2 rounded-2xl border border-white/10 bg-[#191920] p-4">
                        <div className="flex items-center justify-between gap-3">
                            <b className="truncate text-sm">{character.name}</b>
                            <button type="button" disabled={!!asking} onClick={() => void ask(character)} className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs disabled:opacity-40">
                                {asking === character.id ? 'Bertanya…' : 'Tanya mau apa'}
                            </button>
                        </div>
                        {mine.map(wish => {
                            const done = isWishFulfilled(wish);
                            return (
                                <div key={wish.id} className="flex items-center gap-3 rounded-xl bg-[#25252d] p-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm">{wish.name}</p>
                                        <b className="text-xs text-pink-300">Rp {wish.price.toLocaleString('id-ID')}</b>
                                    </div>
                                    {done
                                        ? <span className="text-xs text-emerald-300">Sudah dibelikan</span>
                                        : <button type="button" onClick={() => onBuy(wish, character)} className="rounded-full bg-pink-500 px-3 py-1.5 text-xs font-semibold">Belikan</button>}
                                    <button type="button" aria-label={`Hapus ${wish.name}`} onClick={() => removeWish(wish.id)} className="px-1 text-white/40">✕</button>
                                </div>
                            );
                        })}
                        {!mine.length && <p className="text-xs text-white/40">Belum ada keinginan.</p>}
                    </section>
                );
            })}
            {!characters.length && <p className="py-12 text-center text-sm text-white/40">Belum ada karakter.</p>}
        </div>
    );
};

export default TokomiWishlist;
