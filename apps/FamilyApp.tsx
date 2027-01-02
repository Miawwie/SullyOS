import React, { useCallback, useEffect, useState } from 'react';
import { useOS } from '../context/OSContext';
import { processImage } from '../utils/file';
import { resolveDialogueApi } from '../utils/characterApi';
import TokenImg from '../components/os/TokenImg';
import { DAY, STATS, type Family, type Stat, type Store, fatherSays, loadStore, tick, updateStore, weekOf } from '../utils/family';

const CRAVINGS = ['mangga muda pakai sambal', 'martabak manis tengah malam', 'es kelapa muda', 'bakso super pedas', 'stroberi dicelup cokelat', 'nasi goreng buatan ayah', 'dipeluk dan dielus perutnya'];
const LABEL: Record<Stat, string> = { susu: '🍼 Susu', minum: '💧 Minum', tidur: '😴 Tidurkan', popok: '🧷 Popok', main: '🧸 Ajak main' };
const btn = 'min-h-[44px] rounded-2xl bg-white border border-rose-200 px-3 text-sm font-bold text-rose-700 active:scale-95 disabled:opacity-40';

const Upload: React.FC<{ label: string; onPick: (url: string) => void }> = ({ label, onPick }) => (
    <label className={`${btn} flex items-center justify-center cursor-pointer`}>
        {label}
        <input type="file" accept="image/*" hidden onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onPick(await processImage(file, { maxWidth: 800, quality: 0.72, forceJpeg: true }));
        }} />
    </label>
);

