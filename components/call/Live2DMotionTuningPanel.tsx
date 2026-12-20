import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CaretLeft, CaretRight, Check, Minus, Play, Plus, Stop } from '@phosphor-icons/react';
import { describeLive2DParameter } from '../../utils/live2dParameterSemantics';
import type { MotionTuningEdit, MotionTuningTimeline } from '../../utils/live2dMotionTuning';
import './live2dMotionTuning.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Props {
  timeline: MotionTuningTimeline;
  time: number;
  playing: boolean;
  dirty: boolean;
  error: string;
  onSeek: (time: number) => void;
  onEdit: (edit: MotionTuningEdit) => boolean;
  onPlay: () => void;
  onBack: () => void;
  onApply: () => void;
}

type Track = MotionTuningTimeline['tracks'][number];
const displayNumber = (value: number) => String(Number(value.toPrecision(7)));

function closestKey(track: Track, time: number) {
  return track.keys.reduce((best, key, i) =>
    Math.abs(key.time - time) < Math.abs(track.keys[best].time - time) ? i : best, 0);
}

function partName(track: Track) {
  const semantics = describeLive2DParameter(track.id);
  const name = track.parameter.name?.trim();
  if (/^Param(?:Angle[XYZ]|BodyAngle[XYZ]|Eye[LR](?:Open|Smile)|EyeBall[XY]|Brow[LR](?:Y|Angle|Form)|Mouth(?:Form|OpenY)|Cheek|Breath)$/.test(track.id)) return semantics.label;
  return name && name !== track.id ? name : semantics.area === 'other' ? track.id : semantics.label;
}

/** Preserve incomplete decimal input until the user commits. Esc leaves the value untouched. */
function NumberField({ label, value, unit, disabled = false, onChange, onPending }: {
  label: string; value: number; unit?: string; disabled?: boolean; onChange: (value: number) => void; onPending: (pending: boolean) => void;
}) {
  const [entry, setEntry] = useState<string>();
  const cancel = useRef(false);
  return <label className="motion-tune__number">
    <input type="number" step="any" inputMode="decimal" aria-label={label} disabled={disabled}
      value={entry ?? displayNumber(value)} onFocus={event => event.currentTarget.select()}
      onChange={event => { setEntry(event.currentTarget.value); onPending(event.currentTarget.value !== ''); }}
      onBlur={() => {
        if (!cancel.current && entry !== undefined && entry.trim()) onChange(Number(entry));
        cancel.current = false;
        setEntry(undefined);
        onPending(false);
      }}
      onKeyDown={event => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        cancel.current = event.key === 'Escape';
        event.currentTarget.blur();
      }} />
    {unit && <span aria-hidden="true">{unit}</span>}
  </label>;
}

function TuningRange({ label, value, min, max, disabled, onChange }: {
  label: string; value: number; min: number; max: number; disabled: boolean; onChange: (value: number) => void;
}) {
  const dragging = useRef<number | null>(null);
  const readPointer = (event: React.PointerEvent<HTMLInputElement>) => {
    const range = event.currentTarget;
    const bounds = range.getBoundingClientRect();
    const host = range.closest('.live2d-action-settings');
    const transform = host && getComputedStyle(host).transform;
    const rotated = !!transform && transform !== 'none' && new DOMMatrixReadOnly(transform).b > .5;
    const distance = rotated ? event.clientY - bounds.top : event.clientX - bounds.left;
    const length = rotated ? bounds.height : bounds.width;
    // Native thumbs stop one radius short of the edge at either end of the track.
    const fraction = Math.max(0, Math.min(1, (distance - 8) / Math.max(1, length - 16)));
    const decimals = Math.max(0, Math.min(12, Math.ceil(-Math.log10((max - min) / 600))));
    const number = Number((min + fraction * (max - min)).toFixed(decimals));
    onChange(fraction === 0 ? min : fraction === 1 ? max : Math.max(min, Math.min(max, number)));
  };
  return <input type="range" aria-label={label} disabled={disabled} min={min} max={max} step="any" value={value}
    onChange={event => onChange(event.currentTarget.valueAsNumber)}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      dragging.current = event.pointerId;
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      readPointer(event);
    }}
    onPointerMove={event => { if (event.pointerId === dragging.current) readPointer(event); }}
    onLostPointerCapture={() => { dragging.current = null; }} />;
}

