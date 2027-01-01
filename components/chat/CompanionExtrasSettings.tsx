import React, { useEffect, useState } from 'react';
import { useOS } from '../../context/OSContext';
import { DB } from '../../utils/db';
import { ActiveMsgClient } from '../../utils/activeMsgClient';
import { applyScheduledTask, fromDatetimeLocalValue, resolveExpirePolicy } from '../../utils/amsg2Tasks';
import type { ActiveMsg2TaskRecord, CharacterProfile } from '../../types';
import { alarmTimeOn, BOND_LEVELS, bondLevel, bondPoints, readAlarms, readBonds, writeAlarm, writeBond } from '../../utils/companionExtras';
import { getLocalDateKey } from '../../utils/localDate';

const button = 'rounded-full px-3 py-1.5 text-xs disabled:opacity-40';

/** Alarm suara dan meter kedekatan di pengaturan chat. */
const CompanionExtrasSettings: React.FC = () => {
    const { characters, activeCharacterId, updateCharacter, userProfile, groups, realtimeConfig, apiConfig, addToast } = useOS();
    const char = characters.find(item => item.id === activeCharacterId) || characters[0];
    const [time, setTime] = useState('06:00');
    const [alarm, setAlarm] = useState(() => char ? readAlarms()[char.id] : undefined);
    const [bond, setBond] = useState(() => char ? readBonds()[char.id] : undefined);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!char) return;
        const saved = readAlarms()[char.id];
        setAlarm(saved);
        setTime(saved?.time || '06:00');
        setBond(readBonds()[char.id]);
    }, [char?.id]);

    if (!char) return null;

    const saveTasks = (change: (tasks: ActiveMsg2TaskRecord[]) => ActiveMsg2TaskRecord[]) =>
        updateCharacter(char.id, (current: CharacterProfile) => ({
            activeMsg2Config: { ...current.activeMsg2Config, enabled: current.activeMsg2Config?.enabled ?? true, tasks: change(current.activeMsg2Config?.tasks ?? []) },
        }));

    /** Push harian dari Worker "pesan aktif", supaya ada notifikasi walau aplikasi ditutup. */
    const schedulePush = async (value: string, replaceTaskUuid?: string): Promise<string> => {
        const next = new Date(alarmTimeOn(value, new Date()));
        if (next.getTime() <= Date.now() + 60_000) next.setDate(next.getDate() + 1);
        const task = {
            mode: 'fixed' as const,
            firstSendTime: fromDatetimeLocalValue(next.toISOString()),
            recurrenceType: 'daily' as const,
            userMessage: `⏰ Bangun, sudah jam ${value}. Buka aplikasinya, aku mau nelpon.`,
        };
        const result = await ActiveMsgClient.scheduleCharacterTask({
            char, config: char.activeMsg2Config ?? { enabled: true }, task, replaceTaskUuid,
            userProfile, groups, realtimeConfig, apiConfig,
        });
        saveTasks(tasks => applyScheduledTask(tasks, {
            taskUuid: result.uuid, clientTaskId: result.clientTaskId, mode: task.mode, firstSendTime: result.firstSendAt,
            recurrenceType: task.recurrenceType, userMessage: task.userMessage, expirePolicy: resolveExpirePolicy(task.mode, undefined),
            source: 'user', status: 'scheduled', createdAt: Date.now(),
        }, { replaceTaskUuid, replacedCancelFailed: result.replacedCancelFailed }, Date.now()));
        return result.uuid;
    };

    const turnOn = async () => {
        if (!/^\d{2}:\d{2}$/.test(time) || busy) return;
        setBusy(true);
        // Jam hari ini yang sudah lewat tidak langsung berdering.
        const now = new Date();
        const lastFired = alarmTimeOn(time, now) <= now.getTime() ? getLocalDateKey(now) : undefined;
        let taskUuid = alarm?.taskUuid;
        try {
            taskUuid = await schedulePush(time, alarm?.taskUuid);
            addToast('Alarm aktif, notifikasi juga dikirim saat aplikasi ditutup', 'success');
        } catch (error) {
            addToast(`Alarm aktif hanya saat aplikasi dibuka. Notifikasi gagal: ${error instanceof Error ? error.message : error}`, 'info');
        }
        const saved = { time, taskUuid, lastFired };
        writeAlarm(char.id, saved);
        setAlarm(saved);
        setBusy(false);
    };

    const turnOff = async () => {
        if (busy) return;
        setBusy(true);
        try {
            if (alarm?.taskUuid) {
                await ActiveMsgClient.cancelTask(alarm.taskUuid);
                saveTasks(tasks => tasks.filter(item => item.taskUuid !== alarm.taskUuid));
            }
            writeAlarm(char.id, null);
            setAlarm(undefined);
        } catch (error) {
            addToast(`Gagal mematikan notifikasi: ${error instanceof Error ? error.message : error}`, 'error');
        } finally {
            setBusy(false);
        }
    };

    const toggleBond = async () => {
        if (bond) { writeBond(char.id, null); setBond(undefined); return; }
        const value = { points: bondPoints(await DB.getMessagesByCharId(char.id, true)) };
        writeBond(char.id, value);
        setBond(value);
    };

    const level = bond ? bondLevel(bond.points) : 0;
    const nextLevel = BOND_LEVELS[level + 1];

    return (
        <>
            <div className="pt-2 border-t border-slate-100">
                <p className="text-sm font-medium">Alarm suara</p>
                <div className="mt-2 flex items-center gap-2">
                    <input type="time" value={time} onChange={event => setTime(event.target.value)} className="rounded-xl bg-slate-100 px-3 py-1.5 text-sm" />
                    <button type="button" disabled={busy} onClick={() => void turnOn()} className={button + ' bg-slate-800 text-white'}>{busy ? 'Menyimpan…' : alarm ? 'Ubah' : 'Nyalakan'}</button>
                    {alarm && <button type="button" disabled={busy} onClick={() => void turnOff()} className={button + ' bg-slate-100 text-slate-600'}>Matikan</button>}
                </div>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed sully-chat-dialog-desc">
                    {alarm ? `Aktif tiap hari jam ${alarm.time}${alarm.taskUuid ? ', dengan notifikasi' : ', hanya saat aplikasi dibuka'}. ` : ''}
                    Notifikasi saat aplikasi ditutup memerlukan pengaturan Worker pesan aktif. Dering telepon muncul kalau aplikasi dibuka paling lambat 30 menit setelah jamnya.
                </p>
            </div>
            <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Meter kedekatan</p>
                    <button type="button" aria-pressed={!!bond} onClick={() => void toggleBond()} className={button + (bond ? ' bg-slate-800 text-white' : ' bg-slate-100 text-slate-600')}>{bond ? 'Nyala' : 'Mati'}</button>
                </div>
                {bond && (
                    <>
                        <p className="mt-2 text-xs">Level {level + 1} · {BOND_LEVELS[level].name} · {bond.points} poin</p>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full bg-pink-400" style={{ width: `${nextLevel ? (bond.points - BOND_LEVELS[level].min) / (nextLevel.min - BOND_LEVELS[level].min) * 100 : 100}%` }} />
                        </div>
                    </>
                )}
                <p className="text-xs text-slate-500 mt-2 leading-relaxed sully-chat-dialog-desc">Naik dari seringnya kalian ngobrol dan tidak pernah turun. Tiap level mengubah cara dia memanggil dan bercerita.</p>
            </div>
        </>
    );
};

export default CompanionExtrasSettings;
