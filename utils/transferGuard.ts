import { extractTransferCommands } from './transferFormat';

/**
 * 角色开了「transfer 保险」时用：回复嘴上说转了钱却没写标签（Gemini 在语音里常这样），
 * 就用一次只回 JSON 的小请求判断金额，由客户端补上 [[ACTION:TRANSFER]]。
 */
const MONEY_HINT = /transfer|\btf\b|kirim|duit|uang|ribu|juta|rupiah|\brp\s?\.?\d|转账|钱/i;

type Ask = (messages: { role: string; content: string }[]) => Promise<string>;

export async function ensureTransferTag(reply: string, recentChat: { role: string; content: string }[], ask: Ask): Promise<string> {
    if (extractTransferCommands(reply).events.length > 0) return reply;
    const recent = recentChat.slice(-6);
    if (!MONEY_HINT.test([reply, ...recent.map(m => m.content)].join('\n'))) return reply;
    try {
        const answer = await ask([
            { role: 'system', content: 'You check a roleplay chat where money is in-app play money. Decide whether NEW_REPLY says the character is sending money to the user right now, or has just sent it in this reply. Answer false for refusals, offers, promises for later, questions, admitting it was not sent, or talk about prices. Output JSON only: {"send":true,"amount":10000} or {"send":false}. amount is a plain number (e.g. "sepuluh ribu" = 10000, "133 ribu" = 133000). If no amount can be determined, answer {"send":false}.' },
            { role: 'user', content: JSON.stringify({ RECENT_CHAT: recent, NEW_REPLY: reply }) },
        ]);
        const json = JSON.parse(answer.match(/\{[\s\S]*\}/)?.[0] ?? '{}');
        const amount = Number(json.amount);
        if (json.send !== true || !Number.isFinite(amount) || amount <= 0) return reply;
        return `[[ACTION:TRANSFER|to=user|amount=${amount}]]\n${reply}`;
    } catch (error) {
        console.warn('[TransferGuard] check failed, reply kept as is', error);
        return reply;
    }
}
