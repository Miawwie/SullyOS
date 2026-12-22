import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import type { ChatDraft } from './useChatDraft';

export const CHAT_AUTO_REPLY_DELAY_MS = 0;

interface Options {
    enabled: boolean;
    conversationId: string | null;
    active: boolean;
    blocked: boolean;
    draft?: ChatDraft;
    generating: boolean;
    onGenerate: () => void;
}

const newWork = () => ({ pending: false, sends: new Set<symbol>(), cancelVersion: 0 });

/** 只处理本次聊天实际发送的消息；历史加载、切角色和取消都不会补触发。 */
export function useChatAutoReply(options: Options) {
    const current = useRef(options);
    useLayoutEffect(() => { current.current = options; });
    const workRef = useRef(newWork());
    const [revision, refresh] = useReducer(n => n + 1, 0);

    // The composer owns its focus UI. Don't re-render the whole conversation
    // while the keyboard opens unless there is a countdown to pause or resume.
    const inputFocused = useRef(false);
    const onInputFocusChange = useCallback((focused: boolean) => {
        inputFocused.current = focused;
    }, []);

    const cancel = useCallback(() => {
        const work = workRef.current;
        work.pending = false;
        work.cancelVersion++;
        refresh();
    }, []);

    useLayoutEffect(() => {
        workRef.current = newWork();
        refresh();
        return () => { workRef.current = newWork(); };
    }, [options.conversationId, options.enabled, options.active]);

    // 手动闪电、重生成或其他生成入口已经接手时，取消尚未执行的自动回复。
    useLayoutEffect(() => {
        if (options.generating) cancel();
    }, [options.generating, cancel]);

    // 从发送开始就暂停计时，直到图片处理、落库和聊天刷新都结束。
    // 返回的完成函数绑定本次会话；切走或取消后，晚到的结果不会重新启动倒计时。
    const beginSend = useCallback((conversationId: string | null) => {
        if (!current.current.enabled || !current.current.active || conversationId !== current.current.conversationId) {
            return (_sent: boolean) => {};
        }
        const work = workRef.current;
        const token = Symbol();
        const version = work.cancelVersion;
        work.sends.add(token);
        refresh();
        return (sent: boolean) => {
            if (workRef.current !== work || !work.sends.delete(token)) return;
            if (sent && version === work.cancelVersion) work.pending = true;
            refresh();
        };
    }, []);

    useEffect(() => {
        const work = workRef.current;
        const latest = current.current;
        const ready = work.pending
            && work.sends.size === 0
            && latest.enabled
            && latest.active
            && !latest.blocked
            && !latest.generating;
        if (!ready) return;
        cancel();
        current.current.onGenerate();
    }, [revision, options.enabled, options.active, options.blocked, options.generating, options.conversationId, cancel]);

    return { seconds: null, beginSend, cancel, inputFocused, onInputFocusChange };
}
