// 群友（GroupNpc）：只活在某个群里的氛围成员，不是角色。纯函数，设计见 docs/group-chat.md「群友 NPC」。
import type { CharacterProfile, GroupNpc, GroupParticipantMode, GroupProfile } from '../../types';
import { createLocalId } from '../localId';
import { splitInlineThinking } from '../assistantThinking';

/** 每群最多几位在场群友。导演模式要把全部人设放进稳定段，太多会挤掉成员的戏份。 */
export const GROUP_NPC_MAX_ACTIVE = 12;
export const GROUP_NPC_NAME_MAX = 12;
export const GROUP_NPC_PERSONA_MAX = 80;
/** 一次生成最多几位。 */
export const GROUP_NPC_GENERATE_MAX = 5;

export function createGroupNpc(name = '', persona = '', now = Date.now()): GroupNpc {
    return { id: `npc_${createLocalId()}`, name, persona, createdAt: now };
}

/** 还在群里、会参与聊天的群友（删除的只留墓碑，用来认旧消息的名字）。「只有角色」的群里群友不参与。 */
export function activeGroupNpcs(group: Pick<GroupProfile, 'npcs' | 'participantMode'> | null | undefined): GroupNpc[] {
    if (group?.participantMode === 'characters') return [];
    return (group?.npcs || []).filter(npc => !npc.removedAt && npc.name.trim());
}

/** 群消息发言人的名字：角色名 → 群友名（含已删除的）→ fallback。 */
export function groupSenderName(
    group: Pick<GroupProfile, 'npcs'> | null | undefined,
    characters: ReadonlyArray<Pick<CharacterProfile, 'id' | 'name'>>,
    id: string,
    fallback = '成员',
): string {
    return characters.find(c => c.id === id)?.name || group?.npcs?.find(npc => npc.id === id)?.name || fallback;
}

const NPC_AVATAR_COLORS = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#64748b'];

