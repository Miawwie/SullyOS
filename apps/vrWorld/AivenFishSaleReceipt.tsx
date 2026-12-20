import React from 'react';
import { sarNpcContentEnabled } from '../../utils/vrWorld/sarNpcPreference';
import { AIVEN_FISH_SALE_REPLIES, type AivenFishSale } from '../../utils/vrWorld/fishingSale';
import { SARPortrait } from './SARNpcArt';
import './aiven-fish-sale.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export function AivenFishSaleReceipt({ sale, sellerName, sellerWords }: { sale: AivenFishSale; sellerName: string; sellerWords?: string }) {
  const { t } = useLanguage();
    if (!sarNpcContentEnabled()) return <section className="fish-aiven-sale" aria-label={t('auto_d69f2cd3')}><div className="fish-aiven-sale-copy"><small>{t('auto_387a4ee2')}</small><span>{tx('{sellerName}获得', { sellerName })}{' '}<strong>{sale.amount}</strong>{' '}{t('auto_90b358fe')}</span></div></section>;
    const reply = AIVEN_FISH_SALE_REPLIES[sale.replyIndex];
    if (!reply) return null;
    return <section className="fish-aiven-sale" aria-label={t('auto_36c2c6ba')}>
        <div className="fish-aiven-sale-art"><SARPortrait who="aiven" expression={reply.expression}/></div>
        <div className="fish-aiven-sale-copy"><small>{t('auto_5558b813')}</small><p>{reply.text}</p><span>{tx('{sellerName}获得', { sellerName })}{' '}<strong>{sale.amount}</strong>{' '}{t('auto_90b358fe')}</span>
            {sellerWords && <blockquote>{sellerName}：{sellerWords}</blockquote>}
        </div>
    </section>;
}
