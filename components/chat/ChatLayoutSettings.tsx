import React from 'react';
import type {OSTheme,ChatFineTuneFields} from '../../types';
import ChatFineTunePanel from './ChatFineTunePanel';
import { IS_IOS_PACKAGE } from '../../utils/iosPackage';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';
const FINE_TUNE_DEFAULTS: Required<ChatFineTuneFields> = {
    chatAvatarLayoutManual: false,
    chatTimestampLayoutManual: false,
    chatAvatarVisibility: 'both',
    chatAvatarPlacement: 'beside',
    chatAvatarAlign: 'bottom',
    chatAvatarOffsetY: 0,
    chatBubbleFontSize: 0,
    chatBubbleLineHeight: 0,
    chatBubbleIndent: 0,
    chatSnapToEdge: false,
    chatModuleAlign: 'center',
};

// iOS 包里预设和样式的显示名不用第三方应用的商标，存储用的值不变。
const presets: Array<{ name: string; desc: string; config: Partial<OSTheme> }> = [
    {
        name: '默认聊天',
        desc: tx('柔和通用的聊天壳'),
        config: {
            chatChromeStyle: 'soft',
            chatBackgroundStyle: 'plain',
            chatHeaderStyle: 'default',
            chatHeaderAlign: 'left',
            chatHeaderDensity: 'default',
            chatStatusStyle: 'subtle',
            chatAvatarShape: 'circle',
            chatAvatarSize: 'medium',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'modern',
            chatMessageSpacing: 'default',
            chatInputStyle: 'rounded',
            chatSendButtonStyle: 'circle',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'below',
        },
    },
    {
        name: IS_IOS_PACKAGE ? '平整方块' : 'WeChat',
        desc: tx('平整克制的熟悉感'),
        config: {
            chatChromeStyle: 'flat',
            chatBackgroundStyle: 'paper',
            chatHeaderStyle: 'wechat',
            chatHeaderAlign: 'left',
            chatHeaderDensity: 'compact',
            chatStatusStyle: 'dot',
            chatAvatarShape: 'square',
            chatAvatarSize: 'medium',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'wechat',
            chatMessageSpacing: 'default',
            chatInputStyle: 'wechat',
            chatSendButtonStyle: 'pill',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'top_center',
        },
    },
    {
        name: IS_IOS_PACKAGE ? '通透玻璃' : 'Telegram',
        desc: tx('轻盈通透的玻璃感'),
        config: {
            chatChromeStyle: 'floating',
            chatBackgroundStyle: 'mesh',
            chatHeaderStyle: 'telegram',
            chatHeaderAlign: 'center',
            chatHeaderDensity: 'default',
            chatStatusStyle: 'pill',
            chatAvatarShape: 'circle',
            chatAvatarSize: 'medium',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'flat',
            chatMessageSpacing: 'spacious',
            chatInputStyle: 'telegram',
            chatSendButtonStyle: 'circle',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'below',
        },
    },
    {
        name: IS_IOS_PACKAGE ? '频道网格' : 'Discord',
        desc: tx('频道感更强的界面'),
        config: {
            chatChromeStyle: 'floating',
            chatBackgroundStyle: 'grid',
            chatHeaderStyle: 'discord',
            chatHeaderAlign: 'left',
            chatHeaderDensity: 'default',
            chatStatusStyle: 'pill',
            chatAvatarShape: 'rounded',
            chatAvatarSize: 'medium',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'shadow',
            chatMessageSpacing: 'compact',
            chatInputStyle: 'discord',
            chatSendButtonStyle: 'minimal',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'below',
        },
    },
    {
        name: IS_IOS_PACKAGE ? '圆润轻盈' : 'iMessage',
        desc: tx('更圆润、更轻的气质'),
        config: {
            chatChromeStyle: 'soft',
            chatBackgroundStyle: 'mesh',
            chatHeaderStyle: 'minimal',
            chatHeaderAlign: 'center',
            chatHeaderDensity: 'airy',
            chatStatusStyle: 'subtle',
            chatAvatarShape: 'circle',
            chatAvatarSize: 'large',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'ios',
            chatMessageSpacing: 'spacious',
            chatInputStyle: 'ios',
            chatSendButtonStyle: 'circle',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'below',
        },
    },
    {
        name: '沉浸剧场',
        desc: tx('无头像+贴边+松行距'),
        config: {
            chatChromeStyle: 'flat',
            chatBackgroundStyle: 'plain',
            chatHeaderStyle: 'minimal',
            chatHeaderAlign: 'center',
            chatHeaderDensity: 'compact',
            chatStatusStyle: 'subtle',
            chatAvatarShape: 'circle',
            chatAvatarSize: 'medium',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'flat',
            chatMessageSpacing: 'spacious',
            chatInputStyle: 'flat',
            chatSendButtonStyle: 'minimal',
            chatShowTimestamp: 'never',
            chatTimestampPosition: 'below',
            chatAvatarVisibility: 'hide_both',
            chatSnapToEdge: true,
            chatBubbleLineHeight: 1.5,
        },
    },
    {
        name: '紧凑密聊',
        desc: tx('小字紧排+顶对齐头像'),
        config: {
            chatChromeStyle: 'flat',
            chatBackgroundStyle: 'plain',
            chatHeaderStyle: 'default',
            chatHeaderAlign: 'left',
            chatHeaderDensity: 'compact',
            chatStatusStyle: 'dot',
            chatAvatarShape: 'rounded',
            chatAvatarSize: 'small',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'flat',
            chatMessageSpacing: 'compact',
            chatInputStyle: 'flat',
            chatSendButtonStyle: 'minimal',
            chatShowTimestamp: 'never',
            chatTimestampPosition: 'below',
            chatAvatarVisibility: 'both',
            chatAvatarAlign: 'top',
            chatBubbleFontSize: 13,
            chatBubbleLineHeight: 1.35,
        },
    },
    {
        name: '像素终端',
        desc: tx('伪窗口风格的聊天壳'),
        config: {
            chatChromeStyle: 'pixel',
            chatBackgroundStyle: 'grid',
            chatHeaderStyle: 'pixel',
            chatHeaderAlign: 'left',
            chatHeaderDensity: 'compact',
            chatStatusStyle: 'pill',
            chatAvatarShape: 'square',
            chatAvatarSize: 'small',
            chatAvatarMode: 'grouped',
            chatBubbleStyle: 'outline',
            chatMessageSpacing: 'compact',
            chatInputStyle: 'pixel',
            chatSendButtonStyle: 'pill',
            chatShowTimestamp: 'always',
            chatTimestampPosition: 'below',
        },
    },
];

