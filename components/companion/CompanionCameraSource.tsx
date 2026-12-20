import React, { useCallback, useEffect, useRef, useState } from 'react';

import { CallChoice } from '../call/CallChoice';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/** Device identities stay in this page, never in settings, prompts or telemetry. */
export function CompanionCameraSource({ selected, active, change, selectRef }: {
  selected: string; active: boolean; change: (id: string) => void;
  selectRef?: React.Ref<HTMLElement>;
}) {
  const { t } = useLanguage();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [problem, setProblem] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    if (!navigator.mediaDevices?.enumerateDevices) {
      setProblem('浏览器未提供设备列表，请在浏览器的相机设置中选择输入设备。');
      return;
    }
    setRefreshing(true);
    try {
      const next = await navigator.mediaDevices.enumerateDevices();
      if (current !== generation.current) return;
      setDevices(next.filter(device => device.kind === 'videoinput' && device.deviceId));
      setProblem('');
    } catch {
      if (current === generation.current) setProblem('暂时无法读取摄像头列表，请允许此站使用相机后刷新设备。');
    } finally { if (current === generation.current) setRefreshing(false); }
  }, []);
  useEffect(() => {
    void refresh();
    const media = navigator.mediaDevices;
    const changed = () => { void refresh(); };
    media?.addEventListener?.('devicechange', changed);
    return () => { generation.current++; media?.removeEventListener?.('devicechange', changed); };
  }, [refresh, active]);

  return <div className="companion-camera-source">
    <div>
      <div className="companion-device-picker"><span>{t('auto_75774433')}</span>
        <CallChoice label={t('auto_75774433')} summaryRef={selectRef} value={selected} onChange={change} options={[
          { value: '', label: tx('自动选择（手机优先后摄）') },
          ...(selected && !devices.some(device => device.deviceId === selected) ? [{ value: selected, label: tx('所选设备暂不可见，请刷新设备') }] : []),
          ...devices.map((device, index) => ({ value: device.deviceId, label: device.label || tx('摄像头 {p}（名称待授权）', { p: index + 1 }) })),
        ]}/>
      </div>
      <button type="button" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? t('auto_21eaf737') : t('auto_251a0e8c')}</button>
    </div>
    {problem && <p role="status">{problem}</p>}
    <details><summary>{t('auto_11ac0745')}</summary>
      <p>{t('auto_e82b80bc')}</p>
      <p>{t('auto_2b672cd3')}</p>
    </details>
  </div>;
}
