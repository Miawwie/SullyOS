import { ApiSecretInput } from './ApiInput';
import AwarenessSwitch from './AwarenessSwitch';
import { LocationPinPreference } from '../chat/ChatLocationPin';
import {CharacterLocationAudience} from './CharacterAwarenessSettings';
import type {CharacterProfile} from '../../types';
import React, { useEffect, useState } from 'react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { describeDevicePositionError, getCurrentPositionSmart } from '../../utils/geo';
import { IS_IOS_PACKAGE } from '../../utils/iosPackage';
import { getUserLocationPreview } from '../../utils/userLocation';
import { MAX_PRIVACY_REGIONS, type UserLocationConfig, type UserPrivacyRegion } from '../../utils/userLocationPrivacy';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export const awarenessSections = {"holidays":"节假日","weather":"天气","news":"新闻与网页读取","notion":"Notion","feishu":"飞书","xhs":"小红书","orders":"点单服务"} as const;
export type UserLocationSettingsPage = keyof typeof awarenessSections | 'calls' | 'characters' | 'main' | 'location' | 'regions' | 'amap' | 'geoapify' | 'about';
export const USER_LOCATION_PAGE_TITLES: Record<UserLocationSettingsPage, string> = {
    ...awarenessSections, calls: '感知调用详细设定', characters: '定位可见角色', main: '实时感知配置', location: '真实定位', regions: '隐藏地点', amap: '高德 API', geoapify: '全球街道 · Geoapify', about: '定位说明',
};
export const getUserLocationParentPage = (page: UserLocationSettingsPage): UserLocationSettingsPage =>
    page in awarenessSections || page === 'location' || page === 'main' ? 'main' : 'location';

// 折叠说明保留 <details> 的语义，但藏掉浏览器默认三角，换成和设置页其他折叠行一样的箭头
const FOLD_SUMMARY = 'flex cursor-pointer list-none items-center gap-1.5 py-2 text-primary [&::-webkit-details-marker]:hidden';
const FOLD_ARROW = <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-60 transition-transform group-open:rotate-180"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>;

