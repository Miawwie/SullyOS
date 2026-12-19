import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { COMPANION_STAGES, overlapMs, type CompanionDebugStore, type CompanionDebugRequest, type CompanionDebugTurn, type CompanionStage } from '../../utils/companion/debug';
import { useLanguage } from '../../context/LanguageContext';

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
const statusText = { running: '进行中', done: '结束', cancelled: '已打断', error: '出错', skipped: '跳过' };

function RequestPrompt({ request, title }: { request?: CompanionDebugRequest; title: string }) {
  const { t } = useLanguage();
  const body = useMemo(() => request ? JSON.parse(request.body) : undefined, [request?.body]);
  const counts = useMemo(() => body ? {
    bytes: new TextEncoder().encode(request!.body).length,
    text: body.messages.reduce((sum: number, message: { content: unknown }) => sum + (typeof message.content === 'string'
      ? message.content.length : Array.isArray(message.content) ? message.content.reduce((n: number, part: any) => n + (part.type === 'text' ? String(part.text ?? '').length : 0), 0) : 0), 0),
  } : undefined, [body]);
  const [copied, setCopied] = useState('');
  useEffect(() => setCopied(''), [request?.body]);
  if (!request) return <p className="companion-debug-note">{title}：尚未提交请求。</p>;
  return <details className="companion-debug-prompt">
    <summary>{title} · 实际请求提示词 · {body.messages.length} 条</summary>
    <p>模型：{body.model} · {body.stream ? t('auto_e4d8c16c') : t('auto_837bee64')} · temperature {body.temperature} · max_tokens {body.max_tokens ?? t('auto_8c577dc7')}</p>
    <p>文本 {counts!.text.toLocaleString()} 字符 · 请求体 {(counts!.bytes / 1024).toFixed(1)} KiB（含附图编码；不是 Token 数）</p>
    <p>传输层响应：{request.headers ? `提交后 ${seconds(request.headers.at - request.submitted)} · HTTP ${request.headers.status} · ${request.headers.streaming ? '流式响应' : '整包响应'}` : t('auto_533474f0')}；收到响应头不代表已生成正文。</p>
    <p>提交于 +{seconds(request.submitted)}；首段正文：{request.firstDelta === undefined ? t('auto_3a4a0b79') : t('auto_e88b4575').split('{p}').join(String(seconds(request.firstDelta - request.submitted)))}</p>
    <button type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(request.body); setCopied('已复制请求体'); }
      catch { setCopied('复制失败，可选中下方文字复制'); }
    }}>{t('auto_10d7c88f')}</button><span role="status">{copied}</span>
    {body.messages.map((message: { role: string; content: unknown }, index: number) => <details key={index} className="companion-debug-message">
      <summary>{index + 1}. {message.role} · {typeof message.content === 'string' ? message.content.length : JSON.stringify(message.content)?.length ?? 0} 字符</summary>
      <pre>{typeof message.content === 'string' ? message.content : JSON.stringify(message.content, null, 2)}</pre>
    </details>)}
    {request.response !== undefined && <details className="companion-debug-message"><summary>{t('auto_f9d3ab47')}</summary><pre>{request.response}</pre></details>}
  </details>;
}

