import React from 'react';
import BibiIcon from './components/os/BibiIcon';
import SpaceManagerIcon from './components/os/SpaceManagerIcon';
import { AppConfig, AppID } from './types';
import { packageHas } from './utils/iosPackage';
import {
  PawPrint,
  UserCircle,
  IdentificationCard,
  ChatTeardrop,
  UsersThree,
  GearSix,
  Images,
  PaintBrush,
  Palette,
  Heart,
  BookOpenText,
  SealCheck,
  House,
  DeviceMobileCamera,
  Fire,
  Books,
  Question,
  GameController,
  Globe,
  PenNib,
  PiggyBank,
  Compass,
  Camera,
  Sparkle,
  GlobeSimple,
  MusicNotes,
  PhoneCall,
  Crosshair,
  Smiley,
  Brain,
  Notebook,
  Plugs,
  Newspaper,
  Planet,
  Wrench,
  HouseLine,
  SquaresFour,
  Leaf,
} from '@phosphor-icons/react';

// SVG 图标库 - Phosphor Icons
export const Icons: Record<string, React.FC<{ className?: string }>> = {
  Character: ({ className }) => <UserCircle className={className} weight="regular" />,
  User: ({ className }) => <IdentificationCard className={className} weight="regular" />,
  Chat: ({ className }) => <ChatTeardrop className={className} weight="regular" />,
  GroupChat: ({ className }) => <UsersThree className={className} weight="regular" />,
  Settings: ({ className }) => <GearSix className={className} weight="regular" />,
  Gallery: ({ className }) => <Images className={className} weight="regular" />,
  SpaceManager: SpaceManagerIcon,
  ThemeMaker: ({ className }) => <PaintBrush className={className} weight="regular" />,
  Appearance: ({ className }) => <Palette className={className} weight="regular" />,
  Date: ({ className }) => <Heart className={className} weight="regular" />,
  Journal: ({ className }) => <BookOpenText className={className} weight="regular" />,
  Schedule: ({ className }) => <SealCheck className={className} weight="regular" />,
  Room: ({ className }) => <House className={className} weight="regular" />,
  CheckPhone: ({ className }) => <DeviceMobileCamera className={className} weight="regular" />,
  DesktopPet: ({ className }) => <PawPrint className={className} weight="regular" />,
  FriendFeed: ({ className }) => <BibiIcon variant="line" className={className} />,
  Social: ({ className }) => <Fire className={className} weight="regular" />,
  Study: ({ className }) => <Books className={className} weight="regular" />,
  FAQ: ({ className }) => <Question className={className} weight="regular" />,
  Game: ({ className }) => <GameController className={className} weight="regular" />,
  Worldbook: ({ className }) => <Globe className={className} weight="regular" />,
  Novel: ({ className }) => <PenNib className={className} weight="regular" />,
  Bank: ({ className }) => <PiggyBank className={className} weight="regular" />,
  XhsFreeRoam: ({ className }) => <Compass className={className} weight="regular" />,
  XhsStock: ({ className }) => <Camera className={className} weight="regular" />,
  SpecialMoments: ({ className }) => <Sparkle className={className} weight="regular" />,
  Browser: ({ className }) => <GlobeSimple className={className} weight="regular" />,
  Songwriting: ({ className }) => <MusicNotes className={className} weight="regular" />,
  Music: ({ className }) => <MusicNotes className={className} weight="regular" />,
  Call: ({ className }) => <PhoneCall className={className} weight="regular" />,
  Companion: ({ className }) => <Compass className={className} weight="regular" />,
  Guidebook: ({ className }) => <Crosshair className={className} weight="regular" />,
  LifeSim: ({ className }) => <Smiley className={className} weight="regular" />,
  MemoryPalace: ({ className }) => <Brain className={className} weight="regular" />,
  Handbook: ({ className }) => <Notebook className={className} weight="regular" />,
  QQBridge: ({ className }) => <Plugs className={className} weight="regular" />,
  HotNews: ({ className }) => <Newspaper className={className} weight="regular" />,
  VRWorld: ({ className }) => <Planet className={className} weight="regular" />,
  CharCreatorDev: ({ className }) => <Wrench className={className} weight="regular" />,
  WorldHome: ({ className }) => <HouseLine className={className} weight="regular" />,
  AppManager: ({ className }) => <SquaresFour className={className} weight="regular" />,
  LifeRecord: ({ className }) => <Leaf className={className} weight="regular" />,
};

