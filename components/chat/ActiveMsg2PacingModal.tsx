import React, { useEffect, useState } from 'react';
import Modal from '../os/Modal';
import Switch from '../os/Switch';
import { confirmButtonClass } from '../os/ConfirmDialog';
import SettingsDetailPage from '../settings/SettingsDetailPage';
import {
  type AmsgPacingSettings,
  DEFAULT_MAX_ACTIVE_TASKS,
  DEFAULT_MAX_UNANSWERED_SENDS,
  DEFAULT_MIN_SEND_GAP_MINUTES,
  DEFAULT_RECURRING_STOP_AFTER,
  describeMinutes,
  MAX_ACTIVE_TASKS_CEILING,
  resolveAmsgLimits,
} from '../../utils/amsgLimits';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

/**
 * 「主动频率」：用户给这个角色定的几条上限（主动消息 2.0 面板里点「调整」打开）。
 *
 * 单独成一页、自带保存按钮：这几项跟「新建任务」那张表单不是一回事，挤在一起的话，
 * 底部按钮只能是「新建任务」，改个上限就得顺手建一条任务才存得下来。
 *
 * 文案只说「会怎样」，不讲实现：用户要知道的是「到了上限会跳过、不补发」「你手动排的
 * 算不算」，不需要知道这些闸在哪一层拦。
 */

interface ActiveMsg2PacingModalProps {
  isOpen: boolean;
  fullPage?: boolean;
  onClose: () => void;
  /** 当前保存着的设置（没设的项 = 用默认值）。 */
  initial: AmsgPacingSettings;
  /** TA 现在排着几次每天/每周重复的消息（关掉「可以排重复的」时会一起取消）。 */
  selfRecurringTaskCount: number;
  /** 保存。返回 true 关掉这一页；false 表示没存成、留在原处（调用方负责提示）。 */
  onSubmit: (next: AmsgPacingSettings) => Promise<boolean>;
}

/** 下拉框的值：'' = 跟默认值走（存 undefined），其余是数字的字符串。 */
type SelectValue = string;

const toSelect = (value: number | undefined): SelectValue => (value === undefined ? '' : String(value));
const fromSelect = (value: SelectValue): number | undefined => (value === '' ? undefined : Number(value));

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const GAP_OPTIONS = [5, 10, 20, 30, 60, 120, 180];
const DAILY_CAP_OPTIONS = [1, 2, 3, 5, 8, 10, 15, 20, 30];

const selectClass = 'amsg-pacing-select';

const Field: React.FC<{ label: string; hint: string; children: React.ReactNode; warning?: string | null }> = ({
  label, hint, children, warning,
}) => (
  <div className="amsg-pacing-field">
    <label className="amsg-pacing-row"><span>{label}</span>{children}</label>
    <p className="amsg-pacing-hint">{hint}</p>
    {warning ? <p className="amsg-pacing-warning">{warning}</p> : null}
  </div>
);