const defaults = {
    chatAvatarShape: 'circle',
    chatAvatarSize: 'medium',
    chatAvatarMode: 'grouped',
    chatAvatarPlacement: 'beside',
    chatBubbleStyle: 'modern',
    chatMessageSpacing: 'default',
    chatShowTimestamp: 'always',
    chatTimestampPosition: 'below',
    chatHeaderStyle: 'default',
    chatInputStyle: 'default',
    chatChromeStyle: 'soft',
    chatBackgroundStyle: 'plain',
    chatHeaderAlign: 'left',
    chatHeaderDensity: 'default',
    chatStatusStyle: 'subtle',
    chatSendButtonStyle: 'circle',
} as const;

const choices = {
    chrome: [
        { value: 'soft', label: tx('柔雾'), desc: tx('轻薄玻璃感') },
        { value: 'flat', label: tx('平面'), desc: tx('更干净利落') },
        { value: 'floating', label: tx('悬浮'), desc: tx('层次更明显') },
        { value: 'pixel', label: '像素', desc: tx('硬边伪窗口') },
    ],
    background: [
        { value: 'plain', label: tx('纯净') },
        { value: 'grid', label: '网格' },
        { value: 'paper', label: tx('纸面') },
        { value: 'mesh', label: '氛围' },
    ],
    header: [
        { value: 'default', label: '默认' },
        { value: 'minimal', label: '极简' },
        { value: 'gradient', label: '渐变' },
        { value: 'wechat', label: IS_IOS_PACKAGE ? tx('方正') : tx('微信感') },
        { value: 'telegram', label: IS_IOS_PACKAGE ? '玻璃' : 'Telegram' },
        { value: 'discord', label: IS_IOS_PACKAGE ? tx('频道') : 'Discord' },
        { value: 'pixel', label: tx('像素窗') },
    ],
    bubble: [
        { value: 'modern', label: tx('现代') },
        { value: 'flat', label: tx('扁平') },
        { value: 'outline', label: '描边' },
        { value: 'shadow', label: '立体' },
        { value: 'wechat', label: IS_IOS_PACKAGE ? tx('方正') : tx('微信感') },
        { value: 'ios', label: 'iOS' },
    ],
    input: [
        { value: 'default', label: '默认' },
        { value: 'rounded', label: tx('圆润') },
        { value: 'flat', label: tx('扁平') },
        { value: 'wechat', label: IS_IOS_PACKAGE ? tx('方正') : tx('微信感') },
        { value: 'ios', label: 'iOS' },
        { value: 'telegram', label: IS_IOS_PACKAGE ? '玻璃' : 'Telegram' },
        { value: 'discord', label: IS_IOS_PACKAGE ? tx('频道') : 'Discord' },
        { value: 'pixel', label: tx('像素窗') },
    ],
    align: [
        { value: 'left', label: tx('左对齐') },
        { value: 'center', label: tx('居中') },
    ],
    density: [
        { value: 'compact', label: tx('紧凑') },
        { value: 'default', label: '默认' },
        { value: 'airy', label: tx('舒展') },
    ],
    status: [
        { value: 'subtle', label: tx('弱提示') },
        { value: 'pill', label: tx('状态胶囊') },
        { value: 'dot', label: tx('圆点在线') },
    ],
    send: [
        { value: 'circle', label: tx('圆按钮') },
        { value: 'pill', label: tx('胶囊按钮') },
        { value: 'minimal', label: tx('极简图标') },
    ],
    avatarShape: [
        { value: 'circle', label: tx('圆形') },
        { value: 'rounded', label: tx('圆角') },
        { value: 'square', label: tx('方形') },
    ],
    avatarSize: [
        { value: 'small', label: tx('小') },
        { value: 'medium', label: tx('中') },
        { value: 'large', label: '大' },
    ],
    avatarMode: [
        { value: 'grouped', label: tx('连续共用'), desc: tx('一串消息只露一次头像') },
        { value: 'every_message', label: tx('每条都显示'), desc: tx('每条消息都带头像') },
    ],
    spacing: [
        { value: 'compact', label: tx('紧凑') },
        { value: 'default', label: '默认' },
        { value: 'spacious', label: tx('宽松') },
    ],
    timestamp: [
        { value: 'always', label: tx('始终显示') },
        { value: 'hover', label: tx('悬停（电脑）') },
        { value: 'never', label: tx('不显示') },
    ],
    timestampPosition: [
        { value: 'below', label: tx('气泡下方'), desc: tx('每组末尾贴边（默认）') },
        { value: 'below_avatar', label: tx('头像下方'), desc: tx('跟随双方头像居中显示') },
        { value: 'top_center', label: tx('上方居中'), desc: IS_IOS_PACKAGE ? tx('按间隔分段') : tx('微信式 · 按间隔分段') },
    ],
    emojiSize: [
        { value: 'small', label: tx('小'), desc: '96px' },
        { value: 'medium', label: tx('中'), desc: '128px' },
        { value: 'large', label: '大', desc: tx('160px · 旧版') },
    ],
} as const;

