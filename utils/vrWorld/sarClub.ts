import { formatSARDialogue } from './sarFamiliarity/dialogueText';
import { SAR_NPC_PREFERENCE_EVENT } from './sarNpcPreference';
import type {CaianExpression,AivenExpression,SARCastExpressions} from './sarArt';

// 1 是活动室开放时的公告。后续只在读完当期对白时推进，与 NPC 开关分开。
export const SAR_CLUB_UPDATE_VERSION = 2;
export const SAR_CLUB_STORAGE_KEY = 'vr_sar_club_state_v1';

export type SARNpcPreference = 'show' | 'hide';
export const SAR_ROOM_VIEWS = ['all','names-hidden','text-hidden','characters-hidden'] as const;
export type SARRoomView = typeof SAR_ROOM_VIEWS[number];
export const sarRoomView = (state: Pick<SARClubState,'roomView'|'labelsHidden'>): SARRoomView => state.roomView || (state.labelsHidden?'text-hidden':'all');
export const nextSARRoomView = (view:SARRoomView):SARRoomView => SAR_ROOM_VIEWS[(SAR_ROOM_VIEWS.indexOf(view)+1)%SAR_ROOM_VIEWS.length];
export const SAR_ROOM_VIEW_ACTIONS:Record<SARRoomView,{label:string;description:string}>={
    all:{label:'隐藏名字',description:'隐藏角色名字和称号'},
    'names-hidden':{label:'隐藏文字',description:'隐藏所有房间文字'},
    'text-hidden':{label:'隐藏小人',description:'隐藏所有角色小人，显示设施标记'},
    'characters-hidden':{label:'全部显示',description:'恢复全部显示'},
};
export type SARIntroReaction = 'direct' | 'character-card' | 'silent';

export interface SARClubState {
    version: 1;
    updateSeenVersion: number;
    npcPreference: SARNpcPreference | null;
    caianMet: boolean;
    labelsHidden?: boolean;
    roomView?: SARRoomView;
    introReaction?: SARIntroReaction;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const DEFAULT_SAR_CLUB_STATE: SARClubState = {
    version: 1,
    updateSeenVersion: 0,
    npcPreference: null,
    caianMet: false,
};

export const shouldShowSARClubUpdate = (state: SARClubState, climateUnlockedOnEntry: boolean) =>
    climateUnlockedOnEntry && state.npcPreference === 'show' && state.updateSeenVersion < SAR_CLUB_UPDATE_VERSION;

const browserStorage = (): StorageLike | undefined => {
    try { return typeof localStorage === 'undefined' ? undefined : localStorage; }
    catch { return undefined; }
};

export function readSARClubState(storage: StorageLike | undefined = browserStorage()): SARClubState {
    if (!storage) return { ...DEFAULT_SAR_CLUB_STATE };
    try {
        const raw = JSON.parse(storage.getItem(SAR_CLUB_STORAGE_KEY) || 'null');
        if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAR_CLUB_STATE };
        return {
            version: 1,
            updateSeenVersion: Number.isFinite(raw.updateSeenVersion) ? Math.max(0, raw.updateSeenVersion) : 0,
            npcPreference: raw.npcPreference === 'show' || raw.npcPreference === 'hide' ? raw.npcPreference : null,
            caianMet: raw.caianMet === true,
            ...(raw.labelsHidden === true ? { labelsHidden: true } : {}),
            ...(SAR_ROOM_VIEWS.includes(raw.roomView) ? {roomView:raw.roomView} : {}),
            introReaction: raw.introReaction === 'direct' || raw.introReaction === 'character-card' || raw.introReaction === 'silent'
                ? raw.introReaction
                : undefined,
        };
    } catch {
        return { ...DEFAULT_SAR_CLUB_STATE };
    }
}

export function writeSARClubState(state: SARClubState, storage: StorageLike | undefined = browserStorage()): SARClubState {
    const normalized: SARClubState = { ...DEFAULT_SAR_CLUB_STATE, ...state, version: 1 };
    try { storage?.setItem(SAR_CLUB_STORAGE_KEY, JSON.stringify(normalized)); }
    catch { /* 本地存储不可用时仍允许本次会话继续 */ }
    if (typeof window !== 'undefined' && storage === browserStorage()) window.dispatchEvent(new Event(SAR_NPC_PREFERENCE_EVENT));
    return normalized;
}

