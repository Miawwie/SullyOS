import { applyHeartbeatMomentReactions } from './emMomentsContext';

const STORAGE_KEY = 'sully_lilium_moments_backend_v1';
export interface MomentsBackendConfig { baseUrl: string; deviceId: string; deviceToken: string; deviceName: string }
const EMPTY: MomentsBackendConfig = { baseUrl: '', deviceId: '', deviceToken: '', deviceName: 'SullyOS' };

export const loadMomentsBackendConfig = (): MomentsBackendConfig => {
    try {
        return typeof localStorage === 'undefined' ? { ...EMPTY } :
            { ...EMPTY, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<MomentsBackendConfig>) };
    } catch { return { ...EMPTY }; }
};
const saveConfig = (value: MomentsBackendConfig) => {
    const next = { ...value, baseUrl: value.baseUrl.trim().replace(/\/+$/, '') };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
};
export const isMomentsBackendPaired = () => Boolean(loadMomentsBackendConfig().baseUrl && loadMomentsBackendConfig().deviceToken);
export const disconnectMomentsBackend = () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
};

async function request<T>(path: string, options: { method?: 'GET' | 'POST'; body?: unknown; auth?: boolean; config?: MomentsBackendConfig } = {}): Promise<T> {
    const config = options.config ?? loadMomentsBackendConfig();
    if (!config.baseUrl) throw new Error('Alamat Agent Backend belum diatur.');
    if (options.auth !== false && !config.deviceToken) throw new Error('Perangkat belum dipasangkan.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const response = await fetch(config.baseUrl + '/agent/v1' + path, {
            method: options.method ?? 'GET',
            headers: {
                ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                ...(options.auth === false ? {} : { Authorization: 'Bearer ' + config.deviceToken }),
            },
            body: options.body ? JSON.stringify(options.body) : undefined,
            signal: controller.signal,
        });
        const parsed = await response.json().catch(() => ({})) as { ok?: boolean; data?: T; error?: { message?: string } };
        if (!response.ok || parsed.ok === false) throw new Error(parsed.error?.message || 'Agent Backend HTTP ' + response.status);
        return parsed.data as T;
    } finally { clearTimeout(timer); }
}

export const pairMomentsBackend = async (baseUrl: string, code: string, deviceName = 'SullyOS') => {
    const config = { ...loadMomentsBackendConfig(), baseUrl: baseUrl.trim().replace(/\/+$/, '') };
    const result = await request<{ deviceId: string; deviceToken: string }>('/pair', {
        method: 'POST', body: { code, deviceName }, auth: false, config,
    });
    return saveConfig({ ...config, deviceId: result.deviceId, deviceToken: result.deviceToken, deviceName });
};

export const upsertMomentsBackendCharacter = (character: { charId: string; displayName: string }) =>
    request('/characters/upsert', { method: 'POST', body: { ...character, runtime: 'api' } });

export const putMomentsBackendSnapshot = (snapshot: { charId: string; schemaVersion: number; builtAt: string; payload: unknown }) =>
    request('/characters/snapshot', { method: 'POST', body: snapshot });

export interface MomentsBackendMessage {
    messageId: string;
    charId: string | null;
    kind: string;
    payload: Record<string, unknown>;
    createdAt: string;
}
export const readMomentsBackendInbox = () =>
    request<{ messages: MomentsBackendMessage[] }>('/outbox').then(result => result.messages);
export const ackMomentsBackendInbox = (messageIds: string[]) =>
    request<{ acked: number }>('/outbox/ack', { method: 'POST', body: { messageIds } });

export const pollMomentsBackendInbox = async (): Promise<number> => {
    if (!isMomentsBackendPaired()) return 0;
    const messages = await readMomentsBackendInbox();
    const handled: string[] = [];
    let applied = 0;
    for (const message of messages) {
        if (message.kind !== 'job_result' || message.payload?.type !== 'moment_reaction' || !message.charId) continue;
        const count = await applyHeartbeatMomentReactions(
            message.charId,
            message.messageId,
            message.payload.reactions,
            Date.parse(String(message.payload.createdAt || message.createdAt)) || Date.now(),
        );
        applied += count;
        handled.push(message.messageId);
    }
    if (handled.length) await ackMomentsBackendInbox(handled);
    return applied;
};