/** 首字头像：名字第一个字 + 按 id 固定的底色（改名不换颜色）。 */
export function groupNpcAvatar(npc: Pick<GroupNpc, 'id' | 'name'>): { letter: string; color: string } {
    let hash = 0;
    for (const ch of npc.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return { letter: Array.from(npc.name.trim())[0] || '群', color: NPC_AVATAR_COLORS[hash % NPC_AVATAR_COLORS.length] };
}

/** 消息列表、预览用的头像：上传过的图（令牌由 TokenImg 解析），否则首字头像。 */
export function groupNpcAvatarValue(npc: Pick<GroupNpc, 'id' | 'name' | 'avatar'>): string {
    return npc.avatar || groupNpcAvatarSrc(npc);
}

/** 首字头像画成 SVG data URL，直接交给气泡组件的头像位，不存盘。 */
export function groupNpcAvatarSrc(npc: Pick<GroupNpc, 'id' | 'name'>): string {
    const { letter, color } = groupNpcAvatar(npc);
    const safe = letter.replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${color}"/><text x="32" y="34" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,sans-serif" font-size="30" font-weight="600" fill="#fff">${safe}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const clip = (text: unknown, max: number) => Array.from(String(text ?? '').trim()).slice(0, max).join('');

const rosterLine = (npc: GroupNpc, withId: boolean) =>
    `- ${npc.name}${withId ? `（ID: ${npc.id}）` : ''}：${npc.persona.trim() || '普通群友'}`;

/** 角色看到的群友名单（两种模式的稳定段都带）。没有群友时返回空串。 */
export function buildGroupNpcRosterBlock(npcs: readonly GroupNpc[]): string {
    if (!npcs.length) return '';
    return `
### 【群友】
群里除了成员，还有几位普通群友，就是一起水群的网友，按下面的印象对待即可：
${npcs.map(npc => rosterLine(npc, false)).join('\n')}
`;
}

const NPC_STYLE_RULES = `- 说话像 QQ 群里的普通网友：短、随意、口语化，可以接梗、起哄、吐槽、发表情包，也可以整轮不说话。
- 群友是配角，不抢成员的戏，也不替用户或成员说话；大多数轮次只有零到两位群友开口。
- 群友不发私聊（PRIVATE），不发、不抢、不退红包。`;

const NPC_COMMON_RULES = `- 按各自的人设说话，口语化，可以接梗、吐槽、发表情包。
- 群友不发私聊（PRIVATE），不发、不抢、不退红包。`;

/** 群友和角色同等参与时的规则。 */
const NPC_EQUAL_RULES = `- 群友和角色一样是这个群的正式参与者，不是配角：不用等用户或别人点名，话题接得上就直接开口，也可以主动起话头。
- 【硬性要求，优先于后面的任务指令】不管有几个角色，每一轮输出里必须至少有 1 条群友发言（charId 写群友 ID），通常 1～2 位群友开口。
- 后面的「接管所有角色」也包括群友；消息条数要给群友留位置。只有角色发言、没有群友的输出不合格。
${NPC_COMMON_RULES}`;

/** 没有角色、只有群友时的规则。 */
const NPC_ONLY_RULES = `- 这个群没有角色，所有发言都由群友完成，上面针对「角色」的要求都用在群友身上。
- 群友不用等点名：自然回应用户，也彼此接话。用户说了话一定要有人接，每轮通常两到四位开口。
${NPC_COMMON_RULES}`;

/** 导演模式稳定段里的群友块：带 ID，群友和成员在同一次请求里一起安排，不额外发请求。 */
export function buildDirectorNpcBlock(
    npcs: readonly GroupNpc[],
    mode?: GroupParticipantMode,
    /** 只有群友时没有角色档案和共享场景，用户是谁写在这里。 */
    user?: { name: string; bio?: string },
): string {
    if (!npcs.length) return '';
    if (mode === 'mixed' || mode === 'npc') {
        const userLine = mode === 'npc' && user ? `\n群里的用户是「${user.name}」${user.bio?.trim() ? `：${user.bio.trim()}` : ''}\n` : '';
        return `
### 【群友】
${npcs.map(npc => rosterLine(npc, true)).join('\n')}
${userLine}- 群友发言时 charId 写上面的 ID。
${mode === 'npc' ? NPC_ONLY_RULES : NPC_EQUAL_RULES}
`;
    }
    return `
### 【群友：由你顺手安排的配角】
群里还有几位普通群友，不是主角：
${npcs.map(npc => rosterLine(npc, true)).join('\n')}
- 群友发言时 charId 写上面的 ID。
${NPC_STYLE_RULES}
`;
}

/** 生成群友的请求。members 只给名字和一句简介，省 token。 */
export function buildGroupNpcGenerationPrompt(input: {
    groupName: string;
    userName: string;
    members: readonly { name: string; hint?: string }[];
    existingNames: readonly string[];
    count: number;
    direction?: string;
}): string {
    const direction = input.direction?.trim();
    return `为群聊「${input.groupName}」设计 ${input.count} 位群友。群友是群里的普通网友，不是主角，只负责让群聊更热闹、更像真实的 QQ 群。

群里的主角：
- 用户：${input.userName}
${input.members.map(m => `- ${m.name}${m.hint ? `：${m.hint}` : ''}`).join('\n')}
${input.existingNames.length ? `\n已有群友：${input.existingNames.join('、')}\n` : ''}
${direction ? `方向：${direction}` : '方向不限，挑和这个群气氛搭的路人。'}

要求：
- name 像网名或群昵称，不超过 ${GROUP_NPC_NAME_MAX} 个字，不和上面任何人重名，彼此也不重名。
- persona 一句话写清身份、性格和说话习惯，不超过 ${GROUP_NPC_PERSONA_MAX} 个字。
- 几位群友彼此要有区分度。
- 只输出 JSON 数组：[{"name": "...", "persona": "..."}]，不要解释。`;
}

/** 解析生成结果：容忍代码围栏、思考块和前后废话；逐对象抢救；截断超长、去掉空名和重名。 */
export function parseGeneratedGroupNpcs(raw: string): { name: string; persona: string }[] {
    const text = splitInlineThinking(String(raw ?? '')).content.replace(/```[a-zA-Z]*/g, '').trim();
    let items: unknown[] = [];
    const first = text.indexOf('[');
    const last = text.lastIndexOf(']');
    if (first !== -1 && last > first) {
        try {
            const parsed = JSON.parse(text.slice(first, last + 1));
            if (Array.isArray(parsed)) items = parsed;
        } catch { /* 掉进逐对象抢救 */ }
    }
    if (!items.length) {
        for (const chunk of text.match(/\{[^{}]*\}/g) || []) {
            try { items.push(JSON.parse(chunk)); } catch { /* 坏的跳过 */ }
        }
    }
    const seen = new Set<string>();
    const result: { name: string; persona: string }[] = [];
    for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const o = item as Record<string, unknown>;
        const name = clip(o.name ?? o['名字'], GROUP_NPC_NAME_MAX);
        if (!name || seen.has(name)) continue;
        seen.add(name);
        result.push({ name, persona: clip(o.persona ?? o['人设'], GROUP_NPC_PERSONA_MAX) });
    }
    return result;
}

/** 群列表和聊天顶栏上的人数。 */
export function describeGroupSize(group: Pick<GroupProfile, 'members' | 'npcs' | 'participantMode'>): string {
    const npcCount = activeGroupNpcs(group).length;
    if (group.participantMode === 'npc') return `${npcCount} 群友`;
    if (group.participantMode === 'mixed') return `${group.members.length} 成员 · ${npcCount} 群友`;
    return `${group.members.length} 成员`;
}

/** 建群和改群设置时的人数要求，不够时返回提示，够了返回空串。 */
export function checkGroupParticipants(mode: GroupParticipantMode | undefined, memberCount: number, npcs: readonly GroupNpc[]): string {
    const npcCount = npcs.filter(npc => !npc.removedAt && npc.name.trim()).length;
    if (mode === 'npc') return npcCount >= 2 ? '' : '请至少添加2位群友';
    if (mode === 'mixed') return memberCount >= 1 && npcCount >= 1 ? '' : '请至少选择1名成员并添加1位群友';
    return '';
}

/** 不能和群友重名的名字：成员的名字与备注名、用户名。第三层按名字恢复时重名会两个都认不出。 */
export function reservedGroupNpcNames(
    members: ReadonlyArray<Pick<CharacterProfile, 'name'> & { displayName?: string }>,
    userName: string,
): string[] {
    return [...members.flatMap(m => [m.name, m.displayName || '']), userName].map(name => name.trim()).filter(Boolean);
}

/**
 * 保存前整理编辑结果：
 * - 名字、人设去空白并截断；名字清空的当删除；
 * - 删除的：存过的留墓碑（旧消息要认名字），没存过的直接丢；
 * - 在场的超过上限时多出的当删除；
 * - 和保留名或前面的群友重名时在名字后面补数字。
 */
export function finalizeGroupNpcs(
    next: readonly GroupNpc[],
    saved: readonly GroupNpc[] | undefined,
    reservedNames: readonly string[],
    now = Date.now(),
): { npcs: GroupNpc[]; renamed: number } {
    const savedById = new Map((saved || []).map(npc => [npc.id, npc]));
    const taken = new Set(reservedNames);
    const npcs: GroupNpc[] = [];
    let active = 0;
    let renamed = 0;
    for (const npc of next) {
        let name = clip(npc.name, GROUP_NPC_NAME_MAX);
        const removed = npc.removedAt || !name || active >= GROUP_NPC_MAX_ACTIVE;
        if (removed) {
            // 墓碑用存过的那份：名字被清空后删的，旧消息照样认得出是谁
            const savedNpc = savedById.get(npc.id);
            if (savedNpc) npcs.push({ ...savedNpc, removedAt: savedNpc.removedAt || npc.removedAt || now });
            continue;
        }
        if (taken.has(name)) {
            const base = name;
            for (let k = 2; taken.has(name); k++) name = clip(base, GROUP_NPC_NAME_MAX - String(k).length) + k;
            renamed++;
        }
        taken.add(name);
        active++;
        npcs.push({ ...npc, name, persona: clip(npc.persona, GROUP_NPC_PERSONA_MAX) });
    }
    return { npcs, renamed };
}
