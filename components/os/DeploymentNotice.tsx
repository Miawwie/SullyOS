import React, { useEffect, useRef, useState } from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import type { DeploymentSource } from '../../utils/deploymentSource';
import './deployment-notice.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function DeploymentNotice({ source, onAccept }: {
  source: Exclude<DeploymentSource, 'official'>;
  onAccept: () => void;
}) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const startedAt = useRef<number | null>(null);
  const accepted = useRef(false);
  const [remaining, setRemaining] = useState(10);
  useLocalBackHandler(() => true, 100);

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    title.current?.focus();
    startedAt.current = performance.now();
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((10_000 - (performance.now() - startedAt.current!)) / 1000));
      setRemaining(seconds);
      if (seconds === 0) window.clearInterval(timer);
    }, 100);
    return () => {
      window.clearInterval(timer);
      startedAt.current = null;
      element?.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const confirm = () => {
    if (accepted.current || startedAt.current === null || performance.now() - startedAt.current < 10_000) return;
    accepted.current = true;
    onAccept();
  };

  return <dialog ref={dialog} className="deployment-notice" aria-labelledby="deployment-notice-title"
    onCancel={event => { event.preventDefault(); event.stopPropagation(); }}>
    <header>
      <p className="deployment-notice-brand">{t('auto_5448250a')}</p>
      <h2 ref={title} tabIndex={-1} id="deployment-notice-title">{t('auto_b5fde682')}</h2>
    </header>
    <div className="deployment-notice-content">
      <p className="deployment-notice-source">{source === 'unknown'
        ? t('auto_8d18c9a4')
        : t('auto_aba49e02')}</p>
      <p>{t('auto_f3b47bd1')}</p>
      <p className="deployment-notice-risk">{t('auto_d9b24eaa')}<strong className="text-red-700">{t('auto_66db133f')}</strong>{t('auto_6fc87a38')}<strong className="text-red-700">{t('auto_306a0ba8')}</strong>{t('auto_c2277dba')}</p>
      <p>{tx('糯米机官方不为使用')}{source === 'unknown' ? t('auto_2ea30779') : t('auto_a3a723d0')}{tx('产生的任何问题负责。')}</p>
    </div>
    <footer><button type="button" disabled={remaining > 0} onClick={confirm}>
      {remaining > 0 ? t('auto_05a0563d').split('{remaining}').join(String(remaining)) : t('auto_f526c899')}
    </button></footer>
  </dialog>;
}
