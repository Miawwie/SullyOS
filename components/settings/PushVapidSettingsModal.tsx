import { ApiInput, ApiTextarea } from './ApiInput';
import React, { useEffect, useState } from 'react';
import SettingsDetailPage from './SettingsDetailPage';
import { useConfirmDialog } from '../../hooks/useConfirmDialog';
import { generateVapidKeyPair } from '../../utils/vapidGen';
import { loadPushVapid, savePushVapid, clearPushVapid } from '../../utils/pushVapid';
import { trackEvent } from '../../utils/analytics';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface PushVapidSettingsModalProps {
  open: boolean;
  onClose: () => void;
  addToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

/**
 * 推送凭据 (VAPID) 配置面板.
 *
 * 这对密钥是主动消息 2.0 Worker 签推送用的: 一键部署时自动沿用, 手动部署时照着填进
 * Worker env. 入口归于主动消息 2.0 的高级配置，不用本机副本判断原生通知状态.
 *
 * 私钥也存 localStorage 方便复制到 CF Worker env, 这里不当成一次性密钥处理.
 */
export const PushVapidSettingsModal: React.FC<PushVapidSettingsModalProps> = ({ open, onClose, addToast }) => {
  const { t } = useLanguage();
  const { requestConfirm, confirmDialog } = useConfirmDialog({ portal: true });

  const [publicKey, setPublicKey] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const v = loadPushVapid();
    setPublicKey(v.vapidPublicKey);
    setPrivateKey(v.vapidPrivateKey);
    setShowPrivateKey(false);
  }, [open]);

  const persist = (pub: string, priv: string) => {
    savePushVapid({ vapidPublicKey: pub, vapidPrivateKey: priv });
  };

  const handleGenerate = async () => {
    const saved = loadPushVapid();
    const hasExisting = Boolean(
      publicKey.trim() || privateKey.trim() || saved.vapidPublicKey.trim() || saved.vapidPrivateKey.trim(),
    );
    if (hasExisting) {
      const ok = await requestConfirm({
        title: tx('重新生成 VAPID 密钥对？'),
        message: tx('新密钥对会覆盖现有密钥并立即保存。重新部署 Worker 后，旧设备的推送订阅都会失效，需要重新开启推送。'),
        confirmText: tx('确认重新生成'),
        variant: 'warning',
      });
      if (!ok) return;
    }
    setGenerating(true);
    try {
      const kp = await generateVapidKeyPair();
      setPublicKey(kp.publicKey);
      setPrivateKey(kp.privateKey);
      persist(kp.publicKey, kp.privateKey);
      setShowPrivateKey(true);
      addToast(t('auto_5f805b73'), 'success');
      // 只报「这次生成成没成」。不带「之前配没配过」——那等于上报凭据配置状态。
      trackEvent('生成 VAPID 密钥对', { result: 'success' });
    } catch (e) {
      const err = e as { message?: string } | null;
      addToast(err?.message ?? t('auto_64ba75d9'), 'error');
      // 只报「失败了」这一件事：报错原文可能带路径，留在 toast / console 里就够。
      trackEvent('生成 VAPID 密钥对', { result: 'error' });
    } finally {
      setGenerating(false);
    }
  };

  const handleClear = async () => {
    const ok = await requestConfirm({
      title: tx('清空 VAPID 密钥对？'),
      message: tx('之后重新部署的 Worker 会换成新的一对密钥，旧设备的推送订阅需要重建。'),
      confirmText: tx('确认清空'),
      variant: 'danger',
    });
    if (!ok) {
      trackEvent('清空 VAPID 密钥对', { confirmed: false });
      return;
    }
    trackEvent('清空 VAPID 密钥对', { confirmed: true });
    clearPushVapid();
    setPublicKey('');
    setPrivateKey('');
    addToast(t('auto_58b6d459'), 'success');
  };

  const handleCopyPublicKey = async () => {
    if (!publicKey) return;
    await navigator.clipboard.writeText(publicKey);
    addToast(t('auto_3a2a3ba0'), 'success');
    trackEvent('复制 VAPID 公钥');
  };

  const handleCopyPrivateKey = async () => {
    if (!privateKey) {
      addToast(t('auto_ad51cfb5'), 'error');
      return;
    }
    await navigator.clipboard.writeText(privateKey);
    addToast(t('auto_b6af1d95'), 'success');
    trackEvent('复制 VAPID 私钥');
  };

  const handleCopyEnv = async () => {
    let pub = publicKey.trim();
    let priv = privateKey.trim();
    if (!pub || !priv) {
      await handleGenerate();
      const v = loadPushVapid();
      pub = v.vapidPublicKey;
      priv = v.vapidPrivateKey;
      if (!pub || !priv) return;
    }
    const lines = [
      `VAPID_PUBLIC_KEY=${pub}`,
      `VAPID_PRIVATE_KEY=${priv}`,
      `# 可选：`,
      `# VAPID_EMAIL=mailto:you@example.com`,
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    addToast(t('auto_7d15a749'), 'success');
    trackEvent('复制 Worker env 清单');
  };

  const handleSave = () => {
    persist(publicKey.trim(), privateKey.trim());
    addToast(t('auto_d17bf1f6'), 'success');
    onClose();
  };

  const maskedPrivateKey = privateKey
    ? privateKey.slice(0, 4) + '•'.repeat(Math.max(8, privateKey.length - 8)) + privateKey.slice(-4)
    : '';

  return (
    <>
    <SettingsDetailPage
      isOpen={open}
      title={t('auto_e00e9e91')}
      onClose={onClose}
      /* 左上返回就是「不保存离开」，底部不再放「取消」，一个面板只留一个出口 */
      footer={
        <button
          type="button"
          onClick={handleSave}
          className="flex-1 py-2.5 bg-primary text-white font-bold rounded-xl text-sm"
        >{t('save')}</button>
      }
    >
      <div className="space-y-5 text-sm">

        <div className="bg-slate-100 rounded-2xl p-4 text-xs text-slate-600 leading-relaxed">
          <p className="font-semibold mb-2">{t('auto_12bd04d9')}</p>
          <p className="mb-2">{t('auto_01f71288')}</p>
          <p>{t('auto_ab37ba6d')}<b>{t('auto_b6965e11')}</b>{t('auto_6dea6a0f')}<b>{t('auto_d4520999')}</b>{t('auto_27138bb8')}<b>{t('auto_464b21e4')}</b>{' '}{t('auto_8c85552c')}</p>
          <p className="mt-1">{t('auto_0e58b078')}<code>VAPID_PUBLIC_KEY</code> + <code>VAPID_PRIVATE_KEY</code>{t('auto_95d857fc')}</p>
        </div>

        {/* 公钥 */}
        <div className="bg-slate-50 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-slate-500 font-medium">{t('auto_03a9896d')}</label>
            {publicKey && (
              <button
                type="button"
                onClick={() => void handleCopyPublicKey()}
                className="text-[11px] text-slate-500 hover:text-slate-700 font-medium"
              >{t('auto_4edd1d00')}</button>
            )}
          </div>
          <ApiInput
            type="text"
            value={publicKey}
            onChange={(e) => setPublicKey(e.target.value)}
            placeholder={t('auto_5d5f7ea5')}
            className="w-full text-[11px] font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary"
          />
        </div>

        {/* 私钥 */}
        <div className="bg-slate-50 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-slate-500 font-medium">{t('auto_0853eb7a')}</label>
            <div className="flex items-center gap-3">
              {privateKey && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowPrivateKey((s) => !s)}
                    className="text-[11px] text-slate-500 hover:text-slate-700 font-medium"
                  >
                    {showPrivateKey ? t('auto_bb0e7e01') : t('auto_71b6771b')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrivateKey()}
                    className="text-[11px] text-primary font-medium"
                  >{t('auto_4edd1d00')}</button>
                </>
              )}
            </div>
          </div>
          {showPrivateKey ? (
            <ApiTextarea
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              rows={3}
              placeholder={t('auto_08473f38')}
              className="w-full font-mono text-[11px] bg-white border border-slate-200 rounded-xl p-2 resize-none leading-relaxed focus:outline-none focus:border-primary"
            />
          ) : (
            <div className="w-full text-[11px] font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-500 select-none break-all">
              {maskedPrivateKey || t('auto_6da8b19d')}
            </div>
          )}
          <p className="text-[10px] text-slate-400 leading-relaxed">{t('auto_fd5d2a0c')}</p>
        </div>

        {/* 操作 */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className={`py-2.5 rounded-xl text-[11px] font-bold ${generating ? 'bg-slate-200 text-slate-400' : 'bg-primary text-white'}`}
          >
            {generating ? t('auto_3a98deb0') : (publicKey ? t('auto_8c26e301') : t('auto_c0a87203'))}
          </button>
          <button
            type="button"
            onClick={() => void handleCopyEnv()}
            disabled={generating}
            className={`py-2.5 rounded-xl text-[11px] font-bold border border-slate-200 ${generating ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
          >{t('auto_a60ff785')}</button>
        </div>

        {(publicKey || privateKey) && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => void handleClear()}
              className="text-[11px] text-rose-500 hover:text-rose-600 font-medium underline-offset-2 hover:underline"
            >{t('auto_38320f5e')}</button>
          </div>
        )}
      </div>
    </SettingsDetailPage>
    {confirmDialog}
    </>
  );
};