const ActiveMsg2PacingModal: React.FC<ActiveMsg2PacingModalProps> = ({
  isOpen, fullPage = false, onClose, initial, selfRecurringTaskCount, onSubmit,
}) => {
  const { t } = useLanguage();
  const [maxUnanswered, setMaxUnanswered] = useState<SelectValue>('');
  const [minGap, setMinGap] = useState<SelectValue>('');
  const [dailyCap, setDailyCap] = useState<SelectValue>('');
  const [recurringStop, setRecurringStop] = useState<SelectValue>('');
  const [maxTasks, setMaxTasks] = useState<SelectValue>('');
  const [allowRecurring, setAllowRecurring] = useState(false);
  const [allowForce, setAllowForce] = useState(false);
  const [saving, setSaving] = useState(false);

  // 每次打开都从保存值重新填：上次没保存就关掉的改动不该留着。只认「打开」这一下：
  // initial 跟着角色配置走，这一页开着时角色在聊天里排了条任务，配置对象就换了一个，
  // 跟着它重填的话用户正在改的几项会被悄悄冲掉。
  useEffect(() => {
    if (!isOpen) return;
    const resolved = resolveAmsgLimits(initial);
    setMaxUnanswered(toSelect(initial.maxUnansweredSends));
    setMinGap(toSelect(initial.minSendGapMinutes));
    // 每日上限的 0 和「没设」是同一个意思（不限），下拉里只留一个「不限」。
    setDailyCap(initial.dailySendCap ? String(initial.dailySendCap) : '');
    setRecurringStop(toSelect(initial.recurringStopAfter));
    setMaxTasks(toSelect(initial.maxActiveTasks));
    setAllowRecurring(resolved.allowSelfRecurring);
    setAllowForce(resolved.allowSelfForce);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const wasAllowingRecurring = resolveAmsgLimits(initial).allowSelfRecurring;
  const willCancelRecurring = wasAllowingRecurring && !allowRecurring && selfRecurringTaskCount > 0;

  const handleSave = async () => {
    setSaving(true);
    try {
      const closed = await onSubmit({
        maxUnansweredSends: fromSelect(maxUnanswered),
        minSendGapMinutes: fromSelect(minGap),
        dailySendCap: fromSelect(dailyCap),
        recurringStopAfter: fromSelect(recurringStop),
        maxActiveTasks: fromSelect(maxTasks),
        allowSelfRecurring: allowRecurring,
        allowSelfForce: allowForce,
      });
      if (closed) onClose();
    } finally {
      setSaving(false);
    }
  };

  const Panel = fullPage ? SettingsDetailPage : Modal;
  return (
    <Panel
      isOpen={isOpen}
      title={t('auto_fc1a8e25')}
      onClose={() => { if (!fullPage || !saving) onClose(); }}
      footer={(
        <>
          {/* 按钮尺寸跟 ConfirmDialog 一档（px-4 py-2 / text-sm），颜色跟主题色走。 */}
          <button onClick={onClose} disabled={fullPage && saving} className="flex-1 px-4 py-2 rounded-xl bg-slate-100 text-slate-600 text-sm font-bold active:scale-95 transition-transform disabled:opacity-50">{t('auto_b1f5ec6e')}</button>
          <button onClick={() => void handleSave()} disabled={saving} className={`flex-1 ${confirmButtonClass('info')}`}>
            {saving ? t('auto_6644f061') : t('save')}
          </button>
        </>
      )}
    >
      <div className="amsg-pacing-settings">
        <p className="amsg-pacing-intro">{t('auto_008eabdf')}</p>

        <section className="amsg-pacing-fields" aria-label={t('auto_a7397ebc')}>

          <Field
            label={t('auto_ca7be7bc')}
            hint={t('auto_a0198647')}
            warning={maxUnanswered === '0' ? tx('选了不限，你不回的时候 TA 可以一直接着找你，每一次都要消耗 API 额度。') : null}
          >
            <select value={maxUnanswered} onChange={(e) => setMaxUnanswered(e.target.value)} className={selectClass}>
              <option value="">{tx('默认（{DEFAULT_MAX_UNANSWERED_SENDS} 次）', { DEFAULT_MAX_UNANSWERED_SENDS })}</option>
              {range(1, 10).map((n) => <option key={n} value={String(n)}>{tx('{n} 次', { n })}</option>)}
              <option value="0">{t('auto_09c4fc25')}</option>
            </select>
          </Field>

          <Field
            label={t('auto_4a9d9ebb')}
            hint={t('auto_3abdaa62')}
          >
            <select value={minGap} onChange={(e) => setMinGap(e.target.value)} className={selectClass}>
              <option value="">{tx('默认（{p}）', { p: describeMinutes(DEFAULT_MIN_SEND_GAP_MINUTES) })}</option>
              {GAP_OPTIONS.map((m) => <option key={m} value={String(m)}>{describeMinutes(m)}</option>)}
              <option value="0">{t('auto_204f25ff')}</option>
            </select>
          </Field>

          <Field
            label={t('auto_da447733')}
            hint={t('auto_bd8811f3')}
          >
            <select value={dailyCap} onChange={(e) => setDailyCap(e.target.value)} className={selectClass}>
              <option value="">{t('auto_17bdc5ff')}</option>
              {DAILY_CAP_OPTIONS.map((n) => <option key={n} value={String(n)}>{tx('{n} 次', { n })}</option>)}
            </select>
          </Field>

          <Field
            label={t('auto_1ff1c1bc')}
            hint={t('auto_b601e3e2')}
          >
            <select value={recurringStop} onChange={(e) => setRecurringStop(e.target.value)} className={selectClass}>
              <option value="">{tx('默认（{DEFAULT_RECURRING_STOP_AFTER} 次）', { DEFAULT_RECURRING_STOP_AFTER })}</option>
              {range(1, 10).map((n) => <option key={n} value={String(n)}>{tx('{n} 次', { n })}</option>)}
              <option value="0">{t('auto_8a796502')}</option>
            </select>
          </Field>

          <Field
            label={t('auto_87e01301')}
            hint={t('auto_4a469e06')}
          >
            <select value={maxTasks} onChange={(e) => setMaxTasks(e.target.value)} className={selectClass}>
              <option value="">{tx('默认（{DEFAULT_MAX_ACTIVE_TASKS} 次）', { DEFAULT_MAX_ACTIVE_TASKS })}</option>
              {range(1, MAX_ACTIVE_TASKS_CEILING).map((n) => <option key={n} value={String(n)}>{tx('{n} 次', { n })}</option>)}
            </select>
          </Field>
        </section>

        <section className="amsg-pacing-permissions" aria-label={t('auto_fc92bfcb')}>
          <h4>{t('auto_202f05e9')}</h4>
          <p className="amsg-pacing-hint">{t('auto_aad30fca')}</p>

          <div className="amsg-pacing-permission">
            <div className="amsg-pacing-row">
              <span>{t('auto_2ef174fc')}</span>
              <Switch size="sm" aria-label={t('auto_2ef174fc')} checked={allowRecurring} onChange={next => setAllowRecurring(next)} />
            </div>
            <p className="amsg-pacing-hint">{t('auto_4fc6b6b4')}</p>
              {willCancelRecurring ? (
                <p className="amsg-pacing-warning">{tx('TA 排过 {selfRecurringTaskCount} 次重复消息，保存后会一起取消。', { selfRecurringTaskCount })}</p>
              ) : null}
          </div>

          <div className="amsg-pacing-permission">
            <div className="amsg-pacing-row">
              <span>{t('auto_5b6118d1')}</span>
              <Switch size="sm" aria-label={t('auto_5b6118d1')} checked={allowForce} onChange={next => setAllowForce(next)} />
            </div>
            <p className="amsg-pacing-hint">{t('auto_47456102')}</p>
          </div>
        </section>
      </div>
    </Panel>
  );
};

export default React.memo(ActiveMsg2PacingModal);