function TurnDetails({ turn, elapsed }: { turn: CompanionDebugTurn; elapsed: number }) {
  const { t } = useLanguage();
  const total = Math.max(1, turn.end ?? elapsed);
  const recallOverlap = overlapMs(turn.stages.quick_request, turn.stages.memory, total);
  const audioOverlap = overlapMs(turn.stages.quick_audio, turn.stages.full_request, total);
  const quickEnd = turn.delivery.quick?.end;
  const fullStart = turn.stages.full_audio?.start;
  const audioGap = turn.delivery.quick?.mode === 'audio' && turn.delivery.full?.mode === 'audio' && quickEnd !== undefined && fullStart !== undefined
    ? Math.max(0, fullStart - quickEnd) : undefined;
  const textMode = turn.delivery.quick?.mode === 'text' || turn.delivery.full?.mode === 'text';
  const unavailableAudio = textMode ? '不适用（文字模式）' : turn.status === 'running' ? '等待实际出声' : '未完成两段语音播放';
  return <>
    <p className="companion-debug-input">{turn.input}</p>
    {turn.quickEnabled ? <p className="companion-debug-metrics">短回复 × 召回重叠：{turn.stages.memory?.status === 'skipped' ? t('auto_e5b43709') : recallOverlap === undefined ? t('auto_6f1f7c4c') : seconds(recallOverlap)}<br/>
      a 播放 × a′ 生成重叠：{audioOverlap === undefined ? unavailableAudio : seconds(audioOverlap)}<br/>
      两段语音衔接空隙：{audioGap === undefined ? unavailableAudio : seconds(audioGap)}
    </p> : <p className="companion-debug-metrics">{t('auto_19ca51c5')}</p>}
    <p className="companion-debug-note">{t('auto_544b45d9')}</p>
    <div className="companion-debug-table-wrap">
      <table className="companion-debug-table"><caption>本轮时间线 · 0 → {seconds(total)} · {statusText[turn.status]}</caption>
        <thead><tr><th>{t('auto_9f832ea8')}</th><th>{t('auto_27e6e39a')}</th><th>{t('auto_7972fdff')}</th><th>{t('auto_a9704e19')}</th></tr></thead>
        <tbody>{(Object.keys(COMPANION_STAGES) as CompanionStage[]).map(key => {
          const span = turn.stages[key];
          if (!span) return null;
          const end = span.end ?? total;
          return <tr key={key} data-stage={key} data-state={span.status}>
            <th scope="row"><span>{COMPANION_STAGES[key]}</span>
              <span className="companion-debug-track"><i style={{ left: `${span.start / total * 100}%`, width: `${Math.max(0, end - span.start) / total * 100}%` }}/></span>
              <small>{statusText[span.status]}{span.note ? ` · ${span.note}` : ''}</small>
            </th>
            <td>{seconds(span.start)}</td><td>{span.end === undefined ? '—' : seconds(span.end)}</td><td>{seconds(end - span.start)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!turn.stages.memory && <p className="companion-debug-note">记忆召回：{turn.status === 'running' ? t('auto_d5261453') : t('auto_ea4d675f')}。</p>}
    <p className="companion-debug-note">{t('auto_42ba0659')}</p>
    {turn.quickEnabled && <RequestPrompt key={`quick-${turn.id}`} request={turn.requests.quick} title={t('auto_fde83d19')}/>}
    <RequestPrompt key={`full-${turn.id}`} request={turn.requests.full} title={t('auto_22b87ba2')}/>
    <p className="companion-debug-note">{t('auto_6830408a')}</p>
  </>;
}

export function CompanionDebugPanel({ store }: { store: CompanionDebugStore }) {
  const { t } = useLanguage();
  const turns = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [selected, setSelected] = useState('latest');
  const [now, setNow] = useState(() => store.now());
  const turn = (selected === 'latest' ? undefined : turns.find(item => String(item.id) === selected)) ?? turns.at(-1);
  useEffect(() => {
    if (turn?.status !== 'running') return;
    setNow(store.now());
    const timer = setInterval(() => setNow(store.now()), 200);
    return () => clearInterval(timer);
  }, [turn?.id, turn?.status, store]);
  return <div className="companion-debug" aria-label={t('auto_afd18482')}>
    <div className="companion-debug-body">
      {!!turns.length && <label>{t('auto_e7d6d88c')}{' '}<select aria-label={t('auto_97485de9')} value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="latest">{t('auto_09b65e09')}</option>
        {[...turns].reverse().map(item => <option key={item.id} value={item.id}>第 {item.id} 轮 · {statusText[item.status]} · {item.input.slice(0, 20)}</option>)}
      </select></label>}
      {turn ? <TurnDetails turn={turn} elapsed={Math.max(0, now - turn.origin, store.now() - turn.origin)}/> : <p>{t('auto_9aa41282')}</p>}
    </div>
  </div>;
}
