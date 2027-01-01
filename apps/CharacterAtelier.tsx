import React, { useMemo, useState } from 'react';
import { useOS } from '../context/OSContext';
import { AppID, type CharacterProfile } from '../types';
import { requestCompletion } from '../utils/chatCompletion';
import { generateAvatar } from '../utils/defaultAvatar';

type FieldKey = 'identity' | 'appearance' | 'outfit' | 'personality' | 'psychology' | 'speaking' | 'background' | 'habits' | 'likes' | 'relationship';
type CharacterForm = Record<string, string>;
const FIELDS: Array<[FieldKey, string]> = [
  ['identity', 'Identitas'], ['appearance', 'Penampilan'], ['outfit', 'Outfit'],
  ['personality', 'Kepribadian'], ['psychology', 'Psikologi'], ['speaking', 'Gaya Bicara'],
  ['background', 'Latar Belakang'], ['habits', 'Kebiasaan'], ['likes', 'Suka & Tidak Suka'],
  ['relationship', 'Hubungan'],
];
const toPrompt = (form: CharacterForm) => [
  form.other?.trim() ? form.other.trim() : '',
  ...FIELDS.map(([key, label]) => form[key]?.trim() ? `### [${key}] ${label}\n${form[key].trim()}` : ''),
].filter(Boolean).join('\n\n');
const fromCharacter = (character?: CharacterProfile): CharacterForm => {
  const form: CharacterForm = {
    name: character?.name || '', avatar: character?.avatar || '',
    description: character?.description || '', openingMessage: character?.openingMessage || '', other: '',
  };
  const chunks = String(character?.systemPrompt || '').split(/^### \[(\w+)\].*$/m);
  form.other = (chunks[0] || '').trim();
  for (let i = 1; i < chunks.length; i += 2) form[chunks[i]] = (chunks[i + 1] || '').trim();
  return form;
};
const resizeAvatar = async (file: File): Promise<string> => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Tidak dapat memproses gambar.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.86);
};

