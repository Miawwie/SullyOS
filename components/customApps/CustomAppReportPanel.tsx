// 举报一个自定义 App：列出会发给维护者的内容，可选填原因、勾选附件，发不出去时给出可复制的文字和邮箱。
// 拼内容和发送在 utils/customApps/report.ts，说明见 docs/data-flows.md「自定义 App 举报」。
// 画在宿主这一层（运行页盖在隔离框上，应用管理盖在详情页上），App 够不着。举报不改变 App 的任何状态。
// 名字来自不可信的包：单独一行截断显示，不拼进问句。
import React, { useEffect, useRef, useState } from 'react';
import { CircleNotch } from '@phosphor-icons/react';
import { useOS } from '../../context/OSContext';
import { DB } from '../../utils/db';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { useModalOpenMarker } from '../../utils/modalOpenMarker';
import {
  CUSTOM_APP_REPORT_EMAIL,
  REPORT_REASON_MAX_LENGTH,
  REPORT_TARGET_TEXT,
  customAppReportMailto,
  customAppReportText,
  prepareCustomAppReport,
  reportAttachmentFits,
  sendCustomAppReport,
  type CustomAppReportResult,
  type PreparedCustomAppReport,
  type RejectedCustomAppWrite,
} from '../../utils/customApps/report';
import {
  trackCustomAppReportCancelled,
  trackCustomAppReportFallback,
  trackCustomAppReportOpened,
  trackCustomAppReportSent,
} from '../../utils/customAppAnalytics';
import Checkbox from '../os/Checkbox';
import CustomAppIcon from './CustomAppIcon';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

const button = 'flex-1 py-2.5 rounded-xl text-sm font-bold active:scale-95 transition-transform disabled:opacity-40';
const secondary = `${button} bg-slate-100 text-slate-600`;
const primary = `${button} bg-primary text-white`;
const smallButton = 'rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 active:scale-95 transition-transform';

interface Loaded {
  name: string;
  icon: string;
  prepared: PreparedCustomAppReport;
}

type Phase = 'form' | 'sending' | CustomAppReportResult;

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex gap-3">
    <dt className="w-16 shrink-0 text-slate-400">{label}</dt>
    <dd className="min-w-0 flex-1 break-words text-slate-700">{children}</dd>
  </div>
);

