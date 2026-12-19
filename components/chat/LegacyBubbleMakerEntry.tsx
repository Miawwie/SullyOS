import React, {useState} from 'react';
import {useOS} from '../../context/OSContext';
import {AppID} from '../../types';
import BeautyShareChannel from '../appearance/BeautyShareChannel';
import { useLanguage } from '../../context/LanguageContext';

/** Compatibility for old shortcuts/backups. No separate workshop app or storage. */
export default function LegacyBubbleMakerEntry() {
  const { t } = useLanguage();
  const os = useOS();
  const [,setBusy] = useState(false);
  const character = os.characters.find(item=>item.id===os.activeCharacterId)||os.characters[0];
  if (!character) return <div className="p-6"><p>{t('auto_3cae9da9')}</p><button onClick={()=>os.openApp(AppID.Character)}>{t('auto_24cf2478')}</button><button onClick={os.closeApp}>{t('auto_ad79e5c2')}</button></div>;
  // The app shell clips overflow; the wardrobe pages need their own scroller here.
  return <div className="h-full overflow-y-auto overscroll-contain">
    <BeautyShareChannel targetCharacterId={character.id} initialMaker="bubbles"
      presets={os.appearancePresets} onImport={os.importAppearancePreset} onExport={os.exportAppearancePreset}
      onBusyChange={setBusy} onBack={os.closeApp}/>
  </div>;
}
