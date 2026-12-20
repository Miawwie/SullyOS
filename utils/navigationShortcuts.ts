import { INSTALLED_APPS } from '../constants';
import { AppID } from '../types';
import { SETTINGS_SHORTCUTS, settingsParent, type SettingsShortcutId } from './floatingSettings';
export { SETTINGS_SHORTCUTS, settingsShortcutSection, isSettingsShortcut, type SettingsShortcutId } from './floatingSettings';
import { packageHas } from './iosPackage';
import { tx } from '../context/LanguageContext';

export const NAVIGATION_SLOT_APPS = INSTALLED_APPS.filter(app => app.id !== AppID.CharCreatorDev);
export const ROOM_SHORTCUT_MODES = [
  { id: 'room', name: '小小窝', detail: tx('角色的 2D 房间') },
  { id: 'worldHome', name: '家园', detail: tx('进入共同生活的世界') },
  { id: 'home3D', name: '拜访 3D', detail: tx('进入角色的 3D 家园（测试版）') },
] as const;
type Entry = { id: string; name: string; detail: string; parent?: string; target?: 'characters' | 'resources' };
const pages = (...items: [string, string, Entry['target']?][]): Entry[] => items.map(([id, name, target]) => ({ id, name, detail: target === 'characters' ? tx('继续选择角色') : target === 'resources' ? tx('继续选择具体内容') : tx('直接打开这个页面'), target }));
/** Only destinations with a matching App receiver belong here. No App modules are imported.
 * iOS 包不带的页面（docs/ios-package.md）不列出；已保存的这类快捷入口退回到所在 App 的首页。 */
