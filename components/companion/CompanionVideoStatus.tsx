import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export function CompanionVideoStatus({ active, analyzing, paused, configured, clip, lastSeen, problem, retry, configure }: {
  active: boolean; analyzing: boolean; paused: boolean; configured: boolean;
  clip?: { from: number; to: number }; lastSeen?: number; problem: string;
  retry(): void; configure(): void;
}) {
  const { t } = useLanguage();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  if (!active) return null;
  const age = (timestamp: number) => Math.max(0, Math.floor((now - timestamp) / 1000));
  return <div className="companion-video-status" aria-label={t('auto_9ed08715')} data-state={paused ? 'paused' : analyzing ? 'analyzing' : 'recording'}>
    <div><strong>{!configured ? t('auto_a5bd2602') : paused ? t('auto_72594373') : analyzing ? t('auto_ddb10051') : t('auto_3ce4db3c')}</strong>
      {configured && paused && <button type="button" onClick={retry}>{t('auto_7cef784c')}</button>}
      {!configured && <button type="button" onClick={configure}>{t('auto_3da168b0')}</button>}
    </div>
    <small>{analyzing && clip ? t('auto_39f22b69').split('{p}').join(String(Math.max(1, Math.round((clip.to - clip.from) / 1000)))).split('{p2}').join(String(age(clip.to))) : ''}
      {lastSeen !== undefined ? ` 最近已理解的画面结束于 ${age(lastSeen)} 秒前${age(lastSeen) > 20 ? '，可能已过时' : ''}。` : t('auto_55fc8331')}</small>
    {problem && <p role="alert">{tx('{problem} 实时预览仍保留。', { problem })}</p>}
  </div>;
}
