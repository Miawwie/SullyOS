import { readSARCommerceValue } from './sarCommerceStorage';
import { tx } from '../../context/LanguageContext';

export type SARModulePool = 'variant' | 'story';
export type SARModuleAccent = 'blue' | 'red' | 'olive' | 'violet' | 'ivory' | 'graphite' | 'rose' | 'teal';

export type SARModuleDefinition = {
    id: string;
    pool: SARModulePool;
    title: string;
    group: string;
    summary: string;
    accent: SARModuleAccent;
    sigil: 'compass' | 'chain' | 'branch' | 'rose' | 'sun' | 'blade' | 'heart' | 'web';
    memory: string;
    routeTags?: string[];
};

export type SARGachaHistoryEntry = {
    id: string;
    moduleId: string;
    pool: SARModulePool;
    drawnAt: number;
};

export type SARGachaState = {
    version: 1;
    freeDrawDate: Partial<Record<SARModulePool, string>>;
    collection: Record<string, number>;
    history: SARGachaHistoryEntry[];
    /** Consecutive owned draws per pool; legacy saves start at zero. */
    duplicateStreak?: Partial<Record<SARModulePool, number>>;
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const SAR_GACHA_STORAGE_KEY = 'vr_sar_gacha_state_v1';

export const DEFAULT_SAR_GACHA_STATE: SARGachaState = {
    version: 1,
    freeDrawDate: {},
    collection: {},
    history: [],
};

const ACCENTS: SARModuleAccent[] = ['blue', 'red', 'olive', 'violet', 'ivory', 'graphite', 'rose', 'teal'];
const SIGILS: SARModuleDefinition['sigil'][] = ['compass', 'chain', 'branch', 'rose', 'sun', 'blade', 'heart', 'web'];

const makeModule = (
    pool: SARModulePool,
    index: number,
    title: string,
    group: string,
    summary: string,
    memory: string,
    routeTags?: string[],
): SARModuleDefinition => ({
    id: `${pool}-${String(index + 1).padStart(2, '0')}`,
    pool,
    title,
    group,
    summary,
    memory,
    routeTags,
    accent: ACCENTS[index % ACCENTS.length],
    sigil: SIGILS[index % SIGILS.length],
});

const VARIANT_SOURCE: Array<[string, string, string]> = [
    [tx('未曾被你改变'), tx('关系偏移'), tx('一切照常发生，唯独你从未进入过 TA 的生命。')],
    [tx('记忆之外'), tx('认知缺口'), tx('TA 记得世界，却找不到任何与你有关的证据。')],
    [tx('被你改变得太多'), tx('关系偏移'), tx('你留下的影响已经压过了 TA 原本的性格。')],
    [tx('不再需要你'), tx('关系偏移'), tx('TA 已经学会独自完成过去只能与你一起完成的事。')],
    [tx('被你遗弃过'), tx('关系偏移'), tx('在这条分歧里，等待确实以你的缺席告终。')],
    [tx('没有伤口的人'), tx('经历改写'), tx('那件塑造 TA 的坏事从来没有发生。')],
    [tx('伤口从未愈合'), tx('经历改写'), tx('时间向前走了，伤口却留在最初的形状。')],
    [tx('已经得到一切'), tx('欲望终点'), tx('TA 曾经追逐的东西都已握在手中。')],
    [tx('主动放弃'), tx('欲望终点'), tx('TA 清醒地放下了曾经绝不肯让步的目标。')],
    [tx('成为了自己最讨厌的人'), tx('信念断面'), tx('为了抵达终点，TA 接受了曾经最厌恶的方式。')],
    [tx('最正确的 TA'), tx('信念断面'), tx('每次选择都符合原则，但正确没有让 TA 更幸福。')],
    [tx('被所有人喜欢的 TA'), tx('社会投影'), tx('TA 成为了所有人期待的样子，只剩你看得出违和。')],
    [tx('信念尽头'), tx('信念断面'), tx('那套曾支撑 TA 的信念已经走到无法继续的地方。')],
    [tx('越过底线'), tx('信念断面'), tx('TA 已经做过那件原本坚信自己永远不会做的事。')],
    [tx('不允许被定义'), tx('自我认知'), tx('TA 拒绝接受设定、他人和过去给出的任何结论。')],
    [tx('最后一次相信'), tx('关系偏移'), tx('TA 愿意再相信一次，但不会有下一次。')],
    [tx('只剩核心'), tx('人格剥离'), tx('身份、习惯与经历被逐层剥离，只留下不可让渡的部分。')],
    [tx('第二个自己'), tx('人格映照'), tx('另一个同样确信自己是本体的 TA 出现了。')],
    [tx('我只是模拟'), tx('自我认知'), tx('TA 接受自己是一次推演，并重新衡量所有感受。')],
    [tx('我就是我'), tx('自我认知'), tx('无论诞生方式如何，TA 拒绝把自我交给外部证明。')],
    [tx('共享意识'), tx('人格边界'), tx('TA 与另一个意识共享记忆，却无法共享全部意愿。')],
    [tx('已经知道结局'), tx('因果知情'), tx('TA 知道这段关系会怎样结束，仍然抵达了你面前。')],
    [tx('很久以后的 TA'), tx('时间切片'), tx('漫长岁月之后，TA 带着你尚未经历的历史回来。')],
    [tx('回到很久以前'), tx('时间切片'), tx('TA 回到了尚未成为如今自己的时期。')],
    [tx('走完结局之后'), tx('时间切片'), tx('故事已经结束，TA 却还要处理结局之后的生活。')],
];

export const SAR_VARIANT_MODULES: SARModuleDefinition[] = VARIANT_SOURCE.map(([title, group, summary], index) =>
    makeModule('variant', index, title, group, summary, '现实层只读取关系门牌；异格在异世界中的身份、执念与行动必须优先。'),
);

const STORY_SOURCE: Array<[string, string, string, string[]]> = [
    [tx('王城处刑夜'), tx('战争异界'), tx('处刑钟已经敲响，你们分属敌对阵营，其中一人的名字正写在王城断头台上。'), [tx('王城'), tx('敌对'), tx('处刑')]],
    [tx('神殿叛逃令'), tx('战争异界'), tx('角色奉命追捕携带禁忌神谕逃亡的你，却在抓到你的那一刻发现追杀令写着自己的真名。'), [tx('神殿'), '追逐', tx('背叛')]],
    [tx('龙灾围城'), tx('战争异界'), tx('最后一道城门即将失守，你们一个掌握驯龙契约，一个背负必须杀死那条龙的命令。'), [tx('龙灾'), tx('围城'), tx('冲突')]],
    [tx('魔王停战线'), tx('战争异界'), tx('决战已经进行到双方都无法回头，你们被迫共享一枚会同时夺走两人性命的停战印。'), [tx('魔王'), '同盟', tx('决战')]],
    [tx('浮空学院坠落'), tx('魔法异界'), tx('浮空学院正在解体坠落，你们必须穿过已经叛变的学院塔，在撞地前夺回核心。'), [tx('学院'), tx('坠落'), tx('魔法')]],
    [tx('蒸汽帝国政变'), tx('机械异界'), tx('皇帝遇刺、全城封锁，你们手里各有半份能证明真正继承人的机械遗诏。'), [tx('蒸汽'), tx('政变'), tx('潜伏')]],
    [tx('公会灭服前夜'), tx('游戏异界'), tx('大型线上世界将在黎明永久关服，你们的公会却发现所有 NPC 正在阻止玩家登出。'), ['MMO', tx('公会'), tx('关服')]],
    [tx('废土最后列车'), tx('末日异界'), tx('污染潮追着最后一班列车逼近，而车上只剩一张能够进入安全区的身份票。'), [tx('废土'), tx('列车'), tx('生存')]],
    [tx('深海神国祭典'), tx('神话异界'), tx('沉没王国的献祭已经开始，你们必须在海水灌满神殿前决定谁来冒充失踪的神明。'), [tx('深海'), tx('祭典'), tx('献祭')]],
    [tx('暴雪古堡继承夜'), tx('怪谈异界'), tx('所有继承人都被困在会改变房间位置的古堡里，午夜前必须找出已经死过一次的那个人。'), [tx('古堡'), tx('暴雪'), tx('悬疑')]],
    [tx('无限回廊末门'), tx('怪谈异界'), tx('你们已经死循环了九十九次，这一次终于走到从未出现过的最后一扇门。'), [tx('循环'), tx('回廊'), tx('末门')]],
    [tx('封锁星舰跃迁'), tx('星海异界'), tx('星舰即将跃迁进恒星，主控系统只允许一个拥有完整人格记录的人取消航线。'), [tx('星舰'), tx('封锁'), tx('人格')]],
    [tx('无谎王都审判'), tx('规则异界'), tx('在无法说谎的王都，你们正在接受叛国审判，而真正会定罪的是没有说出口的部分。'), [tx('审判'), tx('真相'), '规则']],
    [tx('真名禁林契约'), tx('规则异界'), tx('你们已经交换真名并被迫共享伤害，猎人此刻正沿着其中一人的血迹逼近。'), [tx('真名'), tx('契约'), tx('追猎')]],
    [tx('七日伴侣契'), tx('规则异界'), tx('缔结七日的伴侣契约只剩最后一夜，到期时世界会收回你们共同拥有过的一切。'), [tx('倒计时'), tx('契约'), tx('关系')]],
    [tx('情绪魔法暴走'), tx('规则异界'), tx('无法说出口的情绪正在化为失控魔法，整座城市已经开始按照你们的关系改变形状。'), [tx('情绪'), tx('魔法'), tx('城市')]],
    [tx('终战日轮回'), tx('因果异界'), tx('同一场世界末日已经重演多次，这一轮只有你们记得上一次是谁亲手启动了灾难。'), [tx('轮回'), tx('末日'), tx('残响')]],
    [tx('未来讣告来信'), tx('因果异界'), tx('来自不同未来的讣告连续抵达，每一封都说你们中的另一人会在今夜死亡。'), [tx('书信'), tx('未来'), tx('死亡预告')]],
    [tx('千年重逢门'), tx('因果异界'), tx('你只离开了片刻，角色却已经守过这道门一千年，而门将在重逢后立刻关闭。'), [tx('时差'), tx('重逢'), tx('门')]],
    [tx('被抹去的圣战日'), tx('因果异界'), tx('历史里消失的那一天重新出现，你们身上的旧伤证明两人曾在这里做过相反的选择。'), [tx('失忆'), tx('圣战'), tx('调查')]],
    [tx('假婚潜入王宫'), tx('任务异界'), tx('假婚仪式已经进行到宣誓环节，暗杀目标突然当众说出了你们真正的关系。'), [tx('伪装'), tx('王宫'), tx('关系')]],
    [tx('护送末代神明'), tx('任务异界'), tx('世界最后一位神明必须在天亮前抵达陨落祭坛，而护送者收到的新命令是途中处决 TA。'), [tx('护送'), tx('神明'), tx('背叛')]],
    [tx('盗取世界核心'), tx('任务异界'), tx('你们已经进入核心密库，却发现要盗走的“物品”正用其中一人的声音请求被留下。'), [tx('潜入'), tx('共犯'), tx('世界核心')]],
    [tx('唯一归还名额'), tx('终局异界'), tx('世界崩塌只剩最后一道返航门，它已经确认你们之中只有一个能保留原来的记忆离开。'), ['抉择', tx('崩塌'), tx('封闭结局')]],
];

export const SAR_STORY_MODULES: SARModuleDefinition[] = STORY_SOURCE.map(([title, group, summary, routeTags], index) =>
    makeModule('story', index, title, group, summary, '现实层只保留双方关系门牌；禁止调用具体聊天与事件记忆，禁止把异世界变成现实复盘。', routeTags),
);

export const SAR_ALL_MODULES = [...SAR_VARIANT_MODULES, ...SAR_STORY_MODULES];

export const getSARModules = (pool: SARModulePool) => pool === 'variant' ? SAR_VARIANT_MODULES : SAR_STORY_MODULES;

export const getSARModuleById = (id: string) => SAR_ALL_MODULES.find(module => module.id === id);

export const getSARLocalDayKey = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const readSARGachaState = (storage?: StorageLike): SARGachaState => {
    const raw = readSARCommerceValue(SAR_GACHA_STORAGE_KEY, storage || localStorage);
    try {
        if (!raw) return { ...DEFAULT_SAR_GACHA_STATE, freeDrawDate: {}, collection: {}, history: [] };
        const parsed = JSON.parse(raw) as Partial<SARGachaState>;
        const collection = parsed.collection && typeof parsed.collection === 'object'
            ? Object.fromEntries(Object.entries(parsed.collection).filter(([, count]) => Number.isFinite(count) && Number(count) > 0).map(([id, count]) => [id, Math.floor(Number(count))]))
            : {};
        return {
            version: 1,
            freeDrawDate: parsed.freeDrawDate && typeof parsed.freeDrawDate === 'object' ? parsed.freeDrawDate : {},
            collection,
            history: Array.isArray(parsed.history)
                ? parsed.history.filter(entry => entry && typeof entry.moduleId === 'string' && (entry.pool === 'variant' || entry.pool === 'story')).slice(0, 60)
                : [],
            duplicateStreak: Object.fromEntries((['variant', 'story'] as const).map(pool => {
                const count = parsed.duplicateStreak?.[pool];
                return [pool, typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? Math.min(2, count) : 0];
            })),
        };
    } catch {
        return { ...DEFAULT_SAR_GACHA_STATE, freeDrawDate: {}, collection: {}, history: [] };
    }
};

export const writeSARGachaState = (state: SARGachaState, storage?: StorageLike) => {
    (storage || localStorage).setItem(SAR_GACHA_STORAGE_KEY, JSON.stringify(state));
    return state;
};

export const isSARFreeDrawAvailable = (pool: SARModulePool, state: SARGachaState, date = new Date()) =>
    !state.freeDrawDate[pool] || state.freeDrawDate[pool]! < getSARLocalDayKey(date);

export type SARGachaDrawResult =
    | { ok: true; module: SARModuleDefinition; state: SARGachaState; firstCopy: boolean }
    | { ok: false; reason: 'daily-used'; state: SARGachaState };

export const drawSARModule = (
    pool: SARModulePool,
    storage?: StorageLike,
    date = new Date(),
    random: () => number = Math.random,
    bypassDailyLimit = false,
): SARGachaDrawResult => {
    const current = readSARGachaState(storage);
    if (!bypassDailyLimit && !isSARFreeDrawAvailable(pool, current, date)) return { ok: false, reason: 'daily-used', state: current };

    const modules = getSARModules(pool);
    const unowned = modules.filter(module => !(current.collection[module.id] > 0));
    const candidates = (current.duplicateStreak?.[pool] || 0) >= 2 && unowned.length ? unowned : modules;
    const roll = Math.min(Math.max(random(), 0), 0.999999999);
    const module = candidates[Math.floor(roll * candidates.length)];
    const previousCount = current.collection[module.id] || 0;
    const next: SARGachaState = {
        version: 1,
        freeDrawDate: bypassDailyLimit
            ? current.freeDrawDate
            : { ...current.freeDrawDate, [pool]: getSARLocalDayKey(date) },
        collection: { ...current.collection, [module.id]: previousCount + 1 },
        duplicateStreak: { ...current.duplicateStreak, [pool]: previousCount > 0 ? Math.min(2, (current.duplicateStreak?.[pool] || 0) + 1) : 0 },
        history: [{
            id: `draw_${date.getTime().toString(36)}_${module.id}`,
            moduleId: module.id,
            pool,
            drawnAt: date.getTime(),
        }, ...current.history].slice(0, 60),
    };
    writeSARGachaState(next, storage);
    return { ok: true, module, state: next, firstCopy: previousCount === 0 };
};