export const APP_SHORTCUT_ENTRIES: Partial<Record<AppID, Entry[]>> = {
  [AppID.Settings]: Object.entries(SETTINGS_SHORTCUTS).map(([id, name]) => ({
    id, name, parent: settingsParent[id as SettingsShortcutId],
    detail: Object.values(settingsParent).includes(id as SettingsShortcutId) ? tx('选择此面板或具体功能') : tx('在当前页面弹出'),
  })),
  [AppID.DesktopPet]: pages(['stage', tx('出勤阵容')], ['care', tx('照顾')], ['journal', tx('碎碎念手记')], ['settings', tx('感知设置')]),
  [AppID.Character]: pages(['identity', tx('角色设定'), 'characters'], ['memory', '记忆', 'characters'], ['impression', tx('印象'), 'characters'], ['plates', tx('门牌'), 'characters'], ['chibi', '手办柜', 'characters'], ['stats', tx('角色统计'), 'characters']),
  [AppID.Date]: pages(['entry', tx('见面准备'), 'characters'], ['settings', tx('见面设置'), 'characters'], ['history', tx('见面记录'), 'characters'], ['story', tx('剧情剧场')]),
  [AppID.Call]: pages(['role-select', tx('通话准备'), 'characters'], ['history', tx('通话记录')]),
  [AppID.CheckPhone]: pages(['home', tx('手机桌面'), 'characters'], ['chat', '聊天记录', 'characters'], ['contacts', tx('通讯录'), 'characters'], ['call', tx('通话记录'), 'characters'], ['taobao', tx('购物'), 'characters'], ['waimai', tx('外卖'), 'characters'], ['social', tx('朋友圈'), 'characters'], ['aiagent', tx('智能体'), 'characters'], ['persona', tx('人生模拟'), 'characters'], ['lifelog', tx('生活记录'), 'characters']),
  [AppID.MemoryPalace]: pages(['palace', tx('记忆房间'), 'characters'], ['pixelHome', tx('像素家园'), 'characters'], ['all', tx('全部记忆'), 'characters'], ['boxes', tx('记忆盒'), 'characters'], ['settings', tx('角色记忆设置'), 'characters'], ['globalSettings', tx('全局记忆设置')]),
  [AppID.Music]: pages(['profile', tx('我的音乐')], ['search', tx('搜索音乐')], ['player', '正在播放'], ['visit_char', tx('角色音乐角落'), 'characters'], ['settings', tx('音乐设置')]).filter(entry => packageHas('neteaseMusic') || entry.id === 'profile' || entry.id === 'player'),
  [AppID.Novel]: pages(['shelf', tx('书稿'), 'resources'], ['library', tx('角色创作档案'), 'characters'], ['create', tx('新建书稿')]),
  [AppID.Songwriting]: pages(['shelf', tx('乐谱'), 'resources'], ['create', tx('新建乐谱'), 'characters']),
  [AppID.Appearance]: pages(['theme', tx('系统主题')], ['icons', tx('应用图标')], ['presets', tx('外观预设')], ['sharing', tx('外观装扮')]),
  [AppID.Bank]: pages(['game', tx('存钱小屋')], ['manage', tx('收支管理')], ['report', tx('统计报告')]),
  [AppID.LifeRecord]: pages(['overview', tx('速记总览')], ['diet', tx('饮食')], ['exercise', tx('锻炼与跟练')], ['todo', tx('个人待办')], ['water', tx('饮水')], ['sleep', tx('睡眠')], ['period', tx('生理期')], ['med', tx('药盒')], ['expense', tx('记账')]),
  [AppID.Social]: pages(['home', tx('动态首页')], ['me', tx('我的主页')]),
  [AppID.Schedule]: pages(['quest', tx('任务契约')], ['server_events', '纪念日']),
  [AppID.VRWorld]: pages(['world', tx('世界大厅')], ['library', '图书馆'], ['music', '听歌房'], ['guestbook', '留言簿'], ['gym', '娱乐室'], ['postoffice', '邮局'], ['theater', '剧院'], ['signal', '信号坠落处'], ['sar', tx('SAR 活动空间')], ['settings', tx('接入设置')], ['api', tx('API 设置')]).filter(entry => (entry.id !== 'postoffice' || packageHas('postOffice')) && (entry.id !== 'signal' || packageHas('signalPoetry'))),
};
export const CHARACTER_SHORTCUT_APPS = [AppID.Chat, AppID.Journal, AppID.Study, AppID.XhsFreeRoam, AppID.Guidebook, AppID.Gallery];
export const RESOURCE_SHORTCUT_APPS = [AppID.GroupChat, AppID.Worldbook];
export const hasShortcutChildren = (appId: AppID) => appId === AppID.Room || !!APP_SHORTCUT_ENTRIES[appId] || CHARACTER_SHORTCUT_APPS.includes(appId) || RESOURCE_SHORTCUT_APPS.includes(appId);
export const getShortcutEntry = (appId: AppID, entryId?: string) => APP_SHORTCUT_ENTRIES[appId]?.find(entry => entry.id === entryId);
export type NavigationShortcut = {
  appId: AppID;
  roomTab?: 'room' | 'worldHome' | 'home3D';
  characterId?: string;
  worldId?: string;
  entryId?: string;
  resourceId?: string;
  /** Display hint only; routing always uses the stable ID. */
  targetName?: string;
  /** 打开后定位到这条消息；只由应用内跳转传入，不进入保存的快捷槽位。 */
  messageId?: number;
};
export type ShortcutCharacter = { id: string; name: string };
export type ShortcutWorld = { id: string; name: string };
export type ShortcutResources = Partial<Record<AppID, readonly ShortcutWorld[]>>;
export const normalizeShortcutSearchText = (value: string) => value.normalize('NFKC').toLocaleLowerCase().trim();
export const shortcutSearchTerms = (query: string) => normalizeShortcutSearchText(query).split(/\s+/).filter(Boolean);
const validId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 256;
export function normalizeNavigationShortcut(value: unknown): NavigationShortcut | null {
  const raw: Record<string, unknown> | null = typeof value === 'string' ? { appId: value } : value && typeof value === 'object' ? value as Record<string, unknown> : null;
  const app = NAVIGATION_SLOT_APPS.find(item => item.id === raw?.appId);
  if (!raw || !app) return null;
  const shortcut: NavigationShortcut = { appId: app.id };
  const entry = getShortcutEntry(app.id, typeof raw.entryId === 'string' ? raw.entryId : undefined);
  if (entry) shortcut.entryId = entry.id;
  const mode = ROOM_SHORTCUT_MODES.find(item => item.id === raw.roomTab);
  if (raw.appId === AppID.Room && mode) shortcut.roomTab = mode.id;
  if (raw.appId === AppID.Room && shortcut.roomTab === 'worldHome') {
    if (validId(raw.worldId)) shortcut.worldId = raw.worldId;
  } else if ((raw.appId === AppID.Room && shortcut.roomTab) || CHARACTER_SHORTCUT_APPS.includes(app.id) || entry?.target === 'characters' || (app.id === AppID.Character && !entry)) {
    if (validId(raw.characterId)) shortcut.characterId = raw.characterId;
  }
  if ((RESOURCE_SHORTCUT_APPS.includes(app.id) || entry?.target === 'resources') && validId(raw.resourceId)) shortcut.resourceId = raw.resourceId;
  if ((shortcut.characterId || shortcut.worldId || shortcut.resourceId) && typeof raw.targetName === 'string') shortcut.targetName = raw.targetName.trim().slice(0, 80);
  return shortcut;
}
export function describeNavigationShortcut(shortcut: NavigationShortcut | null, characters: readonly ShortcutCharacter[] = []) {
  const app = NAVIGATION_SLOT_APPS.find(item => item.id === shortcut?.appId);
  if (!shortcut || !app) return { name: '未设置', detail: tx('选择 App 或具体入口') };
  const mode = ROOM_SHORTCUT_MODES.find(item => item.id === shortcut.roomTab);
  const entry = getShortcutEntry(shortcut.appId, shortcut.entryId);
  const target = shortcut.characterId ? characters.find(item => item.id === shortcut.characterId)?.name || shortcut.targetName || tx('指定角色')
    : shortcut.worldId || shortcut.resourceId ? shortcut.targetName || tx('指定内容') : '';
  const parent = getShortcutEntry(shortcut.appId, entry?.parent);
  return { name: target || mode?.name || entry?.name || app.name, detail: [app.name, parent?.name, mode?.name || entry?.name, target].filter(Boolean).filter((part, index, list) => index === 0 || part !== list[index - 1]).join(' › ') };
}
export function matchesShortcutSearch(text: string, query: string) {
  const haystack = normalizeShortcutSearchText(text);
  return shortcutSearchTerms(query).every(part => haystack.includes(part));
}
