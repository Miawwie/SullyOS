import React, { forwardRef } from 'react';
import peeking from '../../assets/sully-support/sully-peeking.webp';
import './SullySupport.css';
import { useLanguage } from '../../context/LanguageContext';

export function SupportIcon({ name }: { name: 'back' | 'arrow' | 'heart' | 'download' }) {
    const paths = {
        back: 'm14 6-6 6 6 6',
        arrow: 'M5 12h14m-6-6 6 6-6 6',
        download: 'M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5',
        heart: 'M20.5 4.7a5.2 5.2 0 0 0-7.4 0L12 5.8l-1.1-1.1a5.2 5.2 0 0 0-7.4 7.4L12 21l8.5-8.9a5.2 5.2 0 0 0 0-7.4Z',
    };
    return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
}

const SullySupportEntry = forwardRef<HTMLButtonElement, { onOpen: () => void }>(function SullySupportEntry({ onOpen }, ref) {
  const { t } = useLanguage();
    return <div className="sully-support support-entry-wrap">
        <button ref={ref} className="support-entry" type="button" onClick={onOpen} aria-label={t('auto_b8966078')}>
            <span className="gingham entry-gingham" aria-hidden="true" /><span className="paper-tape" aria-hidden="true" />
            <span className="entry-copy">
                <span className="entry-kicker">SULLY-08 · SNACK STATION</span>
                <strong>{t('auto_9bde8f50')}<span className="star small-star" aria-hidden="true" /></strong>
                <span className="entry-subtitle">{t('auto_0c059ad3')}</span>
                <span className="entry-action">{t('auto_d7f38c80')}{' '}<SupportIcon name="arrow" /></span>
            </span>
            <img className="entry-character" src={peeking} alt={t('auto_40b7ac07')} width="360" height="376" loading="lazy" />
            <span className="star entry-star" aria-hidden="true" />
        </button>
        <p className="settings-thanks"><span />{t('auto_967ecf9f')}<span /></p>
    </div>;
});

export default SullySupportEntry;