const CharacterAtelier: React.FC = () => {
  const { characters, apiConfig, addCharacter, updateCharacter, deleteCharacter, setActiveCharacterId, openApp, closeApp, addToast } = useOS();
  const [view, setView] = useState<'list' | 'edit' | 'preview'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CharacterForm>({});
  const [idea, setIdea] = useState('');
  const [level, setLevel] = useState<'Balanced' | 'Detailed' | 'Deep'>('Balanced');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const visibleCharacters = useMemo(() => characters.filter(character => !!character.archived === showArchived), [characters, showArchived]);
  const set = (key: string, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const openEditor = (character?: CharacterProfile) => {
    setEditingId(character?.id || null);
    setForm(fromCharacter(character));
    setError('');
    setView('edit');
  };
  const payload = () => ({
    name: form.name.trim(),
    avatar: form.avatar || generateAvatar(form.name.trim()),
    description: form.description?.trim() || '',
    openingMessage: form.openingMessage?.trim() || '',
    systemPrompt: toPrompt(form),
  });
  const save = async () => {
    if (!form.name?.trim()) { setError('Nama karakter wajib diisi.'); return; }
    setBusy(true); setError('');
    try {
      if (editingId) await updateCharacter(editingId, payload());
      else {
        const created = await addCharacter();
        await updateCharacter(created.id, payload());
      }
      setView('list');
      addToast?.('Karakter berhasil disimpan.', 'success');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan karakter.');
    } finally { setBusy(false); }
  };
  const generate = async () => {
    if (!idea.trim()) return;
    setBusy(true); setError('');
    const langCode = localStorage.getItem('sully_os_language') || 'id';
    const language = ({ id: 'Bahasa Indonesia', en: 'English', zh: '简体中文' } as Record<string, string>)[langCode] || 'Bahasa Indonesia';
    const sentenceCount = ({ Balanced: '2–3', Detailed: '4–6', Deep: '7–10' } as const)[level];
    const keys = ['name', 'description', 'openingMessage', ...FIELDS.map(([key]) => key)];
    try {
      const result = await requestCompletion(apiConfig, {
        max_tokens: level === 'Balanced' ? 3000 : level === 'Detailed' ? 5000 : 8000,
        messages: [{ role: 'user', content:
          `Create a coherent roleplay character from this idea: "${idea}". Write every value in ${language}. Return only one valid JSON object, with string values for these keys: ${keys.join(', ')}. Give each profile section ${sentenceCount} sentences. Keep the character internally consistent.`
        }],
      }, { appName: 'Character Atelier', purpose: 'Instant Prompt' });
      const content = result?.choices?.[0]?.message?.content;
      if (typeof content !== 'string') throw new Error('AI tidak mengembalikan teks.');
      const start = content.indexOf('{'), end = content.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('Format JSON dari AI tidak valid.');
      const generated = JSON.parse(content.slice(start, end + 1));
      setForm(previous => ({ ...previous, ...Object.fromEntries(keys.filter(key => typeof generated[key] === 'string').map(key => [key, generated[key]])) }));
    } catch (cause) {
      setError('Gagal membuat karakter: ' + (cause instanceof Error ? cause.message : String(cause)));
    } finally { setBusy(false); }
  };
  const duplicate = async (character: CharacterProfile) => {
    try {
      const created = await addCharacter();
      await updateCharacter(created.id, { ...fromCharacter(character), ...{
        name: character.name + ' (salinan)', avatar: character.avatar, description: character.description,
        systemPrompt: character.systemPrompt, openingMessage: character.openingMessage,
      } });
      addToast?.('Karakter berhasil diduplikasi.', 'success');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Gagal menduplikasi karakter.'); }
  };
  const startChat = (character: CharacterProfile) => {
    setActiveCharacterId(character.id);
    openApp(AppID.Chat);
  };
  const inputClass = 'w-full rounded-2xl border border-violet-200/20 bg-slate-950/70 px-3.5 py-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-violet-400';
  const buttonClass = 'rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50';
  const avatar = (src?: string) => src
    ? <img src={src} alt="" className="h-14 w-14 rounded-2xl object-cover" />
    : <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/20 text-2xl">✦</div>;

  return <main className="h-full min-h-0 overflow-y-auto bg-[#100b1c] px-4 pb-8 pt-12 text-violet-50">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-center justify-between gap-3">
        <button onClick={() => view === 'list' ? closeApp() : setView('list')} className="rounded-xl border border-white/10 px-3 py-2 text-sm text-violet-200">← Kembali</button>
        <span className="text-xs tracking-[.2em] text-violet-300/70">SULLYOS · CREATIVE STUDIO</span>
      </header>
      <section>
        <p className="text-xs font-semibold uppercase tracking-[.25em] text-violet-400">Character Workshop</p>
        <h1 className="mt-1 text-3xl font-bold">Character Atelier</h1>
        <p className="mt-2 text-sm text-violet-200/65">Rancang karakter AI, bangun kepribadiannya, lalu ajak bicara.</p>
      </section>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
      {view === 'list' && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{showArchived ? 'Arsip Karakter' : 'My Characters'}</h2>
          <div className="flex gap-2">
            <button className="rounded-xl border border-white/15 px-3 py-2 text-sm" onClick={() => setShowArchived(value => !value)}>{showArchived ? 'Karakter Aktif' : 'Lihat Arsip'}</button>
            {!showArchived && <button className={buttonClass} onClick={() => openEditor()}>＋ Karakter Baru</button>}
          </div>
        </div>
        {visibleCharacters.length === 0 ? <div className="rounded-3xl border border-dashed border-violet-300/20 p-10 text-center text-sm text-violet-200/60">Belum ada karakter di sini.</div> :
          <div className="grid gap-3 sm:grid-cols-2">{visibleCharacters.map(character =>
            <article key={character.id} className="rounded-3xl border border-violet-300/15 bg-white/[.045] p-4 shadow-xl shadow-black/10">
              <button className="flex w-full items-center gap-3 text-left" onClick={() => { setEditingId(character.id); setForm(fromCharacter(character)); setView('preview'); }}>
                {avatar(character.avatar)}
                <span className="min-w-0"><b className="block truncate">{character.name}</b><span className="mt-1 line-clamp-2 block text-xs text-violet-200/60">{character.description}</span></span>
              </button>
              <div className="mt-4 flex flex-wrap gap-2 text-xs text-violet-200">
                {!character.archived && <button onClick={() => startChat(character)} className="rounded-lg bg-violet-500/20 px-3 py-2">Chat</button>}
                <button onClick={() => openEditor(character)} className="rounded-lg bg-white/5 px-3 py-2">Edit</button>
                <button onClick={() => void duplicate(character)} className="rounded-lg bg-white/5 px-3 py-2">Duplikat</button>
                <button onClick={() => void updateCharacter(character.id, { archived: !character.archived })} className="rounded-lg bg-white/5 px-3 py-2">{character.archived ? 'Pulihkan' : 'Arsipkan'}</button>
                <button onClick={() => { if (window.confirm(`Hapus karakter "${character.name}"?`)) void deleteCharacter(character.id); }} className="rounded-lg bg-red-500/10 px-3 py-2 text-red-200">Hapus</button>
              </div>
            </article>)}</div>}
      </>}
      {view === 'edit' && <>
        <section className="space-y-3 rounded-3xl border border-violet-300/15 bg-white/[.045] p-4">
          <div><h2 className="font-semibold">Instant Prompt</h2><p className="mt-1 text-xs text-violet-200/60">Ubah ide singkat menjadi profil karakter lengkap.</p></div>
          <textarea className={inputClass} rows={3} placeholder="Contoh: CEO muda, dingin, posesif, diam-diam perhatian..." value={idea} onChange={event => setIdea(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <select className={inputClass + ' min-w-0 flex-1'} value={level} onChange={event => setLevel(event.target.value as typeof level)}>
              <option>Balanced</option><option>Detailed</option><option>Deep</option>
            </select>
            <button className={buttonClass} disabled={busy || !idea.trim()} onClick={() => void generate()}>{busy ? 'Memproses…' : 'Generate Profile'}</button>
          </div>
        </section>
        <section className="space-y-3 rounded-3xl border border-violet-300/15 bg-white/[.045] p-4">
          <div className="flex items-center gap-3">{avatar(form.avatar)}<div><b>Character Identity</b><p className="text-xs text-violet-200/60">Avatar dan informasi dasar</p></div></div>
          <input type="file" accept="image/*" className="block w-full text-xs text-violet-200" onChange={async event => {
            const file = event.target.files?.[0]; if (!file) return;
            try { set('avatar', await resizeAvatar(file)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Gagal memuat avatar.'); }
          }} />
          <label className="block space-y-1 text-xs text-violet-200">Nama<input className={inputClass} value={form.name || ''} onChange={event => set('name', event.target.value)} /></label>
          <label className="block space-y-1 text-xs text-violet-200">Ringkasan<textarea className={inputClass} rows={2} value={form.description || ''} onChange={event => set('description', event.target.value)} /></label>
          {FIELDS.map(([key, label]) => <label key={key} className="block space-y-1 text-xs text-violet-200">{label}<textarea className={inputClass} rows={3} value={form[key] || ''} onChange={event => set(key, event.target.value)} /></label>)}
          <label className="block space-y-1 text-xs text-violet-200">Pesan Pembuka<textarea className={inputClass} rows={3} value={form.openingMessage || ''} onChange={event => set('openingMessage', event.target.value)} /></label>
          <label className="block space-y-1 text-xs text-violet-200">Prompt Tambahan<textarea className={inputClass} rows={3} value={form.other || ''} onChange={event => set('other', event.target.value)} /></label>
          <div className="flex flex-wrap justify-end gap-2"><button className="rounded-xl border border-white/15 px-4 py-2.5 text-sm" onClick={() => setView('preview')}>Preview</button><button className={buttonClass} disabled={busy} onClick={() => void save()}>{busy ? 'Menyimpan…' : 'Simpan Karakter'}</button></div>
        </section>
      </>}
      {view === 'preview' && <>
        <section className="space-y-4 rounded-3xl border border-violet-300/15 bg-white/[.045] p-5">
          <div className="flex items-center gap-4">{avatar(form.avatar)}<div><h2 className="text-xl font-bold">{form.name || 'Karakter Tanpa Nama'}</h2><p className="text-sm text-violet-200/60">{form.description}</p></div></div>
          {FIELDS.map(([key, label]) => form[key] && <div key={key}><h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">{label}</h3><p className="mt-1 whitespace-pre-wrap text-sm">{form[key]}</p></div>)}
          {form.openingMessage && <div><h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">Pesan Pembuka</h3><p className="mt-1 whitespace-pre-wrap text-sm">{form.openingMessage}</p></div>}
          {form.other && <div><h3 className="text-xs font-bold uppercase tracking-wider text-violet-400">Prompt Tambahan</h3><p className="mt-1 whitespace-pre-wrap text-sm">{form.other}</p></div>}
          <div className="flex justify-end gap-2"><button className="rounded-xl border border-white/15 px-4 py-2.5 text-sm" onClick={() => setView('edit')}>Edit</button><button className={buttonClass} disabled={busy} onClick={() => void save()}>Simpan</button></div>
        </section>
      </>}
    </div>
  </main>;
};
export default CharacterAtelier;
