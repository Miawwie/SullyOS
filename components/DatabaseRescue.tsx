import React, { useState } from 'react';
import { trackEvent } from '../utils/analytics';
import { IS_IOS_PACKAGE } from '../utils/iosPackage';
import type { DatabaseRescueResult } from '../utils/databaseRescueExport';
import type { RescueExportOptions } from '../utils/userSpaceBackup';
import { useLocalBackHandler } from '../hooks/useLocalBackHandler';
import Modal from './os/Modal';
import { useLanguage } from '../context/LanguageContext';

// 只有数据库故障页使用默认的全空间抢救。设置页沿用这一次本地导出的范围和密钥选择。
interface RescueProps {
  settings?: { options: RescueExportOptions; onClose: () => void };
}

export default function DatabaseRescue({ settings }: RescueProps) {
  const { t } = useLanguage();
  const [rescuing, setRescuing] = useState(false);
  const [rescueProgress, setRescueProgress] = useState('');
  const [rescueResult, setRescueResult] = useState<DatabaseRescueResult | null>(null);
  const [rescueError, setRescueError] = useState('');
  const [savingFile, setSavingFile] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  const handleStartRescue = async () => {
    if (rescuing) return;
    setRescuing(true);
    setRescueError('');
    setRescueResult(null);
    setSaveStatus('');
    setRescueProgress('正在扫描本地数据库…');
    try {
      const { exportDamagedDatabaseRescue } = await import('../utils/databaseRescueExport');
      const result = await exportDamagedDatabaseRescue(setRescueProgress, settings?.options);
      setRescueResult(result);
      setRescueProgress('');
      trackEvent('导出数据库抢救备份', { 结果: '成功' });
    } catch (error) {
      const msg = error instanceof Error && error.message ? error.message : String(error || '未知错误');
      setRescueError(`抢救导出未能完成：${msg}`);
      setRescueProgress('');
      trackEvent('导出数据库抢救备份', { 结果: '失败' });
    } finally {
      setRescuing(false);
    }
  };

  const handleSaveRescueFile = async () => {
    if (!rescueResult || savingFile) return;
    setSavingFile(true);
    setSaveStatus('');
    try {
      const { shareOrDownloadBlob } = await import('../utils/shareExport');
      const outcome = await shareOrDownloadBlob({
        blob: rescueResult.blob,
        fileName: rescueResult.fileName,
        shareTitle: 'SullyOS 紧急抢救备份',
        nativeChunked: true,
      });
      if (outcome === 'shared') {
        setSaveStatus('已拉起系统分享。请确认文件已保存，并保留原存档和旧备份。');
        trackEvent('保存数据库抢救备份', { 结果: '已分享' });
      } else if (outcome === 'downloaded') {
        setSaveStatus('已开始下载抢救备份。请确认下载完成，并保留原存档和旧备份。');
        trackEvent('保存数据库抢救备份', { 结果: '已下载' });
      } else {
        setSaveStatus('已取消保存，可再次保存这份抢救备份。');
        trackEvent('保存数据库抢救备份', { 结果: '取消' });
      }
    } catch (error) {
      const msg = error instanceof Error && error.message ? error.message : String(error || '保存失败');
      setSaveStatus(`保存失败：${msg}`);
      trackEvent('保存数据库抢救备份', { 结果: '失败' });
    } finally {
      setSavingFile(false);
    }
  };

  const busy = rescuing || savingFile;
  const close = () => { if (!busy) settings?.onClose(); };
  useLocalBackHandler(() => { close(); return true; }, 35, !!settings);

  const primaryButton = settings ? 'flex-1 rounded-xl bg-primary text-white py-3 font-bold disabled:opacity-50' : undefined;
  const action = rescueResult ? (
    <button type="button" onClick={handleSaveRescueFile} disabled={busy}
      className={primaryButton ?? 'database-guard-primary'}>
      {savingFile ? t('auto_36e394a7') : t('auto_736efae4')}
    </button>
  ) : (
    <button type="button" onClick={handleStartRescue} disabled={busy}
      className={primaryButton}>
      {rescuing ? t('auto_ff30305e') : t('auto_2f3f941a')}
    </button>
  );
  const status = <>
    {rescueProgress && <p role="status">{rescueProgress}</p>}
    {rescueError && <p role="alert" className="database-guard-rescue-error">{rescueError}</p>}
    {rescueResult && <p role="status" className="database-guard-rescue-summary">{rescueResult.summaryText}</p>}
    {saveStatus && <p role="status">{saveStatus}</p>}
  </>;

  if (settings) {
    const { scope, includeApiKeys } = settings.options;
    return <Modal isOpen title={rescueResult || rescuing ? t('auto_1346f97f') : t('auto_d6d9eb1e')} onClose={close} footer={
      <div className="flex gap-2 w-full text-sm">
        <button type="button" className="rounded-xl bg-slate-100 text-slate-600 px-4 py-3 font-bold disabled:opacity-50"
          onClick={close} disabled={busy}>{t('auto_6c14bd7f')}</button>
        {action}
      </div>
    }>
      <div className="space-y-3 text-sm leading-relaxed text-slate-700 break-words">
        {!rescueResult && !rescuing && <p>本次备份未完成。{IS_IOS_PACKAGE
          ? t('auto_24eceffb')
          : t('auto_c13388ac')}保留旧备份，先别清除数据或卸载。</p>}
        {status}
        <p>{t('auto_ed82ae6c')}<strong>{scope === 'all' ? t('auto_bdc43e3e') : t('auto_16ce12de')}</strong>{t('auto_571a695e')}</p>
        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed">
          {includeApiKeys ? t('auto_f362e110') : t('auto_0f503fcb')}，不含主动消息 2.0 的后端连接。<strong>{t('auto_a3f9ce61')}</strong>
        </p>
      </div>
    </Modal>;
  }

  return <div className="database-guard-rescue" aria-labelledby="database-guard-rescue-title">
    <h2 id="database-guard-rescue-title">{t('auto_ab0638e2')}</h2>
    <p>{t('auto_3652c827')}</p>
    <div className="database-guard-rescue-actions">
      {action}
      {rescueResult && <button type="button" onClick={handleStartRescue} disabled={busy}>{t('auto_2e190570')}</button>}
    </div>
    {status}
  </div>;
}
