import React, { useState } from 'react';
import { useOS } from '../../context/OSContext';
import { ContextBuilder } from '../../utils/context';
import { loadCharacterContextMessages } from '../../utils/chatContextRange';
import { normalizeMessageContent } from '../../utils/messageFormat';
import { extractContent, safeFetchJson } from '../../utils/safeApi';
import type { CharacterProfile } from '../../types';

type SecretEntry = { id: string; date: string; text: string };
type WithSecrets = CharacterProfile & { secretDiaries?: SecretEntry[] };

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const SecretDiary: React.FC<{ charId: string }> = ({ charId }) => {
    const { characters, apiConfig, userProfile, updateCharacter, addToast } = useOS();
    const [busy, setBusy] = useState(false);
    const [openId, setOpenId] = useState<string | null>(null);
    const char = characters.find(c => c.id === charId) as WithSecrets | undefined;
    if (!char) return null;
    const entries = char.secretDiaries ?? [];
    const written = entries.some(e => e.date === today());

    const write = async () => {
        if (busy || written) return;
        if (!apiConfig.apiKey) { addToast('Atur API dulu di Pengaturan', 'error'); return; }
        setBusy(true);
        try {
            const recent = (await loadCharacterContextMessages(char))
                .slice(-30)
                .map(m => `${m.role === 'user' ? userProfile.name : char.name}: ${normalizeMessageContent(m, char.name, userProfile.name)}`)
                .join('\n');
            const system = `Tulis diary RAHASIA milikmu untuk hari ini (${today()}). ${userProfile.name} tidak akan membacanya, jadi jujurlah: perasaan yang kamu sembunyikan, hal yang tidak berani kamu katakan, dan kejadianmu sendiri hari ini. Sudut pandang orang pertama, 100-200 kata, dalam bahasa yang dipakai di obrolan (kalau belum ada, Bahasa Indonesia). Hanya isi diary, tanpa judul.\n\nObrolan terakhir:\n${recent}`;
            const data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` },
                body: JSON.stringify({
                    model: apiConfig.model,
                    messages: await ContextBuilder.buildCharacterRequest({ char, user: userProfile, scene: 'apps.journal' }, [
                        { role: 'system', content: system },
                        { role: 'user', content: 'Tulis sekarang.' },
                    ]),
                    temperature: 0.9,
                }),
            }, 0, 0, { appId: 'journal', appName: 'Diary', charId: char.id, charName: char.name, purpose: 'Diary rahasia' });
            const text = extractContent(data)?.trim();
            if (!text) throw new Error('kosong');
            const entry: SecretEntry = { id: `secret-${Date.now()}`, date: today(), text };
            await updateCharacter(char.id, latest => ({
                secretDiaries: [entry, ...((latest as WithSecrets).secretDiaries ?? [])],
            } as Partial<CharacterProfile>));
        } catch {
            addToast('Diary rahasia gagal ditulis, coba lagi', 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mb-8 rounded-2xl bg-slate-800 text-white p-4">
            <div className="text-sm font-bold mb-2">🔒 Diary rahasia {char.name}</div>
            <button type="button" onClick={write} disabled={busy || written}
                className="w-full min-h-[44px] rounded-xl bg-white/10 text-xs font-bold disabled:opacity-50">
                {busy ? 'Sedang menulis diam-diam…' : written ? 'Hari ini sudah ditulis' : 'Biarkan dia menulis hari ini'}
            </button>
            {entries.slice(0, 7).map(e => (
                <button type="button" key={e.id} onClick={() => setOpenId(openId === e.id ? null : e.id)}
                    className="block w-full text-left mt-2 rounded-xl bg-white/5 p-3">
                    <div className="text-[11px] opacity-60">{e.date} · {openId === e.id ? 'tutup' : 'intip'}</div>
                    {openId === e.id && <p className="mt-1 text-sm leading-relaxed whitespace-pre-wrap">{e.text}</p>}
                </button>
            ))}
        </div>
    );
};

export default SecretDiary;
