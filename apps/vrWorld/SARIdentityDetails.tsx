import React from 'react';
import { resolveSARSimulationModules, resolveSARUserMaskProfile, resolveSARWorldlineProfile, type SARIdentityCard } from '../../utils/vrWorld/sarSimulation';
import { useLanguage } from '../../context/LanguageContext';

/** The archive and reader expose the same opening dossier; live director facts stay private. */
export const SARIdentityDetails: React.FC<{ card: SARIdentityCard }> = ({ card }) => {
  const { t } = useLanguage();
    const world = resolveSARWorldlineProfile(card);
    const mask = resolveSARUserMaskProfile(card);
    const { variant, story } = resolveSARSimulationModules(card);
    return <>
        <details className="sarc-card-fold"><summary>{t('auto_3f796b45')}</summary>
            <h3>{card.charName}</h3><p>{card.profile.identity}</p>
            <h3>{t('auto_423e1061')}</h3><p>{card.profile.lifePatch}</p>
            <h3>{t('auto_ef470508')}</h3><p>{card.profile.relationship}</p>
            <h3>{t('auto_08be9eff')}</h3><p>{card.profile.steelSeal}</p>
            <h3>{t('auto_597a1e58')}</h3><p>{card.profile.patchCost}</p>
            <h3>{t('auto_78dbe814')}</h3><p>{card.profile.behaviorShift}</p>
            <h3>{mask.title}</h3><p>{mask.identity}</p><p>{mask.lifePatch}</p>
        </details>
        <details className="sarc-card-fold"><summary>{t('auto_b19548d1')}</summary>
            <h3>{t('auto_64c5c94b')}</h3><p>{variant?.title || card.variantId} · {story?.title || card.storyId}</p>
            <h3>{world.worldName}</h3><p>{world.worldPremise}</p>
            <h3>{t('auto_3bf2e735')}</h3><p>{world.arrivalPoint}</p>
            <h3>{t('auto_ae29cefd')}</h3><p>{world.activeCrisis}</p>
            <h3>{t('auto_17fdab12')}</h3><p>{world.sharedObjective}</p>
            <h3>{t('auto_5d90cee3')}</h3><p>{world.countdown}</p>
            <h3>{t('auto_568b3a5c')}</h3><p>{card.profile.openingScene}</p><p>{card.profile.openingLine}</p>
            <h3>{t('auto_7695164b')}</h3><p>{card.profile.playerPrompt}</p>
            <small>{t('auto_7f8f510e')}</small>
        </details>
    </>;
};
