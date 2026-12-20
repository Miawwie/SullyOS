import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Plus, X } from '@phosphor-icons/react';
import type { CharacterProfile, VRLibraryCategory, VRWorldCharState, VRWorldNovelSummary } from '../../types';
import { novelReadingMode, readingPreferenceLabel, type LibraryEdit } from '../../utils/vrWorld/library';
import { getBookmark } from '../../utils/vrWorld/novel';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import './vr-library.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export function LibraryView({ novels, categories, characters, onOpen, onAdd, onDelete, onEdit, onPreference }: {
    novels: VRWorldNovelSummary[]; categories: VRLibraryCategory[]; characters: CharacterProfile[];
    onOpen: (book: VRWorldNovelSummary) => void; onAdd: (categoryId?: string) => void; onDelete: (id: string) => Promise<void>;
    onEdit: (edit: LibraryEdit) => Promise<void>; onPreference: (char: CharacterProfile) => void;
}) {
  const { t } = useLanguage();
    const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });
    const [filter, setFilter] = useState('all'), [query, setQuery] = useState('');
    const [manage, setManage] = useState(false), [organize, setOrganize] = useState(false);
    const [selected, setSelected] = useState<string[]>([]), [target, setTarget] = useState('');
    const [name, setName] = useState(''), [rename, setRename] = useState('');
    const [busy, setBusy] = useState(false), [error, setError] = useState(''), [page, setPage] = useState(0);
    const [readerQuery, setReaderQuery] = useState('');
    const categoryMap = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories]);
    const filtered = novels.filter(n => (filter === 'all' || (filter === 'uncategorized' ? !categoryMap.has(n.categoryId || '') : n.categoryId === filter)) && `${n.title} ${n.author || ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const pages = Math.max(1, Math.ceil(filtered.length / 12)), currentPage = Math.min(page, pages - 1);
    const visible = filtered.slice(currentPage * 12, currentPage * 12 + 12);
    const readers = characters.filter(c => c.name.toLocaleLowerCase().includes(readerQuery.trim().toLocaleLowerCase()));
    async function run(action: () => Promise<void>) {
        if (busy) return;
        setBusy(true); setError('');
        try { await action(); } catch (e) { setError(e instanceof Error ? e.message : t('auto_18b4e26f')); }
        finally { setBusy(false); }
    }
    return <section className="vr-library" aria-label={t('auto_6eec9699')}>
        <header className="vrl-heading"><div><small>KANATA · LIBRARY</small><h2>{t('auto_773e140a')}</h2><p>{tx('{length} 本藏书 · 每个人都有自己的书签与批注', { length: novels.length })}</p></div><button className="vrl-primary" onClick={() => onAdd(categoryMap.has(filter) ? filter : undefined)}><Plus size={17}/>{' '}{t('auto_ddc61d57')}</button></header>
        <div className="vrl-tools"><input aria-label={t('auto_cc727664')} placeholder={t('auto_2c643fe9')} value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}/><button aria-pressed={manage} onClick={() => setManage(!manage)}>{t('auto_435c5259')}</button><button aria-pressed={organize} onClick={() => { setOrganize(!organize); setSelected([]); }}>{t('auto_bd63f469')}</button></div>
        <nav className="vrl-categories" aria-label={t('auto_b8817644')}>
            {[{id:'all',name:'全部'}, {id:'uncategorized',name:'未分类'}, ...categories].map(c => <button key={c.id} aria-pressed={filter === c.id} onClick={() => { setFilter(c.id); setPage(0); }}>{c.name}<small>{c.id === 'all' ? novels.length : novels.filter(n => c.id === 'uncategorized' ? !categoryMap.has(n.categoryId || '') : n.categoryId === c.id).length}</small></button>)}
        </nav>
        {manage && <section className="vrl-manage" aria-label={t('auto_103150e0')}><p>{t('auto_68325402')}</p><form onSubmit={e => { e.preventDefault(); void run(async () => { await onEdit(rename ? {kind:'rename',id:rename,name} : {kind:'create',id:crypto.randomUUID(),name}); setName(''); setRename(''); }); }}><input aria-label={t('auto_3fc30355')} placeholder={t('auto_d1a1f6cb')} value={name} maxLength={24} onChange={e => setName(e.target.value)}/><button disabled={busy || !name.trim()}>{rename ? t('auto_056421f9') : t('auto_04c08442')}</button>{rename && <button type="button" onClick={() => {setRename('');setName('');}}>{t('cancel')}</button>}</form>
            {categories.map(c => <div className="vrl-category-row" key={c.id}><span>{c.name}</span><button disabled={busy} onClick={() => {setRename(c.id);setName(c.name);}}>{t('auto_1cd80fd7')}</button><button disabled={busy} onClick={async () => {if (busy) return; if (!await requestConfirm({ title: tx('移除分类「{name}」？', { name: c.name }), message: tx('该分类下的书籍会恢复为未分类。'), confirmText: tx('移除分类') })) return; await run(async () => {await onEdit({kind:'remove',id:c.id}); if(filter === c.id)setFilter('uncategorized'); if(rename === c.id){setRename('');setName('');} if(target === c.id)setTarget('');});}}>{t('auto_7133e650')}</button></div>)}
        </section>}
        {organize && <section className="vrl-organize" aria-label={t('auto_c0dfd0ae')}><div><span>{tx('已选 {length} 本', { length: selected.length })}</span><button onClick={() => setSelected(s => [...new Set([...s,...visible.map(n => n.id)])])}>{t('auto_0a341bc8')}</button><button onClick={() => setSelected([])}>{t('auto_84fcd70d')}</button></div><div><select aria-label={t('auto_bd6ee807')} value={target} onChange={e => setTarget(e.target.value)}><option value="">{t('auto_b28f13ea')}</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select><button className="vrl-primary" disabled={busy || !selected.length} onClick={() => void run(async () => {await onEdit({kind:'assign',novelIds:selected,categoryId:target || undefined});setSelected([]);})}>{t('auto_bd6ee807')}</button></div></section>}
        {error && <p role="alert" className="vrl-error">{error}</p>}
        <div className="vrl-books">
            {!visible.length && <p className="vrl-empty">{novels.length ? t('auto_c0ac8d71') : t('auto_47cafcff')}</p>}
            {visible.map(n => { const reading = characters.filter(c => getBookmark(c.vrState?.novelBookmarks,n.id) > 0); return <article key={n.id} className="vrl-book">
                {organize ? <input type="checkbox" aria-label={t('auto_49f40e0c').split('{title}').join(String(n.title))} checked={selected.includes(n.id)} onChange={e => setSelected(s => e.target.checked ? [...s,n.id] : s.filter(id => id !== n.id))}/> : <BookOpen size={24} weight="light"/>}
                <div className="vrl-book-copy"><button className="vrl-book-title" onClick={() => onOpen(n)}>{n.title}</button><p>{n.author || t('auto_3fe1b085')} · {categoryMap.get(n.categoryId || '') || t('auto_b28f13ea')}</p><small>{tx('{p} 字', { p: n.totalChars.toLocaleString() })}{reading.length ? ` · ${reading.map(c => c.name).slice(0,3).join('、')}${reading.length > 3 ? ` 等 ${reading.length} 人` : ''}读过` : t('auto_029fdfb4')}</small></div>
                {organize ? <button className="vrl-delete" disabled={busy} onClick={async () => {if (busy) return; if (!await requestConfirm({ title: tx('下架《{title}》？', { title: n.title }), message: tx('这本书连同所有批注都会一并删除，无法恢复。'), confirmText: tx('下架') })) return; await run(async () => {await onDelete(n.id);setSelected(s => s.filter(id => id !== n.id));});}}>{t('auto_a2698bcf')}</button> : <button aria-label={t('auto_3d17e958').split('{title}').join(String(n.title))} onClick={() => onOpen(n)}>{t('auto_6b8647bc')}</button>}
            </article>; })}
        </div>
        {pages > 1 && <div className="vrl-pagination"><button disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>{t('auto_b41561d8')}</button><span>{currentPage + 1} / {pages}</span><button disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>{t('auto_67a246a3')}</button></div>}
        <details className="vrl-readers"><summary>{t('auto_5f9b2681')}{' '}<span>{t('auto_9121978c')}</span></summary><p>{t('auto_d19cc555')}</p><input aria-label={t('auto_46e7faaf')} placeholder={t('auto_e26cc045')} value={readerQuery} onChange={e => setReaderQuery(e.target.value)}/><div className="vrl-reader-list">{readers.map(c => <button key={c.id} onClick={() => onPreference(c)}><span>{c.name}</span><small>{readingPreferenceLabel(c)} ›</small></button>)}{!readers.length && <p>{t('auto_9a406247')}</p>}</div></details>
        {confirmDialog}
    </section>;
}

type Preference = Pick<VRWorldCharState,'novelReadingMode'|'preferredNovelIds'|'preferredNovelCategoryIds'>;
export function NovelPreferenceModal({char,novels,categories,onClose,onSave}:{char:CharacterProfile;novels:VRWorldNovelSummary[];categories:VRLibraryCategory[];onClose:()=>void;onSave:(preference:Preference)=>void}) {
  const { t } = useLanguage();
    const panel = useRef<HTMLElement>(null);
    useEffect(() => {
        const previous = document.activeElement;
        panel.current?.querySelector<HTMLButtonElement>('header button')?.focus();
        return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true}); };
    }, []);
    const [mode,setMode] = useState(novelReadingMode(char));
    const [books,setBooks] = useState(char.vrState?.preferredNovelIds || []);
    const [chosen,setChosen] = useState(char.vrState?.preferredNovelCategoryIds || []);
    const [query,setQuery] = useState(''), [page,setPage] = useState(0);
    const list = mode === 'books' ? novels.filter(n => `${n.title} ${n.author || ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) : [];
    const pages = Math.max(1,Math.ceil(list.length / 18)), p = Math.min(page,pages-1);
    const toggle = (id:string,values:string[],setter:(values:string[])=>void) => setter(values.includes(id) ? values.filter(x=>x!==id) : [...values,id]);
    const missing = chosen.filter(id=>!categories.some(c=>c.id===id));
    return <div className="vrl-modal-backdrop" onClick={onClose} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}}><section ref={panel} className="vrl-modal vr-library" role="dialog" aria-modal="true" aria-label={t('auto_77e8667b').split('{name}').join(String(char.name))} onClick={e=>e.stopPropagation()} onKeyDown={e=>{
        if(e.key!=='Tab')return;
        const items=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select')||[]).filter(el=>el.getClientRects().length);
        const target=e.shiftKey?items.at(-1):items[0];
        if(document.activeElement===(e.shiftKey?items[0]:items.at(-1))){e.preventDefault();target?.focus();}
    }}>
        <header><div><small>READING PREFERENCES</small><h2>{tx('{name} 的阅读偏好', { name: char.name })}</h2></div><button aria-label={t('auto_e7c891c0')} onClick={onClose}><X size={20}/></button></header>
        <nav className="vrl-modes" aria-label={t('auto_7ab6b9b0')}>{(['all','categories','books'] as const).map(value=><button key={value} aria-pressed={mode===value} onClick={()=>setMode(value)}>{{all:'全部轮换',categories:'按分类',books:'逐本优先'}[value]}</button>)}</nav>
        <main>
            <p className="vrl-hint">{mode==='categories' ? t('auto_f485f347') : mode==='books' ? t('auto_7ce7c071') : t('auto_260a9053')}</p>
            {mode==='categories' && <><div className="vrl-preference-list">{categories.map(c=><button key={c.id} aria-pressed={chosen.includes(c.id)} onClick={()=>toggle(c.id,chosen,setChosen)}><span className="vrl-check">{chosen.includes(c.id)&&<Check size={14}/>}</span><span>{c.name}</span><small>{novels.filter(n=>n.categoryId===c.id).length}{' '}{tx('本')}</small></button>)}</div>{!categories.length && <p className="vrl-empty">{t('auto_a15493df')}</p>}{missing.length>0 && <p className="vrl-hint">{tx('有 {length} 个已移除的分类。', { length: missing.length })}<button onClick={()=>setChosen(chosen.filter(id=>!missing.includes(id)))}>{t('auto_39726097')}</button></p>}{!chosen.length && <p className="vrl-hint">{t('auto_d7c9cf3a')}</p>}</>}
            {mode==='books' && <><input aria-label={t('auto_fa06a7e3')} placeholder={t('auto_2c643fe9')} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/><div className="vrl-preference-list">{list.slice(p*18,p*18+18).map(n=><button key={n.id} aria-pressed={books.includes(n.id)} onClick={()=>toggle(n.id,books,setBooks)}><span className="vrl-check">{books.includes(n.id)&&<Check size={14}/>}</span><span>{n.title}</span></button>)}</div>{pages>1 && <div className="vrl-pagination"><button disabled={!p} onClick={()=>setPage(p-1)}>{t('auto_b41561d8')}</button><span>{p+1} / {pages}</span><button disabled={p===pages-1} onClick={()=>setPage(p+1)}>{t('auto_67a246a3')}</button></div>}</>}
        </main>
        <footer><button onClick={()=>setMode('all')}>{t('auto_0ab85cab')}</button><button className="vrl-primary" onClick={()=>onSave({novelReadingMode:mode,preferredNovelIds:books,preferredNovelCategoryIds:chosen})}>{t('auto_56b7659b')}</button></footer>
    </section></div>;
}