const cardButton = (active: boolean) =>
    `rounded-2xl border px-3 py-2 text-left transition-all active:scale-[0.98] ${
        active ? 'border-primary/40 bg-primary/10 text-primary shadow-sm' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
    }`;

const ChoiceGroup: React.FC<{
    title: string;
    items: ReadonlyArray<{ value: string; label: string; desc?: string }>;
    value: string;
    onPick: (value: string) => void;
}> = ({ title, items, value, onPick }) => (
    <div>
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{title}</div>
        <div className="flex flex-wrap gap-2">
            {items.map((item) => (
                <button key={item.value} onClick={() => onPick(item.value)} className={cardButton(value === item.value)}>
                    <div className="text-[11px] font-bold">{item.label}</div>
                    {item.desc && <div className="mt-0.5 text-[9px] opacity-70">{item.desc}</div>}
                </button>
            ))}
        </div>
    </div>
);


export default function ChatLayoutSettings({theme,updateTheme}:{theme:OSTheme;updateTheme:(patch:Partial<OSTheme>)=>void}){
  const { t } = useLanguage();
    const avatarShape = theme.chatAvatarShape || defaults.chatAvatarShape;
    const avatarSize = theme.chatAvatarSize || defaults.chatAvatarSize;
    const avatarMode = theme.chatAvatarMode || defaults.chatAvatarMode;
    const avatarPlacement = theme.chatAvatarPlacement || defaults.chatAvatarPlacement;
    const bubbleStyle = theme.chatBubbleStyle || defaults.chatBubbleStyle;
    const messageSpacing = theme.chatMessageSpacing || defaults.chatMessageSpacing;
    const showTimestamp = theme.chatShowTimestamp || defaults.chatShowTimestamp;
    const timestampPosition = theme.chatTimestampPosition || defaults.chatTimestampPosition;
    const headerStyle = theme.chatHeaderStyle || defaults.chatHeaderStyle;
    const inputStyle = theme.chatInputStyle || defaults.chatInputStyle;
    const chromeStyle = theme.chatChromeStyle || defaults.chatChromeStyle;
    const backgroundStyle = theme.chatBackgroundStyle || defaults.chatBackgroundStyle;
    const headerAlign = theme.chatHeaderAlign || defaults.chatHeaderAlign;
    const headerDensity = theme.chatHeaderDensity || defaults.chatHeaderDensity;
    const statusStyle = theme.chatStatusStyle || defaults.chatStatusStyle;
    const sendButtonStyle = theme.chatSendButtonStyle || defaults.chatSendButtonStyle;
    const showHeaderBuffs = theme.chatHideHeaderBuffs !== true;
    const showToolTrace = theme.chatHideToolTrace !== true;

return <div><details className="chat-decoration-layout-group"><summary>{t('auto_238c7d9c')}</summary><div>
                    <p className="mb-3 text-[10px] text-slate-400">{t('auto_8f388678')}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {presets.map((preset) => (
                            <button
                                key={preset.name}
                                onClick={() => updateTheme({ ...FINE_TUNE_DEFAULTS, ...preset.config })}
                                className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left transition-all hover:border-primary/30 hover:bg-white active:scale-[0.98]"
                            >
                                <div className="text-xs font-bold text-slate-700">{preset.name}</div>
                                <div className="mt-1 text-[10px] text-slate-400">{preset.desc}</div>
                            </button>
                        ))}
                    </div>
                </div></details>
<details className="chat-decoration-layout-group"><summary>{t('auto_568704e7')}</summary><div>
                    <ChoiceGroup title={t('auto_84f35cad')} items={choices.chrome} value={chromeStyle} onPick={(value) => updateTheme({ chatChromeStyle: value as OSTheme['chatChromeStyle'] })} />
                    <div className="mt-4">
                        <ChoiceGroup title={t('auto_8d0db833')} items={choices.background} value={backgroundStyle} onPick={(value) => updateTheme({ chatBackgroundStyle: value as OSTheme['chatBackgroundStyle'] })} />
                    </div>
                </div></details>
<details className="chat-decoration-layout-group"><summary>{t('auto_54bc8983')}</summary><div>
                <ChoiceGroup title={t('auto_99f2ac38')} items={choices.header} value={headerStyle} onPick={(value) => updateTheme({ chatHeaderStyle: value as OSTheme['chatHeaderStyle'] })} />
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_231dd351')} items={choices.align} value={headerAlign} onPick={(value) => updateTheme({ chatHeaderAlign: value as OSTheme['chatHeaderAlign'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_58ef59c4')} items={choices.density} value={headerDensity} onPick={(value) => updateTheme({ chatHeaderDensity: value as OSTheme['chatHeaderDensity'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_08ec51af')} items={choices.status} value={statusStyle} onPick={(value) => updateTheme({ chatStatusStyle: value as OSTheme['chatStatusStyle'] })} />
                </div>
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0 pr-3">
                        <div className="text-[11px] font-bold text-slate-700">{t('auto_f72c6c0c')}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{t('auto_f9d669d1')}</div>
                    </div>
                    <button
                        onClick={() => updateTheme({ chatHideHeaderBuffs: showHeaderBuffs })}
                        className={`chat-layout-switch relative h-6 w-11 shrink-0 rounded-full transition-colors ${showHeaderBuffs ? 'bg-primary' : 'bg-slate-300'}`}
                        aria-pressed={showHeaderBuffs}
                    >
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${showHeaderBuffs ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                </div>
                </div></details>
<details className="chat-decoration-layout-group"><summary>{t('auto_be8dc586')}</summary><div>
                <ChoiceGroup title={t('auto_2898c3af')} items={choices.bubble} value={bubbleStyle} onPick={(value) => updateTheme({ chatBubbleStyle: value as OSTheme['chatBubbleStyle'] })} />
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_88d3b588')} items={choices.avatarShape} value={avatarShape} onPick={(value) => updateTheme({ chatAvatarShape: value as OSTheme['chatAvatarShape'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_4b622fd1')} items={choices.avatarSize} value={avatarSize} onPick={(value) => updateTheme({ chatAvatarSize: value as OSTheme['chatAvatarSize'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_58c61c6c')} items={choices.avatarMode} value={avatarMode} onPick={(value) => updateTheme({ chatAvatarMode: value as OSTheme['chatAvatarMode'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_9b9cdd83')} items={choices.spacing} value={messageSpacing} onPick={(value) => updateTheme({ chatMessageSpacing: value as OSTheme['chatMessageSpacing'] })} />
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_944257fc')} items={choices.timestamp} value={showTimestamp} onPick={(value) => updateTheme({ chatShowTimestamp: value as OSTheme['chatShowTimestamp'], chatTimestampLayoutManual: true })} />
                    <p className="mt-1.5 text-[10px] text-slate-400">{t('auto_7812ace6')}</p>
                </div>
                <div className="mt-4">
                    <ChoiceGroup title={t('auto_190b1173')} items={choices.timestampPosition} value={timestampPosition} onPick={(value) => updateTheme({ chatTimestampPosition: value as OSTheme['chatTimestampPosition'], ...(showTimestamp !== 'never' ? { chatTimestampLayoutManual: true } : {}) })} />
                    <p className="mt-1.5 text-[10px] text-slate-400">{t('auto_6a92429d')}</p>
                </div>
                <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2.5">
                    <div className="min-w-0 pr-3">
                        <div className="text-[11px] font-bold text-slate-700">{t('auto_1a9a2138')}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{t('auto_e067e2fe')}</div>
                    </div>
                    <button
                        onClick={() => updateTheme({ chatHideToolTrace: showToolTrace })}
                        className={`chat-layout-switch relative h-6 w-11 shrink-0 rounded-full transition-colors ${showToolTrace ? 'bg-primary' : 'bg-slate-300'}`}
                        aria-pressed={showToolTrace}
                        aria-label={t('auto_1a9a2138')}
                    >
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${showToolTrace ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                </div>
                </div></details>
<details className="chat-decoration-layout-group" open><summary>{t('auto_140f6668')}</summary><div><ChatFineTunePanel value={theme} onChange={updateTheme}/><button className="chat-decoration-link" onClick={()=>updateTheme({...FINE_TUNE_DEFAULTS})}>{t('auto_ceb6080f')}</button></div></details>
<details className="chat-decoration-layout-group"><summary>{t('auto_7e000e34')}</summary><div>
                    <ChoiceGroup title={t('auto_efc18d1f')} items={choices.emojiSize} value={theme.chatEmojiSize || 'small'} onPick={(value) => updateTheme({ chatEmojiSize: value as OSTheme['chatEmojiSize'] })} />
                    <p className="mt-2 text-[10px] text-slate-400">{t('auto_0c941737')}</p>
                    <div className="mt-4">
                        <ChoiceGroup title={t('auto_26b33c41')} items={choices.input} value={inputStyle} onPick={(value) => updateTheme({ chatInputStyle: value as OSTheme['chatInputStyle'] })} />
                    </div>
                    <div className="mt-4">
                        <ChoiceGroup title={t('auto_478acdf4')} items={choices.send} value={sendButtonStyle} onPick={(value) => updateTheme({ chatSendButtonStyle: value as OSTheme['chatSendButtonStyle'] })} />
                    </div>
                </div></details></div>;
}
