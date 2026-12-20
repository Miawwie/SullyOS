import React, { useState } from 'react';
import type { Anniversary, CharacterGroup, CharacterProfile, Task } from '../../types';
import { CharacterGroupFilterBar, filterCharactersByGroup, GROUP_FILTER_ALL } from '../character/CharacterGroupFilter';
import { pactLabels, pactCharId, resolveTaskPactKind } from '../../utils/timeContract';
import { usePhotoPicker } from '../launcher/widgets/PhotoWidget';
import TokenImg from '../os/TokenImg';
import Modal from '../os/Modal';
import { deviceContractTimeZone, nextContractDate, previewContractAppointment } from '../../utils/contractAppointments';
import { parseLocalDateKey } from '../../utils/localDate';
import { tzShortLabel } from '../../utils/timezone';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export type ContractEntry = { type: 'task'; record?: Task; initialPact?: keyof typeof pactLabels } | { type: 'anniversary'; record?: Anniversary };
export type SavedEntry = { type: 'task'; record: Task } | { type: 'anniversary'; record: Anniversary };
export const anniversaryKinds = { once: '只记这一次', annual: '每年这一天', elapsed: '从这天开始数' } as const;
type AnniversaryKind = keyof typeof anniversaryKinds;

interface Props {
    entry: ContractEntry;
    characters: CharacterProfile[];
    groups: CharacterGroup[];
    activeCharacterId?: string | null;
    today: string;
    dark?: boolean;
    onSave: (entry: SavedEntry, onError: (message: string) => void) => Promise<boolean>;
    onClose: () => void;
}

