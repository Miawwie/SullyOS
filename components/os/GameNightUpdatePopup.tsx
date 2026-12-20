import React, { useEffect, useRef } from 'react';
import { NovemberNotice } from './NovemberUpdatePopups';
import { trackEvent } from '../../utils/analytics';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** v3.18 (Game Night) 版本公告。前缀沿用 sullyos_update_，已读记号跨用户空间共用。 */
export const GAME_NIGHT_UPDATE_KEY = 'sullyos_update_20261204_game_night_seen';
const VERSION = { 版本: 'changelog-2026-12-04-game-night' };

export function GameNightUpdatePopup({ onDone, onVisit }: { onDone: () => void; onVisit: () => void }) {
  const { t } = useLanguage();
    const shown = useRef(false);
    useEffect(() => {
        if (shown.current) return;
        shown.current = true;
        trackEvent('弹出版本更新提醒', VERSION);
    }, []);
    return <NovemberNotice noticeKey={GAME_NIGHT_UPDATE_KEY} eyebrow="v3.18 · Game Night"
        title={t('auto_658a8589')} visitLabel={tx('去群聊玩')}
        additionalPages={[{ title: tx('桌面可以自由摆了'), body: <>
            <section>
                <h3>{t('auto_88946207')}</h3>
                <p>{t('auto_1dd4d5c7')}</p>
            </section>
            <section>
                <h3>{t('auto_2552c78f')}</h3>
                <p>{t('auto_ecf6c910')}</p>
                <p>{t('auto_45bee5a3')}</p>
            </section>
        </> }, { title: tx('同行与生活记录'), body: <>
            <section>
                <h3>{t('auto_b49299ea')}</h3>
                <p>{t('auto_affd2636')}</p>
            </section>
            <section>
                <h3>{t('auto_06a309d6')}</h3>
                <p>{t('auto_1ad2f1c3')}</p>
            </section>
            <section>
                <h3>{t('auto_79a2463f')}</h3>
                <p>{t('auto_e718bf81')}</p>
            </section>
        </> }, { title: tx('TA 可以管你的糯米机了'), body: <section>
            <p>{t('auto_51fce96e')}</p>
            <ul>
                <li>{t('auto_a1035812')}</li>
                <li>{t('auto_bf55b472')}<strong>{t('auto_50b6402e')}</strong>。</li>
                <li>{t('auto_96faf73f')}</li>
            </ul>
        </section> }, { title: tx('还有这些'), body: <>
            <section>
                <ul>
                    <li>{t('auto_2db6e194')}</li>
                    <li>{t('auto_d4dddca0')}</li>
                    <li>{t('auto_f54efbcc')}</li>
                    <li>{t('auto_a97550d7')}</li>
                    <li>{t('auto_a6f843b4')}</li>
                    <li>{t('auto_f4072cb6')}</li>
                    <li>{t('auto_dc76d2d4')}</li>
                </ul>
                <aside className="november-notice-worker"><strong>{t('auto_6968b505')}</strong><p>{t('auto_76d357e0')}</p></aside>
            </section>
        </> }]}
        onRead={() => { trackEvent('查看更新说明', VERSION); onDone(); }}
        onDone={() => { trackEvent('跳过本次更新说明', VERSION); onDone(); }}
        onVisit={() => { trackEvent('点立刻体验', VERSION); onVisit(); }}>
        <section>
            <h3>{t('auto_6040c5bd')}</h3>
            <p>{t('auto_db5640ee')}</p>
        </section>
        <section>
            <h3>{t('auto_420f55ef')}</h3>
            <p>{t('auto_d7f86d7d')}</p>
            <p className="november-notice-hint">{t('auto_4079b4af')}</p>
        </section>
    </NovemberNotice>;
}