export default function UserLocationSettings({ value, onChange, onSave, page, onNavigate, onBusyChange, userName, hideBack = false, characters = [] }: {
    value: UserLocationConfig; onChange: (config: UserLocationConfig) => void; onSave: () => boolean;
    page: UserLocationSettingsPage; onNavigate: (page: UserLocationSettingsPage) => void;
    onBusyChange?: (busy: boolean) => void;
    hideBack?: boolean; userName?: string; characters?: Pick<CharacterProfile, 'id'|'name'|'avatar'>[];
}) {
  const { t } = useLanguage();
    const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
    const [previewText, setPreviewText] = useState('');
    const [previewSource, setPreviewSource] = useState<'geoapify'>();
    const [failureHint, setFailureHint] = useState(''), [showKey, setShowKey] = useState(false);
    useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
    useEffect(() => { setMessage(''); setShowKey(false); }, [page]);
    useEffect(() => { setPreviewText(''); setFailureHint(''); setPreviewSource(undefined); }, [value, userName]);
    useLocalBackHandler(() => {
        if (busy) return true;
        if (page === 'main' || (hideBack && page === 'location')) return false;
        onNavigate(getUserLocationParentPage(page)); return true;
    }, 40);
    const updateRegion = (id: string, patch: Partial<UserPrivacyRegion>) => onChange({ ...value, regions: value.regions.map(region => region.id === id ? { ...region, ...patch } : region) });
    const addCurrentRegion = async () => {
        if (busy || value.regions.length >= MAX_PRIVACY_REGIONS) return;
        setBusy(true); setMessage(t('auto_3ff28217'));
        try {
            const fix = await getCurrentPositionSmart({ quiet: true, retry: true });
            if (!Number.isFinite(fix.accuracy) || fix.accuracy > 1000) {
                setMessage(t('auto_d9c5a757'));
                return;
            }
            onChange({ ...value, regions: [...value.regions, { id: crypto.randomUUID(), name: value.regions.length ? '隐藏地点' : '家', latitude: fix.latitude, longitude: fix.longitude, radiusKm: 3 }] });
            setMessage(t('auto_23ce52ce'));
        } catch (error) { setMessage(describeDevicePositionError(error)); }
        finally { setBusy(false); }
    };
    const preview = async () => {
        if (busy || !onSave()) return;
        setBusy(true); setPreviewText(''); setFailureHint(''); setPreviewSource(undefined); setMessage(t('auto_cab9215e'));
        try {
            const result = await getUserLocationPreview(userName);
            setPreviewText(result.context); setFailureHint(result.failureHint || '');
            setPreviewSource(result.attribution);
            setMessage(result.context ? '' : t('auto_3b83b094'));
        } catch { setMessage(t('auto_5c8d2ed2')); }
        finally { setBusy(false); }
    };
    const addManual = () => onChange({ ...value, regions: [...value.regions, { id: crypto.randomUUID(), name: '隐藏地点', latitude: NaN, longitude: NaN, radiusKm: 3 }] });
    const pageLink = (target: UserLocationSettingsPage, title: string, detail: string) => <button type="button" disabled={busy} onClick={() => onNavigate(target)} className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-slate-200 py-3 text-left disabled:opacity-40"><span><span className="block text-xs font-bold text-slate-700">{title}</span><span className="mt-1 block text-[11px] text-slate-500">{detail}</span></span><span aria-hidden="true" className="text-xl text-sky-600">›</span></button>;
    return <section className="space-y-3">
        {!hideBack && page !== 'main' && <button type="button" disabled={busy} onClick={() => onNavigate(getUserLocationParentPage(page))} className="min-h-11 text-xs text-primary disabled:opacity-40">{getUserLocationParentPage(page) === 'main' ? t('auto_11b729d2') : t('auto_0be57767')}</button>}
        {(page === 'main' || page === 'location') && <label className="flex items-center justify-between gap-3"><span className="text-sm font-bold text-slate-700">{t('auto_b544d549')}</span><AwarenessSwitch aria-label={t('auto_c07066e9')} checked={value.enabled} disabled={busy} onChange={event => onChange({ ...value, enabled: event.target.checked })} /></label>}
        {page === 'main' && value.enabled && <button type="button" disabled={busy} onClick={() => onNavigate('location')} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-xs text-primary disabled:opacity-40"><span>{t('auto_9b94c129')}</span><span aria-hidden="true" className="text-xl">›</span></button>}
        {page === 'location' && value.enabled && <>
        <label className="block text-xs font-bold text-slate-700">{t('auto_6e8a298b')}<select aria-label={t('auto_6e8a298b')} value={value.provider || 'basic'} disabled={busy} onChange={event => { const provider = event.target.value as NonNullable<UserLocationConfig['provider']>; setMessage(''); onChange({ ...value, provider }); setShowKey(false); }} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs"><option value="basic">{t('auto_2a6d862d')}</option><option value="amap">{t('auto_ec604174')}</option><option value="geoapify">{t('auto_2e0ea553')}</option></select></label>
        {value.provider === 'amap' && <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">{t('auto_2589d1f5')}</label>
            <div className="flex items-center gap-2">
                <ApiSecretInput aria-label={t('auto_a7e2a2d8')} revealed={showKey} value={value.amapKey || ''} disabled={busy} onApply={next => { setMessage(''); onChange({ ...value, provider: 'amap', amapKey: next }); }} placeholder={t('auto_da3f942e')} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 text-sm" />
                <button type="button" aria-label={showKey ? t('auto_e2b33860') : t('auto_ef298ea6')} aria-pressed={showKey} disabled={busy} onClick={() => setShowKey(current => !current)} className="min-h-11 shrink-0 px-2 text-xs text-primary">{showKey ? t('auto_bb0e7e01') : t('auto_71b6771b')}</button>
            </div>
            <details className="group"><summary className={`${FOLD_SUMMARY} text-xs`}>{tx('高德 Key 申请与说明{FOLD_ARROW}', { FOLD_ARROW })}</summary>
            <p className="text-xs leading-6 text-slate-600">{t('auto_8db0923c')}</p>
            <a href="https://console.amap.com/" target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-primary">{t('auto_f3f79354')}</a>
            <details className="group"><summary className={`${FOLD_SUMMARY} text-xs`}>{tx('怎么申请？{FOLD_ARROW}', { FOLD_ARROW })}</summary><ol className="space-y-2 text-xs leading-6 text-slate-600"><li>{t('auto_79e60198')}</li><li>{t('auto_5435d4c8')}</li><li>{t('auto_94ff547f')}</li></ol></details>
            <a href="https://lbs.amap.com/api/webservice/create-project-and-key" target="_blank" rel="noreferrer" className="inline-block py-2 text-xs text-primary underline">{t('auto_dd26f1db')}</a>
            <p className="text-[11px] leading-5 text-slate-500">{t('auto_8f36b586')}</p></details>
        </div>}
        {value.provider === 'geoapify' && <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">Geoapify API Key</label>
            <div className="flex items-center gap-2">
                <ApiSecretInput aria-label="Geoapify Key" revealed={showKey} value={value.geoapifyKey || ''} disabled={busy} onApply={next => {setMessage(''); onChange({...value, provider:'geoapify', geoapifyKey:next});}} placeholder={t('auto_575f01c0')} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-3 text-sm" />
                <button type="button" aria-label={showKey ? t('auto_0a04b541') : t('auto_40d6f998')} aria-pressed={showKey} disabled={busy} onClick={() => setShowKey(current => !current)} className="min-h-11 shrink-0 px-2 text-xs text-primary">{showKey ? t('auto_bb0e7e01') : t('auto_71b6771b')}</button>
            </div>
            <details className="group"><summary className={`${FOLD_SUMMARY} text-xs`}>{tx('Geoapify Key 申请与说明{FOLD_ARROW}', { FOLD_ARROW })}</summary><p className="text-xs">{t('auto_d14cba9d')}</p>
            <a href="https://myprojects.geoapify.com/" target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-primary">{t('auto_c4053c38')}</a>
            <ol className="space-y-2 text-xs leading-6 text-slate-600"><li>{t('auto_89217a44')}</li><li>{t('auto_ec10d4f7')}</li><li>{t('auto_50152c1b')}</li></ol>
            <details className="group"><summary className={`${FOLD_SUMMARY} text-xs`}>{tx('保护 Key 与免费额度{FOLD_ARROW}', { FOLD_ARROW })}</summary><p className="text-xs leading-6 text-slate-600">{t('auto_62beb26c')}</p><a href="https://myprojects.geoapify.com/help/api-keys/" target="_blank" rel="noreferrer" className="text-xs text-primary underline">{t('auto_94e5cbcf')}</a></details>
            <a href="https://www.geoapify.com/pricing/" target="_blank" rel="noreferrer" className="inline-block py-2 text-xs text-primary underline">{t('auto_3dc92ed3')}</a>
            <p className="text-[11px] leading-5 text-slate-500">{t('auto_7fc6bc6b')}</p></details>
        </div>}

        <div className="space-y-3 text-xs">
            <label className="block">{t('auto_1b9299c0')}<select className="ml-3 rounded-lg p-2" value={value.cacheMinutes ?? 10} onChange={e => onChange({...value, cacheMinutes: Number(e.target.value)})}>
                {[[0,'关闭'],[10,'10 分钟'],[30,'30 分钟'],[180,'3 小时'],[360,'6 小时'],[720,'12 小时']].map(([minutes,label]) => <option key={minutes} value={minutes}>{label}</option>)}
            </select></label>
            <p>{t('auto_05a3a9ca')}</p>
            <LocationPinPreference />
        </div>
        <nav aria-label={t('auto_617ad199')}>
            {pageLink('characters', '可见角色', value.characterIds === undefined ? '所有角色可见 · 点击单独授权' : `仅选中的 ${characters.filter(c=>value.characterIds?.includes(c.id)).length} 位角色可见`)}
            {pageLink('regions', '隐藏地点', value.regions.length ? `已设置 ${value.regions.length} 个地点 · 点击修改` : '把家、公司等不想发送的地点隐藏')}
            {pageLink('about', '定位说明', '位置怎么查，角色能知道什么')}
        </nav>
        <div className="space-y-3 rounded-xl bg-white/80 p-3">
            <h3 className="text-xs font-bold text-slate-700">{t('auto_ae89a99e')}</h3>
            {failureHint && <p role="alert" className="text-xs leading-6 text-rose-700">{failureHint}</p>}
            {previewText ? <>
                <p role="status" className="text-xs leading-6 text-slate-700">{previewText.trim().split('\n')[1]}</p>
                {previewSource === 'geoapify' && <p className="text-[11px] text-slate-500">Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer" className="underline">Geoapify</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a></p>}
                <details className="group"><summary className={`${FOLD_SUMMARY} text-[11px]`}>{tx('查看完整位置提示词{FOLD_ARROW}', { FOLD_ARROW })}</summary><pre className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-600">{previewText.trim()}</pre></details>
            </> : <p className="text-xs leading-6 text-slate-500">{value.enabled ? t('auto_51db51a6') : t('auto_49cc78ea')}</p>}
            <button disabled={busy || !value.enabled} onClick={() => void preview()} className="min-h-11 w-full rounded-xl bg-primary px-3 text-xs font-bold text-white disabled:opacity-40">{busy ? t('auto_cab9215e') : t('auto_0aaafee3')}</button>
            <details className="group"><summary className={`${FOLD_SUMMARY} text-xs`}>{tx('一直定位超时，或找不到权限开关？{FOLD_ARROW}', { FOLD_ARROW })}</summary><div className="space-y-2 text-xs leading-6 text-slate-600">
                {IS_IOS_PACKAGE ? <>
                <p>{t('auto_68c90fcd')}</p>
                <p>{t('auto_78f022c2')}</p>
                </> : <>
                <p>{t('auto_4eb6bc72')}</p>
                <p>{t('auto_6c58125c')}</p>
                </>}
                <p>{t('auto_a75b7bae')}</p>
                {!IS_IOS_PACKAGE && <a href="https://support.google.com/chrome/answer/142065?hl=zh-Hans&co=GENIE.Platform%3DAndroid" target="_blank" rel="noreferrer" className="inline-block text-primary underline">{t('auto_daeae1d7')}</a>}
            </div></details>
            <p className="text-[11px] text-slate-500">{t('auto_e3d73f88')}</p>
        </div>
        </>}
        {page === 'characters' && <CharacterLocationAudience characters={characters} value={value.characterIds} onChange={characterIds=>onChange({...value,characterIds})}/>}
        {page === 'about' && <div className="space-y-3 text-xs leading-6 text-slate-600">
            <p>{IS_IOS_PACKAGE ? t('auto_7c344f7a') : t('auto_79ebbb84')}</p>
            <p>{t('auto_b004bf44')}</p>
            <div className="rounded-xl bg-white/80 p-3 text-xs leading-6 text-slate-700"><div className="font-bold">{t('auto_debd1ecf')}</div><div className="mt-1"><span className="text-slate-500">{t('auto_f18b4a57')}</span>{t('auto_53905f97')}</div><div><span className="text-primary">{t('auto_6143dc22')}</span>{t('auto_b6023499')}</div></div>
            <p>{IS_IOS_PACKAGE ? t('auto_31212394') : t('auto_1b7c35d8')}{tx('拿到你现在的位置，再在这台设备上判断是不是在隐藏地点附近。比如设置了「家周围 3 公里」，范围里就只告诉角色「在家附近」，不会拿这个位置去查地图。')}</p>
            <p>{t('auto_9dc606d6')}</p>
            <p>{t('auto_e4d7399f')}</p>
            <p>{t('auto_6bbacba4')}</p>
            <p>{t('auto_d4229076')}</p>
            <a href="https://www.bigdatacloud.com/docs/article/why-is-reverse-geocoding-api-free" target="_blank" rel="noreferrer" className="inline-block py-2 text-primary underline">{t('auto_e63b5d3d')}</a>
        </div>}
        {page === 'regions' && <div className="space-y-3"><h3 className="text-xs font-bold text-slate-700">{tx('不想发送的地点 · {length}/{MAX_PRIVACY_REGIONS}', { length: value.regions.length, MAX_PRIVACY_REGIONS })}</h3>
            <p className="text-[11px] leading-5 text-slate-500">{t('auto_1bba5149')}</p>
            {value.regions.map((region, index) => <div key={region.id} className="rounded-xl border border-slate-200 bg-white/80 p-3 space-y-2">
                <div className="flex gap-2"><label className="flex-1 min-w-0 text-xs text-slate-600">{t('auto_1d36e8b8')}<input aria-label={t('auto_056dcd60').split('{p}').join(String(index + 1))} maxLength={30} value={region.name} disabled={busy} onChange={event => updateRegion(region.id, { name: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm" /></label><label className="w-24 text-xs text-slate-600">{t('auto_0b4cbcf4')}<input aria-label={t('auto_fcc4a408').split('{p}').join(String(index + 1))} type="number" min="0.1" max="100" step="0.1" value={Number.isFinite(region.radiusKm) ? region.radiusKm : ''} disabled={busy} onChange={event => updateRegion(region.id, { radiusKm: event.target.valueAsNumber })} className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm" /></label></div>
                <details className="group"><summary className={`${FOLD_SUMMARY} text-[11px]`}>{tx('手动填写经纬度（可不管）{FOLD_ARROW}', { FOLD_ARROW })}</summary><p className="mb-2 text-[11px] text-slate-500">{t('auto_a96ddc6b')}</p><div className="grid grid-cols-2 gap-2">{(['latitude', 'longitude'] as const).map(field => <label key={field} className="text-xs text-slate-600">{field === 'latitude' ? t('auto_7e9f7787') : t('auto_7cfa2fed')}<input aria-label={`隐私区域 ${index + 1} ${field === 'latitude' ? '纬度' : '经度'}`} type="number" step="any" value={Number.isFinite(region[field]) ? region[field] : ''} disabled={busy} onChange={event => updateRegion(region.id, { [field]: event.target.valueAsNumber })} className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm" /></label>)}</div></details>
                <button disabled={busy} onClick={() => onChange({ ...value, regions: value.regions.filter(item => item.id !== region.id) })} className="min-h-10 text-xs text-rose-600 disabled:opacity-40">{t('auto_75b6065a')}</button>
            </div>)}
            <div className="flex flex-wrap gap-2"><button disabled={busy || value.regions.length >= MAX_PRIVACY_REGIONS} onClick={() => void addCurrentRegion()} className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 disabled:opacity-40">{t('auto_fb611432')}</button><button disabled={busy || value.regions.length >= MAX_PRIVACY_REGIONS} onClick={addManual} className="min-h-11 px-2 text-xs text-primary disabled:opacity-40">{t('auto_05d8d828')}</button></div>
        </div>}
        {message && <p role="status" className="rounded-xl bg-white/70 p-3 text-xs leading-6 text-slate-700">{message}</p>}
    </section>;
}
