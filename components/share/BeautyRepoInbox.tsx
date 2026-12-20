import React, { useEffect, useState } from 'react';
import { trackBeautyInbox } from '../../utils/beautyAnalytics';
import { beautyRequest } from '../../utils/beautyShareClient';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface InboxPage {
  repos: { id: string; workName: string; signature: string; message: string; writtenAt: number }[];
  total: number;
  offset: number;
  pageSize: number;
  nextOffset: number | null;
}

export default function BeautyRepoInbox({ token }: { token: string }) {
  const { t } = useLanguage();
  const [request, setRequest] = useState({ offset: 0 });
  const [page, setPage] = useState<InboxPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    beautyRequest<InboxPage>(`/repo-inbox?offset=${request.offset}`, { token }).then(result => {
      if (!active) return;
      setPage(result);
      trackBeautyInbox('success');
    }).catch(reason => {
      if (!active) return;
      setPage(null);
      setError(reason instanceof Error ? reason.message : t('auto_8a945efd'));
      trackBeautyInbox('failure');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, request]);

  return <section aria-label={t('auto_9fff4246')} aria-busy={loading}>
    <div className="beauty-share-actions">
      <button disabled={loading} onClick={() => setRequest({ offset: 0 })}>{loading ? t('auto_56c7dea9') : t('auto_9e7d405a')}</button>
      {page && <span className="beauty-list-count">{tx('共 {total} 份 Repo', { total: page.total })}</span>}
    </div>
    {error && <p role="alert" className="beauty-share-error">{error}</p>}
    {page?.total === 0 && <p className="beauty-empty">{t('auto_8fb44ae9')}</p>}
    {page?.repos.map(repo => <article className="beauty-inbox-letter" key={repo.id}>
      <strong>{repo.workName}</strong>
      <p className="beauty-share-message">{repo.message}</p>
      <footer>{repo.signature} · {new Date(repo.writtenAt).toLocaleString()}</footer>
    </article>)}
    {page && page.total > page.pageSize && <div className="beauty-pagination" aria-label={t('auto_2f5d1c1a')}>
      <button disabled={loading || !page.offset} onClick={() => setRequest({ offset: Math.max(0, page.offset - page.pageSize) })}>{t('auto_b41561d8')}</button>
      <span>{tx('第 {p} / {p2} 页', { p: Math.floor(page.offset / page.pageSize) + 1, p2: Math.ceil(page.total / page.pageSize) })}</span>
      <button disabled={loading || page.nextOffset === null} onClick={() => { if (page.nextOffset !== null) setRequest({ offset: page.nextOffset }); }}>{t('auto_67a246a3')}</button>
    </div>}
  </section>;
}
