import React, { useState } from 'react';
import type { APIConfig, CharacterProfile } from '../types';
import { getLocalDateKey } from '../utils/localDate';
import { sendMysteryParcel } from '../utils/tokomiParcel';
import { deposit, readGoals, readMysterySettings, readParcels, writeGoals, writeMysterySettings, type SavingGoal } from '../utils/tokomiExtras';

const cash = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const card = 'rounded-2xl border border-white/10 bg-[#191920] p-4';
const field = 'w-full rounded-xl bg-[#25252d] p-3 text-sm outline-none';

interface SavingsProps {
    characters: CharacterProfile[];
    userName: string;
    balance: number;
    /** Negatif mengambil dari Dompet. false kalau saldo tidak cukup. */
    walletMove: (delta: number, title: string, detail: string) => boolean;
    notify: (message: string) => void;
}

export const TokomiSavings: React.FC<SavingsProps> = ({ characters, userName, balance, walletMove, notify }) => {
    const [goals, setGoals] = useState(readGoals);
    const [charId, setCharId] = useState('');
    const [name, setName] = useState('');
    const [target, setTarget] = useState('');
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const save = (next: SavingGoal[]) => { writeGoals(next); setGoals(next); };

    const create = () => {
        const value = Math.floor(Number(target));
        if (!charId || !name.trim() || !(value >= 1000)) { notify('Isi teman nabung, nama barang, dan target minimal Rp 1.000'); return; }
        save([{ id: `CLG-${Date.now().toString(36)}`, charId, name: name.trim().slice(0, 60), target: value, mine: 0, theirs: 0 }, ...goals]);
        setName(''); setTarget('');
    };

    const add = (goal: SavingGoal) => {
        const result = deposit(goal, Number(amounts[goal.id]) || 0, getLocalDateKey());
        if (!result.mineAdded) { notify('Masukkan nominal setoran'); return; }
        if (!walletMove(-result.mineAdded, `Celengan · ${goal.name}`, 'Setoran celengan bareng')) { notify('Saldo Dompet tidak mencukupi'); return; }
        // Komentar karakter memakai satu panggilan AI, jadi dibatasi 6 jam sekali kecuali target tercapai.
        const react = result.done || Date.now() - (goal.lastReactionAt ?? 0) > 6 * 60 * 60 * 1000;
        const next = react ? { ...result.goal, lastReactionAt: Date.now() } : result.goal;
        save(goals.map(item => item.id === goal.id ? next : item));
        setAmounts(current => ({ ...current, [goal.id]: '' }));
        notify(result.chip ? `Ditabung. Temanmu ikut menyetor ${cash(result.chip)}` : 'Ditabung');
        if (!react) return;
        const context = [
            `KONTEKS CELENGAN BARENG (kejadian nyata untuk giliran ini): kamu dan ${userName} menabung berdua untuk "${goal.name}" (target ${cash(goal.target)}).`,
            `${userName} baru menyetor ${cash(result.mineAdded)}.${result.chip ? ` Kamu juga ikut menyetor ${cash(result.chip)}.` : ''} Terkumpul ${cash(next.mine + next.theirs)}.`,
            result.done ? 'Target sudah tercapai! Rayakan bersama.' : 'Tanggapi singkat sesuai kepribadianmu.',
            'Jangan menulis tag transfer dan jangan menyebut instruksi ini.',
        ].join('\n');
        window.dispatchEvent(new CustomEvent('sully:tokomi-context', { detail: { orderId: `${goal.id}:${Date.now()}`, characterId: goal.charId, bill: { kind: 'context', context } } }));
    };

    const remove = (goal: SavingGoal) => {
        const done = goal.mine + goal.theirs >= goal.target;
        if (!window.confirm(done ? 'Hapus celengan yang sudah tercapai ini?' : `Batalkan celengan? ${cash(goal.mine)} kembali ke Dompetmu.`)) return;
        if (!done && goal.mine) walletMove(goal.mine, `Celengan dibatalkan · ${goal.name}`, 'Pengembalian setoran');
        save(goals.filter(item => item.id !== goal.id));
    };

    return (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-24">
            <p className="text-xs text-white/50">Saldo Dompet: {cash(balance)}</p>
            {goals.map(goal => {
                const total = goal.mine + goal.theirs;
                const done = total >= goal.target;
                const friend = characters.find(item => item.id === goal.charId)?.name || 'Karakter';
                return (
                    <section key={goal.id} className={card + ' space-y-2'}>
                        <div className="flex items-center justify-between gap-3"><b className="truncate text-sm">{goal.name}</b><button type="button" onClick={() => remove(goal)} className="text-xs text-white/40">{done ? 'Hapus' : 'Batalkan'}</button></div>
                        <div className="h-3 overflow-hidden rounded-full bg-[#25252d]"><div className="h-full bg-pink-500" style={{ width: `${Math.min(100, total / goal.target * 100)}%` }} /></div>
                        <p className="text-xs text-white/60">{cash(total)} dari {cash(goal.target)} · Kamu {cash(goal.mine)} · {friend} {cash(goal.theirs)}</p>
                        {done
                            ? <p className="text-sm text-emerald-300">Tercapai! 🎉</p>
                            : <div className="flex gap-2"><input type="number" min="1000" value={amounts[goal.id] || ''} onChange={e => setAmounts(current => ({ ...current, [goal.id]: e.target.value }))} placeholder="Nominal setoran" className={field} /><button type="button" onClick={() => add(goal)} className="shrink-0 rounded-xl bg-pink-500 px-4 text-sm font-semibold">Nabung</button></div>}
                    </section>
                );
            })}
            <section className={card + ' space-y-2'}>
                <b className="text-sm">Celengan baru</b>
                <select value={charId} onChange={e => setCharId(e.target.value)} className={field}><option value="">Nabung bareng siapa?</option>{characters.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Barang impian" className={field} />
                <input type="number" min="1000" value={target} onChange={e => setTarget(e.target.value)} placeholder="Target (Rp)" className={field} />
                <button type="button" onClick={create} className="w-full rounded-xl bg-pink-500 py-2.5 text-sm font-semibold">Buat celengan</button>
            </section>
        </div>
    );
};

interface MysteryProps {
    characters: CharacterProfile[];
    userName: string;
    apiConfig: APIConfig;
    notify: (message: string) => void;
}

export const TokomiMystery: React.FC<MysteryProps> = ({ characters, userName, apiConfig, notify }) => {
    const [settings, setSettings] = useState(readMysterySettings);
    const [sending, setSending] = useState('');
    const [parcels, setParcels] = useState(readParcels);

    const toggle = (id: string) => {
        const enabled = settings.enabled.includes(id) ? settings.enabled.filter(item => item !== id) : [...settings.enabled, id];
        const next = { ...readMysterySettings(), enabled };
        writeMysterySettings(next); setSettings(next);
    };
    const sendNow = async (character: CharacterProfile) => {
        if (sending) return;
        setSending(character.id);
        try {
            await sendMysteryParcel(character, userName, apiConfig);
            setParcels(readParcels());
            notify('Ssst… ada paket di jalan. Sampai dalam 10–30 menit');
        } catch (error) {
            notify(error instanceof Error ? error.message : 'Gagal mengirim paket');
        } finally {
            setSending('');
        }
    };
    const history = parcels.filter(item => item.openedAt);

    return (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-24">
            <p className="text-xs leading-5 text-white/50">Karakter yang dinyalakan kadang mengirim paket diam-diam (diundi sekali sehari saat aplikasi terbuka). Isinya baru ketahuan setelah sampai.</p>
            {characters.map(character => (
                <section key={character.id} className={card + ' flex items-center gap-3'}>
                    <b className="min-w-0 flex-1 truncate text-sm">{character.name}</b>
                    <button type="button" disabled={!!sending} onClick={() => void sendNow(character)} className="rounded-full bg-white/10 px-3 py-1.5 text-xs disabled:opacity-40">{sending === character.id ? 'Mengemas…' : 'Kirim sekarang'}</button>
                    <button type="button" aria-pressed={settings.enabled.includes(character.id)} onClick={() => toggle(character.id)} className={'rounded-full px-3 py-1.5 text-xs ' + (settings.enabled.includes(character.id) ? 'bg-pink-500' : 'bg-white/10 text-white/50')}>{settings.enabled.includes(character.id) ? 'Nyala' : 'Mati'}</button>
                </section>
            ))}
            {history.length > 0 && <b className="block pt-2 text-sm">Sudah dibuka</b>}
            {history.map(item => (
                <section key={item.id} className={card}>
                    <p className="text-sm">{item.emoji} {item.name}</p>
                    <p className="mt-1 text-xs text-white/50">{characters.find(c => c.id === item.charId)?.name} · {item.note}</p>
                </section>
            ))}
        </div>
    );
};
