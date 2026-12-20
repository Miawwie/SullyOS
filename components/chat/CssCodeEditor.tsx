import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowsOutSimple, CaretDown, CaretUp, Check, MagnifyingGlass, X } from '@phosphor-icons/react';
import { useLocalBackHandler } from '../../hooks/useLocalBackHandler';
import { portableCssImages } from '../../utils/cssImageAssets';
import { compactCssImages } from '../../utils/cssImagePlaceholders';
import {
    computeTextareaScrollTop,
    countCssLines,
    extractMatchSnippet,
    findMatchIndexFromCursor,
    searchCssCode,
    stepCssMatchIndex,
    type CssCodeMatch,
} from '../../utils/cssCodeSearch';
import { useModalOpenMarker } from '../../utils/modalOpenMarker';
import './CssCodeEditor.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

export type CssCodeEditorTone = 'light' | 'dark';

export interface CssCodeExpandModalProps {
    open: boolean;
    value: string;
    onChange: (value: string) => void;
    onClose: (selection?: [number, number]) => void;
    title?: string;
    placeholder?: string;
    disabled?: boolean;
    tone?: CssCodeEditorTone;
    focusSearchOnOpen?: boolean;
    initialSelection?: [number, number] | null;
    validationErrors?: string[];
}

function measureTextareaOffsetTop(textarea: HTMLTextAreaElement, text: string, start: number, end: number): number | null {
    if (typeof document === 'undefined' || typeof window === 'undefined') return null;
    if (textarea.clientWidth <= 0) return null;

    const style = window.getComputedStyle(textarea);
    const mirror = document.createElement('div');
    mirror.style.position = 'fixed';
    mirror.style.top = '0';
    mirror.style.left = '-9999px';
    mirror.style.visibility = 'hidden';
    mirror.style.pointerEvents = 'none';
    mirror.style.whiteSpace = 'pre-wrap';
    mirror.style.wordWrap = 'break-word';
    mirror.style.overflowWrap = 'break-word';
    mirror.style.boxSizing = 'border-box';
    mirror.style.width = `${textarea.clientWidth}px`;
    mirror.style.fontFamily = style.fontFamily;
    mirror.style.fontSize = style.fontSize;
    mirror.style.fontWeight = style.fontWeight;
    mirror.style.fontStyle = style.fontStyle;
    mirror.style.letterSpacing = style.letterSpacing;
    mirror.style.lineHeight = style.lineHeight;
    mirror.style.paddingTop = style.paddingTop;
    mirror.style.paddingRight = style.paddingRight;
    mirror.style.paddingBottom = style.paddingBottom;
    mirror.style.paddingLeft = style.paddingLeft;
    mirror.style.tabSize = style.tabSize;

    mirror.textContent = text.slice(0, start);
    const marker = document.createElement('span');
    marker.textContent = text.slice(start, end) || '\u200b';
    mirror.appendChild(marker);
    document.body.appendChild(mirror);
    try {
        return marker.offsetTop;
    } finally {
        mirror.remove();
    }
}

function scrollTextareaToMatch(
    textarea: HTMLTextAreaElement | null,
    text: string,
    match: CssCodeMatch,
    focusEditor: boolean,
): void {
    if (!textarea) return;
    const style = typeof window !== 'undefined' ? window.getComputedStyle(textarea) : null;
    const lineHeight = style ? parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 14) * 1.65 : 22;
    const paddingTop = style ? parseFloat(style.paddingTop) || 0 : 0;

    const measuredTop = measureTextareaOffsetTop(textarea, text, match.start, match.end);
    const targetTop =
        measuredTop !== null && (measuredTop > 0 || match.start === 0)
            ? Math.max(0, Math.round(measuredTop - textarea.clientHeight / 3))
            : computeTextareaScrollTop(text, match.start, lineHeight, textarea.clientHeight, paddingTop);

    if (focusEditor) {
        textarea.focus({ preventScroll: true });
        try {
            textarea.setSelectionRange(match.start, match.end);
        } catch {
            // Ignore selection errors in non-interactive or hidden states.
        }
    }
    textarea.scrollTop = targetTop;
    if (focusEditor && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
            textarea.scrollTop = targetTop;
        });
    }
}