function KeyTimeline({ track, duration, index, select }: {
  track: Track; duration: number; index: number; select: (index: number) => void;
}) {
  const { t } = useLanguage();
  const svg = useRef<SVGSVGElement>(null);
  const { min, max, defaultValue } = track.parameter;
  const values = track.keys.map(key => key.value);
  const [initial] = useState(() => ({ min: Math.min(defaultValue, ...values), max: Math.max(defaultValue, ...values) }));
  const low = Math.min(initial.min, ...values), high = Math.max(initial.max, ...values);
  const pad = Math.max((high - low) * .15, (max - min) * .015);
  const x = (time: number) => 6 + 288 * time / duration;
  const y = (value: number) => 48 - 44 * (value - low + pad) / (high - low + 2 * pad);
  const points = track.keys.map(key => x(key.time) + ',' + y(key.value)).join(' ');
  return <div className="motion-tune__curve" role="slider" aria-label={t('auto_e3be8c3d')} tabIndex={0}
    aria-valuemin={1} aria-valuemax={track.keys.length} aria-valuenow={index + 1}
    aria-valuetext={'第 ' + (index + 1) + ' 帧，' + displayNumber(track.keys[index].time) + ' 秒'}
    onKeyDown={event => {
      const targets: Record<string, number> = { Home: 0, End: track.keys.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1,
        ArrowDown: index - 1, ArrowUp: index + 1 };
      const destination = targets[event.key];
      if (destination === undefined) return;
      event.preventDefault();
      select(Math.max(0, Math.min(track.keys.length - 1, destination)));
    }}
    onClick={event => {
      const matrix = svg.current?.getScreenCTM();
      if (!matrix || !svg.current) return;
      const point = svg.current.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      // Matrix coordinates also work when the whole phone editor is rotated by CSS.
      const time = (point.matrixTransform(matrix.inverse()).x - 6) / 288 * duration;
      select(closestKey(track, time));
    }}>
    <svg ref={svg} viewBox="0 0 300 52" preserveAspectRatio="none" aria-hidden="true">
      <path className="motion-tune__grid" d="M78 0v52 M150 0v52 M222 0v52" />
      <line className="motion-tune__origin" x1="0" x2="300" y1={y(defaultValue)} y2={y(defaultValue)} />
      <polyline className="motion-tune__line" points={points} />
      <line className="motion-tune__cursor" x1={x(track.keys[index].time)} x2={x(track.keys[index].time)} y1="0" y2="52" />
      {track.keys.map((key, i) => <circle key={i} cx={x(key.time)} cy={y(key.value)}
        className={i === index ? 'motion-tune__point is-selected' : 'motion-tune__point'} r={i === index ? 4.4 : 2.3} />)}
    </svg>
  </div>;
}