export const INSTALLED_APPS: AppConfig[] = [
  { id: AppID.Character, name: 'Character', icon: 'Character', color: 'indigo' },
  { id: AppID.MemoryPalace, name: 'MemoryPalace', icon: 'MemoryPalace', color: 'violet' },
  { id: AppID.Chat, name: 'Message', icon: 'Chat', color: 'green' },
  { id: AppID.Call, name: 'Call', icon: 'Call', color: 'emerald' },
  { id: AppID.Companion, name: 'Companion', icon: 'Companion', color: 'emerald' },
  { id: AppID.GroupChat, name: 'GroupChat', icon: 'GroupChat', color: 'violet' },
  { id: AppID.Room, name: 'Room', icon: 'Room', color: 'rose' },
  // 家园不再做独立桌面图标，改从「小小窝 · 像素家园」里进入（openApp(AppID.WorldHome) 仍可渲染）
  // { id: AppID.WorldHome, name: '家园', icon: 'WorldHome', color: 'emerald' },
  { id: AppID.CheckPhone, name: 'CheckPhone', icon: 'CheckPhone', color: 'slate' },
  { id: AppID.DesktopPet, name: 'DesktopPet', icon: 'DesktopPet', color: 'amber' },
  { id: AppID.FriendFeed, name: 'FriendFeed', icon: 'FriendFeed', color: 'emerald' },
  // { id: AppID.Browser, name: '浏览器', icon: 'Browser', color: 'blue' }, // Hidden
  { id: AppID.Date, name: 'Date', icon: 'Date', color: 'pink' },
  { id: AppID.User, name: 'User', icon: 'User', color: 'blue' },
  { id: AppID.LifeRecord, name: 'LifeRecord', icon: 'LifeRecord', color: 'emerald' },
  { id: AppID.Bank, name: 'Bank', icon: 'Bank', color: 'lime' }, // Hidden
  { id: AppID.Journal, name: 'Journal', icon: 'Journal', color: 'amber' },
  // { id: AppID.Handbook, name: '手账', icon: 'Handbook', color: 'fuchsia' }, // Hidden temporarily, pending update
  { id: AppID.Social, name: 'Spark', icon: 'Social', color: 'red' },
  { id: AppID.Study, name: 'Study', icon: 'Study', color: 'emerald' },
  { id: AppID.Game, name: 'TRPG', icon: 'Game', color: 'orange' },
  { id: AppID.Novel, name: 'Novel', icon: 'Novel', color: 'amber' },
  { id: AppID.Songwriting, name: 'Songwriting', icon: 'Songwriting', color: 'fuchsia' },
  { id: AppID.VRWorld, name: 'VRWorld', icon: 'VRWorld', color: 'indigo' },
  { id: AppID.Schedule, name: 'Schedule', icon: 'Schedule', color: 'cyan' },
  { id: AppID.Worldbook, name: 'Worldbook', icon: 'Worldbook', color: 'indigo' },
  { id: AppID.HotNews, name: 'HotNews', icon: 'HotNews', color: 'red' },
  { id: AppID.FAQ, name: 'FAQ', icon: 'FAQ', color: 'indigo' },
  { id: AppID.Gallery, name: 'Gallery', icon: 'Gallery', color: 'orange' },
  // iOS 包不带小红书，两个 App 不进桌面（docs/ios-package.md）；openApp 里另有一道闸。
  ...(packageHas('xiaohongshu') ? [
    { id: AppID.XhsFreeRoam, name: 'XhsFreeRoam', icon: 'XhsFreeRoam', color: 'rose' },
    { id: AppID.XhsStock, name: 'XhsStock', icon: 'XhsStock', color: 'red' },
  ] : []),
  { id: AppID.Appearance, name: 'Appearance', icon: 'Appearance', color: 'slate' },
  { id: AppID.Settings, name: 'Settings', icon: 'Settings', color: 'slate' },
  { id: AppID.Guidebook, name: 'Guidebook', icon: 'Guidebook', color: 'slate' },
  { id: AppID.LifeSim, name: 'LifeSim', icon: 'LifeSim', color: 'purple' },
  { id: AppID.SpecialMoments, name: 'SpecialMoments', icon: 'SpecialMoments', color: 'pink' },
  { id: AppID.Music, name: 'Music', icon: 'Music', color: 'rose' },
  // 新 App 接在末尾：没整理过、也没存过图标顺序的桌面按这份顺序排，插在中间会让后面的图标全挪一格
  { id: AppID.AppManager, name: 'AppManager', icon: 'AppManager', color: 'slate' },
  { id: AppID.CharCreatorDev, name: 'CharCreatorDev', icon: 'CharCreatorDev', color: 'amber' }, // 仅开发模式显示（Launcher 过滤）
  { id: AppID.SpaceManager, name: 'SpaceManager', icon: 'SpaceManager', color: 'violet' },
  // { id: AppID.QQBridge, name: 'QQ 桥', icon: 'QQBridge', color: 'sky' }, // Hidden temporarily
];

/**
 * 这份构建能不能进这个 App。iOS 包不带的 App 不只是桌面上没图标：快捷导航、旧数据或别处直接打开也不进去
 * （docs/ios-package.md）。OSContext 的 openApp 用它拦。
 */
export const isAppInPackage = (appId: AppID): boolean => {
  if (appId === AppID.XhsFreeRoam || appId === AppID.XhsStock) return packageHas('xiaohongshu');
  return true;
};

/** 只在开发模式显示的 App：桌面（apps/Launcher.tsx）在开发模式外隐藏它们。 */
export const DEV_ONLY_APP_IDS: ReadonlySet<string> = new Set([AppID.CharCreatorDev]);

/**
 * 桌面模板组件的 open 能填的 App：已安装、且不是开发用的。组件库导入、协同安装、制作提示词和渲染时的点击都用这一份。
 * 开发用的 App 不放进来，因为模板会随外观预设分享给别人，那边多半没开开发模式，桌面上也看不到这个 App。
 */
export const LAUNCHER_WIDGET_ALLOWED_APPS: readonly string[] = INSTALLED_APPS
  .filter(app => !DEV_ONLY_APP_IDS.has(app.id))
  .map(app => app.id);

// 桌面上没有图标、但仍能从别处进去的 App。使用统计要靠这份补上中文名——
// 只查 INSTALLED_APPS 的话这些 App 会被静默漏掉（比如「家园」是从小小窝进的）。
export const HIDDEN_APP_NAMES: Partial<Record<AppID, string>> = {
  [AppID.WorldHome]: '家园',
  [AppID.CustomApp]: '自定义 App',
};

export const DOCK_APPS = [AppID.Chat, AppID.GroupChat, AppID.Social, AppID.Settings];
