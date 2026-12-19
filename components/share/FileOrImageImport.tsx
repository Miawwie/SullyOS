import React, { useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';

/** A mixed image/text accept list can route Android pickers to Photos only. */
export function FileOrImageImport({ onChange, className, disabled = false, imageAccept = 'image/png' }: {
    onChange: React.ChangeEventHandler<HTMLInputElement>; className?: string; disabled?: boolean; imageAccept?: string;
}) {
  const { t } = useLanguage();
    const files = useRef<HTMLInputElement>(null);
    const images = useRef<HTMLInputElement>(null);
    return <>
        <input ref={files} type="file" accept="*/*" hidden aria-label={t('auto_58333db9')} onChange={onChange} />
        <input ref={images} type="file" accept={imageAccept} hidden aria-label={t('auto_ca6d3ce6')} onChange={onChange} />
        <button type="button" className={className} disabled={disabled} onClick={() => files.current?.click()}>{t('auto_58333db9')}</button>
        <button type="button" className={className} disabled={disabled} onClick={() => images.current?.click()}>{t('auto_ca6d3ce6')}</button>
    </>;
}
