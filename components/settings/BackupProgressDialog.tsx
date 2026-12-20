import React, { useEffect, useState } from 'react';
import './BackupProgressDialog.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

function ElapsedTime({ startedAt }: { startedAt: number }) {
  const { t } = useLanguage();
    const elapsed = () => Math.max(0, Math.floor((performance.now() - startedAt) / 1000));
    const [seconds, setSeconds] = useState(elapsed);
    useEffect(() => {
        const update = () => setSeconds(elapsed());
        const timer = window.setInterval(update, 500);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, [startedAt]);
    const pad = (n: number) => String(n).padStart(2, '0');
    const hours = Math.floor(seconds / 3600);
    return <span role="timer" aria-label={t('auto_23dde674')}>{tx('已用')}{' '}{hours > 0 && hours + ':'}{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}</span>;
}

export default function BackupProgressDialog({ startedAt, message, progress, onCancel }: {
    startedAt: number;
    message: string;
    progress: number;
    onCancel?: () => void;
}) {
  const { t } = useLanguage();
    // The same status text is also used in diagnostics and outside Settings.
    const [first, ...lines] = message.replace(/(?: · |\n)总进度约 \d+%/g, '').split('\n');
    const inline = first.match(/（([^（）\n]+ [条项])）$/);
    const heading = (inline ? first.slice(0, inline.index) : first).replace(/(?:\.{3}|…)$/, '');
    const section = lines.find(line => line.startsWith('当前部分：'))?.slice(5);
    const file = lines.find(line => /^(当前文件|备份)：/.test(line))?.replace(/^(当前文件|备份)：/, '');
    const rawCount = lines.find(line => /^(条目：|已读 )/.test(line) || (line.includes(' / ') && / [条项]$/.test(line)));
    const count = rawCount?.replace(/^条目：(\d+)\/(\d+)$/, (_, a, b) =>
        Number(a).toLocaleString() + ' / ' + Number(b).toLocaleString()) ?? inline?.[1];
    const percent = Math.max(0, Math.min(100, Math.floor(progress)));
    return <section role="dialog" aria-modal="true" aria-labelledby="backup-operation-heading" className="backup-progress-dialog">
        <header><h2 id="backup-operation-heading" title={heading}>{heading}</h2><ElapsedTime startedAt={startedAt} /></header>
        <div className="backup-progress-detail">
            <p title={section}>{section}</p>
            <p title={file}>{file}</p>
        </div>
        <div className="backup-progress-numbers"><span>{count}</span><span>{tx('总进度约 {percent}%', { percent })}</span></div>
        <div className="backup-progress-track" role="progressbar" aria-label={t('auto_00e741c7')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
            <div className="bg-primary" style={{ width: percent + '%' }} />
        </div>
        <footer><span>{t('auto_49aa1c85')}</span>{onCancel && <button type="button" onClick={onCancel}>{t('auto_56afa043')}</button>}</footer>
    </section>;
}
