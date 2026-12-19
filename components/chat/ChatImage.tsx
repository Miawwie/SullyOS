import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, DownloadSimple, MagnifyingGlassPlus, MagnifyingGlassMinus } from '@phosphor-icons/react';
import TokenImg from '../os/TokenImg';
import { useBlobRefUrl } from '../../utils/blobRef';
import './ChatImage.css';
import { useLanguage } from '../../context/LanguageContext';

export function ImageViewer({ value, fallback, name, onClose }: { value: string; fallback: string; name?: string; onClose: () => void }) {
  const { t } = useLanguage();
    const [failed, setFailed] = useState(false), [zoom, setZoom] = useState(false);
    const src = useBlobRefUrl(failed ? fallback : value);
    const close = useRef<HTMLButtonElement>(null);
    useEffect(() => { const previous = document.activeElement as HTMLElement; close.current?.focus(); return () => previous?.focus(); }, []);
    return createPortal(<div className="chat-image-viewer" role="dialog" aria-modal="true" aria-label={t('auto_feabb054')}
        onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onPointerMove={e => e.stopPropagation()}
        onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()} onContextMenu={e => e.stopPropagation()}
        onClick={e => e.stopPropagation()} onKeyDown={e => {
            e.stopPropagation();
            if (e.key === 'Escape') onClose();
            if (e.key === 'Tab') {
                const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button,a[href]'));
                const first = controls[0], last = controls[controls.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        }}>
        <header><button ref={close} onClick={onClose} aria-label={t('auto_4325bd4d')} title={t('auto_6c14bd7f')}><X size={24} /></button><div>
            <button onClick={() => setZoom(v => !v)} aria-label={zoom ? t('auto_96c9ece4') : t('auto_44253e6a')} title={zoom ? t('auto_11f8516f') : t('auto_d7f48a05')}>{zoom ? <MagnifyingGlassMinus size={24} /> : <MagnifyingGlassPlus size={24} />}</button>
            {src && <a href={src} download={name || 'photo'} aria-label={t('auto_a927c749')} title={t('auto_a927c749')}><DownloadSimple size={24} /></a>}
        </div></header>
        <div className={`chat-image-stage ${zoom ? 'is-zoomed' : ''}`} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
            {src ? <img src={src} alt={t('auto_28c7db47')} onError={() => setFailed(true)} /> : <span role="status">{t('auto_74b7a72f')}</span>}
        </div>
    </div>, document.body);
}

export default function ChatImage({ value, original, name, selectionMode, eager, onLoad }: { value: string; original?: string; name?: string; selectionMode: boolean; eager?: boolean; onLoad?: () => void }) {
  const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    return <><button className="chat-image-thumbnail" type="button" aria-label={t('auto_c09b5207')} onClick={e => { if (selectionMode) return; e.stopPropagation(); setOpen(true); }}>
        <TokenImg value={value} className="max-w-[200px] max-h-[300px] rounded-2xl" alt={t('auto_41671f6c')} loading={eager ? 'eager' : 'lazy'} decoding="async" onLoad={onLoad} />
    </button>{open && <ImageViewer value={original || value} fallback={value} name={name} onClose={() => setOpen(false)} />}</>;
}
