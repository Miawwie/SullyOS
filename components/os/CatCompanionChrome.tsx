import React from 'react';
import { Cat, HandTap, PawPrint, TShirt } from '@phosphor-icons/react';
import { Icons } from '../../constants';
import { AppID, type CharacterProfile, type ScheduleSlot } from '../../types';
import './CatCompanionChrome.css';
import type { FrameShortcut } from './CompanionHome';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type CatCompanionChromeProps = {
  shortcut: FrameShortcut;
  character: CharacterProfile;
  currentScheduleSlot: ScheduleSlot | null;
  dayProgress: number;
  openApp: (id: AppID) => void;
  openCharacterSchedule: () => void;
  openWardrobe: () => void;
  openTouchSettings: () => void;
  openAllApps: () => void;
  onHome: () => void;
};

const CatCompanionChrome: React.FC<CatCompanionChromeProps> = ({
  shortcut,
  character,
  currentScheduleSlot,
  dayProgress,
  openApp,
  openCharacterSchedule,
  openWardrobe,
  openTouchSettings,
  openAllApps,
  onHome,
}) => {
  const { t } = useLanguage();
  const appearance = shortcut('rail', AppID.Appearance, '外观', <Icons.Appearance />);
  const quickActions = [
    { id: AppID.Date, label: tx('见面'), Icon: Icons.Date },
    { id: 'wardrobe' as const, label: tx('衣橱'), Icon: TShirt, action: openWardrobe },
    { id: AppID.Call, label: tx('通话'), Icon: Icons.Call },
  ];
  const dockActions = [
    { key: 'home' as const, label: tx('归巢'), Icon: Icons.Room },
    { key: AppID.Chat, label: '对话', Icon: Icons.Chat },
    { key: AppID.SpecialMoments, label: tx('时光'), Icon: Icons.SpecialMoments },
    { key: AppID.Settings, label: '设置', Icon: Icons.Settings },
  ].map(({ key, label, Icon }) => {
    const item = shortcut('dock', key === 'home' ? onHome : key, label, <Icon />);
    return <button key={key} {...item.props}>{item.icon}<span className="max-w-full truncate">{item.label}</span></button>;
  });

  return (
    <div className="companion-cat-chrome pointer-events-none absolute inset-0 z-30" data-testid="companion-cat-chrome">
      <header className="cat-night-header pointer-events-auto">
        <button type="button" className="cat-identity" onClick={() => openApp(AppID.Character)}>
          <span className="cat-identity-mark" aria-hidden><Cat weight="fill" /></span>
          <span className="cat-identity-copy"><small>NIGHT COMPANION</small><strong>{character.name}</strong></span>
        </button>
        <div className="cat-event-flow" aria-label={t('auto_62ce4e71').split('{dayProgress}').join(String(dayProgress))}>
          <span><b>{t('auto_c57e5149')}</b><em>{dayProgress}%</em></span>
          <i aria-hidden><b style={{ width: `${dayProgress}%` }} /></i>
        </div>
      </header>

      <div className="cat-ear-tools pointer-events-auto" aria-label={t('auto_06ab9a1d')}>
        <button {...appearance.props}>{appearance.icon}<span className="truncate">{appearance.label}</span></button>
        <button type="button" onClick={openTouchSettings}><HandTap weight="bold" /><span>{t('auto_f542877c')}</span></button>
      </div>

      <aside className="cat-paw-rail pointer-events-auto" aria-label={t('auto_56b32737')}>
        {quickActions.map(({ id, label, Icon, action }, index) => {
          const item = shortcut('rail', id === 'wardrobe' ? action : id, label, <Icon />);
          return <button key={id} {...item.props} data-companion-wardrobe-trigger={id === 'wardrobe' ? 'true' : undefined}>
            <span className="cat-paw-number">0{index + 1}</span>
            {item.icon}
            <strong>{item.label}</strong>
          </button>;
        })}
      </aside>

      <button type="button" className="cat-current-route pointer-events-auto" onClick={openCharacterSchedule} data-testid="companion-cat-current-trip">
        <span className="cat-route-paw" aria-hidden><PawPrint weight="fill" /></span>
        <span className="cat-route-copy">
          <small>{t('auto_10af9365')}</small>
          <strong>{currentScheduleSlot?.activity || t('auto_e0cb3747')}</strong>
          <em>{currentScheduleSlot ? `${currentScheduleSlot.startTime}${currentScheduleSlot.location ? ` · ${currentScheduleSlot.location}` : ''}` : t('auto_3c052058')}</em>
        </span>
        <span className="cat-route-arrow" aria-hidden>›</span>
      </button>

      <nav data-pet-ledge="" className="cat-paw-dock pointer-events-auto" aria-label={t('auto_4b7136bc')}>
        <div className="cat-dock-side cat-dock-side--left">
          {dockActions.slice(0, 2)}
        </div>
        <button type="button" className="cat-menu-paw" onClick={openAllApps} aria-label={t('auto_d6df79a7')}>
          <span aria-hidden><PawPrint weight="fill" /></span>
          <strong>{t('auto_778fc8f9')}</strong>
        </button>
        <div className="cat-dock-side cat-dock-side--right">
          {dockActions.slice(2)}
        </div>
      </nav>
    </div>
  );
};

export default CatCompanionChrome;