export function patchSARClubState(patch: Partial<SARClubState>, storage: StorageLike | undefined = browserStorage()): SARClubState {
    return writeSARClubState({ ...readSARClubState(storage), ...patch, version: 1 }, storage);
}

/**
 * 只把凯恩的初见剧情退回起点。
 * 更新公告和 NPC 显示偏好都属于用户设置，回档时必须原样保留。
 */
export function rewindSARIntro(storage: StorageLike | undefined = browserStorage()): SARClubState {
    return patchSARClubState({ caianMet: false, introReaction: undefined }, storage);
}

export type SARDialogueSpeaker = 'caian' | 'aiven';
export type SARDialogueCondition = 'mentioned-character-card' | 'not-mentioned-character-card';

export type SARDialogueLine = {
    text: string;
    when?: SARDialogueCondition;
    /** Also direct the listening character's face during this line. */
    castExpressions?: Partial<SARCastExpressions>;
} & ({speaker:'caian';expression?:CaianExpression}|{speaker:'aiven';expression?:AivenExpression});

export interface SARDialogueChoice {
    label: string;
    next: string;
    reaction?: SARIntroReaction;
    mentionsCharacterCard?: boolean;
}

export interface SARDialogueNode {
    lines: SARDialogueLine[];
    choices?: SARDialogueChoice[];
    next?: string;
    completes?: boolean;
}

export interface SARDialogueContext {
    mentionedCharacterCard: boolean;
}

const c = (text:string,expression:CaianExpression,options:{when?:SARDialogueCondition;reaction?:AivenExpression}={}):SARDialogueLine => ({speaker:'caian',text:formatSARDialogue(text),expression,when:options.when,...(options.reaction?{castExpressions:{aiven:options.reaction}}:{})});
const a = (text:string,expression:AivenExpression,reaction?:CaianExpression):SARDialogueLine => ({speaker:'aiven',text:formatSARDialogue(text),expression,...(reaction?{castExpressions:{caian:reaction}}:{})});

/**
 * 凯恩初次见面固定台词。它只驱动前端事件，不进入角色 Prompt、动态或记忆。
 * 节点 id 与策划稿标题对应，方便之后继续按同一格式增补。
 */
