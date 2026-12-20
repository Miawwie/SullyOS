import React, { useEffect, useState } from 'react';
import type { DialogueApiConfig } from '../types';
import ApiSlotEditor from '../components/settings/ApiSlotEditor';
import { readFriendFeedApi, saveFriendFeedApi } from '../utils/friendFeedApi';
import { useLanguage } from '../context/LanguageContext';
import { tx } from '../context/LanguageContext';

export default function FriendFeedApi(_props: { onSaved?: () => void; onBack?: () => void }) {
  const { t } = useLanguage();
  const [savedSlot, setSavedSlot] = useState<DialogueApiConfig | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const sync = () => {
      void readFriendFeedApi()
        .then((value) => {
          if (alive) {
            setSavedSlot(value);
            setLoaded(true);
          }
        })
        .catch((e) => {
          if (alive) {
            setError(e instanceof Error ? e.message : t('auto_d9f607a2'));
            setLoaded(true);
          }
        });
    };
    sync();
    window.addEventListener('sully:api-preset-updated', sync);
    return () => {
      alive = false;
      window.removeEventListener('sully:api-preset-updated', sync);
    };
  }, []);

  return (
    <div className="friend-feed-form ff-settings-page pb-8" aria-label={t('auto_45bfaeaa')}>
      <header className="ff-settings-intro">
        <h2>{t('auto_c0539043')}</h2>
        <p>{t('auto_986bcdf5')}</p>
      </header>
      {loaded && (
        // ff-system-ui：让好友圈的按钮/输入框重置跳过这块，统一 API 组件保持全站样式（friendFeed.css）
        <div className="ff-system-ui rounded-2xl bg-white p-4 shadow-sm border border-slate-200/80 text-slate-800">
          <ApiSlotEditor
            slotName="哔哔"
            value={savedSlot}
            onCommit={async (next) => {
              setError('');
              setSavedSlot(next ?? null);
              try {
                await saveFriendFeedApi(next ?? null);
              } catch (e) {
                setError(e instanceof Error ? e.message : t('auto_40525a73'));
              }
            }}
            followButtonLabel={tx('恢复跟随角色与全局设置')}
            helperText={t('auto_6e819116')}
            meta={{ appId: 'friend_feed', appName: '哔哔' }}
          />
        </div>
      )}
      <p className="friend-feed-settings-hint">{t('auto_64935482')}</p>
      {error && (
        <p role="alert" className="friend-feed-error">
          {error}
        </p>
      )}
    </div>
  );
}
