import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from '@phosphor-icons/react';
import { useOS } from '../context/OSContext';
import { isImageValue, resolveRefToDataUrl } from '../utils/blobRef';
import { shareOrDownloadImages } from '../utils/shareExport';

const THEMES = [
    { name: 'Pink', bg: '#ffd6e7', panel: '#fff0f6', text: '#b0306a' },
    { name: 'Hitam', bg: '#17171c', panel: '#2a2a33', text: '#ffffff' },
    { name: 'Biru', bg: '#cfe6ff', panel: '#eef6ff', text: '#1d4e89' },
    { name: 'Krem', bg: '#f3e9d7', panel: '#fffaf0', text: '#6b4f2a' },
];
const W = 600, PHOTO_H = 400, GAP = 20, FOOTER = 110, SHOTS = 3;

const loadImage = async (value: string): Promise<HTMLImageElement> => {
    const src = await resolveRefToDataUrl(value);
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Gambar tidak bisa dimuat'));
        image.src = src;
    });
};

/** cover memenuhi kotak (dipotong), contain menampilkan utuh menempel di bawah. */
const draw = (ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, mode: 'cover' | 'contain') => {
    const scale = (mode === 'cover' ? Math.max : Math.min)(w / image.width, h / image.height);
    const dw = image.width * scale, dh = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(image, x + (w - dw) / 2, mode === 'cover' ? y + (h - dh) / 2 : y + h - dh, dw, dh);
    ctx.restore();
};

const PhotoboothApp: React.FC = () => {
    const { characters, userProfile, closeApp, addToast } = useOS();
    const [charId, setCharId] = useState(characters[0]?.id || '');
    const [theme, setTheme] = useState(0);
    const [caption, setCaption] = useState('');
    const [poses, setPoses] = useState<string[]>(Array(SHOTS).fill(''));
    const [photos, setPhotos] = useState<string[]>(Array(SHOTS).fill(''));
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const char = characters.find(item => item.id === charId);
    const sprites = Object.entries(char?.sprites || {}).filter(([, value]) => isImageValue(value));

    useEffect(() => {
        let cancelled = false;
        const render = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = W;
            canvas.height = GAP + SHOTS * (PHOTO_H + GAP) + FOOTER;
            const ctx = canvas.getContext('2d');
            if (!ctx || !char) return;
            const colors = THEMES[theme];
            ctx.fillStyle = colors.bg;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            let failed = false;
            const load = async (value?: string) => {
                if (!value || !isImageValue(value)) return null;
                try { return await loadImage(value); } catch { failed = true; return null; }
            };
            for (let i = 0; i < SHOTS; i++) {
                const y = GAP + i * (PHOTO_H + GAP), width = W - GAP * 2, half = width / 2;
                ctx.fillStyle = colors.panel;
                ctx.fillRect(GAP, y, width, PHOTO_H);
                const mine = await load(photos[i] || userProfile.avatar);
                if (mine) draw(ctx, mine, GAP, y, half, PHOTO_H, 'cover');
                const theirs = await load(char.sprites?.[poses[i]] || sprites[i % Math.max(1, sprites.length)]?.[1] || char.avatar);
                if (theirs) draw(ctx, theirs, GAP + half, y, half, PHOTO_H, sprites.length ? 'contain' : 'cover');
            }
            ctx.fillStyle = colors.text;
            ctx.textAlign = 'center';
            ctx.font = 'bold 34px system-ui, sans-serif';
            ctx.fillText(caption || `${userProfile.name} & ${char.name}`, W / 2, canvas.height - 58, W - 40);
            ctx.font = '20px system-ui, sans-serif';
            ctx.fillText(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, canvas.height - 24);
            const target = canvasRef.current;
            if (cancelled || !target) return;
            target.width = canvas.width;
            target.height = canvas.height;
            target.getContext('2d')?.drawImage(canvas, 0, 0);
            if (failed) addToast('Ada gambar yang tidak bisa dimuat', 'info');
        };
        void render();
        return () => { cancelled = true; };
    }, [char, theme, caption, poses, photos, userProfile.avatar, userProfile.name]);

    const pickPhoto = (index: number, file?: File) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => setPhotos(current => current.map((item, i) => i === index ? String(reader.result) : item));
        reader.readAsDataURL(file);
    };

    const save = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const fail = () => addToast('Foto tidak bisa disimpan (ada gambar dari link luar)', 'error');
        try {
            canvas.toBlob(blob => {
                if (!blob) { fail(); return; }
                void shareOrDownloadImages([new File([blob], `photobooth-${Date.now()}.png`, { type: 'image/png' })], 'Photobooth').catch(fail);
            }, 'image/png');
        } catch { fail(); }
    };

    return (
        <div className="flex h-full flex-col bg-[#101015] text-white">
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/10 px-4">
                <button type="button" aria-label="Kembali" onClick={closeApp}><ArrowLeft size={20} /></button>
                <b>Photobooth</b>
            </header>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-10">
                <select value={charId} onChange={e => { setCharId(e.target.value); setPoses(Array(SHOTS).fill('')); }} className="w-full rounded-xl bg-[#25252d] p-2.5 text-sm">
                    {characters.map(item => <option key={item.id} value={item.id}>Foto bareng {item.name}</option>)}
                </select>
                <div className="flex gap-2">
                    {THEMES.map((item, index) => <button key={item.name} type="button" aria-label={`Bingkai ${item.name}`} aria-pressed={theme === index} onClick={() => setTheme(index)} className={`h-9 w-9 rounded-full border-2 ${theme === index ? 'border-pink-400' : 'border-white/20'}`} style={{ background: item.bg }} />)}
                </div>
                <input value={caption} onChange={e => setCaption(e.target.value)} placeholder="Tulisan di bawah foto" maxLength={40} className="w-full rounded-xl bg-[#25252d] p-2.5 text-sm outline-none" />
                {Array.from({ length: SHOTS }, (_, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="w-12 shrink-0 text-white/50">Foto {i + 1}</span>
                        <label className="shrink-0 rounded-full bg-white/10 px-3 py-1.5">Fotomu<input type="file" accept="image/*" className="hidden" onChange={e => pickPhoto(i, e.target.files?.[0])} /></label>
                        {sprites.length > 0 && (
                            <select value={poses[i]} onChange={e => setPoses(current => current.map((item, index) => index === i ? e.target.value : item))} className="min-w-0 flex-1 rounded-full bg-[#25252d] px-3 py-1.5">
                                <option value="">Ekspresi otomatis</option>
                                {sprites.map(([key]) => <option key={key} value={key}>{key}</option>)}
                            </select>
                        )}
                    </div>
                ))}
                {char ? <canvas ref={canvasRef} className="mx-auto w-full max-w-[300px] rounded-xl" /> : <p className="py-8 text-center text-sm text-white/40">Belum ada karakter.</p>}
                <button type="button" disabled={!char} onClick={save} className="w-full rounded-full bg-pink-500 py-3 text-sm font-semibold disabled:opacity-40">Simpan foto</button>
            </div>
        </div>
    );
};

export default PhotoboothApp;