export function Live2DMotionTuningPanel({ timeline, time, playing, dirty, error, onSeek, onEdit, onPlay, onBack, onApply }: Props) {
  const { t } = useLanguage();
  const [trackId, setTrackId] = useState(timeline.tracks[0].id);
  const [pendingNumber, setPendingNumber] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const track = timeline.tracks.find(row => row.id === trackId) ?? timeline.tracks[0];
  const initialSeek = useRef(false);
  useEffect(() => {
    if (initialSeek.current) return;
    initialSeek.current = true;
    heading.current?.focus({ preventScroll: true });
    // Begin at the most visible change; the endpoints of a one-shot are locked.
    const deviation = (value: number) => Math.abs(value - track.parameter.defaultValue);
    const peak = track.keys.reduce((best, key) => deviation(key.value) > deviation(best.value) ? key : best);
    onSeek(peak.time);
  }, [onSeek, track]);

  const index = closestKey(track, time);
  const frame = track.keys[index];
  const previous = track.keys[index - 1], next = track.keys[index + 1];
  const endpoint = !previous || !next;
  const valueLocked = endpoint && !timeline.loop;
  const { min, max } = track.parameter;
  const timeStep = previous && next ? Math.min(.01, (next.time - previous.time) / 200) : .01;
  const firstTime = previous ? Math.min(frame.time, previous.time + timeStep) : 0;
  const lastTime = next ? Math.max(frame.time, next.time - timeStep) : timeline.duration;
  const select = (i: number) => onSeek(track.keys[i].time);
  const edit = (command: MotionTuningEdit, seek: number) => {
    if (onEdit(command)) onSeek(seek);
  };
  const changeTime = (value: number) => edit({ type: 'key', id: track.id, index, time: value }, value);
  const changeValue = (value: number) => edit({ type: 'key', id: track.id, index, value }, frame.time);
  const names = timeline.tracks.map(partName);
  const nameCounts = new Map<string, number>();
  for (const name of names) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  const totalFrames = timeline.tracks.reduce((total, row) => total + row.keys.length, 0);

  return <section className="motion-tune" aria-label={t('auto_928d651b')}>
    <header className="motion-tune__toolbar">
      <button type="button" className="motion-tune__icon" aria-label={t('auto_22a28d9d')} title={t('auto_22a28d9d')} onClick={onBack}><ArrowLeft size={17} /></button>
      <h3 ref={heading} tabIndex={-1}>{t('auto_a63da627')}</h3>
      <button type="button" className="motion-tune__play" aria-label={playing ? t('auto_151cce84') : t('auto_38899326')} title={playing ? t('auto_151cce84') : t('auto_38899326')}
        onClick={playing ? () => onSeek(frame.time) : onPlay}>
        {playing ? <Stop size={13} weight="fill" /> : <Play size={13} weight="fill" />}
        <span>{playing ? t('auto_a17f70a8') : t('auto_6d796ca7')}</span>
      </button>
      <button type="button" className="motion-tune__apply" disabled={(!dirty || !!error) && !pendingNumber} aria-label={t('auto_23f1d13d')} onClick={onApply}>
        <Check size={15} weight="bold" />{t('auto_4562024d')}</button>
    </header>
    <div className="motion-tune__body">
      <div className="motion-tune__settings">
        <label className="motion-tune__track"><span>{t('auto_c6065ee9')}</span>
          <select aria-label={t('auto_dc1b65d6')} value={track.id} title={[track.parameter.name, track.id].filter(Boolean).join(' · ')} onChange={event => {
            const row = timeline.tracks.find(item => item.id === event.currentTarget.value);
            if (row) { setTrackId(row.id); onSeek(row.keys[closestKey(row, time)].time); }
          }}>
            {timeline.tracks.map((row, i) => <option key={row.id} value={row.id}>
              {names[i]}{(nameCounts.get(names[i]) ?? 0) > 1 ? ' · ' + row.id : ''}
            </option>)}
          </select>
        </label>
        <div className="motion-tune__duration"><span>{t('auto_f4893f31')}</span>
          <NumberField label={t('auto_60744acb')} value={timeline.duration} unit={tx('秒')} onPending={setPendingNumber}
            onChange={duration => onEdit({ type: 'duration', duration })} />
        </div>
      </div>
      <KeyTimeline key={track.id} track={track} duration={timeline.duration} index={index} select={select} />
      <div className="motion-tune__frame-nav" aria-label={t('auto_37658058')}>
        <button type="button" className="motion-tune__icon" aria-label={t('auto_9ebe7f55')} title={t('auto_9ebe7f55')} disabled={!previous} onClick={() => select(index - 1)}><CaretLeft size={15} /></button>
        <span><span className="motion-tune__key-label">{t('auto_2ef65891')}</span>{t('auto_63917a8d')}{' '}<b>{index + 1}</b><span className="motion-tune__muted"> / {track.keys.length}</span></span>
        <button type="button" className="motion-tune__icon" aria-label={t('auto_95bf138d')} title={t('auto_95bf138d')} disabled={!next} onClick={() => select(index + 1)}><CaretRight size={15} /></button>
        <span className="motion-tune__spacer" />
        <button type="button" className="motion-tune__icon" aria-label={t('auto_56961270')} title={t('auto_11ac79a5')} disabled={track.keys.length >= 96 || totalFrames >= 512} onClick={() => {
          const middle = (frame.time + (next ?? previous).time) / 2;
          edit({ type: 'insert', id: track.id, time: middle }, middle);
        }}><Plus size={16} /></button>
        <button type="button" className="motion-tune__icon" aria-label={t('auto_2effa774')} title={t('auto_8e2c646b')} disabled={endpoint} onClick={() => {
          if (previous) edit({ type: 'remove', id: track.id, index }, previous.time);
        }}><Minus size={16} /></button>
      </div>
      <div className="motion-tune__fields">
        <div className="motion-tune__field">
          <span>{t('auto_29ce50b8')}</span>
          <TuningRange label={t('auto_f46c6654')} disabled={valueLocked} min={min} max={max}
            value={frame.value} onChange={changeValue} />
          <NumberField key={track.id + '-value-' + index} label={t('auto_3eb91936')} value={frame.value} disabled={valueLocked} onChange={changeValue} onPending={setPendingNumber} />
        </div>
        <div className="motion-tune__field">
          <span>{t('auto_89b4aa63')}</span>
          <TuningRange label={t('auto_8e143d53')} disabled={endpoint} min={firstTime} max={lastTime}
            value={frame.time} onChange={changeTime} />
          <NumberField key={track.id + '-time-' + index} label={t('auto_e222e25b')} value={frame.time} disabled={endpoint} unit={tx('秒')} onChange={changeTime} onPending={setPendingNumber} />
        </div>
      </div>
      {endpoint && <p className="motion-tune__hint">{valueLocked ? t('auto_6c7ae815') : t('auto_cf1eba0d')}</p>}
      {error && <p className="motion-tune__error" role="alert">{error}</p>}
    </div>
  </section>;
}
