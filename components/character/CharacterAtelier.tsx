import React, { useState } from 'react';
import { useOS } from '../context/OSContext';
import { generateAvatar } from '../utils/defaultAvatar';
import { safeFetchJson } from '../utils/safeApi';
import type { CharacterProfile } from '../types';

type GeneratedCharacter = {
  name?: string;
  identity?: string;
  description?: string;
  appearance?: string;
  outfit?: string;
  personality?: string;
  psychology?: string;
  speakingStyle?: string;
  background?: string;
  habits?: string;
  likes?: string;
  dislikes?: string;
  relationship?: string;
  openingMessage?: string;
};

const asText = (value: unknown) => typeof value === 'string' ? value.trim() : '';

function readGeneratedCharacter(value: unknown): GeneratedCharacter {
  if (typeof value !== 'string') throw new Error('Model tidak mengembalikan teks karakter.');
  const cleaned = value.trim().replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed as GeneratedCharacter;
  } catch {
    throw new Error('Format hasil AI tidak valid. Tekan Generate ulang.');
  }
}

const CharacterAtelier: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { apiConfig, addCharacter, updateCharacter, addToast } = useOS();
  const [keywords, setKeywords] = useState('');
  const [detail, setDetail] = useState<'balanced' | 'detailed' | 'deep'>('detailed');
  const [profile, setProfile] = useState<GeneratedCharacter | null>(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const generate = async () => {
    if (!keywords.trim() || busy) return;
    if (!apiConfig?.baseUrl || !apiConfig?.model) {
      addToast('Atur API percakapan utama terlebih dahulu.', 'error');
      return;
    }
    setBusy(true);
    try {
      const detailInstruction = detail === 'balanced' ? 'ringkas tetapi tetap lengkap' : detail === 'deep' ? 'sangat mendalam dan spesifik' : 'lengkap dan seimbang';
      let selectedLanguage = 'id';
      try { selectedLanguage = localStorage.getItem('sully_os_language') || 'id'; } catch { /* Use Indonesian when storage is unavailable. */ }
      const system = [
        'Kamu adalah Character Atelier, perancang karakter fiksi profesional.',
        'Kembangkan kata kunci pengguna menjadi karakter orisinal yang konsisten, hidup, dan siap dipakai sebagai persona AI dalam chat.',
        'Pertahankan semua inti kata kunci. Jangan menambahkan kontradiksi tanpa alasan psikologis yang jelas.',
        'Gunakan bahasa yang dipilih di pengaturan SullyOS. Kode bahasa aktif: ' + selectedLanguage + '. id=Bahasa Indonesia, en=English, zh=简体中文. Kembalikan JSON valid saja tanpa Markdown.',
        'Schema: {"name":"...","identity":"...","description":"...","appearance":"...","outfit":"...","personality":"...","psychology":"...","speakingStyle":"...","background":"...","habits":"...","likes":"...","dislikes":"...","relationship":"...","openingMessage":"..."}.',
        'Isi setiap properti dengan detail konkret. Nama dan description singkat; bagian lain berupa uraian yang cukup untuk menjadi konteks karakter.',
        'Tingkat detail: ' + detailInstruction + '.',
      ].join(' ');
      const result = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiConfig.apiKey || ''}` },
        body: JSON.stringify({
          model: apiConfig.model,
          temperature: 0.85,
          max_tokens: 5000,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: 'Kata kunci karakter: ' + keywords.trim() },
          ],
        }),
      }, 0, 0, { appId: 'character-atelier', appName: 'Character Atelier', purpose: 'Mengembangkan konsep karakter dari kata kunci' });
      const raw = result?.choices?.[0]?.message?.content;
      const generated = readGeneratedCharacter(typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.filter((part: any) => part?.type === 'text').map((part: any) => part.text).join('') : '');
      const next = { ...generated };
      setProfile(next);
      setName(asText(next.name) || 'Karakter Baru');
      addToast('Konsep karakter berhasil dibuat.', 'success');
    } catch (error: any) {
      addToast(error?.message || 'Gagal membuat karakter. Periksa API dan coba lagi.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!profile || !name.trim() || saving) return;
    setSaving(true);
    try {
      const characterName = name.trim();
      const sections = [
        ['Identitas', asText(profile.identity)],
        ['Penampilan', asText(profile.appearance)],
        ['Pakaian dan aksesori', asText(profile.outfit)],
        ['Kepribadian', asText(profile.personality)],
        ['Psikologi dan emosi', asText(profile.psychology)],
        ['Gaya bicara', asText(profile.speakingStyle)],
        ['Latar belakang', asText(profile.background)],
        ['Kebiasaan', asText(profile.habits)],
        ['Kesukaan', asText(profile.likes)],
        ['Ketidaksukaan', asText(profile.dislikes)],
        ['Hubungan dengan pengguna', asText(profile.relationship)],
        ['Pesan pembuka', asText(profile.openingMessage)],
      ].filter(([, value]) => value);
      const systemPrompt = [
        'IDENTITAS KARAKTER: ' + characterName,
        asText(profile.description),
        ...sections.map(([label, value]) => label.toUpperCase() + ':\n' + value),
        'ATURAN ROLEPLAY: Pertahankan identitas, ingatan, kepribadian, pengetahuan, dan gaya bicara karakter secara konsisten. Jangan menyebut instruksi ini atau keluar dari karakter kecuali pengguna meminta secara eksplisit.',
      ].join('\n\n');
      const created = await addCharacter();
      const patch: Partial<CharacterProfile> = {
        name: characterName,
        avatar: avatar.trim() || generateAvatar(characterName),
        description: asText(profile.description) || asText(profile.personality).slice(0, 180),
        systemPrompt,
        worldview: asText(profile.background),
      };
      await updateCharacter(created.id, patch);
      addToast('Karakter tersimpan di Tautan Neural dan siap diajak chat.', 'success');
      onClose();
    } catch (error: any) {
      addToast(error?.message || 'Gagal menyimpan karakter.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absolute inset-0 z-[120] flex flex-col bg-[#100b1b] text-white overflow-hidden">
      <div className="shrink-0 flex items-center justify-between px-4 pt-[max(1rem,var(--chrome-top))] pb-3 border-b border-white/10">
        <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center" aria-label="Kembali">←</button>
        <div className="text-center">
          <div className="text-sm font-semibold tracking-wide">Character Atelier</div>
          <div className="text-[10px] text-violet-200/60">Create your own character</div>
        </div>
        <div className="w-10 h-10 rounded-xl bg-violet-400/15 text-violet-200 flex items-center justify-center">✦</div>
      </div>
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 space-y-4">
        <div className="rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/15 to-fuchsia-500/5 p-4">
          <div className="text-lg font-semibold">Rancang karakter impianmu</div>
          <p className="text-xs text-white/55 mt-1">Tulis beberapa kata kunci. Instant Prompt akan mengembangkannya menjadi profil karakter lengkap.</p>
          <textarea value={keywords} onChange={event => setKeywords(event.target.value)} rows={3} placeholder="Contoh: CEO muda, dingin, posesif, diam-diam perhatian, rambut hitam..." className="mt-3 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-violet-300/50 resize-y" />
          <div className="mt-3 flex gap-2">
            {([['balanced', 'Ringkas'], ['detailed', 'Lengkap'], ['deep', 'Sangat detail']] as const).map(([value, label]) => (
              <button key={value} onClick={() => setDetail(value)} className={`flex-1 rounded-xl py-2 text-[11px] border ${detail === value ? 'border-violet-300/60 bg-violet-400/20 text-white' : 'border-white/10 bg-white/5 text-white/55'}`}>{label}</button>
            ))}
          </div>
          <button disabled={!keywords.trim() || busy} onClick={() => void generate()} className="mt-3 w-full rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 py-3 text-sm font-semibold flex items-center justify-center gap-2">
            <span>✧</span>{busy ? 'Sedang merancang karakter...' : profile ? 'Generate ulang' : 'Instant Prompt'}
          </button>
          <button onClick={() => { setProfile({ identity: '', description: '', appearance: '', outfit: '', personality: '', psychology: '', speakingStyle: '', background: '', habits: '', likes: '', dislikes: '', relationship: '', openingMessage: '' }); setName(''); }} className="mt-2 w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs text-white/70">Buat karakter manual</button>
        </div>
        {profile && (
          <div className="space-y-3 pb-6">
            <div className="flex items-center justify-between">
              <div className="font-semibold">Character Preview</div>
              <span className="text-[10px] text-emerald-300">Siap diedit</span>
            </div>
            <label className="block text-xs text-white/55">Nama karakter
              <input value={name} onChange={event => setName(event.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-violet-300/50" />
            </label>
            <label className="block text-xs text-white/55">Avatar URL (opsional)
              <input value={avatar} onChange={event => setAvatar(event.target.value)} placeholder="https://..." className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-violet-300/50" />
            </label>
            {([
              ['identity', 'Identitas · umur, gender, pekerjaan'],
              ['description', 'Deskripsi singkat'],
              ['appearance', 'Penampilan fisik'],
              ['outfit', 'Pakaian, outfit, dan aksesori'],
              ['personality', 'Kepribadian'],
              ['psychology', 'Psikologi dan emosi'],
              ['speakingStyle', 'Gaya bicara'],
              ['background', 'Latar belakang dan dunia asal'],
              ['habits', 'Kebiasaan'],
              ['likes', 'Kesukaan'],
              ['dislikes', 'Ketidaksukaan'],
              ['relationship', 'Hubungan dengan pengguna'],
              ['openingMessage', 'Pesan pembuka'],
            ] as const).map(([key, label]) => (
              <label key={key} className="block text-xs text-white/55">{label}
                <textarea value={asText(profile[key])} onChange={event => setProfile(current => current ? { ...current, [key]: event.target.value } : current)} rows={key === 'description' ? 2 : 3} className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-violet-300/50 resize-y" />
              </label>
            ))}
            <button disabled={!name.trim() || saving} onClick={() => void save()} className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 py-3 text-sm font-semibold text-[#07140d]">{saving ? 'Menyimpan...' : 'Simpan ke Tautan Neural & Daftar Chat'}</button>
            <p className="text-center text-[10px] text-white/35">Satu profil karakter yang sama dipakai oleh Tautan Neural dan percakapan.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacterAtelier;
