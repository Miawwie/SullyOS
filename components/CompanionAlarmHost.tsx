import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useOS } from '../context/OSContext';
import { AppID } from '../types';
import { DB } from '../utils/db';
import { getLocalDateKey } from '../utils/localDate';
import { playRingtoneOnce } from '../utils/whiteboxSound';
import { warmApp } from './os/appPreload';
import { bondLevel, bondPoints, BOND_LEVELS, dueAlarmDay, readAlarms, readBonds, writeAlarm, writeBond } from '../utils/companionExtras';

/** Membunyikan alarm karakter dan memperbarui poin kedekatan selagi aplikasi terbuka. */
const CompanionAlarmHost: React.FC = () => {
    const { characters, startCallWithChar, addToast } = useOS();
    const latest = useRef({ characters, addToast });
    latest.current = { characters, addToast };
    const [ringing, setRinging] = useState<{ charId: string; messageId: number } | null>(null);
    const busy = useRef(false);

    useEffect(() => {
        const checkAlarm = async () => {
            if (busy.current || document.visibilityState !== 'visible') return;
            for (const [charId, alarm] of Object.entries(readAlarms())) {
                const day = dueAlarmDay(alarm, Date.now(), getLocalDateKey);
                if (!day || !latest.current.characters.some(item => item.id === charId)) continue;
                busy.current = true;
                try {
                    await warmApp(AppID.Call);
                    // Disimpan dulu sebagai "tak terjawab", supaya tombol Angkat bisa langsung menyambung.
                    const messageId = await DB.saveMessage({ charId, role: 'assistant', type: 'invite_card', content: '[来电]', metadata: { invite: { kind: 'call', status: 'missed', note: `alarm bangun jam ${alarm.time}` } } });
                    writeAlarm(charId, { ...alarm, lastFired: day });
                    window.dispatchEvent(new CustomEvent('tokomi:chat-updated', { detail: { charId } }));
                    setRinging({ charId, messageId });
                } catch (error) {
                    busy.current = false;
                    console.warn('[alarm] gagal membunyikan alarm', error);
                }
                return;
            }
        };
        const updateBonds = async () => {
            for (const [charId, bond] of Object.entries(readBonds())) {
                try {
                    const points = bondPoints(await DB.getMessagesByCharId(charId, true));
                    if (points <= bond.points) continue;
                    writeBond(charId, { points });
                    if (bondLevel(points) > bondLevel(bond.points)) {
                        const name = latest.current.characters.find(item => item.id === charId)?.name || 'karaktermu';
                        latest.current.addToast(`Kedekatan dengan ${name} naik: ${BOND_LEVELS[bondLevel(points)].name}`, 'success');
                    }
                } catch (error) {
                    console.warn('[kedekatan] gagal menghitung', error);
                }
            }
        };
        const first = window.setTimeout(() => { void checkAlarm(); void updateBonds(); }, 4000);
        const alarmTimer = window.setInterval(() => void checkAlarm(), 15_000);
        const bondTimer = window.setInterval(() => void updateBonds(), 5 * 60_000);
        const onVisible = () => void checkAlarm();
        document.addEventListener('visibilitychange', onVisible);
        return () => { window.clearTimeout(first); window.clearInterval(alarmTimer); window.clearInterval(bondTimer); document.removeEventListener('visibilitychange', onVisible); };
    }, []);

    const stop = () => { busy.current = false; setRinging(null); };

    useEffect(() => {
        if (!ringing) return;
        const ring = () => {
            playRingtoneOnce();
            try { navigator.vibrate?.([350, 200, 350]); } catch { /* tidak didukung */ }
        };
        ring();
        const cycle = window.setInterval(ring, 2600);
        const timeout = window.setTimeout(stop, 60_000);
        return () => { window.clearInterval(cycle); window.clearTimeout(timeout); };
    }, [ringing]);

    const char = ringing ? characters.find(item => item.id === ringing.charId) : undefined;
    if (!ringing || !char) return null;

    const accept = () => {
        flushSync(() => { stop(); startCallWithChar({ charId: ringing.charId, messageId: ringing.messageId, origin: 'incoming' }); });
    };

    return (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[10001] flex flex-col items-center justify-center gap-10 bg-[#14121c] text-white">
            <div className="text-center">
                <div className="text-6xl">⏰</div>
                <div className="mt-4 text-2xl font-semibold">{char.name}</div>
                <div className="mt-1 text-sm text-white/70">Alarm bangun</div>
            </div>
            <div className="flex gap-10">
                <button type="button" onClick={stop} className="h-20 w-20 rounded-full bg-red-500 text-sm">Matikan</button>
                <button type="button" onClick={accept} className="h-20 w-20 rounded-full bg-emerald-500 text-sm">Angkat</button>
            </div>
        </div>
    );
};

export default CompanionAlarmHost;
