import React from 'react';
import type { ListeningDiagnostics } from '../../utils/companion/listening';
import './CompanionMicMeter.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

// Only the open diagnostic meter subscribes to the five audio packets per second.
export class CompanionMicLevels {
  private latest?: ListeningDiagnostics;
  private events = new EventTarget();
  snapshot = () => this.latest;
  subscribe = (notify: () => void) => {
    this.events.addEventListener('change', notify);
    return () => this.events.removeEventListener('change', notify);
  };
  update = (data?: ListeningDiagnostics) => {
    this.latest = data;
    this.events.dispatchEvent(new Event('change'));
  };
}

export function LiveCompanionMicMeter({ levels, active }: { levels: CompanionMicLevels; active: boolean }) {
  const data = React.useSyncExternalStore(levels.subscribe, levels.snapshot);
  return <CompanionMicMeter data={data} active={active}/>;
}

export function CompanionMicMeter({ data, active }: { data?: ListeningDiagnostics; active: boolean }) {
  const { t } = useLanguage();
  if (!data) return null;
  const db = data.rms > 0 ? 20 * Math.log10(data.rms) : -60;
  const level = Math.round(Math.max(0, Math.min(100, (db + 60) / 60 * 100)));
  const note = !active ? '收音已停止；以上为停止前的数据。' : data.muted ? '输入设备暂时没有提供音频，请检查麦克风是否静音。'
    : data.contextState !== 'running' ? '浏览器收音尚未运行，请回到此页面重新开启。'
    : !data.packets ? '等待第一包音频…'
    : data.quietSeconds >= 5 ? '最近 5 秒输入很轻或无声。若你正在说话，请检查 Edge 选中的麦克风。'
    : data.responses ? '豆包已响应，确认文字后才发送给角色。' : '音频正在发送，等待豆包返回识别结果。';
  return <div className="companion-mic-meter" aria-label={t('auto_ec66b6f9')}>
    <div className="companion-mic-device">{tx('麦克风：{device}', { device: data.device })}</div>
    <div className="companion-mic-level"><span>{t('auto_6d541e81')}</span><meter aria-label={t('auto_0f7d7f5b')} min={0} max={100} value={level}/><span>{level}%</span></div>
    <div>{tx('已发送 {p} 秒 · {packets} 包 · 收到 {responses} 次响应', { p: (data.packets * 0.2).toFixed(1), packets: data.packets, responses: data.responses })}</div>
    <small>{note}</small>
  </div>;
}
