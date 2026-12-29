import { extractTransferCommands } from './transferFormat';

/**
 * 角色开了「transfer 保险」时用：回复嘴上说转了/收了/退了钱却没写标签（Gemini 在语音里常这样），
 * 就用一次只回 JSON 的小请求判断，由客户端补上 [[ACTION:...]]。
 */
const MONEY_HINT = /transfer|\btf\b|kirim|duit|uang|ribu|juta|rupiah|\brp\s?\.?\d|转账|钱/i;

/** 本地初筛：回复里有收下/退回的说法才值得花一次请求。"terima kasih" 只是道谢，不算。 */
const INCOMING_HINT = /(?:\b(?:ku|aku|gue|gw)?(?:terima(?!\s*kasih|kasih)|ambil|simpan|simpen|kantong(?:in|i)|klaim|claim)|\b(?:di|ke)terima|\b(?:di|ku)(?:ambil|simpan|simpen)|\bbalik(?:in|kan)|\b(?:di|ku)balik(?:in|kan)|\bkembali(?:in|kan)|\b(?:di|ku)kembali(?:in|kan)|\bbalik\s+ke\s+(?:kamu|lu|lo)|\brefund|\btolak|\bditolak|\baccept|\breturn|\bsend(?:ing)?\s+(?:it\s+)?back|收下|收了|收到|领了|退回|退给|退了|还给你)/i;

type Ask = (messages: { role: string; content: string }[]) => Promise<string>;

export async function ensureTransferTag(
    reply: string,
    recentChat: { role: string; content: string }[],
    ask: Ask,
    /** 用户转来、还没收也没退的那笔金额；没有待处理的就不传。 */
    pendingFromUser?: string | number,
): Promise<string> {
    const events = extractTransferCommands(reply).events;
    const recent = recentChat.slice(-6);
    const checkSend = !events.some(e => e.kind === 'send')
        && MONEY_HINT.test([reply, ...recent.map(m => m.content)].join('\n'));
    const checkIncoming = pendingFromUser !== undefined && !events.some(e => e.kind !== 'send')
        && INCOMING_HINT.test(reply);
    if (!checkSend && !checkIncoming) return reply;
    try {
        const answer = await ask([
            { role: 'system', content: 'You check a roleplay chat where money is in-app play money. Judge only what NEW_REPLY says.\n"send": true only if the character is sending their own money to the user now, or has just sent it in this reply. False for refusals, offers, promises for later, questions, admitting it was not sent, or talk about prices.\n"amount": plain number for that send (e.g. "sepuluh ribu" = 10000, "133 ribu" = 133000). If it cannot be determined, "send" is false.\n"incoming": about PENDING_FROM_USER, money the user sent that is still waiting. "accept" only if NEW_REPLY clearly says the character takes it now; "return" only if it clearly says the character is giving it back now; otherwise "none" (also when undecided, asking, or PENDING_FROM_USER is null). Giving the user\'s money back is "return", not "send".\nOutput JSON only: {"send":false,"amount":0,"incoming":"none"}' },
            { role: 'user', content: JSON.stringify({ RECENT_CHAT: recent, PENDING_FROM_USER: pendingFromUser ?? null, NEW_REPLY: reply }) },
        ]);
        const json = JSON.parse(answer.match(/\{[\s\S]*\}/)?.[0] ?? '{}');
        const tags: string[] = [];
        if (checkIncoming && json.incoming === 'accept') tags.push('[[ACTION:TRANSFER_ACCEPT]]');
        if (checkIncoming && json.incoming === 'return') tags.push('[[ACTION:TRANSFER_RETURN]]');
        const amount = Number(json.amount);
        if (checkSend && json.send === true && Number.isFinite(amount) && amount > 0) {
            tags.push(`[[ACTION:TRANSFER|to=user|amount=${amount}]]`);
        }
        return tags.length ? `${tags.join('\n')}\n${reply}` : reply;
    } catch (error) {
        console.warn('[TransferGuard] check failed, reply kept as is', error);
        return reply;
    }
}
