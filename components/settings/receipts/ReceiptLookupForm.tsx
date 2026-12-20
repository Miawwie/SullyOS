import React, { useEffect, useRef, useState } from 'react';
import { COMMON_TIMEZONES } from '../../../utils/timezone';
import { receiptCents, receiptMemoPrefix, type ReceiptQuery } from '../../../utils/supportReceiptQuery';
import { useLanguage } from '../../../context/LanguageContext';
import { tx } from '../../../context/LanguageContext';

const otherZones = typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone').filter(zone => !COMMON_TIMEZONES.some(item => item.id === zone) && zone !== 'UTC') : [];

export function ReceiptLookupForm({ byMemo, onChangeMethod, busy, error, clearError, onLookup, children }: {
    byMemo: boolean; onChangeMethod: () => void;
    busy: boolean; error: string; clearError: () => void;
    onLookup: (query: ReceiptQuery) => void; children: React.ReactNode;
}) {
  const { t } = useLanguage();
    const memoLabel = useRef<HTMLLabelElement>(null);
    const [amount, setAmount] = useState('');
    const [stamp, setStamp] = useState('');
    const [memoClue, setMemoClue] = useState<'amount' | 'signature'>('amount');
    const [prefix, setPrefix] = useState('');
    const [signature, setSignature] = useState('');
    const [zone, setZone] = useState('Asia/Shanghai');
    const [formError, setFormError] = useState('');
    useEffect(() => {
        setFormError('');
        if (byMemo) memoLabel.current?.focus();
    }, [byMemo]);
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const showAmount = !byMemo || memoClue === 'amount';
    function clear() { setFormError(''); clearError(); }

    function submit(event: React.FormEvent) {
        event.preventDefault();
        if (busy) return;
        clear();
        const query: ReceiptQuery = {};
        if (showAmount) {
            query.cents = receiptCents(amount);
            if (!query.cents) { setFormError('请填写账单上的实付金额，最多两位小数。'); return; }
        }
        if (!byMemo && stamp) { query.minute = stamp; query.zone = zone; }
        if (byMemo) {
            query.prefix = receiptMemoPrefix(prefix);
            if (!query.prefix) { setFormError('请填写原始留言开头；只有一个字就填一个。'); return; }
            if (memoClue === 'signature') {
                query.signature = signature.trim();
                if (!query.signature) { setFormError('请填写打赏时留下的完整署名。'); return; }
            }
        } else if (!query.minute) { setFormError('请填写付款时间。'); return; }
        onLookup(query);
    }

    return <form className="feeding-form" onSubmit={submit} onChange={clear}>
        <fieldset disabled={busy} className="feeding-fields">
            {byMemo && <>
                <label ref={memoLabel} tabIndex={-1}>{t('auto_bc7a4c65')}<input value={prefix} onChange={e => setPrefix(e.target.value)} required autoComplete="off" placeholder={t('auto_e9c7f709')} /></label>
                <fieldset className="receipt-clues"><legend>{t('auto_e05024a9')}</legend>
                    <label><input type="radio" name="memo-clue" checked={memoClue === 'amount'} onChange={() => setMemoClue('amount')} />{t('auto_202abaa8')}</label>
                    <label><input type="radio" name="memo-clue" checked={memoClue === 'signature'} onChange={() => setMemoClue('signature')} />{t('auto_4bc93d33')}</label>
                </fieldset>
            </>}
            {showAmount && <label>{t('auto_9bf19999')}<input inputMode="decimal" autoComplete="off" required value={amount}
                onChange={e => setAmount(e.target.value)} placeholder={t('auto_da1ac061')} /></label>}
            {byMemo && memoClue === 'signature' && <label>{t('auto_6daeb020')}<input value={signature} required onChange={e => setSignature(e.target.value)} autoComplete="off" placeholder={t('auto_9234962c')} /></label>}
            {!byMemo && <>
                <label>{t('auto_334ddb69')}<input type="datetime-local" required step="60" value={stamp} onChange={e => setStamp(e.target.value)} /></label>
                <label>{t('auto_aac87423')}<select value={zone} onChange={e => setZone(e.target.value)}>
                    {COMMON_TIMEZONES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                    {deviceZone && !COMMON_TIMEZONES.some(item => item.id === deviceZone) && deviceZone !== 'UTC' &&
                        <option value={deviceZone}>{tx('本机时区（{deviceZone}）', { deviceZone })}</option>}
                    <option value="UTC">{t('auto_eaf12b89')}</option>
                    {otherZones.length > 0 && <optgroup label={t('auto_6b7e253d')}>{otherZones.filter(id => id !== deviceZone)
                        .map(id => <option key={id} value={id}>{id}</option>)}</optgroup>}
                </select></label>
                <p>{t('auto_6b1f1d92')}</p>
            </>}
        </fieldset>
        <p>{t('auto_2d84b5ea')}</p>
        {children}
        {(formError || error) && <p role="alert">{formError || error}</p>}
        <button type="button" className="feeding-method" disabled={busy} onClick={() => {
            clear(); onChangeMethod();
        }}>{byMemo ? t('auto_84b8f406') : t('auto_bafb3f11')}</button>
    </form>;
}
