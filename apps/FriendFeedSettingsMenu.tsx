import React from 'react';
import {CaretRight} from '@phosphor-icons/react';
import {packageHas} from '../utils/iosPackage';
import { useLanguage } from '../context/LanguageContext';

export const preferenceTitles = {
    appearance: '外观与阅读',
    interaction: '互动方式',
    content: '真实内容',
    profile: '我的账号与小号',
    accounts: '角色与小号',
    weights: '角色与内容权重',
    advanced: '更多设置',
} as const;
export type PreferenceSection = keyof typeof preferenceTitles;

export default function FriendFeedSettingsMenu({onPreferences, onApi, onSources, onRelations, onSetup, disabled}: {
    onPreferences: (section: PreferenceSection) => void; onApi: () => void; onSources: () => void;
    onRelations: () => void; onSetup: () => void; disabled: boolean;
}) {
  const { t } = useLanguage();
    const row = (title: string, action: () => void, hint?: string) => <button key={title} type="button" disabled={disabled} onClick={action}>
        <span>{title}</span>{hint && <small>{hint}</small>}<CaretRight size={16}/>
    </button>;
    const preference = (section: PreferenceSection, hint?: string) => row(preferenceTitles[section], () => onPreferences(section), hint);
    return <nav className="ff-settings-directory" aria-label={t('auto_e8c0c3a4')}>
        <section><h2>{t('auto_76fd39ce')}</h2><div className="ff-settings-menu">
            {preference('appearance', '主题 · 字号 · 排版')}
        </div></section>
        <section><h2>{t('auto_baccab53')}</h2><div className="ff-settings-menu">
            {preference('profile')}
            {preference('accounts')}
            {row('关注与身份关系', onRelations)}
            {preference('interaction', '接话 · 提示词')}
            {preference('weights', '谁来发 · 发什么')}
        </div></section>
        <section><h2>{t('auto_d7cfd1f0')}</h2><div className="ff-settings-menu">
            {row('哔哔 API 设置', onApi)}
            {/* iOS 安装包不带微博接入（docs/ios-package.md），不显示这一项 */}
            {packageHas('weibo')&&row('微博与真实内容', onSources, '连接 · 同步 · 主页 · 阅读权限')}
        </div></section>
        <section><h2>{t('auto_7b32a223')}</h2><div className="ff-settings-menu">
            {row('重新查看入门引导', onSetup)}
            {preference('advanced')}
        </div></section>
    </nav>;
}
