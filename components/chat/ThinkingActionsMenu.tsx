import React, { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import './thinkingActions.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function ThinkingActionsMenu({ onCopy, onTranslate, translated, parallel, hasTranslation, onSettings, onClose, busy }: {
    onCopy: () => void; onTranslate?: () => void; translated: boolean; parallel: boolean; hasTranslation: boolean;
    onSettings?: () => void; onClose: () => void; busy: boolean;
}) {
  const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    useLocalBackHandler(() => { onClose(); return true; }, 60);
    useLayoutEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const element = dialog.current;
        element?.showModal();
        return () => { element?.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
    }, []);
    return createPortal(<dialog ref={dialog} className="thinking-actions" aria-label={t('auto_fcb49986')}
        onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
        onClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}
        onKeyDown={event => event.stopPropagation()}>
        <p>{t('auto_8fa6a119')}</p>
        <button type="button" onClick={onCopy}>{tx('复制全文')}{parallel ? t('auto_c7bcad9a') : translated ? t('auto_82e0b87c') : ''}</button>
        {onTranslate && <button type="button" disabled={busy} onClick={onTranslate}>{busy ? t('auto_fe213b43') : translated ? t('auto_46145cd3') : hasTranslation ? t('auto_7596f457') : t('auto_82d91fea')}</button>}
        {onSettings && <button type="button" onClick={onSettings}>{t('auto_f09b043f')}</button>}
        <button type="button" className="thinking-actions-cancel" onClick={onClose}>{t('cancel')}</button>
    </dialog>, document.body);
}