export function CssCodeExpandModal({
    open,
    value,
    onChange,
    onClose,
    title = 'CSS 代码',
    placeholder,
    disabled,
    tone = 'light',
    focusSearchOnOpen = false,
    initialSelection = null,
    validationErrors,
}: CssCodeExpandModalProps) {
  const { t } = useLanguage();
    const compact = useMemo(() => compactCssImages(value), [value]);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const editorRef = useRef<HTMLTextAreaElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const cursorRef = useRef<number>(0);

    const [query, setQuery] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const [notice, setNotice] = useState('');

    const searchResult = useMemo(() => searchCssCode(compact.text, query), [compact.text, query]);
    const { matches, truncated } = searchResult;
    const lineCount = useMemo(() => countCssLines(compact.text), [compact.text]);

    const safeActiveIndex =
        matches.length === 0
            ? -1
            : activeIndex >= 0 && activeIndex < matches.length
                ? activeIndex
                : 0;
    const activeMatch = safeActiveIndex >= 0 ? matches[safeActiveIndex] : null;
    const activeSnippet = useMemo(
        () => (activeMatch ? extractMatchSnippet(compact.text, activeMatch) : null),
        [compact.text, activeMatch],
    );

    const handleClose = useCallback(() => {
        const editor = editorRef.current;
        const selection: [number, number] | undefined =
            editor ? [editor.selectionStart, editor.selectionEnd] : undefined;
        dialogRef.current?.close?.();
        onClose(selection);
    }, [onClose]);

    const handleBackOrEscape = useCallback(() => {
        if (typeof document !== 'undefined' && document.activeElement === searchInputRef.current) {
            searchInputRef.current?.blur();
            dialogRef.current?.focus({ preventScroll: true });
            return true;
        }
        handleClose();
        return true;
    }, [handleClose]);

    useLocalBackHandler(handleBackOrEscape, 45, open);
    useModalOpenMarker(open);

    useLayoutEffect(() => {
        if (!open) return;
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (!dialog.open) {
            if (typeof dialog.showModal === 'function') {
                try {
                    dialog.showModal();
                } catch {
                    dialog.setAttribute('open', '');
                }
            } else {
                dialog.setAttribute('open', '');
            }
        }

        const editor = editorRef.current;
        if (editor && initialSelection) {
            const max = compact.text.length;
            const start = Math.max(0, Math.min(initialSelection[0], max));
            const end = Math.max(start, Math.min(initialSelection[1], max));
            cursorRef.current = start;
            if (!focusSearchOnOpen && !disabled) {
                editor.focus({ preventScroll: true });
                try {
                    editor.setSelectionRange(start, end);
                } catch {
                    // Ignore selection failure on mount.
                }
            }
        } else {
            cursorRef.current = 0;
        }

        if (focusSearchOnOpen) {
            searchInputRef.current?.focus({ preventScroll: true });
            searchInputRef.current?.select();
        } else if (editor && !disabled) {
            if (typeof document === 'undefined' || document.activeElement !== editor) {
                editor.focus({ preventScroll: true });
            }
        } else {
            dialog.focus({ preventScroll: true });
        }

        return () => {
            if (dialog.open) {
                dialog.close?.();
            }
        };
        // Only run mount/open setup when `open` transitions.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useEffect(() => {
        if (!open) {
            setNotice('');
        }
    }, [open]);

    const jumpToIndex = useCallback(
        (nextIndex: number, focusEditor: boolean) => {
            if (nextIndex < 0 || nextIndex >= matches.length) {
                setActiveIndex(-1);
                return;
            }
            const match = matches[nextIndex];
            setActiveIndex(nextIndex);
            cursorRef.current = match.start;
            scrollTextareaToMatch(editorRef.current, compact.text, match, focusEditor);
        },
        [compact.text, matches],
    );

    const handleQueryChange = (nextQuery: string) => {
        setQuery(nextQuery);
        if (!nextQuery) {
            setActiveIndex(-1);
            return;
        }
        const nextResult = searchCssCode(compact.text, nextQuery);
        if (nextResult.matches.length === 0) {
            setActiveIndex(-1);
            return;
        }
        const nearest = findMatchIndexFromCursor(nextResult.matches, cursorRef.current, 1);
        setActiveIndex(nearest);
        const match = nextResult.matches[nearest];
        scrollTextareaToMatch(editorRef.current, compact.text, match, false);
    };

    const stepMatch = (delta: 1 | -1, focusEditor: boolean) => {
        if (matches.length === 0) return;
        const base = safeActiveIndex;
        const nextIndex = stepCssMatchIndex(matches.length, base, delta);
        jumpToIndex(nextIndex, focusEditor);
    };

    const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
        if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'f') {
            event.preventDefault();
            event.stopPropagation();
            searchInputRef.current?.focus({ preventScroll: true });
            searchInputRef.current?.select();
        }
    };

    const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (matches.length === 0) return;
            if (matches.length === 1) {
                jumpToIndex(0, true);
                return;
            }
            stepMatch(event.shiftKey ? -1 : 1, false);
        }
    };

    if (!open || typeof document === 'undefined') return null;

    const showImageFooter = compact.count > 0 || value.includes('blobref:');

    return createPortal(
        <dialog
            ref={dialogRef}
            className="css-code-dialog"
            data-tone={tone}
            tabIndex={-1}
            aria-label={t('auto_ca12ddbc').split('{title}').join(String(title))}
            onKeyDown={handleDialogKeyDown}
            onClick={event => {
                if (event.target === dialogRef.current) {
                    handleClose();
                }
            }}
            onCancel={event => {
                event.preventDefault();
                event.stopPropagation();
                handleBackOrEscape();
            }}
        >
            <div className="css-code-dialog-shell">
                <header className="css-code-dialog-header">
                    <div className="css-code-dialog-heading">
                        <h2>{title}</h2>
                        <small>{lineCount > 0 ? t('auto_c94a1d26').split('{lineCount}').join(String(lineCount)).split('{length}').join(String(compact.text.length)) : t('auto_617ab561')}</small>
                    </div>
                    <button type="button" className="css-code-dialog-close" onClick={handleClose}>
                        <Check size={16} weight="bold" aria-hidden="true" />
                        <span>{t('auto_5d581564')}</span>
                    </button>
                </header>

                <div className="css-code-search-bar" role="search" aria-label={t('auto_dd91ed38').split('{title}').join(String(title))}>
                    <div className="css-code-search-field">
                        <MagnifyingGlass size={15} aria-hidden="true" />
                        <input
                            ref={searchInputRef}
                            type="search"
                            value={query}
                            onChange={event => handleQueryChange(event.target.value)}
                            onKeyDown={handleSearchKeyDown}
                            placeholder={t('auto_aeb384a0')}
                            aria-label={t('auto_e62407a6')}
                            spellCheck={false}
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="off"
                        />
                        {query && (
                            <button
                                type="button"
                                className="css-code-search-clear"
                                aria-label={t('auto_2a73ffdf')}
                                onClick={() => {
                                    handleQueryChange('');
                                    searchInputRef.current?.focus({ preventScroll: true });
                                }}
                            >
                                <X size={13} aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {query && (
                        <span className="css-code-search-count" data-empty={matches.length === 0 ? 'true' : undefined} role="status">
                            {matches.length > 0 ? `${safeActiveIndex + 1} / ${matches.length}${truncated ? '+' : ''}` : t('auto_cd8c79d5')}
                        </span>
                    )}

                    <button
                        type="button"
                        className="css-code-search-nav"
                        disabled={matches.length === 0}
                        aria-label={t('auto_97957c22')}
                        title={t('auto_d944594d')}
                        onClick={() => stepMatch(-1, true)}
                    >
                        <CaretUp size={16} aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        className="css-code-search-nav"
                        disabled={matches.length === 0}
                        aria-label={t('auto_eebc3a2a')}
                        title={t('auto_cfd18c34')}
                        onClick={() => stepMatch(1, true)}
                    >
                        <CaretDown size={16} aria-hidden="true" />
                    </button>
                </div>

                {activeSnippet && activeMatch && (
                    <button
                        type="button"
                        className="css-code-match-strip"
                        onClick={() => jumpToIndex(safeActiveIndex, true)}
                        title={t('auto_f2a1b3a9')}
                    >
                        <span className="css-code-match-line">{tx('第 {line} 行', { line: activeSnippet.line })}</span>
                        <span className="css-code-match-snippet">
                            {activeSnippet.before}
                            <mark>{activeSnippet.hit}</mark>
                            {activeSnippet.after}
                        </span>
                        <span className="css-code-match-jump">{t('auto_84476c81')}</span>
                    </button>
                )}

                <textarea
                    ref={editorRef}
                    className="css-code-dialog-textarea"
                    aria-label={t('auto_f9c3fae4').split('{title}').join(String(title))}
                    value={compact.text}
                    placeholder={placeholder}
                    disabled={disabled}
                    spellCheck={false}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    onSelect={event => {
                        cursorRef.current = event.currentTarget.selectionStart;
                    }}
                    onChange={event => {
                        cursorRef.current = event.target.selectionStart;
                        onChange(compact.expand(event.target.value));
                    }}
                />

                {validationErrors && validationErrors.length > 0 && (
                    <div className="css-code-dialog-errors" role="alert">
                        {validationErrors.map((err, index) => (
                            <p key={`${err}-${index}`}>{err}</p>
                        ))}
                    </div>
                )}

                {showImageFooter && (
                    <footer className="css-code-dialog-footer">
                        <p>{t('auto_ff025663')}</p>
                        <div className="flex items-center gap-2">
                            {notice && <span role="status">{notice}</span>}
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(await portableCssImages(value));
                                        setNotice(t('auto_cae318ea'));
                                    } catch {
                                        setNotice(t('auto_3dc0a8d9'));
                                    }
                                }}
                            >{t('auto_b92682f4')}</button>
                        </div>
                    </footer>
                )}
            </div>
        </dialog>,
        document.body,
    );
}