const FamilyApp: React.FC = () => {
    const { closeApp, characters, userProfile, apiConfig, apiPresets, addToast } = useOS();
    const [store, setStore] = useState<Store | null>(null);
    const [busy, setBusy] = useState(false);
    const [reply, setReply] = useState('');
    const [name, setName] = useState('');
    const [candle, setCandle] = useState(false);

    const reload = useCallback(() => { void loadStore().then(setStore); }, []);
    useEffect(() => {
        reload();
        void tick().then(reload);
        window.addEventListener('family-changed', reload);
        return () => window.removeEventListener('family-changed', reload);
    }, [reload]);

    const f = store?.families.find(x => x.id === store.active);
    const dad = characters.find(c => c.id === f?.charId);

    const edit = (fn: (x: Family) => void) => updateStore(s => {
        const target = s.families.find(x => x.id === f?.id);
        if (target) fn(target);
    });
    const memo = (text: string, photo?: string) => edit(x => { x.album.unshift({ t: Date.now(), text, photo }); });

    const ask = async (situation: string, toChat = true) => {
        if (!dad || busy) return;
        setBusy(true);
        try {
            const text = await fatherSays(dad, userProfile.name, resolveDialogueApi(apiConfig, dad, undefined, apiPresets), situation, toChat);
            setReply(text);
            return text;
        } catch {
            addToast('Gagal menghubungi, cek API', 'error');
        } finally {
            setBusy(false);
        }
    };

    const startFamily = (charId: string) => updateStore(s => {
        let fam = s.families.find(x => x.charId === charId);
        if (!fam) {
            fam = { id: `fam-${Date.now()}`, charId, start: Date.now(), name: '', duty: 'aku', last: Date.now(), reminded: 0, album: [] };
            s.families.push(fam);
        }
        s.active = fam.id;
    });

    const page = (children: React.ReactNode) => (
        <div className="h-full flex flex-col bg-rose-50 text-slate-700">
            <div className="shrink-0 flex items-center justify-between px-4 pb-2" style={{ paddingTop: 'var(--chrome-top)' }}>
                <button className="min-h-[44px] px-2 font-bold" onClick={closeApp}>‹ Kembali</button>
                <span className="font-bold">Rumah Kecil</span>
                {f ? <button className="min-h-[44px] px-2 text-xs font-bold text-rose-600" onClick={() => { setReply(''); void updateStore(s => { s.active = null; }); }}>Log out profil</button> : <span className="w-16" />}
            </div>
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">{children}</div>
        </div>
    );

    if (!store) return page(<p>Memuat…</p>);
    if (!f || !dad) return page(<>
        <p className="text-sm">Pilih ayah. Keluarga lama tetap tersimpan dan diurus ayahnya.</p>
        {characters.map(c => {
            const old = store.families.find(x => x.charId === c.id);
            return <button key={c.id} className={btn} onClick={() => void startFamily(c.id)}>{c.name}{old ? ` · ${old.baby ? old.name : 'sedang hamil'}` : ' · keluarga baru'}</button>;
        })}
    </>);

    const baby = f.baby;
    const replyBox = (busy || reply) && <div className="rounded-2xl bg-white p-3 text-sm whitespace-pre-wrap">{busy ? `${dad.name} sedang mengetik…` : `${dad.name}: ${reply}`}</div>;
    const album = f.album.length > 0 && (
        <div className="flex flex-col gap-2">
            <div className="font-bold text-sm">📔 Album</div>
            {f.album.slice(0, 20).map(m => (
                <div key={m.t} className="rounded-2xl bg-white p-3 text-xs">
                    <div className="opacity-50">{new Date(m.t).toLocaleDateString('id-ID')}</div>
                    <div className="whitespace-pre-wrap">{m.text}</div>
                    {m.photo && <TokenImg value={m.photo} className="mt-2 w-32 rounded-xl" />}
                </div>
            ))}
        </div>
    );
    const nameRow = (
        <div className="flex gap-2">
            <input value={name} onChange={e => setName(e.target.value)} placeholder={f.name || 'Nama bayi'} className="flex-1 min-w-0 rounded-2xl px-3 bg-white" />
            <button className={btn} disabled={!name.trim()} onClick={() => { void edit(x => { x.name = name.trim(); }); setName(''); }}>Simpan</button>
        </div>
    );

    if (!baby) {
        const week = weekOf(f);
        return page(<>
            <div className="rounded-3xl bg-white p-4 text-center">
                <div style={{ fontSize: 30 + week * 1.5 }}>🤰</div>
                <div className="font-bold">Minggu ke-{week} bersama {dad.name}</div>
                {f.name && <div className="text-sm">Calon nama: {f.name}</div>}
                {f.craving && <div className="text-sm mt-1">Lagi ngidam: {f.craving}</div>}
            </div>
            <button className={btn} onClick={() => void edit(x => { x.craving = CRAVINGS[Math.floor(Math.random() * CRAVINGS.length)]; })}>Ngidam apa ya?</button>
            <button className={btn} disabled={!f.craving || busy} onClick={async () => {
                if (await ask(`${userProfile.name} sedang hamil anakmu (minggu ${week}) dan ngidam ${f.craving}. Dia memintamu memenuhinya.`)) {
                    await edit(x => { x.album.unshift({ t: Date.now(), text: `${dad.name} memenuhi ngidam: ${x.craving}` }); x.craving = undefined; });
                }
            }}>Minta {dad.name} penuhi</button>
            <Upload label="Periksa kandungan (foto USG)" onPick={url => void memo(`USG minggu ke-${week}`, url)} />
            {nameRow}
            <button className={btn} disabled={busy} onClick={() => void ask('Kalian sedang memilih nama bayi. Sarankan tiga nama beserta artinya.')}>Minta saran nama</button>
            <button className={btn} onClick={() => void edit(x => { x.start -= DAY; })}>Percepat 1 minggu</button>
            {week >= 36 && f.name
                ? <Upload label="👶 Lahirkan (pilih foto bayi)" onPick={url => {
                    void edit(x => {
                        x.baby = { photo: url, age: 0, stats: { susu: 100, minum: 100, tidur: 100, popok: 100, main: 100 } };
                        x.last = Date.now(); x.craving = undefined;
                        x.album.unshift({ t: Date.now(), text: `${x.name} lahir ✨`, photo: url });
                    });
                    void ask(`Bayi kalian, ${f.name}, baru saja lahir. Ungkapkan perasaanmu.`);
                }} />
                : <p className="text-xs text-center">Bisa lahiran mulai minggu 36, setelah nama disimpan.</p>}
            {replyBox}
            {album}
        </>);
    }

    const others = characters.filter(c => c.id !== dad.id).slice(0, 5).map(c => c.name);
    return page(<>
        <div className="rounded-3xl bg-white p-4 flex flex-col items-center gap-1">
            <TokenImg value={baby.photo} className="w-40 h-40 rounded-full object-cover" />
            <div className="font-bold text-lg">{f.name}</div>
            <div className="text-sm">{baby.age} tahun · anak {dad.name}</div>
        </div>
        <button className={btn} onClick={() => void edit(x => { x.duty = x.duty === 'aku' ? 'ayah' : 'aku'; })}>
            Giliran jaga: {f.duty === 'aku' ? 'Aku' : dad.name} (ganti)
        </button>
        {(Object.keys(STATS) as Stat[]).map(k => (
            <div key={k} className="flex items-center gap-2">
                <button className={`${btn} w-36`} onClick={() => void edit(x => { x.baby!.stats[k] = 100; })}>{LABEL[k]}</button>
                <div className="flex-1 h-3 rounded-full bg-white overflow-hidden"><div className="h-full bg-rose-400" style={{ width: `${baby.stats[k]}%` }} /></div>
            </div>
        ))}
        <button className={btn} disabled={busy} onClick={async () => {
            if (await ask(`Kamu diminta membantu mengurus ${f.name}. Ceritakan apa yang kamu lakukan.`)) {
                await edit(x => { x.baby!.stats = { susu: 100, minum: 100, tidur: 100, popok: 100, main: 100 }; });
            }
        }}>Minta {dad.name} bantu urus</button>
        <button className={btn} disabled={busy} onClick={async () => {
            const text = await ask(`${f.name} berumur ${baby.age} tahun. Ceritakan satu celetukan atau momen lucunya hari ini.`);
            if (text) await memo(text);
        }}>Momen lucu hari ini</button>
        <button className={btn} onClick={() => { setCandle(true); void edit(x => { x.baby!.age += 1; x.album.unshift({ t: Date.now(), text: `Ulang tahun ke-${x.baby!.age} 🎂` }); }); }}>🎂 Ulang tahun</button>
        {candle && <button className={btn} disabled={busy} onClick={async () => {
            setCandle(false);
            const text = await ask(`${f.name} ulang tahun ke-${baby.age} dan baru tiup lilin. Tulis ucapanmu${others.length ? `, lalu satu baris ucapan "Nama: ..." dari masing-masing tamu: ${others.join(', ')}` : ''}.`, false);
            if (text) await memo(text);
        }}>🕯️ Tiup lilin</button>}
        <Upload label="Ganti foto anak" onPick={url => void edit(x => { x.baby!.photo = url; x.album.unshift({ t: Date.now(), text: `Foto baru, umur ${x.baby!.age} tahun`, photo: url }); })} />
        {nameRow}
        {replyBox}
        {album}
    </>);
};

export default FamilyApp;
