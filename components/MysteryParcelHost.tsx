import React, { useEffect, useRef, useState } from 'react';
import { useOS } from '../context/OSContext';
import { DB } from '../utils/db';
import { getLocalDateKey } from '../utils/localDate';
import { sendMysteryParcel } from '../utils/tokomiParcel';
import { PARCEL_CHANGED_EVENT, readMysterySettings, readParcels, writeMysterySettings, writeParcels, type MysteryParcel } from '../utils/tokomiExtras';

/** Mengundi paket misteri (sekali sehari per karakter, peluang 25%) dan menampilkan paket yang sudah sampai. */
const MysteryParcelHost: React.FC = () => {
    const { characters, userProfile, apiConfig } = useOS();
    const latest = useRef({ characters, userProfile, apiConfig });
    latest.current = { characters, userProfile, apiConfig };
    const [arrived, setArrived] = useState<MysteryParcel[]>([]);
    const [opened, setOpened] = useState<MysteryParcel | null>(null);

    useEffect(() => {
        let sending = false;
        const showArrived = () => setArrived(readParcels().filter(item => !item.openedAt && item.arriveAt <= Date.now()));
        const check = async () => {
            if (document.visibilityState !== 'visible') return;
            showArrived();
            if (sending) return;
            const { characters, userProfile, apiConfig } = latest.current;
            if (!apiConfig.apiKey) return;
            const settings = readMysterySettings();
            const today = getLocalDateKey();
            const character = characters.find(item => settings.enabled.includes(item.id) && settings.rolled[item.id] !== today
                && !readParcels().some(parcel => parcel.charId === item.id && !parcel.openedAt));
            if (!character) return;
            writeMysterySettings({ ...settings, rolled: { ...settings.rolled, [character.id]: today } });
            if (Math.random() >= 0.25) return;
            sending = true;
            try { await sendMysteryParcel(character, userProfile.name, apiConfig); }
            catch (error) { console.warn('[paket misteri] gagal mengirim', error); }
            finally { sending = false; }
        };
        const first = window.setTimeout(() => void check(), 8000);
        const timer = window.setInterval(() => void check(), 30_000);
        window.addEventListener(PARCEL_CHANGED_EVENT, showArrived);
        return () => { window.clearTimeout(first); window.clearInterval(timer); window.removeEventListener(PARCEL_CHANGED_EVENT, showArrived); };
    }, []);

    const nameOf = (id: string) => characters.find(item => item.id === id)?.name || 'seseorang';

    const open = async (parcel: MysteryParcel) => {
        const openedAt = Date.now();
        writeParcels(readParcels().map(item => item.id === parcel.id ? { ...item, openedAt } : item));
        setOpened(parcel);
        try {
            await DB.saveMessage({ charId: parcel.charId, role: 'assistant', type: 'text', content: `[Paket misteri dibuka: ${parcel.emoji} ${parcel.name}] ${parcel.note}`, timestamp: openedAt });
            window.dispatchEvent(new CustomEvent('tokomi:chat-updated', { detail: { charId: parcel.charId } }));
        } catch (error) {
            console.warn('[paket misteri] gagal menyimpan ke chat', error);
        }
    };

    return (
        <>
            {arrived.length > 0 && !opened && (
                <button type="button" onClick={() => void open(arrived[0])}
                    className="fixed bottom-24 left-3 right-3 z-[9000] mx-auto flex max-w-[420px] items-center gap-3 rounded-[22px] border border-white/20 bg-[#2c2c2e]/90 p-3 text-left text-white shadow-lg">
                    <span className="text-3xl">📦</span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold">Ada paket misteri dari {nameOf(arrived[0].charId)}</span>
                        <span className="block text-xs text-white/70">Ketuk untuk membuka</span>
                    </span>
                </button>
            )}
            {opened && (
                <div role="dialog" aria-modal="true" className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/70 p-8 text-white" onClick={() => setOpened(null)}>
                    <div className="w-full max-w-xs rounded-3xl bg-[#191920] p-6 text-center">
                        <div className="text-7xl">{opened.emoji}</div>
                        <h2 className="mt-4 text-lg font-bold">{opened.name}</h2>
                        <p className="mt-1 text-xs text-white/50">Dari {nameOf(opened.charId)}</p>
                        {opened.note && <p className="mt-4 rounded-2xl bg-[#25252d] p-3 text-sm leading-6">{opened.note}</p>}
                        <button type="button" className="mt-4 rounded-full bg-pink-500 px-6 py-2 text-sm font-semibold">Tutup</button>
                    </div>
                </div>
            )}
        </>
    );
};

export default MysteryParcelHost;
