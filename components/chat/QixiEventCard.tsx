import React from 'react';
import type { QixiEventChatCard } from '../../utils/qixiChatCard';
import './QixiEventCard.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const QixiEventCardView: React.FC<{
    card: QixiEventChatCard;
    timestamp?: number;
    interactionProps?: React.HTMLAttributes<HTMLDivElement>;
}> = ({ card, timestamp, interactionProps }) => {
  const { t } = useLanguage();
    const bridgeNames = (card.bridgeNodes || []).map(node => node.name || node.artifactLabel).filter(Boolean).slice(0, 4);
    const sceneCount = Array.isArray(card.scenes) ? card.scenes.length : 7;
    return (
        <div className="qixi-chat-card" {...interactionProps}>
            <div className="qixi-chat-card__orbit" /><div className="qixi-chat-card__moon"><i /></div>
            <div className="qixi-chat-card__body">
                <div className="qixi-chat-card__eyebrow">SPECIAL MOMENT · QIXI 2026</div>
                <div className="qixi-chat-card__title">{card.title || t('auto_461b71ed')}</div>
                <div className="qixi-chat-card__en">THE CONTEXT BETWEEN TWO WORLDS</div>
                <div className="qixi-chat-card__summary">
                    <div className="qixi-chat-card__pair"><i className="is-user" /><b>{card.userName || 'User'}</b><span /><b>{card.charName || 'Char'}</b><i className="is-char" /></div>
                    <p>{card.summary}</p>
                </div>
                <div className="qixi-chat-card__stats"><span>{tx('{p} 个地点', { p: String(sceneCount).padStart(2, '0') })}</span><span>{t('auto_fd3d0e8b')}</span><span>{t('auto_693f62be')}</span></div>
                {bridgeNames.length > 0 && <div className="qixi-chat-card__nodes">{bridgeNames.map((name, index) => <span key={`${name}-${index}`}>{name}</span>)}</div>}
                <div className="qixi-chat-card__footer"><span>{t('auto_395f1895')}</span><time>✦ {new Date(card.timestamp || timestamp || Date.now()).toLocaleDateString()}</time></div>
            </div>
        </div>
    );
};

export default QixiEventCardView;
