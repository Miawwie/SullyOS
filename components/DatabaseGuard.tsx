import React, { useEffect, useState } from 'react';
import { openDB } from '../utils/db';
import {
  acknowledgeDatabaseLoss, checkDatabaseReadable, databaseFailure, pendingDatabaseLoss, subscribeDatabaseFailure, subscribeDatabaseLoss,
  type DatabaseFailure, type DatabaseLossSource,
} from '../utils/databaseHealth';
import { trackEvent } from '../utils/analytics';
import { IS_IOS_PACKAGE } from '../utils/iosPackage';
import DatabaseRescue from './DatabaseRescue';
import DatabaseDiagnosticDetails from './DatabaseDiagnosticDetails';
import { AUTO_BACKUP_LOCATION_TEXT } from './settings/AutoBackupOptions';
import Amsg2RescueGuidePage from './Amsg2RescueGuidePage';
import './DatabaseGuard.css';
import { useLanguage } from '../context/LanguageContext';

const isDuplicateIndex = (failure: DatabaseFailure) => failure.message.includes('Index with the same ID already exists');
const isMissingFile = (failure: DatabaseFailure) => failure.name === 'NotReadableError' || /missing file|Affected record should be considered irrecoverable/i.test(failure.message);
/** 上报用的类型：由谓词选出的写死枚举，报错原文不出门（docs/analytics.md）。 */
const failureKind = (failure: DatabaseFailure) => isDuplicateIndex(failure) ? '索引冲突'
  : isMissingFile(failure) ? '文件缺失'
  : failure.name === 'QuotaExceededError' || /full disk|disk full/i.test(failure.message) ? '空间不足'
  : failure.message.includes('连接超时') ? '打开超时'
  : failure.message.includes('open blocked') ? '被占用'
  : '其他';

export default function DatabaseGuard({ children, readiness }: { children: React.ReactNode; readiness?: Promise<void> }) {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<DatabaseFailure | null>(null);
  // 主库被清空重建过、还没向用户交代：先说清楚再进桌面，不能让空库看起来像新装。
  const [loss, setLoss] = useState<DatabaseLossSource | null>(pendingDatabaseLoss);
  const [readingRescueGuide, setReadingRescueGuide] = useState(false);

  useEffect(() => {
    let active = true, failed = false, mounted = false;
    const fail = (error: unknown) => {
      if (!active) return;
      const next = databaseFailure(error);
      if (!failed) trackEvent('显示数据库故障页', { 时机: mounted ? '使用中' : '启动', 类型: failureKind(next) });
      failed = true;
      setFailure(next);
      setReady(false);
    };
    const unsubscribe = subscribeDatabaseFailure(fail);
    const syncLoss = () => { if (active) setLoss(pendingDatabaseLoss()); };
    const unsubscribeLoss = subscribeDatabaseLoss(syncLoss);
    syncLoss(); // 首次渲染到订阅之间发现的也补上
    void (readiness || checkDatabaseReadable(openDB)).then(() => {
      if (active && !failed) { mounted = true; setReady(true); }
    }, fail);
    return () => { active = false; unsubscribe(); unsubscribeLoss(); };
  }, [readiness]);

  useEffect(() => {
    if (loss) trackEvent('显示本机数据清空提示', { 依据: loss === 'reported' ? '浏览器报告' : '本机对账' });
  }, [loss]);

  if (loss && readingRescueGuide) return <Amsg2RescueGuidePage onBack={() => setReadingRescueGuide(false)} />;
  if (loss) {
    const host = IS_IOS_PACKAGE ? '系统' : '浏览器';
    return <main className="database-guard">
      <section aria-labelledby="database-loss-title">
        <span className="database-guard-label">{t('auto_457675eb')}</span>
        <h1 id="database-loss-title">{t('auto_e7382abc')}</h1>
        <p role="alert">{loss === 'reported' ? t('auto_b836291b').split('{host}').join(String(host)) : t('auto_1042fcf0').split('{host}').join(String(host))}，聊天、角色和记忆已不在本机。应用没有执行过重置。</p>
        <ul>
          <li>{t('auto_21543e92')}</li>
          <li>{t('auto_9d289fac')}</li>
          <li>{t('auto_771f2300')}<button type="button" className="database-guard-link" onClick={() => {
            trackEvent('打开救援模式指引', { 位置: '数据清空提示' });
            setReadingRescueGuide(true);
          }}>{t('auto_f88f6009')}</button>{t('auto_06bd4633')}</li>
          {IS_IOS_PACKAGE && <li>「{AUTO_BACKUP_LOCATION_TEXT}」里保留着最近的整份备份。</li>}
          <li>{t('auto_54ab56a1')}</li>
        </ul>
        <div className="database-guard-actions">
          {/* 刷新而不是原地挂载：使用中才发现时，页面里的后台模块还带着清空前的状态。 */}
          <button type="button" onClick={() => { acknowledgeDatabaseLoss(); location.reload(); }}>{t('auto_1fc1afc5')}</button>
        </div>
        <DatabaseDiagnosticDetails initiallyOpen />
      </section>
    </main>;
  }

  if (ready && !failure) return <>{children}</>;
  // Keep a mounted marker for the pre-React startup watchdog while storage is checked silently.
  if (!failure) return <div hidden data-database-pending aria-busy="true" />;
  const duplicateIndex = isDuplicateIndex(failure);
  const missingFile = isMissingFile(failure);

  return <main className="database-guard">
    <section aria-labelledby="database-guard-title">
      <span className="database-guard-label">{t('auto_457675eb')}</span>
      <h1 id="database-guard-title">{t('auto_d7ee91fa')}</h1>
      {/* iOS 包里数据在 App 自己的存储中，也没有网页更新可查（docs/ios-package.md），说法换成对 App 成立的。 */}
      <p role="alert">{IS_IOS_PACKAGE ? t('auto_f17e6ee9') : t('auto_f52677b5')}</p>
      {duplicateIndex && <p>{IS_IOS_PACKAGE ? t('auto_b9047f2f') : t('auto_c8d2ca5e')}</p>}
      {missingFile && <p>{IS_IOS_PACKAGE ? t('auto_1a1f6dff') : t('auto_88d650dd')}报告本地数据文件缺失，目前无法确认受损范围。可先在下方生成抢救备份，保存仍能读取的数据；已经丢失的文件无法保证恢复。</p>}
      <ul>
        <li>{IS_IOS_PACKAGE ? t('auto_10fe9e01') : t('auto_f124e2e7')}</li>
        <li>{IS_IOS_PACKAGE ? t('auto_163569cd') : t('auto_59fdaf37')}；持续失败请先导出抢救备份并反馈诊断。</li>
      </ul>
      <div className="database-guard-actions">
        <button type="button" onClick={() => location.reload()}>{t('auto_7784972f')}</button>
        {!IS_IOS_PACKAGE && <a href={`${import.meta.env.BASE_URL}recover.html`}>{t('auto_0e5b2717')}</a>}
      </div>
      <DatabaseRescue />
      <DatabaseDiagnosticDetails failure={failure} initiallyOpen />
    </section>
  </main>;
}
