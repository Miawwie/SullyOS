import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './BeautyConfirmDialog.css';
import { useLanguage } from '../../context/LanguageContext';

export const BEAUTY_CATALOG_NOTICE = 'sully-beauty-catalog-notice-v1';
export const BEAUTY_AUTHOR_NOTICE = 'sully-beauty-author-notice-v1';
export function needsBeautyNotice(key: string) {
  try { return localStorage.getItem(key) !== 'seen'; } catch { return true; }
}
export default function BeautyUpdateNotice({ author = false, onClose }: { author?: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => {
    try { localStorage.setItem(author ? BEAUTY_AUTHOR_NOTICE : BEAUTY_CATALOG_NOTICE, 'seen'); } catch { /* 本次仍可关闭 */ }
    onClose();
  };
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close(); }, []);
  return createPortal(<dialog ref={ref} className="beauty-confirm-dialog" aria-label={author ? t('auto_a1a6f437') : t('auto_ca332a1c')} onCancel={event => { event.preventDefault(); close(); }}>
    <h3>{author ? t('auto_a1a6f437') : t('auto_ca332a1c')}</h3>
    <div className="beauty-confirm-body">{author ? <>
      <p>{t('auto_0537d903')}</p>
      <p>{t('auto_a78c75ac')}</p>
      <p>{t('auto_687f2808')}</p>
      <p>{t('auto_2f4c4f9a')}</p>
    </> : <>
      <p>{t('auto_54b66565')}</p>
      <p>{t('auto_b53d4c4c')}</p>
      <p>{t('auto_496a39eb')}</p>
    </>}</div>
    <footer><button autoFocus onClick={close}>{t('auto_cb63c62e')}</button></footer>
  </dialog>, document.body);
}
