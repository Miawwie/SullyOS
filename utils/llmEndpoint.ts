export type LlmApiType = 'openai' | 'anthropic';

/** Per-call observations, including reads performed inside a transport adapter. */
export interface LlmResponseInfo {
    status?: number;
    bodyRead?: boolean;
}
export interface LlmRequestInit extends RequestInit {
    /** Unsaved base explicitly being tested in the main model settings. */
    __sullySettingsModelBase?: string;
    __sullyResponseInfo?: LlmResponseInfo;
}

export async function readLlmResponseText(response: Response, info?: LlmResponseInfo): Promise<string> {
    if (info) {
        info.status = response.status;
        info.bodyRead = false;
    }
    const text = await response.text();
    if (info) info.bodyRead = true;
    return text;
}

/** Native endpoints are self-describing, including in the legacy three-field amsg credential. */
export function isAnthropicEndpoint(value: string): boolean {
    try { return /\/messages(?:\/(?:chat\/completions|models))?\/?$/.test(new URL(value).pathname); }
    catch { return false; }
}

export function normalizeLlmBaseUrl(value: string, type?: LlmApiType): string {
    const base = value.trim().replace(/\/+$/, '');
    if (!base) return base;
    if (!type) return base;
    try {
        const url = new URL(base);
        if (type === 'anthropic') {
            url.pathname = url.pathname.replace(/\/(?:messages(?:\/chat\/completions)?|chat\/completions|models)\/?$/, '').replace(/\/+$/, '');
            if (!url.pathname || url.pathname === '/') url.pathname = '/v1';
            url.pathname += '/messages';
        } else {
            url.pathname = url.pathname.replace(/\/messages(?:\/chat\/completions)?\/?$/, '');
        }
        return url.href.replace(/\/$/, '');
    } catch { return base; }
}

export function nativeRequestUrl(value: string): string {
    const url = new URL(value);
    url.pathname = url.pathname.replace(/\/messages\/chat\/completions\/?$/, '/messages').replace(/\/messages\/models\/?$/, '/models');
    return url.href;
}

export type DialogueApiKind = LlmApiType | 'gemini' | 'custom';

export const llmApiType = (api: {apiType?: DialogueApiKind; customProtocol?: LlmApiType; baseUrl: string}): LlmApiType => {
    if (api.apiType === 'custom') return api.customProtocol ?? 'openai';
    if (api.apiType === 'gemini') return 'openai';
    return api.apiType ?? (isAnthropicEndpoint(api.baseUrl) ? 'anthropic' : 'openai');
};

/** 只在用户明确选过接口类型时返回实际协议（gemini/custom 换算成 openai/anthropic）。 */
export const explicitProtocol = (api: {apiType?: DialogueApiKind; customProtocol?: LlmApiType; baseUrl?: string}): LlmApiType | undefined =>
    api.apiType ? llmApiType({ ...api, baseUrl: api.baseUrl ?? '' }) : undefined;

/** 有的中转把报错装在 200 里：正文写明了状态码时按那个状态码算。调用前先排除有 choices 的正常回复。本机和 Worker 共用。 */
export function statusInOkBody(data: any): number | undefined {
    const error = data.error && typeof data.error === 'object' ? data.error : {};
    return [error.status, error.http_status, error.code, data.status, data.code]
        .map(Number).find(status => Number.isInteger(status) && status >= 400 && status <= 599);
}