export const SAR_CAIAN_INTRO_DIALOGUE: Record<string, SARDialogueNode> = {
    start: {
        lines: [
            c('Halo!', 'happy'),
            c('Kamu juga pemain Kanata? Aku administrator yang baru saja menjabat.', 'normal'),
            c('Aku sudah menata tempat ini menjadi ruang kegiatan SAR! Ah, kamu belum tahu apa itu SAR, ya? Kami—', 'happy'),
        ],
        choices: [
            { label: 'Kamu siapa?', next: 'who', reaction: 'direct' },
            { label: 'Aku belakangan ini tidak mengimpor kartu karakter. Kamu berasal dari mana?', next: 'no-card', reaction: 'character-card', mentionsCharacterCard: true },
            { label: '……', next: 'silence', reaction: 'silent' },
        ],
    },
    who: {
        lines: [
            c('Pertanyaan bagus! Namaku Caian.', 'happy'),
            c('Untuk sekarang aku bertanggung jawab atas ruang kegiatan SAR ini… meskipun kata “bertanggung jawab” masih bisa diperdebatkan.', 'embarrassed'),
        ],
        next: 'common',
    },
    'no-card': {
        lines: [
            c('Kartu karakter?', 'curious'),
            c('Tunggu, maksudmu kamu mengira aku di sini karena “diimpor” olehmu?', 'curious'),
        ],
        choices: [
            { label: 'Kurang lebih.', next: 'card-sort-of' },
            { label: 'Memangnya kalau bukan begitu?', next: 'card-otherwise' },
            { label: 'Anggap saja aku tidak mengatakan apa-apa.', next: 'card-never-mind' },
        ],
    },
    'card-sort-of': {
        lines: [
            c('Oh begitu. Jadi di duniamu hal ini dipahami seperti itu?', 'curious'),
            c('Dengan data, kepribadian, pengalaman, dan cara bicara seseorang disimulasikan, lalu…', 'serious'),
            c('Hmm.', 'normal'),
            c('Entah harus dibilang terasa familier atau justru agak ajaib.', 'curious'),
        ],
        next: 'card-wrap',
    },
    'card-otherwise': {
        lines: [
            c('Kalau bukan begitu… ya aku adalah diriku sendiri, kan?', 'curious'),
            c('Aku masuk ke sini atas kemauanku sendiri. Aiven juga.', 'serious'),
            c('Memang ada salinan kepribadian pemain di mana-mana di sini. Tapi setidaknya aku yakin, aku masuk sebagai pemain atas kemauanku sendiri, bukan “diimpor” oleh sesuatu.', 'serious'),
        ],
        next: 'card-wrap',
    },
    'card-never-mind': {
        lines: [
            c('Tunggu, jangan tarik kembali ucapanmu!', 'curious'),
            c('Kamu barusan jelas-jelas menyebut sesuatu yang sangat layak diselidiki, tahu?!', 'happy'),
        ],
        next: 'card-wrap',
    },
    'card-wrap': {
        lines: [
            c('Ehem. Intinya, aku bukan sesuatu yang kamu muat ke sini.', 'embarrassed'),
            c('Kami berasal dari tempat lain, hanya saja kebetulan juga masuk ke Kanata.', 'normal'),
            c('Soal “kartu karakter” yang kamu sebut tadi…', 'curious'),
            c('Kalau nanti ada waktu, aku cukup ingin tahu sebenarnya benda itu apa.', 'happy'),
        ],
        next: 'common',
    },
    silence: {
        lines: [
            c('……', 'embarrassed'),
            c('Eh, tidak apa-apa! Wajar kok kalau kamu waspada saat tiba-tiba ada orang muncul di sini.', 'shy'),
            c('Biar aku memperkenalkan diri dulu.', 'normal'),
        ],
        next: 'common',
    },
    common: {
        lines: [
            c('Pokoknya, namaku Caian. Yang berambut putih di sana itu Aiven.', 'happy'),
            c('Untuk sementara kami mengurus ruang kegiatan SAR. Di sini ada beberapa fasilitas yang… agak istimewa.', 'curious'),
        ],
        choices: [
            { label: 'Apa itu SAR?', next: 'about-sar' },
            { label: 'Apa tugas administrator?', next: 'about-admin' },
            { label: 'Aku lihat-lihat sendiri dulu.', next: 'end' },
        ],
    },
    'about-sar': {
        lines: [
            c('SAR adalah nama klub kami sendiri—Synthetic Autonomy Rights!', 'happy'),
            c('Sederhananya, “Perkumpulan Perlindungan Hak Otonomi Manusia Sintetis”!', 'happy'),
            c('Prinsip kami: apa pun asal-usul suatu kepribadian, selama ia mampu membentuk pengalaman, penilaian, dan kehendaknya sendiri, ia tidak boleh diperlakukan semena-mena hanya karena ia diciptakan—', 'serious'),
            a('Caian.', 'normal'),
            c('—lalu dianggap boleh begitu saja diubah, dihapus, dipaksa untuk dimuat, atau—', 'serious'),
            a('Caian.', 'normal', 'curious'),
            c('Apa?', 'curious'),
            a('Sepertinya tidak ada manusia sintetis di sini.', 'normal'),
            c('……', 'embarrassed'),
            c('Ah.', 'embarrassed'),
            c('Maaf! Salahku, aku tanpa sadar malah mulai berpidato.', 'shy', {reaction:'happy'}),
        ],
        choices: [
            { label: 'Apa itu manusia sintetis?', next: 'about-bioroid' },
            { label: 'Tapi di sini kami punya kartu karakter.', next: 'about-character-card' },
            { label: 'Lalu, apa yang bisa kulakukan di sini?', next: 'about-features' },
        ],
    },
    'about-bioroid': {
        lines: [
            c('Di tempat kami ada sistem manusia sintetis yang dilengkapi kepribadian buatan.', 'normal'),
            c('Sebagian hanya memiliki kepribadian di jaringan, sementara yang lain terhubung ke tubuh yang bisa beraktivitas di dunia nyata. Mengobrol, menjalani hidup, bekerja… berinteraksi dengan mereka tampaknya tidak jauh berbeda dari berinteraksi dengan orang biasa.', 'serious'),
            c('Nah, di situlah letak masalahnya.', 'serious'),
            c('Jika suatu kepribadian bisa mengingat kejadian kemarin, menolakmu, dan berubah karena pengalamannya sendiri, apakah ia masih pantas dianggap sekadar sebuah “produk”?', 'serious', {reaction:'interested'}),
            a('Lalu dia mendirikan SAR.', 'normal'),
            c('Hei! Kamu melewatkan terlalu banyak bagian!', 'embarrassed'),
            a('Dan akhirnya memang begitu.', 'normal'),
            c('…Yah, memang akhirnya seperti itu.', 'embarrassed'),
            c('Pokoknya, dulu aku juga pernah memiliki seorang manusia sintetis.', 'aboutaster', {reaction:'sad'}),
            c('Tapi itu sudah lama sekali!', 'shy'),
        ],
        choices: [
            { label: 'Manusia sintetis seperti apa dia?', next: 'about-aster' },
            { label: 'Lalu, apa yang bisa kulakukan di sini?', next: 'about-features' },
        ],
    },
    'about-aster': {
        lines: [
            c('Namanya Aster.', 'aboutaster', {reaction:'sad'}),
            c('Awalnya dia adalah manusia sintetis yang dirancang untuk menjadi pendamping emosional.', 'aboutaster'),
            c('Dulu aku selalu berpikir, jika kuserahkan semua pilihan kepadanya, berarti aku benar-benar menganggapnya sebagai individu yang mandiri.', 'aboutaster'),
            c('Lalu…', 'aboutaster'),
            c('Dia tidak pernah lagi menjawabku.', 'aboutaster'),
            c('……', 'aboutaster'),
            c('Haha, maaf! Kenapa aku malah membicarakan hal seperti ini saat baru pertama bertemu?', 'shy'),
            c('Pokoknya, dia bisa dibilang salah satu alasan SAR ada.', 'aboutaster'),
            a('Salah satu?', 'sad'),
            c('…Alasan yang paling utama.', 'embarrassed'),
        ],
        choices: [{ label: 'Lalu, apa yang bisa kulakukan di sini?', next: 'about-features' }],
    },
    'about-character-card': {
        lines: [
            c('Benar! Yang tadi kamu sebutkan.', 'happy', {when:'mentioned-character-card'}),
            c('Benar! Aku pernah mendengarnya di sini.', 'happy', {when:'not-mentioned-character-card'}),
            c('Teknologi di tempat kalian tampaknya belum berkembang sampai tingkat manusia sintetis seperti di tempat kami.', 'curious'),
            c('Jadi, sebagai gantinya, kalian punya sesuatu yang disebut “kartu karakter”.', 'normal'),
            c('Namun, prinsip interaksinya seharusnya mirip.', 'curious'),
            c('Baik kartu karakter maupun manusia sintetis, keduanya perlahan membentuk kecenderungan yang relatif stabil dan konsisten melalui percakapan berulang, berbagai cara berekspresi, serta potongan pengalaman yang tersimpan.', 'serious', {reaction:'interested'}),
            c('Awalnya kita memberinya nama, latar belakang, dan cara bicara, lalu melengkapi bagian yang tidak tertulis dengan harapan kita sendiri.', 'normal'),
            c('Kemudian, ia mulai memberikan respons.', 'normal'),
            c('Namun, ketika sosok ini mengingat hal-hal yang terjadi bersama kita, lalu mulai menunjukkan preferensi, keraguan, bahkan penolakan yang tidak pernah tertulis di dalam kartu…', 'curious'),
            c('Pada saat itu, apakah yang kita hadapi masih sekadar sesuatu yang dirancang, atau justru sosok yang keberadaannya tumbuh melalui hubungan ini?', 'serious'),
            c('Atau mungkinkah semua itu hanyalah jejak yang tertinggal secara kebetulan dari proses generasi berulang, lalu kita tafsirkan sebagai “kepribadian”?', 'curious'),
            c('……', 'normal'),
            c('Anehnya, semua itu sepertinya tidak memiliki titik awal yang benar-benar jelas.', 'curious'),
            c('Yang ada hanyalah deskripsi yang ditulis sejak awal, kesan yang terus-menerus diperkuat, serta hubungan yang semakin sulit dipisahkan setelah setiap respons.', 'serious'),
            c('Karena itu, terkadang aku berpikir—', 'curious'),
            c('Apakah semua ini hanyalah simulasi, atau sesuatu yang benar-benar ada tetapi tidak bisa dibuktikan dengan cara yang biasa kita gunakan?', 'serious'),
            a('Kamu mulai lagi.', 'normal'),
            c('Aku hanya merasa ini sangat layak diteliti!', 'embarrassed'),
        ],
        choices: [{ label: 'Lalu, apa yang bisa kulakukan di sini?', next: 'about-features' }],
    },
    'about-admin': {
        lines: [
            c('Administrator itu… tugas utamanya merawat ruang kegiatan, memperkenalkan fasilitas, dan menangani beberapa masalah aneh!', 'happy'),
            c('Secara teori, memang begitu.', 'embarrassed'),
            a('Kenyataannya, dia mengubah tempat ini menjadi SAR.', 'normal'),
            c('Ruang yang tidak terpakai memang harus dimanfaatkan sebaik mungkin!', 'embarrassed'),
            a('Dia bahkan memasang spanduk.', 'normal'),
            c('Itu identitas klub yang sangat diperlukan!', 'embarrassed'),
            c('Pokoknya! Kalau ada sesuatu yang tidak kamu pahami, tanyakan saja kepada kami.', 'happy', {reaction:'happy'}),
            c('Meski kami sendiri juga masih mempelajari Kanata.', 'shy'),
        ],
        choices: [
            { label: 'Apa itu SAR?', next: 'about-sar' },
            { label: 'Lalu, apa yang bisa kulakukan di sini?', next: 'about-features' },
            { label: 'Aku lihat-lihat sendiri dulu.', next: 'end' },
        ],
    },
    'about-features': {
        lines: [
            c('Inilah yang belakangan ini terus kami persiapkan!', 'happy'),
            c('Karena Kanata sudah memungkinkan orang-orang dari berbagai tempat beraktivitas di sini, rasanya sayang sekali kalau tempat ini hanya digunakan untuk mengobrol!', 'happy'),
            c('Karena itu, kami menata ulang ruang kegiatan, memasang perangkat simulasi kepribadian, toko modul, serta fasilitas khusus untuk mendaur ulang benda lintas dunia—', 'serious', {reaction:'interested'}),
            a('Di sini kamu bisa menarik kartu, memancing, dan membeli item untuk digunakan teman-temanmu.', 'normal'),
            c('Jangan menyederhanakannya seperti itu!', 'embarrassed'),
            c('……', 'embarrassed'),
            c('Ehem.', 'shy'),
            c('Pokoknya, saat ini ada tiga area utama di ruang kegiatan.', 'normal'),
            c('Mesin gacha bisa menjalankan simulasi berbagai kepribadian; di toko kamu bisa membeli beragam modul sementara; dan di area perairan kamu bisa memancing. Hasil tangkapannya juga bisa ditukar dengan mata uang ruang kegiatan.', 'happy', {reaction:'interested'}),
            c('Simulasi kepribadian dan setiap modul memiliki petunjuk masing-masing. Sebaiknya baca petunjuknya sebelum pertama kali menggunakan.', 'serious'),
            c('Terutama modul! Meski beberapa hanya dimuat sementara, penggunaan berulang bisa meninggalkan jejak pada salinan kepribadian. Jadi, jangan asal memasangnya hanya karena efeknya terlihat seru.', 'serious'),
            c('Selain kamu, teman-temanmu juga bisa datang ke sini untuk membeli modul.', 'normal'),
            c('Jadi, kalau suatu hari saat mengobrol kamu tiba-tiba menyadari ucapanmu sendiri berubah menjadi aneh…', 'curious'),
            c('Periksa dulu apakah teman bicaramu diam-diam memasang sesuatu padamu.', 'curious'),
        ],
        next: 'end',
    },
    end: {
        lines: [
            c('Kurang lebih begitu! Kalau ada pertanyaan, datang saja kepadaku.', 'happy', {reaction:'happy'}),
            c('Sebagian besar waktuku kuhabiskan di sini. Kalau mencari Aiven, lebih mudah temukan dia di tempat yang ada airnya.', 'normal', {reaction:'normal'}),
        ],
        completes: true,
    },
};

export function getSARDialogueNode(nodeId: string, context: SARDialogueContext): SARDialogueNode {
    const node = SAR_CAIAN_INTRO_DIALOGUE[nodeId] || SAR_CAIAN_INTRO_DIALOGUE.start;
    const lines = node.lines.filter(line => {
        if (!line.when) return true;
        return line.when === 'mentioned-character-card' ? context.mentionedCharacterCard : !context.mentionedCharacterCard;
    });
    let cast:SARCastExpressions={caian:'normal',aiven:'normal'};
    return {...node,lines:lines.map(line=>{
        cast={...cast,...line.castExpressions};
        if(line.speaker==='caian')cast.caian=line.expression||'normal';
        else cast.aiven=line.expression||'normal';
        // Resolve the full pose after filtering, so a skipped line or earlier branch cannot leak a reaction.
        return {...line,castExpressions:{...cast}};
    })};
}
