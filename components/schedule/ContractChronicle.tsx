import React, { useEffect, useState } from 'react';
import type { Task } from '../../types';
import { getLocalDateKey } from '../../utils/localDate';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export const PAGE_SIZE = 24;
export function ContractPager({page, count, onPage}: {page:number; count:number; onPage:(n:number)=>void}) {
  const { t } = useLanguage();
    const pages = Math.ceil(count / PAGE_SIZE);
    if (pages < 2) return null;
    return <nav aria-label={t('auto_cfd0fb44')} className="tc-pager">
        <button disabled={page === 0} onClick={()=>onPage(page-1)}>{t('auto_5bb9934b')}</button>
        <span>{tx('第 {p} / {pages} 页', { p: page+1, pages })}</span>
        <button disabled={page+1 >= pages} onClick={()=>onPage(page+1)}>{t('auto_d0ace162')}</button>
    </nav>;
}

export default function ContractChronicle({tasks, renderTask, focusId, onFocused}: {onFocused?:()=>void; focusId?:string; tasks: Task[]; renderTask:(t:Task)=>React.ReactNode}) {
  const { t } = useLanguage();
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    useEffect(() => {
        if (!focusId) return;
        const index = tasks.findIndex(t=>t.id===focusId);
        if (index>=0) { setSearch(''); setPage(Math.floor(index/PAGE_SIZE)); }
    },[focusId, tasks]);
    const filtered = tasks.filter(t=>t.title.includes(search.trim()));
    const current = Math.min(page, Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1));
    useEffect(()=>{
        if (!focusId) return;
        const row = document.getElementById('time-contract-quest-'+focusId);
        if (row) { row.scrollIntoView?.({block:'center'}); row.focus({preventScroll:true}); onFocused?.(); }
    },[current,focusId,onFocused]);
    let month = '';
    return <section className="tc-chronicle-card">
        <header className="tc-chronicle-toggle">
            <strong>{t('auto_03f2983a')}</strong><span>{tx('已共同履约 {length} 项　· 拆封', { length: tasks.length })}{' '}{tasks.filter(t=>t.pactKind==='capsule').length}{' '}{tx('封')}</span>
        </header>
        <div>{(tasks.length > 20 || search) && <input className="tc-search" aria-label={t('auto_7d4d3f75')} placeholder={t('auto_1a610b3b')} value={search}
            onChange={e=>{setSearch(e.target.value); setPage(0);}} />}
            {filtered.slice(current*PAGE_SIZE,(current+1)*PAGE_SIZE).map(t=>{
                const date = getLocalDateKey(new Date(t.completedAt ?? t.createdAt));
                const next = date.slice(0,7);
                const heading = month !== next; month = next;
                return <React.Fragment key={t.id}>{heading && <h3 className="tc-chronicle-month">{tx('{p} 年 {p2} 月', { p: next.slice(0,4), p2: Number(next.slice(5)) })}</h3>}
                    <div className="tc-chronicle-entry"><small>{tx('已履约 · {p}', { p: date.slice(5).replace('-', '.') })}</small>{renderTask(t)}</div></React.Fragment>;
            })}
            {!filtered.length && <p className="tc-empty">{tasks.length ? t('auto_3c365bbd') : t('auto_bed95fe8')}</p>}
            <ContractPager page={current} count={filtered.length} onPage={setPage} />
        </div>
    </section>;
}