export interface CssCodeEditorProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
    value: string;
    onChange: (value: string) => void;
    title?: string;
    tone?: CssCodeEditorTone;
    validationErrors?: string[];
}

export default function CssCodeEditor({
    value,
    onChange,
    title,
    tone = 'light',
    validationErrors,
    ...props
}: CssCodeEditorProps) {
  const { t } = useLanguage();
    const compact = useMemo(() => compactCssImages(value), [value]);
    const lineCount = useMemo(() => countCssLines(compact.text), [compact.text]);
    const [notice, setNotice] = useState('');
    const [expandState, setExpandState] = useState<{ open: boolean; focusSearch: boolean }>({ open: false, focusSearch: false });

    const inlineRef = useRef<HTMLTextAreaElement>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const selectionRef = useRef<[number, number] | null>(null);

    const modalTitle = title || (typeof props['aria-label'] === 'string' && props['aria-label']) || 'CSS 代码';

    const openExpanded = (focusSearch: boolean, button: HTMLButtonElement | null) => {
        triggerRef.current = button;
        setExpandState({ open: true, focusSearch });
    };

    const handleExpandedClose = useCallback((selection?: [number, number]) => {
        setExpandState({ open: false, focusSearch: false });
        if (selection) {
            selectionRef.current = selection;
        }
        triggerRef.current?.focus({ preventScroll: true });
    }, []);

    return (
        <div className="css-code-editor">
            <div className="css-code-toolbar">
                {lineCount > 0 && <span className="css-code-meta">{tx('共 {lineCount} 行', { lineCount })}</span>}
                <div className="css-code-toolbar-actions">
                    <button
                        type="button"
                        className="css-code-toolbar-btn"
                        disabled={props.disabled}
                        aria-label={t('auto_30a7573c').split('{modalTitle}').join(String(modalTitle))}
                        onClick={event => openExpanded(true, event.currentTarget)}
                    >
                        <MagnifyingGlass size={14} aria-hidden="true" />
                        <span>{t('auto_f0409080')}</span>
                    </button>
                    <button
                        type="button"
                        className="css-code-toolbar-btn"
                        disabled={props.disabled}
                        aria-label={t('auto_dde745c7').split('{modalTitle}').join(String(modalTitle))}
                        onClick={event => openExpanded(false, event.currentTarget)}
                    >
                        <ArrowsOutSimple size={14} aria-hidden="true" />
                        <span>{t('auto_d7f48a05')}</span>
                    </button>
                </div>
            </div>

            <textarea
                ref={inlineRef}
                {...props}
                value={compact.text}
                onSelect={event => {
                    selectionRef.current = [event.currentTarget.selectionStart, event.currentTarget.selectionEnd];
                    props.onSelect?.(event);
                }}
                onChange={event => {
                    selectionRef.current = [event.target.selectionStart, event.target.selectionEnd];
                    onChange(compact.expand(event.target.value));
                }}
            />

            {(compact.count > 0 || value.includes('blobref:')) && (
                <div className="css-code-image-bar">
                    <p>{t('auto_5debac0f')}</p>
                    <button
                        type="button"
                        disabled={props.disabled}
                        onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(await portableCssImages(value));
                                setNotice(t('auto_cae318ea'));
                            } catch {
                                setNotice(t('auto_3dc0a8d9'));
                            }
                        }}
                    >{t('auto_b92682f4')}</button>
                    {notice && <p role="status">{notice}</p>}
                </div>
            )}

            <CssCodeExpandModal
                open={expandState.open}
                value={value}
                onChange={onChange}
                onClose={handleExpandedClose}
                title={modalTitle}
                placeholder={props.placeholder}
                disabled={props.disabled}
                tone={tone}
                focusSearchOnOpen={expandState.focusSearch}
                initialSelection={selectionRef.current}
                validationErrors={validationErrors}
            />
        </div>
    );
}
