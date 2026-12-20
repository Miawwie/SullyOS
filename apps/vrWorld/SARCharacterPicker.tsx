import React, { useMemo, useState } from 'react';
import { CaretLeft, CaretRight, MagnifyingGlass } from '@phosphor-icons/react';
import type { CharacterGroup, CharacterProfile } from '../../types';
import TokenImg from '../../components/os/TokenImg';
import './sar-pagination.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export function SARPageNav({ page, pages, onChange, label = '列表', showSinglePage = false }: {
    page: number; pages: number; onChange: (page: number) => void; label?: string; showSinglePage?: boolean;
}) {
  const { t } = useLanguage();
    if (pages <= 1 && !showSinglePage) return null;
    return <nav className="sar-pages" aria-label={t('auto_c447713b').split('{label}').join(String(label))}>
        <button type="button" disabled={page <= 0} aria-label={t('auto_06a9450f').split('{label}').join(String(label))} onClick={() => onChange(page - 1)}><CaretLeft size={15}/></button>
        <span aria-live="polite">{page + 1} / {pages}</span>
        <button type="button" disabled={page >= pages - 1} aria-label={t('auto_5c53e08f').split('{label}').join(String(label))} onClick={() => onChange(page + 1)}><CaretRight size={15}/></button>
    </nav>;
}

const PAGE_SIZE = 8;
export function SARCharacterPicker({ characters, groups = [], selectedId, onSelect, counts }: {
    characters: CharacterProfile[]; groups?: CharacterGroup[]; selectedId: string;
    onSelect: (id: string) => void; counts?: Map<string, number>;
}) {
  const { t } = useLanguage();
    const [group, setGroup] = useState('all'), [query, setQuery] = useState(''), [page, setPage] = useState(() => Math.max(0, Math.floor(characters.findIndex(char => char.id === selectedId) / PAGE_SIZE)));
    const validGroups = useMemo(() => new Set(groups.map(item => item.id)), [groups]);
    const filtered = useMemo(() => characters.filter(char =>
        (group === 'all' || (group === 'ungrouped' ? !char.groupId || !validGroups.has(char.groupId) : char.groupId === group))
        && (!query.trim() || char.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))), [characters, group, query, validGroups]);
    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)), shownPage = Math.min(page, pages - 1);
    const shown = filtered.slice(shownPage * PAGE_SIZE, (shownPage + 1) * PAGE_SIZE);
    return <section className="sar-character-picker" aria-label={t('auto_d328e9a3')}>
        <div className="sar-character-picker-filters">
            <label><span className="sr-only">{t('auto_25772234')}</span><select aria-label={t('auto_25772234')} value={group} onChange={event => { setGroup(event.target.value); setPage(0); }}>
                <option value="all">{tx('全部角色 · {length}', { length: characters.length })}</option>
                {groups.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                <option value="ungrouped">{t('auto_8de957a7')}</option>
            </select></label>
            <label><MagnifyingGlass size={15}/><input aria-label={t('auto_b0f674ff')} placeholder={t('auto_99e7c30e')} value={query} onChange={event => { setQuery(event.target.value); setPage(0); }}/></label>
        </div>
        <div className="sar-character-picker-grid">{shown.map(char => <button type="button" key={char.id} aria-pressed={selectedId === char.id}
            aria-label={t('auto_0adf47b5').split('{name}').join(String(char.name))} onClick={() => onSelect(char.id)}>
            <span className="sar-character-picker-portrait">{char.avatar ? <TokenImg value={char.avatar} alt="" loading="lazy"/> : <i>{char.name.slice(0, 1)}</i>}
                {counts?.has(char.id) && <b>{counts.get(char.id)}</b>}</span>
            <strong>{char.name}</strong>
        </button>)}</div>
        {!shown.length && <p className="sar-character-picker-empty">{t('auto_de924339')}</p>}
        <SARPageNav page={shownPage} pages={pages} onChange={setPage} label={t('auto_6b26695e')}/>
    </section>;
}
