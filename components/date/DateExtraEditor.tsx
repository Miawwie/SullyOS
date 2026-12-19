import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../../context/OSContext';
import { useLanguage } from '../../context/LanguageContext';

export default function DateExtraEditor({ value, onChange, onClose }: {
    value: string; onChange: (value: string) => void; onClose: () => void;
}) {
  const { t } = useLanguage();
    const { registerBackHandler } = useOS();
    const overlay = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const done = useRef<HTMLButtonElement>(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const viewport = window.visualViewport;
        const sync = () => {
            if (!overlay.current) return;
            overlay.current.style.top = `${viewport?.offsetTop || 0}px`;
            overlay.current.style.height = `${viewport?.height || window.innerHeight}px`;
        };
        sync();
        input.current?.focus({ preventScroll: true });
        viewport?.addEventListener('resize', sync);
        viewport?.addEventListener('scroll', sync);
        window.addEventListener('resize', sync);
        const unregister = registerBackHandler(() => { close.current(); return true; });
        return () => {
            unregister();
            viewport?.removeEventListener('resize', sync);
            viewport?.removeEventListener('scroll', sync);
            window.removeEventListener('resize', sync);
            previous?.focus({ preventScroll: true });
        };
    }, [registerBackHandler]);
    return createPortal(<div ref={overlay} className="fixed left-0 right-0 top-0 z-[1000] bg-black/40 flex items-center justify-center p-3"
        style={{ height: '100dvh' }} onClick={() => close.current()}>
        <div role="dialog" aria-modal="true" aria-label={t('auto_10f90725')}
            className="flex flex-col w-full max-w-xl h-full max-h-[640px] min-h-0 bg-white rounded-2xl shadow-2xl overflow-hidden"
            onClick={event => event.stopPropagation()} onKeyDown={event => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); close.current(); }
                if (event.key === 'Tab') {
                    event.preventDefault();
                    (document.activeElement === input.current ? done.current : input.current)?.focus();
                }
            }}>
            <div className="flex items-center justify-between gap-3 px-4 py-3 shrink-0 border-b border-slate-100">
                <h3 className="font-bold text-sm text-slate-700">{t('auto_6614801d')}</h3>
                <button ref={done} type="button" onClick={() => close.current()} className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold">{t('auto_33246f6a')}</button>
            </div>
            <textarea ref={input} aria-label={t('auto_98b67652')} value={value} onChange={event => onChange(event.target.value)}
                placeholder={t('auto_b1dfdf28')}
                className="flex-1 min-h-0 w-full p-4 text-base leading-relaxed text-slate-700 bg-white resize-none outline-none overflow-y-auto" />
            <p className="px-4 py-2 shrink-0 text-xs text-slate-400">{t('auto_3196a6fb')}</p>
        </div>
    </div>, document.body);
}
