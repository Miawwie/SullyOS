import React, {useEffect, useState} from 'react';
import {CaretDown, House, Palette, X, LockSimple, LockSimpleOpen, Phone, DeviceMobile, Heart, Check} from '@phosphor-icons/react';
import {HOMELY_PALETTES, homelyPalette, homelyPaletteStyle} from './homelyPalette';
import {resolveHomelyResident} from '../../utils/homelyResident';
import {useOS} from '../../context/OSContext';
import {AppID} from '../../types';
import {INSTALLED_APPS} from '../../constants';
import Home3DSetupEntry from '../../apps/room3d/Home3DSetupEntry';
import TokenImg from './TokenImg';
import {roomLaunch} from '../../utils/roomLaunch';
import AppIcon from './AppIcon';
import {useHomeShortcutOpen,useHomeShortcuts} from './HomeShortcuts';
import './homelyHome.css';
import type {HomeEditor} from '../../apps/room3d/editor';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export default function HomelyHome({onEditor, covered=false}:{onEditor?:(editor:HomeEditor)=>void; covered?:boolean} = {}) {
  const { t } = useLanguage();
  const {characters, activeCharacterId, setActiveCharacterId, updateCharacter, openApp, isLocked, theme, updateTheme, unreadMessages} = useOS();
  const shortcut = useHomeShortcuts();
  const replacing = useHomeShortcutOpen();
  const character = resolveHomelyResident(characters, activeCharacterId, theme.homelyLockedCharacterId);
  const pinned = !!character && character.id === theme.homelyLockedCharacterId;
  const [drawer, setDrawer] = useState<'apps' | 'residents' | 'palette' | null>(null);
  const [appSearch, setAppSearch] = useState('');
  useEffect(() => {if(drawer!=='apps')setAppSearch('');}, [drawer]);
  const apps=React.useMemo(()=>{
    if(drawer!=='apps')return [];
    const query=appSearch.trim().toLocaleLowerCase();
    return INSTALLED_APPS.filter(app=>app.id!==AppID.Launcher && app.name.toLocaleLowerCase().includes(query));
  },[drawer,appSearch]);
  const launchForResident = (app:AppID) => {
    if (app===AppID.Call || app===AppID.CheckPhone || app===AppID.Date || app===AppID.Chat) {
      if (!character) return;
      setActiveCharacterId(character.id);
    }
    openApp(app);
  };
  const visit = () => {
    if (!character) return;
    roomLaunch.request({tab:'home3D', charId:character.id});
    openApp(AppID.Room);
  };
  return <main className="homely-desktop home-island" aria-label={t('auto_a3867341')} style={homelyPaletteStyle(theme.homelyPalette)}
    data-home-overlay-open={drawer ? '' : undefined} data-home-gesture={drawer ? '' : undefined}>
    {character ? <Home3DSetupEntry key={character.id} presentation="homely" character={character}
      suspended={isLocked} covered={covered || replacing || drawer!==null} value={character.home3D} onEditor={onEditor}
      onChange={home3D => updateCharacter(character.id, {home3D})}
      onDefinitionChange={homeDefinition => updateCharacter(character.id, {homeDefinition})}
      onBack={() => openApp(AppID.Appearance)} /> : <div className="homely-empty"><House size={48} weight="thin"/><h1>{t('auto_5c5bcd8e')}</h1><p>{t('auto_698a860c')}</p><button onClick={() => openApp(AppID.Character)}>{t('auto_2150939f')}</button></div>}
    <nav data-pet-ledge="" className="homely-launcher" aria-label={t('auto_ca30f629')}>
      <div className="homely-quick-apps" aria-label={t('auto_85bcef78')}>
        {[
          {id:AppID.Call, icon:Phone, label:tx('电话')},
          {id:AppID.CheckPhone, icon:DeviceMobile, label:'查手机'},
          {id:AppID.Date, icon:Heart, label:tx('见面')},
        ].map(({id,icon:Icon,label})=>{
          const item=shortcut('homely-'+id,id,launchForResident);
          return <button key={id} {...item.props} className="relative min-w-0">
            {item.replaced ? <span className="shrink-0 text-[21px]">{item.icon}</span> : <Icon size={21}/>}
            <span className="truncate">{item.replaced ? item.app.name : label}</span>
            {item.id===AppID.Chat && character && unreadMessages[character.id]>0 &&
              <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-red-500" aria-label={t('auto_f719bf87')}/>}
          </button>;
        })}
      </div>
      <button className="homely-resident-launch" onClick={() => setDrawer('residents')} aria-label={t('auto_97b9b5b2')}><span className="homely-avatar">{character?.avatar ? <TokenImg value={character.avatar}/> : <House size={22}/>}</span><span>{character?.name ?? t('auto_2150939f')}</span>{pinned?<LockSimple size={13} aria-label={t('auto_3cc7a5af')}/>:<CaretDown size={12}/>}</button>
      <button className="homely-apps-launch" onClick={() => setDrawer('apps')} aria-label={t('auto_3679d848')} title={t('auto_cf2c5013')} aria-haspopup="dialog" aria-expanded={drawer==='apps'}><span className="homely-apps-dots" aria-hidden="true"><i/><i/><i/><i/></span></button>
      <div className="homely-shortcuts">
      <button onClick={visit} disabled={!character} aria-label={t('auto_a789df70')}><House size={22}/><span>{t('auto_d7c6129a')}</span></button>
      <button onClick={() => setDrawer(drawer==='palette'?null:'palette')} aria-label={t('auto_bd029650')} aria-expanded={drawer==='palette'}><Palette size={22}/><span>{t('auto_5ef29a57')}</span></button>
      </div>
    </nav>
    {drawer && <div className={`homely-drawer-backdrop ${drawer==='palette'?'homely-palette-backdrop':''}`} onClick={e => {if(e.target===e.currentTarget)setDrawer(null);}}>
      <section className={`homely-drawer ${drawer==='palette'?'homely-palette-sheet':''}`} role="dialog" aria-modal="true" aria-label={drawer==='apps'?t('auto_cf2c5013'):drawer==='palette'?t('auto_dfa2f9e5'):t('auto_f639c2d3')} onKeyDown={e => {if(e.key==='Escape')setDrawer(null); if(e.key==='Tab'){const nodes=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')];const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
        <header><h2>{drawer==='apps'?t('auto_cf2c5013'):drawer==='palette'?t('auto_dfa2f9e5'):t('auto_4b678497')}</h2><button autoFocus onClick={() => setDrawer(null)} aria-label={t('auto_6c14bd7f')}><X size={22}/></button></header>
        {drawer==='palette' ? <div className="homely-palette-options" role="group" aria-label={t('auto_dfa2f9e5')}>{HOMELY_PALETTES.map(p=><button key={p.id} aria-pressed={homelyPalette(theme.homelyPalette).id===p.id} onClick={()=>void updateTheme({homelyPalette:p.id})}><span style={{background:`linear-gradient(135deg,${p.paper} 50%,${p.accent} 50%)`,color:p.ink}}>{homelyPalette(theme.homelyPalette).id===p.id&&<Check size={18} weight="bold"/>}</span><small>{p.name}</small></button>)}</div> : <>
        {drawer==='residents'&&character&&<button className="homely-resident-lock" aria-pressed={pinned} onClick={()=>void updateTheme({homelyLockedCharacterId:pinned?undefined:character.id})}>{pinned?<LockSimple size={22}/>:<LockSimpleOpen size={22}/>}<span><strong>{pinned?t('auto_ee8956d6').split('{name}').join(String(character.name)):t('auto_25605682').split('{name}').join(String(character.name))}</strong><small>{pinned?t('auto_bdd33a99'):t('auto_acd16ae7')}</small></span></button>}
        {drawer==='apps'&&<input className="homely-app-search" type="search" aria-label={t('auto_897fdfef')} placeholder={t('auto_897fdfef')} value={appSearch} onChange={e=>setAppSearch(e.target.value)}/>}
        <div className="homely-app-grid">{drawer==='apps' ? apps.map(app => <AppIcon key={app.id} app={app} contentColorOverride={homelyPalette(theme.homelyPalette).ink} onClick={() => {setDrawer(null);openApp(app.id);}} size="sm"/>) : characters.map(c => <button key={c.id} aria-pressed={c.id===character?.id} onClick={() => {if(pinned)void updateTheme({homelyLockedCharacterId:c.id});else setActiveCharacterId(c.id);setDrawer(null);}}><span className="homely-person-icon"><TokenImg value={c.avatar}/></span><span>{c.name}</span></button>)}</div>
        {drawer==='apps'&&!apps.length&&<p className="homely-search-empty">{t('auto_756e9d38')}</p>}
        </>}
        {drawer==='residents'&&!characters.length&&<button onClick={() => openApp(AppID.Character)}>{t('auto_a02d1c92')}</button>}
      </section>
    </div>}
  </main>;
}