const CustomAppReportPanel: React.FC<{ appId: string; write?: RejectedCustomAppWrite; onClose: () => void }> = ({ appId, write, onClose: close }) => {
  const { t } = useLanguage();
  const { addToast } = useOS();
  // 带着被拒的写入进来的只有「已拒绝 · 举报」胶囊这一条路
  const entry = write ? 'pill' : 'manager';
  // 点过发送没有：一次都没点就关掉算取消举报
  const attempted = useRef(false);
  useEffect(() => { trackCustomAppReportOpened(entry); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onClose = () => {
    if (!attempted.current) trackCustomAppReportCancelled(entry);
    close();
  };
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reason, setReason] = useState('');
  const [attachContent, setAttachContent] = useState(false);
  const [attachPackage, setAttachPackage] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const choices = { reason, attachContent, attachPackage };

  useEffect(() => {
    let alive = true;
    (async () => {
      const app = await DB.getCustomApp(appId);
      if (!app) throw new Error('missing');
      const prepared = await prepareCustomAppReport(app, write);
      if (!alive) return;
      setLoaded({ name: app.manifest.name, icon: app.icon, prepared });
      // 没过审的 App 维护者手里没有包，默认附上。代码太大时 manifest 照样带
      setAttachPackage(app.source === 'file');
    })().catch(() => {
      if (!alive) return;
      addToast(t('auto_2d2edc71'), 'error');
      // 没读出来不是用户取消的
      close();
    });
    return () => { alive = false; };
  }, [appId]); // eslint-disable-line react-hooks/exhaustive-deps

  useLocalBackHandler(() => { if (phase !== 'sending') onClose(); return true; }, 26, true);
  useModalOpenMarker(true);

  const send = async () => {
    if (!loaded) return;
    attempted.current = true;
    setPhase('sending');
    const { content, code } = loaded.prepared;
    const result = await sendCustomAppReport(loaded.prepared, choices);
    trackCustomAppReportSent(entry, result, {
      ...(write ? { content: !reportAttachmentFits(content) ? 'too-large' : attachContent ? 'yes' : 'no' } : {}),
      pkg: !attachPackage ? 'no' : reportAttachmentFits(code) ? 'full' : 'fingerprint',
    } as const);
    setPhase(result);
  };

  const copy = () => {
    if (!loaded) return;
    trackCustomAppReportFallback('copy');
    // 非安全上下文里没有 clipboard，按失败处理
    (navigator.clipboard?.writeText(`${customAppReportText(loaded.prepared, choices)}\n联系邮箱：${CUSTOM_APP_REPORT_EMAIL}`) ?? Promise.reject()).then(
      () => addToast(t('auto_e381a576'), 'success'),
      () => addToast(t('auto_b2f0d42c'), 'error'),
    );
  };

  let body: React.ReactNode;
  let actions: React.ReactNode;
  if (!loaded) {
    body = <div className="flex justify-center py-8"><CircleNotch size={24} className="text-slate-300 animate-spin" /></div>;
    actions = <button onClick={onClose} className={secondary}>{t('cancel')}</button>;
  } else if (phase === 'sent') {
    body = <p className="text-base font-bold text-slate-800">{t('auto_afb62932')}</p>;
    actions = <button onClick={onClose} className={primary}>{t('auto_6c14bd7f')}</button>;
  } else if (phase === 'failed' || phase === 'rate-limited') {
    body = (
      <>
        <p className="text-base font-bold text-slate-800">{phase === 'rate-limited' ? t('auto_93e446ce') : t('auto_f227c8b6')}</p>
        <p className="mt-1 text-xs text-slate-500 select-text">{tx('联系邮箱：{CUSTOM_APP_REPORT_EMAIL}', { CUSTOM_APP_REPORT_EMAIL })}</p>
        <pre className="mt-3 max-h-[30vh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 font-sans text-xs text-slate-700 select-text">
          {customAppReportText(loaded.prepared, choices)}
        </pre>
        <div className="mt-2 flex justify-end gap-2">
          <button onClick={copy} className={smallButton}>{t('auto_4edd1d00')}</button>
          <a href={customAppReportMailto(loaded.prepared, choices)} onClick={() => trackCustomAppReportFallback('mail')} className={smallButton}>{t('auto_29558466')}</a>
        </div>
      </>
    );
    actions = (
      <>
        <button onClick={onClose} className={secondary}>{t('auto_6c14bd7f')}</button>
        <button onClick={() => void send()} className={primary}>{t('auto_e2d53a6d')}</button>
      </>
    );
  } else {
    const { meta, content, code } = loaded.prepared;
    const sending = phase === 'sending';
    const contentFits = reportAttachmentFits(content);
    const packageFits = reportAttachmentFits(code);
    body = (
      <>
        <p className="text-base font-bold text-slate-800">{t('auto_3eeaade9')}</p>
        <p className="mt-3 text-xs font-bold text-slate-500">{t('auto_c160e6cc')}</p>
        <dl className="mt-1.5 space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
          <Row label={t('auto_3537d5ef')}><span className="font-mono">{meta.app.id}</span></Row>
          <Row label={t('auto_989d1aff')}>{meta.app.version}</Row>
          <Row label={t('auto_c63f79e6')}>{meta.app.source === 'file' ? t('auto_a9321dfa') : t('auto_3f3d8682')}</Row>
          <Row label={t('auto_3852a0ca')}><span className="font-mono break-all">{meta.app.codeSha256}</span></Row>
          {meta.write && <Row label={t('auto_b1bbfb0f')}>{meta.write.label} · {REPORT_TARGET_TEXT[meta.write.target]}</Row>}
          <Row label={t('auto_e8427b83')}>{meta.client.version}</Row>
        </dl>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={REPORT_REASON_MAX_LENGTH}
          disabled={sending}
          rows={3}
          placeholder={t('auto_e5075dbd')}
          className="mt-3 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none focus:border-primary"
        />
        <div className="mt-2 space-y-2">
          {meta.write && (
            <Checkbox
              checked={attachContent && contentFits}
              onChange={setAttachContent}
              disabled={sending || !contentFits}
              label={<span className="text-xs text-slate-600">{contentFits ? t('auto_270fb633') : t('auto_70fc1015')}</span>}
            />
          )}
          {/* 安装包是代码和 manifest 两个文件；代码超过附件上限时只带 manifest，代码只发指纹 */}
          <Checkbox
            checked={attachPackage}
            onChange={setAttachPackage}
            disabled={sending}
            label={<span className="text-xs text-slate-600">{packageFits ? t('auto_1af2539b') : t('auto_be7ec491')}</span>}
          />
        </div>
      </>
    );
    actions = (
      <>
        <button onClick={onClose} disabled={sending} className={secondary}>{t('cancel')}</button>
        <button onClick={() => void send()} disabled={sending} className={primary}>{sending ? t('auto_c1b89448') : t('auto_1214d633')}</button>
      </>
    );
  }

  return (
    <div className="absolute inset-0 z-[25] flex items-center justify-center p-6 bg-black/40">
      <div role="dialog" aria-modal="true" aria-label={t('auto_3eeaade9')} className="w-full max-w-xs max-h-full overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        {loaded && (
          <div className="mb-3 flex items-center gap-2">
            <CustomAppIcon name={loaded.name} icon={loaded.icon} className="w-7 h-7 rounded-lg text-sm" />
            <span className="min-w-0 truncate text-sm font-semibold text-slate-600">{loaded.name}</span>
          </div>
        )}
        {body}
        <div className="mt-4 flex gap-3">{actions}</div>
      </div>
    </div>
  );
};

export default CustomAppReportPanel;
