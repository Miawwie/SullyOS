import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useLanguage } from '../../context/LanguageContext';

/** Fullscreen is a browser session state, not a saved theme preference. */
export default function FullscreenSettings() {
  const { t } = useLanguage();
    const [active, setActive] = useState(() => !!document.fullscreenElement);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const requesting = useRef(false);
    const available = !!document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === 'function';

    useEffect(() => {
        const sync = () => setActive(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', sync);
        return () => document.removeEventListener('fullscreenchange', sync);
    }, []);

    if (Capacitor.isNativePlatform()) return null;

    const toggle = async () => {
        if (requesting.current) return;
        requesting.current = true;
        setPending(true);
        setError('');
        try {
            // Invoke immediately in the click handler, before any await or timer.
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch {
            setError(t('auto_4e17770d'));
        } finally {
            setActive(!!document.fullscreenElement);
            requesting.current = false;
            setPending(false);
        }
    };

    return (
        <section className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">{t('auto_de55a373')}</h2>
            <p className="text-xs leading-relaxed text-slate-500 mb-3">{t('auto_e035ba97')}</p>
            <button type="button" disabled={pending || (!available && !active)} aria-pressed={active}
                onClick={() => { void toggle(); }}
                className="w-full rounded-xl bg-primary/10 text-primary py-3 text-sm font-bold disabled:opacity-50">
                {pending ? t('auto_e8b51035') : active ? t('auto_a170c537') : t('auto_148aca52')}
            </button>
            <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
                {available || active ? t('auto_dc0dd984') : t('auto_d6140a98')}
            </p>
            {error && <p role="status" className="mt-2 text-xs text-slate-500">{error}</p>}
        </section>
    );
}