export default function ContractEditor({ entry, characters, groups, activeCharacterId, today, dark, onSave, onClose }: Props) {
  const { t } = useLanguage();
    const task = entry.type === 'task' ? entry.record : undefined;
    const anniversary = entry.type === 'anniversary' ? entry.record : undefined;
    const isTask = entry.type === 'task';
    const noun = isTask ? '约定' : '纪念日';
    const [title, setTitle] = useState(entry.record?.title ?? '');
    const [kind, setKind] = useState<AnniversaryKind>(anniversary?.kind ?? 'once');
    const [date, setDate] = useState((task?.deadline ?? anniversary?.date ?? '').slice(0, 10));
    const [annualYear, setAnnualYear] = useState(anniversary?.kind === 'annual' && anniversary.date.slice(0, 4) !== '2000' ? anniversary.date.slice(0, 4) : '');
    const [role, setRole] = useState((task && pactCharId(task)) ?? anniversary?.charId ?? activeCharacterId ?? '');
    const [group, setGroup] = useState(GROUP_FILTER_ALL);
    const existing = entry.record?.appointment ?? task?.proposedAppointment;
    const [pact, setPact] = useState<keyof typeof pactLabels>(() => task ? resolveTaskPactKind(task) as keyof typeof pactLabels : entry.type === 'task' ? entry.initialPact || 'goal' : 'goal');
    const [count, setCount] = useState(String(task?.targetCount ?? 7));
    const [note, setNote] = useState(task?.capsuleNote || '');
    const sealed = task?.pactKind === 'capsule' && !!task.capsuleNote;
    const [coverImage, setCoverImage] = useState(anniversary?.coverImage || '');
    const picker = usePhotoPicker(setCoverImage);
    const [booked, setWithAppointment] = useState(!!existing);
    const withAppointment = isTask ? pact === 'appointment' : booked;
    const [partner, setPartner] = useState(existing?.charId ?? role);
    const [time, setTime] = useState(existing?.time ?? '');
    const [activity, setActivity] = useState(existing?.activity ?? '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const zone = existing?.timeZone || deviceContractTimeZone();
    const appointment = withAppointment ? { charId: isTask ? role : partner, time, activity: activity.trim(), timeZone: zone } : undefined;
    const annual = !isTask && kind === 'annual';
    const partnerProfile = characters.find(c => c.id === (isTask ? role : partner));
    const month = Number(date.slice(5, 7));
    const day = Number(date.slice(8, 10));
    const storedDate = annual && date ? (annualYear.trim() || '2000') + date.slice(4) : date;
    function annualDate(m: number, d: number) {
        const mmdd = String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        return '2000-' + mmdd;
    }
    const previewDate = annual && appointment && parseLocalDateKey(storedDate)
        ? nextContractDate({ id: '', title, charId: role, date: storedDate, kind, appointment }) : storedDate;
    const preview = appointment && partnerProfile && time && previewDate
        ? previewContractAppointment(previewDate, appointment, partnerProfile) : null;
    const options = filterCharactersByGroup(characters, groups, group);
    const selected = characters.find(c => c.id === role);
    const visibleRoles = selected && !options.includes(selected) ? [selected, ...options] : options;

    const save = async () => {
        if (busy || picker.reading) return;
        if (!title.trim()) { setError(t('auto_1502ce6c')); return; }
        if (!selected && (isTask || !anniversary || role)) { setError(t('auto_fa5e3ccd')); return; }
        if (isTask && pact === 'habit' && (!Number.isSafeInteger(Number(count)) || Number(count) < Math.max(1, task?.checkInDates?.length || 0))) {
            setError(t('auto_bbb02368')); return;
        }
        if (isTask && pact === 'capsule' && (!note.trim() || (!sealed && date <= today))) {
            setError(t('auto_da282ed6')); return;
        }
        if ((!isTask || withAppointment || date) && !parseLocalDateKey(storedDate)) { setError(t('auto_afcd16df')); return; }
        if (withAppointment && (!partnerProfile || !time || !appointment?.activity)) {
            setError(t('auto_f20d05a4')); return;
        }
        if (withAppointment && !preview) { setError(t('auto_280f7910')); return; }
        setError('');
        setBusy(true);
        try {
            const now = Date.now();
            if (isTask) {
                const record: Task = {
                    ...(task ?? { id: crypto.randomUUID(), createdBy: 'user' as const, tone: 'gentle', isCompleted: false, createdAt: now }),
                    title: title.trim(), supervisorId: role, pactKind: pact, proposedAppointment: undefined,
                    targetCount: pact === 'habit' ? Number(count) : undefined,
                    checkInDates: pact === 'habit' ? task?.checkInDates || [] : undefined,
                    capsuleNote: pact === 'capsule' ? note.trim() : undefined,
                    deadline: date && date === task?.deadline?.slice(0, 10) ? task.deadline : date || undefined, appointment,
                };
                if (pact === 'habit' && !record.isCompleted && (record.checkInDates?.length || 0) >= Number(count)) {
                    record.isCompleted = true; record.completedAt = now;
                }
                if (await onSave({ type: 'task', record }, setError)) onClose();
            } else {
                const record: Anniversary = {
                    ...(anniversary ?? { id: crypto.randomUUID() }), title: title.trim(), date: storedDate, kind, charId: role, appointment, coverImage: coverImage || undefined,
                    ...(appointment && { proposedAppointment: undefined }),
                };
                if (await onSave({ type: 'anniversary', record }, setError)) onClose();
            }
        } finally { setBusy(false); }
    };

    return <Modal isOpen title={(entry.record ? '编辑' : '新建') + noun} onClose={() => { if (!busy) onClose(); }}
        className="tc-modal" footer={<>
            <button disabled={busy} onClick={onClose} className="tc-cancel">{t('cancel')}</button>
            <button disabled={busy || picker.reading} onClick={save} className="tc-save">{busy ? t('auto_6644f061') : '保存' + noun}</button>
        </>}>
        <div className="tc-fields">
            <label>{t('auto_1be7ae4f')}<input autoFocus aria-label={noun + '名称'} value={title} onChange={e => setTitle(e.target.value)}
                placeholder={isTask ? t('auto_a7ed115d') : t('auto_9b71cae6')} /></label>
            {isTask && <fieldset className="tc-kind"><legend>{t('auto_b227578f')}</legend>
                {(Object.keys(pactLabels) as (keyof typeof pactLabels)[]).map(k => <button key={k} disabled={k !== pact && (!!sealed || !!task?.isCompleted || !!task?.checkInDates?.length)}
                    aria-pressed={pact === k} onClick={() => setPact(k)}>{pactLabels[k]}</button>)}
            </fieldset>}
            {isTask && pact === 'habit' && <label>{t('auto_2acbbfd7')}<input type="number" min={1} step={1} value={count} onChange={e => setCount(e.target.value)} /></label>}
            {isTask && pact === 'capsule' && (sealed ? <p>{t('auto_a747a4fb')}</p> :
                <label>{t('auto_280273c7')}<textarea value={note} onChange={e => setNote(e.target.value)} rows={4} /></label>)}
            {!isTask && <div className="tc-actions">{coverImage && <TokenImg value={coverImage} className="w-16 h-12 object-cover" alt={t('auto_cedef110')} />}
                <button disabled={picker.reading} onClick={picker.open}>{picker.reading ? t('auto_f950213a') : coverImage ? t('auto_dd7c0171') : t('auto_c80f56a9')}</button>{coverImage && <button onClick={() => setCoverImage('')}>{t('auto_1464257c')}</button>}{picker.input}</div>}
            {!isTask && <fieldset className="tc-kind"><legend>{t('auto_6dc7723a')}</legend>
                {(Object.keys(anniversaryKinds) as AnniversaryKind[]).map(next => <button key={next} aria-pressed={kind === next}
                    onClick={() => {
                        if (kind === next) return;
                        if (next === 'annual') {
                            setAnnualYear(date ? date.slice(0, 4) : '');
                            if (!date) setDate(today);
                        } else if (kind === 'annual') setDate((annualYear || today.slice(0, 4)) + date.slice(4));
                        setKind(next);
                    }}>
                    {anniversaryKinds[next]}</button>)}
            </fieldset>}
            {annual ? <fieldset className="tc-monthday"><legend>{t('auto_27d6baea')}</legend>
                <select aria-label={t('auto_51d80639')} value={month} onChange={e => {
                    const m = Number(e.target.value);
                    setDate(annualDate(m, Math.min(day || 1, new Date(2000, m, 0).getDate())));
                }}>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{tx('{p} 月', { p: i + 1 })}</option>)}</select>
                <select aria-label={t('auto_15917f3b')} value={day} onChange={e => setDate(annualDate(month, Number(e.target.value)))}>
                    {Array.from({ length: new Date(2000, month || 1, 0).getDate() }, (_, i) => <option key={i} value={i + 1}>{tx('{p} 日', { p: i + 1 })}</option>)}</select>
                <label className="tc-year">{t('auto_72209375')}<input inputMode="numeric" maxLength={4} value={annualYear} onChange={e => setAnnualYear(e.target.value.replace(/\D/g, ''))} placeholder={t('auto_9c0112c2')} /></label>
                {month === 2 && day === 29 && <small>{t('auto_2d5482e8')}</small>}
            </fieldset> : <label>{isTask ? pact === 'capsule' ? t('auto_39a536a7') : withAppointment ? t('auto_e444a09b') : t('auto_08d8f0e0') : kind === 'elapsed' ? t('auto_fbcbfd56') : t('auto_b6fed9af')}
                <input aria-label={noun + '日期'} type="date" disabled={!!sealed} value={date} onChange={e => setDate(e.target.value)} /></label>}
            <div className="tc-role">
                <CharacterGroupFilterBar characters={characters} groups={groups} value={group} onChange={setGroup} dark={dark} />
                <label>{t('auto_e323915c')}<select value={role} onChange={e => {
                    setRole(e.target.value); if (!withAppointment) setPartner(e.target.value);
                }}><option value="">{t('auto_382f4b55')}</option>
                    {role && !characters.some(c => c.id === role) && <option value={role}>{t('auto_f2a8547d')}</option>}
                    {visibleRoles.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            </div>
            {!isTask && <label className="tc-check"><input type="checkbox" checked={withAppointment} onChange={e => setWithAppointment(e.target.checked)} />{t('auto_6b35cbfe')}</label>}
            {withAppointment && <div className="tc-appointment-fields">
                {!isTask && <label>{t('auto_a68dff37')}<select value={partner} onChange={e => setPartner(e.target.value)}>
                    <option value="">{t('auto_382f4b55')}</option>{characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
                <label>{tx('约定时间 · {p}', { p: tzShortLabel(zone) })}<input type="time" aria-label={t('auto_67977357')} value={time} onChange={e => setTime(e.target.value)} /></label>
                <label>{t('auto_684f8305')}<input value={activity} onChange={e => setActivity(e.target.value)} placeholder={t('auto_aa4138ec')} /></label>
                {preview && <p className="tc-preview">{tx('{name} 当地时间', { name: partnerProfile?.name })}{' '}<strong>{preview.date} {preview.time}</strong>{preview.date !== previewDate && t('auto_9e0f835a')}</p>}
            </div>}
            {error && <p role="alert" className="tc-error">{error}</p>}
        </div>
    </Modal>;
}
