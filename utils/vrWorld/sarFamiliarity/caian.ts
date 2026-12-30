import { formatSARDialogue } from './dialogueText';
import type { AivenExpression, CaianExpression } from '../sarArt';
import type { FamiliarityDailyLines, FamiliarityLine, FamiliarityScene } from './types';

// Authored lines from 凯恩熟悉度_V2.docx. Stage directions become effects, not dialogue.
const c = (text: string, expression: CaianExpression = 'normal', sentenceExpressions?: CaianExpression[]): FamiliarityLine => ({ speaker: 'caian', text: formatSARDialogue(text), expression, ...(sentenceExpressions ? { sentenceExpressions } : {}) });
const a = (text: string, expression: AivenExpression = 'normal', sentenceExpressions?: AivenExpression[]): FamiliarityLine => ({ speaker: 'aiven', text: formatSARDialogue(text), expression, ...(sentenceExpressions ? { sentenceExpressions } : {}) });
const n = (text: string): FamiliarityLine => ({ speaker: 'narrator', text });

export const CAIAN_SCENES: FamiliarityScene[] = [
    {
        id: "C1-01", npc: 'caian', rank: 1, kind: "topic",
        title: "Kanata benar-benar praktis, ya", start: "start",
        nodes: {
            // Source paragraphs 7–7.
            "start": {
                lines: [
                    c("Orang-orang dari tempat berbeda ternyata benar-benar bisa masuk ke ruang yang sama. Artinya, bermain online lintas dunia akhirnya tidak perlu mengkhawatirkan server lagi!", "happy"),
                ],
                choices: [
                    {"label":"Benar juga","next":"answer-1"},
                    {"label":"Fokusmu meleset","next":"answer-2"},
                ],
            },
            // Source paragraphs 10–10.
            "answer-1": {
                lines: [
                    c("Benar, kan!", "happy"),
                ],
            },
            // Source paragraphs 11–11.
            "answer-2": {
                lines: [
                    c("Koneksi online yang stabil adalah fondasi peradaban!", "happy"),
                ],
            },
        },
    },
    {
        id: "C1-02", npc: 'caian', rank: 1, kind: "topic",
        title: "Penyakit menimbun game", start: "start",
        nodes: {
            // Source paragraphs 13–13.
            "start": {
                lines: [
                    c("Kamu punya game yang sudah dibeli, tetapi akhirnya berdebu di perpustakaan dan sama sekali belum pernah dibuka?", "curious"),
                ],
                choices: [
                    {"label":"Punya","next":"answer-1"},
                    {"label":"Tidak punya","next":"answer-2"},
                    {"label":"Kamu punya, kan?","next":"answer-3"},
                ],
            },
            // Source paragraphs 17–17.
            "answer-1": {
                lines: [
                    c("Perpustakaan game itu sendiri juga sebuah koleksi!", "happy"),
                ],
            },
            // Source paragraphs 18–18.
            "answer-2": {
                lines: [
                    c("…Disiplinmu luar biasa.", "normal"),
                ],
            },
            // Source paragraphs 19–20.
            "answer-3": {
                lines: [
                    a("Dia punya.", "normal"),
                    c("Aku sedang bertanya kepada (Nama pengguna)!", "happy"),
                ],
            },
        },
    },
    {
        id: "C1-03", npc: 'caian', rank: 1, kind: "topic",
        title: "Sebelum menarik kartu", start: "start",
        nodes: {
            // Source paragraphs 22–22.
            "start": {
                lines: [
                    c("Setiap kali melihat mesin gacha, rasanya selalu ingin berkata, “Sekali saja.”", "normal"),
                ],
                choices: [
                    {"label":"Sudah berapa kali kamu menarik kartu?","next":"answer-1"},
                    {"label":"Administrator juga bisa kecanduan?","next":"answer-2"},
                ],
            },
            // Source paragraphs 25–25.
            "answer-1": {
                lines: [
                    c("Ini pengujian administrator!", "happy"),
                ],
            },
            // Source paragraphs 26–26.
            "answer-2": {
                lines: [
                    c("Administrator harus benar-benar memahami perangkatnya!", "happy"),
                ],
            },
        },
    },
    {
        id: "C1-04", npc: 'caian', rank: 1, kind: "topic",
        title: "Hak istimewa administrator", start: "start",
        nodes: {
            // Source paragraphs 28–28.
            "start": {
                lines: [
                    c("Bukankah administrator seharusnya punya sedikit hak istimewa?… Selain membersihkan ruang kegiatan, tentunya.", "curious"),
                ],
                choices: [
                    {"label":"Misalnya?","next":"answer-1"},
                    {"label":"Tidak punya","next":"answer-2"},
                ],
            },
            // Source paragraphs 31–31.
            "answer-1": {
                lines: [
                    c("Misalnya mendapat prioritas untuk menguji modul baru!", "happy"),
                ],
            },
            // Source paragraphs 32–32.
            "answer-2": {
                lines: [
                    c("Kenapa kamu begitu ketat!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C1-05", npc: 'caian', rank: 1, kind: "topic",
        title: "BGM ruang kegiatan", start: "start",
        nodes: {
            // Source paragraphs 34–34.
            "start": {
                lines: [
                    c("Bukankah tempat ini seharusnya punya BGM? Saat mendapatkan sesuatu yang bagus, tiba-tiba—Jeng!!", "normal", ["normal","happy"]),
                ],
                choices: [
                    {"label":"Konyol sekali","next":"answer-1"},
                    {"label":"Benar juga","next":"answer-2"},
                    {"label":"Jeng!!","next":"answer-3"},
                ],
            },
            // Source paragraphs 38–38.
            "answer-1": {
                lines: [
                    c("Kok begitu!", "embarrassed"),
                ],
            },
            // Source paragraphs 39–39.
            "answer-2": {
                lines: [
                    c("Benar, kan!", "happy"),
                ],
            },
            // Source paragraphs 40–40.
            "answer-3": {
                lines: [
                    c("Nah, begitu!!", "happy"),
                ],
            },
        },
    },
    {
        id: "C1-06", npc: 'caian', rank: 1, kind: "topic",
        title: "Dinosaurus plastisin", start: "start",
        nodes: {
            // Source paragraphs 42–42.
            "start": {
                lines: [
                    c("Sekarang aku mengerti kenapa Aiven suka dinosaurus plastisin. Menatanya ternyata bikin ketagihan.", "normal", ["normal","happy"]),
                ],
                choices: [
                    {"label":"Kamu juga mau menata satu?","next":"answer-1"},
                    {"label":"Jangan sentuh punyaku!","next":"answer-2"},
                    {"label":"Dinosaurus plastisinku sedang trading forex","next":"answer-3"},
                ],
            },
            // Source paragraphs 46–46.
            "answer-1": {
                lines: [
                    c("Kalau begitu, aku akan meletakkan Tyrannosaurus di sini!", "happy"),
                ],
            },
            // Source paragraphs 47–47.
            "answer-2": {
                lines: [
                    c("Menggesernya satu sentimeter saja tidak boleh?!", "embarrassed"),
                ],
            },
            // Source paragraphs 48–48.
            "answer-3": {
                lines: [
                    c("……", "curious"),
                    c("Kalau begitu aku tidak akan bergerak!", "happy"),
                    c("Mungkin dia sedang menunggu nilai tukar.", "normal"),
                    c("Tidak baik mengganggu pekerjaan trader.", "normal"),
                ],
            },
        },
    },
    {
        id: "C1-07", npc: 'caian', rank: 1, kind: "topic",
        title: "Uji coba modul", start: "start",
        nodes: {
            // Source paragraphs 50–50.
            "start": {
                lines: [
                    c("Tadi aku menguji Protokol Nona Jahat Tsundere. K-kenapa administrator sepertiku harus melaporkan hasil pengujian kepadamu?!", "embarrassed", ["embarrassed","shy"]),
                ],
                choices: [
                    {"label":"……","next":"answer-1"},
                    {"label":"Sangat cocok untukmu","next":"answer-2"},
                    {"label":"(Tertawa seperti nona jahat)","next":"answer-3"},
                ],
            },
            // Source paragraphs 54–54.
            "answer-1": {
                lines: [
                    c("J-jangan diam saja!", "shy"),
                ],
            },
            // Source paragraphs 55–55.
            "answer-2": {
                lines: [
                    c("T-tidak juga!", "shy"),
                ],
            },
            // Source paragraphs 56–56.
            "answer-3": {
                lines: [
                    c("Apa kamu sedang mengejekku?!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C1-08", npc: 'caian', rank: 1, kind: "topic",
        title: "Produk terlaris bahasa kucing", start: "start",
        nodes: {
            // Source paragraphs 58–58.
            "start": {
                lines: [
                    c("Paket Tata Bahasa Kucing kembali menjadi produk terlaris. Kenapa pada akhirnya semua orang ingin teman mereka mengatakan “meong”?", "normal"),
                ],
                choices: [
                    {"label":"Karena lucu","next":"answer-1"},
                    {"label":"Karena ingin mengusili orang","next":"answer-2"},
                    {"label":"Kamu juga bilang meong","next":"answer-3"},
                ],
            },
            // Source paragraphs 62–62.
            "answer-1": {
                lines: [
                    c("…Memang sulit dibantah.", "normal"),
                ],
            },
            // Source paragraphs 63–63.
            "answer-2": {
                lines: [
                    c("Sudah kuduga!", "embarrassed"),
                ],
            },
            // Source paragraphs 64–64.
            "answer-3": {
                lines: [
                    c("Kenapa tiba-tiba aku yang jadi sasaran, meong!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C1-09", npc: 'caian', rank: 1, kind: "topic",
        title: "Anime lintas dunia", start: "start",
        nodes: {
            // Source paragraphs 66–66.
            "start": {
                lines: [
                    c("Di tempat kalian juga ada genre mecha, gadis penyihir, dan dunia lain?", "curious"),
                ],
                choices: [
                    {"label":"Banyak sekali","next":"answer-1"},
                    {"label":"Genre mana yang paling kamu suka","next":"answer-2"},
                ],
            },
            // Source paragraphs 69–69.
            "answer-1": {
                lines: [
                    c("Arah perkembangan peradaban ternyata sangat mirip.", "normal"),
                ],
            },
            // Source paragraphs 70–70.
            "answer-2": {
                lines: [
                    c("Sulit memilih!", "happy"),
                    c("Gadis mecha sihir dari dunia lain…", "shy"),
                    c("Tidak ada apa-apa!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C1-10", npc: 'caian', rank: 1, kind: "topic",
        title: "Mau melakukan apa hari ini", start: "start",
        nodes: {
            // Source paragraphs 72–72.
            "start": {
                lines: [
                    c("Apa rencanamu hari ini?", "curious"),
                ],
                choices: [
                    {"label":"Memancing","next":"answer-1"},
                    {"label":"Melihat modul","next":"answer-2"},
                    {"label":"Menjalankan simulasi kepribadian","next":"answer-3"},
                    {"label":"Tidak melakukan apa-apa","next":"answer-4"},
                ],
            },
            // Source paragraphs 77–77.
            "answer-1": {
                lines: [
                    c("Nanti ceritakan apa yang kamu dapat dari memancing!", "happy"),
                ],
            },
            // Source paragraphs 78–78.
            "answer-2": {
                lines: [
                    c("Semakin mencurigakan namanya, semakin wajib membaca petunjuknya.", "normal"),
                ],
            },
            // Source paragraphs 79–79.
            "answer-3": {
                lines: [
                    c("…Cuma sekali?", "curious"),
                ],
            },
            // Source paragraphs 80–80.
            "answer-4": {
                lines: [
                    c("Boleh juga! Lagi pula, di sini tidak ada misi harian.", "happy"),
                ],
            },
        },
    },
    {
        id: "C1-SPECIAL", npc: 'caian', rank: 1, kind: "event",
        title: "Kartu administrator", start: "start",
        nodes: {
            // Source paragraphs 82–84.
            "start": {
                lines: [
                    c("Kamu datang tepat waktu!", "normal"),
                    c("Akhirnya aku lulus ujian administrator!", "happy"),
                    c("Lihat!", "happy"),
                ],
                choices: [
                    {"label":"Coba kulihat!","next":"photo"},
                    {"label":"Selamat!","next":"congratulate"},
                    {"label":"Jadi selama ini aku bicara dengan anak magang?!","next":"trainee"},
                ],
            },
            // Source paragraphs 89–91.
            "photo": {
                lines: [
                    c("Silakan lihat!", "normal"),
                    c("Sebelumnya, perlu kujelaskan bahwa foto ini diambil oleh sistem.", "shy"),
                    c("Aslinya aku terlihat jauh lebih segar daripada ini.", "normal"),
                ],
                choices: [
                    {"label":"Lumayan imut","next":"cute"},
                    {"label":"Kelihatan bodoh","next":"dork"},
                    {"label":"Bukankah memang wajahmu seperti ini?","next":"looks-same"},
                ],
                effect: {"kind":"admin-card","title":"Kartu Administrator Resmi","text":"Caian / Ruang Kegiatan SAR Kanata","items":["Administrator: Caian","Status: Administrator resmi"]},
            },
            // Source paragraphs 96–97.
            "cute": {
                lines: [
                    c("I-imut itu bukan kata yang tepat untuk menilai foto identitas!", "shy"),
                    c("Setidaknya bilang “aura administratornya kuat”!", "embarrassed"),
                ],
                next: "closing",
            },
            // Source paragraphs 99–100.
            "dork": {
                lines: [
                    c("Bagian mana yang terlihat bodoh?!", "embarrassed"),
                    c("Aku sangat serius saat mengambil foto!", "normal"),
                ],
                next: "closing",
            },
            // Source paragraphs 102–102.
            "looks-same": {
                lines: [
                    c("Kalau dipikir-pikir, memang begitu…?", "embarrassed"),
                ],
                next: "closing",
            },
            // Source paragraphs 104–107.
            "congratulate": {
                lines: [
                    c("Hehe, terima kasih!", "happy"),
                    c("Saat melihat pemberitahuan kelulusan, aku sampai memeriksanya dua kali.", "happy"),
                    c("Mulai sekarang aku bukan lagi “orang yang sementara bertanggung jawab di sini”.", "normal"),
                    c("Aku administrator resmi!", "happy"),
                ],
                choices: [
                    {"label":"Kedengarannya tidak ada bedanya","next":"no-difference"},
                    {"label":"Administrator Caian","next":"administrator"},
                    {"label":"Hari ini boleh gratis untuk semua orang?","next":"free"},
                ],
            },
            // Source paragraphs 112–115.
            "no-difference": {
                lines: [
                    c("Bedanya besar!", "normal"),
                    c("Sekarang aku punya wewenang resmi untuk mengubah ruang kegiatan sesuka hati!", "happy"),
                    c("Tunggu, kalimat itu tidak boleh dimasukkan ke catatan ujian.", "embarrassed"),
                ],
                next: "closing",
            },
            // Source paragraphs 118–120.
            "administrator": {
                lines: [
                    c("Hadir!", "happy"),
                    c("……", "shy"),
                    c("Panggil sekali lagi?", "shy"),
                ],
                next: "closing",
            },
            // Source paragraphs 123–123.
            "free": {
                lines: [
                    c("Jangan membuatku melakukan kesalahan di hari pertama?!", "embarrassed"),
                ],
                next: "closing",
            },
            // Source paragraphs 126–127.
            "trainee": {
                lines: [
                    c("Anak magang apanya!", "shy"),
                    c("Aku administrator trainee!", "embarrassed"),
                ],
                choices: [
                    {"label":"Memangnya ada bedanya?","next":"difference"},
                    {"label":"Administrator magang","next":"intern-admin"},
                    {"label":"Baiklah, mantan anak magang","next":"former-intern"},
                ],
            },
            // Source paragraphs 133–135.
            "difference": {
                lines: [
                    c("Tentu saja ada!", "embarrassed"),
                    c("……", "embarrassed"),
                    c("Kurasa begitu.", "shy"),
                ],
                next: "closing",
            },
            // Source paragraphs 138–138.
            "intern-admin": {
                lines: [
                    c("Jangan menciptakan jabatan seperti itu!", "embarrassed"),
                ],
                next: "closing",
            },
            // Source paragraphs 140–142.
            "former-intern": {
                lines: [
                    c("……", "embarrassed"),
                    c("Sudahlah.", "embarrassed"),
                    c("Setidaknya kata “mantan” berarti aku sudah diangkat menjadi pegawai tetap.", "happy"),
                ],
                next: "closing",
            },
            // Source paragraphs 145–147.
            "closing": {
                lines: [
                    c("Oh ya", "normal"),
                    c("Kebetulan kamu sedang di sini", "normal"),
                    c("Karena ini pertama kalinya aku menggunakan kartu administrator resmi, mau kita abadikan?", "normal2"),
                ],
                choices: [
                    {"label":"Catatan apa?","next":"record-explanation"},
                    {"label":"Boleh","next":"accept"},
                    {"label":"Tidak mau","next":"decline"},
                ],
            },
            // Source paragraphs 154–156.
            "record-explanation": {
                lines: [
                    c("Hanya mendaftarkanmu sebagai anggota resmi ruang kegiatan?", "happy"),
                    c("Tidak ada hadiah atau kegunaan khusus.", "normal"),
                    c("Aku hanya merasa ingin memberimu semacam gelar.", "normal2"),
                ],
                choices: [
                    {"label":"Boleh","next":"accept"},
                    {"label":"Tidak mau","next":"decline"},
                ],
            },
            // Source paragraphs 158–158.
            "accept": {
                lines: [
                    c("Baik!", "happy"),
                ],
                next: "member-card",
            },
            // Source paragraphs 161–163.
            "decline": {
                lines: [
                    c("Boleh juga!", "normal"),
                    c("Kalau begitu, tidak perlu mendaftar.", "normal2"),
                    c("Masa pertama kali menggunakan wewenang administrator malah kupakai untuk memaksa orang mencantumkan nama?", "happy"),
                ],
                next: "ending",
            },
            "member-card": {
                lines: [],
                next: "registered",
                effect: {"kind":"membership-card","title":"Anggota SAR #0001","text":"Pengunjung pertama setelah aku resmi menjabat.","items":["Anggota: (Nama pengguna)","Pencatat: Caian"],"interactive":true},
                rewards: [{"kind":"souvenir","id":"caian-membership","title":"Anggota SAR #0001","description":"Anggota: (Nama pengguna)\nPencatat: Caian\nCatatan: Pengunjung pertama setelah aku resmi menjabat."}],
            },
            // Source paragraphs 172–173.
            "registered": {
                lines: [
                    c("Selesai!", "happy"),
                    c("Hehe.", "happy"),
                ],
                next: "ending",
            },
            // Source paragraphs 174–175.
            "ending": {
                lines: [
                    c("Pokoknya.", "normal"),
                    c("Mohon kerja samanya ke depannya juga, (Nama pengguna).", "happy"),
                ],
            },
        },
    },
    {
        id: "C-SULLY", npc: 'caian', rank: 1, kind: "encounter",
        title: "Avatar itu pasti dia!", start: "start",
        condition: "sully-in-sar",
        nodes: {
            "start": {
                lines: [
                    c("Sully?!", "curious"),
                    c("Aku baru saja melihat Sully, kan?! Avatar itu! Pasti dia!", "curious", ["curious","curious","serious"]),
                    c("Tapi sepertinya dia tidak mengenaliku?", "curious"),
                ],
                choices: [
                    {"label":"Itu kucingku!","next":"my-cat"},
                    {"label":"Kalian saling kenal?","next":"know-him"},
                    {"label":"Kamu makan jamur siber?","next":"mushroom"},
                ],
            },
            "my-cat": {
                lines: [
                    c("Punyamu?", "curious"),
                    c("Berarti di tempatmu juga ada Sully…", "serious"),
                ],
                next: "ending",
            },
            "know-him": {
                lines: [
                    c("Apa bisa dibilang saling kenal?", "normal2"),
                ],
                next: "ending",
            },
            "mushroom": {
                lines: [
                    c("Jadi sekarang aku harus pingsan secara elektronik?!", "embarrassed"),
                ],
                next: "ending",
            },
            "ending": {
                lines: [
                    c("Di dunia kami, layanan pelanggan perusahaan manusia sintetis terbesar juga bernama Sully", "normal2"),
                    c("Tapi sepertinya bukan orang yang sama", "curious"),
                    c("Sudahlah! Sepertinya dia juga hidup cukup baik di dunia ini.", "happy"),
                ],
            },
        },
    },
    {
        id: "C2-01", npc: 'caian', rank: 2, kind: "topic",
        title: "Sedang main apa belakangan ini", start: "start",
        nodes: {
            // Source paragraphs 181–181.
            "start": {
                lines: [
                    c("Game apa yang sedang kamu mainkan belakangan ini?", "curious"),
                ],
                choices: [
                    {"label":"Ada yang sedang membuatku kecanduan","next":"answer-1"},
                    {"label":"Tidak ada yang ingin dimainkan","next":"answer-2"},
                    {"label":"Tidak punya waktu","next":"answer-3"},
                ],
            },
            // Source paragraphs 185–185.
            "answer-1": {
                lines: [
                    c("Aku suka mendengar orang bercerita tentang game yang sedang membuat mereka kecanduan.", "normal"),
                ],
            },
            // Source paragraphs 186–186.
            "answer-2": {
                lines: [
                    c("Aku juga begitu. Kadang ada masa ketika tidak tahu mau memainkan game apa.", "warm"),
                ],
            },
            // Source paragraphs 187–187.
            "answer-3": {
                lines: [
                    c("Aduh, itu terlalu realistis.", "normal"),
                ],
            },
        },
    },
    {
        id: "C2-02", npc: 'caian', rank: 2, kind: "topic",
        title: "Kehendak yang Tenggelam", start: "start",
        nodes: {
            // Source paragraphs 189–189.
            "start": {
                lines: [
                    c("Kamu pernah memainkan “Kehendak yang Tenggelam”?", "curious"),
                ],
                choices: [
                    {"label":"Pernah","next":"answer-1"},
                    {"label":"Tidak punya","next":"answer-2"},
                    {"label":"Kamu mau merekomendasikannya lagi","next":"answer-3"},
                ],
            },
            // Source paragraphs 193–193.
            "answer-1": {
                lines: [
                    c("Kamu juga pernah memainkannya!… Entah kenapa aku jadi senang.", "happy", ["happy","normal"]),
                ],
                next: "ending",
            },
            // Source paragraphs 194–194.
            "answer-2": {
                lines: [
                    c("Kalau begitu aku akan merekomendasikannya! Aku sangat menyukainya.", "happy", ["happy","normal"]),
                ],
                next: "ending",
            },
            // Source paragraphs 195–195.
            "answer-3": {
                lines: [
                    c("Game yang benar-benar disukai tentu layak dibicarakan berkali-kali!", "happy"),
                ],
                next: "ending",
            },
            // Source paragraphs 196–196.
            "ending": {
                lines: [
                    c("Kalau kamu yang memainkannya, aku ingin tahu pendapatmu setelah selesai.", "normal2"),
                ],
            },
        },
    },
    {
        id: "C2-03", npc: 'caian', rank: 2, kind: "topic",
        title: "Obrolan tidak penting dalam game", start: "start",
        nodes: {
            // Source paragraphs 198–198.
            "start": {
                lines: [
                    c("Aku suka dialog dalam game yang sebenarnya sama sekali tidak berguna.", "normal"),
                ],
                choices: [
                    {"label":"Aku juga suka","next":"answer-1"},
                    {"label":"Aku biasanya melewatinya","next":"answer-2"},
                    {"label":"Jadi kamu juga bicara hal tidak penting setiap hari?","next":"answer-3"},
                ],
            },
            // Source paragraphs 202–202.
            "answer-1": {
                lines: [
                    c("Benar, kan! Hal-hal seperti ini memang lucu.", "happy"),
                ],
            },
            // Source paragraphs 203–203.
            "answer-2": {
                lines: [
                    c("Kejam sekali!", "embarrassed"),
                ],
            },
            // Source paragraphs 204–204.
            "answer-3": {
                lines: [
                    c("Ini yang disebut nuansa kehidupan!", "happy"),
                ],
            },
        },
    },
    {
        id: "C2-04", npc: 'caian', rank: 2, kind: "topic",
        title: "Save lama", start: "start",
        nodes: {
            // Source paragraphs 206–206.
            "start": {
                lines: [
                    c("Kamu pernah menghapus save lama?", "curious"),
                ],
                choices: [
                    {"label":"Tidak dihapus","next":"answer-1"},
                    {"label":"Dihapus","next":"answer-2"},
                ],
            },
            // Source paragraphs 209–209.
            "answer-1": {
                lines: [
                    c("Aku juga begitu. Meski mungkin tidak akan pernah membacanya lagi.", "normal2"),
                ],
            },
            // Source paragraphs 210–210.
            "answer-2": {
                lines: [
                    c("Tegas sekali…", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C2-05", npc: 'caian', rank: 2, kind: "topic",
        title: "Enggan melanjutkan cerita utama", start: "start",
        nodes: {
            // Source paragraphs 212–212.
            "start": {
                lines: [
                    c("Pernah tahu langkah berikutnya adalah misi utama, tetapi sengaja tidak melanjutkannya?", "curious"),
                ],
                choices: [
                    {"label":"Punya","next":"answer-1"},
                    {"label":"Tidak punya","next":"answer-2"},
                    {"label":"Selesaikan misi sampingan dulu","next":"answer-3"},
                ],
            },
            // Source paragraphs 216–216.
            "answer-1": {
                lines: [
                    c("Benar, kan! Memancing dulu, jalan-jalan, lalu mengelilingi peta tiga kali.", "happy"),
                    c("Kalau aku, terkadang memang hanya sedang tidak ingin memusatkan perhatian.", "avoidant"),
                ],
            },
            // Source paragraphs 217–217.
            "answer-2": {
                lines: [
                    c("Kamu tipe orang yang langsung bertindak. Mengerikan!", "embarrassed"),
                ],
            },
            // Source paragraphs 218–218.
            "answer-3": {
                lines: [
                    c("Benar, kan! Kalau masih ada tanda seru di peta, rasanya tidak bisa tenang melanjutkan cerita…", "happy", ["happy","normal"]),
                ],
            },
        },
    },
    {
        id: "C2-06", npc: 'caian', rank: 2, kind: "topic",
        title: "Kamu dan Char-mu", start: "start",
        nodes: {
            // Source paragraphs 220–220.
            "start": {
                lines: [
                    c("Aku merasa surat-surat antara kamu dan teman-teman Kanata-mu cukup menarik.", "normal"),
                ],
                choices: [
                    {"label":"Apa yang menarik?","next":"answer-1"},
                    {"label":"Kamu mengamati kami?","next":"answer-2"},
                    {"label":"Jangan jadikan kami bahan penelitian!","next":"answer-3"},
                ],
            },
            // Source paragraphs 224–224.
            "answer-1": {
                lines: [
                    c("Kalian terlihat sangat cocok. Apa orang-orang yang sudah lama bersama akan saling memengaruhi?", "normal2"),
                    c("Padahal kalian tidak sedang membicarakan hal yang sama, tetapi sering kali pemikiran kalian terasa sangat mirip.", "warm"),
                ],
            },
            // Source paragraphs 225–225.
            "answer-2": {
                lines: [
                    c("Aku tidak mengawasi kalian!", "embarrassed"),
                ],
            },
            // Source paragraphs 226–226.
            "answer-3": {
                lines: [
                    c("Baik, baik, aku tidak akan menulis laporan!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C2-07", npc: 'caian', rank: 2, kind: "topic",
        title: "Antarmuka cuaca", start: "start",
        nodes: {
            // Source paragraphs 228–228.
            "start": {
                lines: [
                    c("Sekarang aku suka melihat cuaca di tempatmu.", "normal"),
                ],
                choices: [
                    {"label":"Kenapa","next":"answer-1"},
                    {"label":"Kamu mengintip cuacaku!!","next":"answer-2"},
                ],
            },
            // Source paragraphs 231–231.
            "answer-1": {
                lines: [
                    c("Di ruang kegiatan yang sama, musim di luar jendela bisa saja benar-benar berbeda. Rasanya seperti lintas dunia.", "normal2", ["normal2","happy"]),
                ],
            },
            // Source paragraphs 232–232.
            "answer-2": {
                lines: [
                    c("Antarmuka cuaca! Antarmuka yang legal!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C2-08", npc: 'caian', rank: 2, kind: "topic",
        title: "Merekomendasikan modul untukmu", start: "start",
        nodes: {
            // Source paragraphs 234–234.
            "start": {
                lines: [
                    c("Kalau aku boleh merekomendasikan satu modul untukmu…", "normal"),
                ],
                choices: [
                    {"label":"Rekomendasikan saja","next":"answer-1"},
                    {"label":"Meong","next":"answer-2"},
                    {"label":"Kamu pakai sendiri dulu","next":"answer-3"},
                ],
            },
            // Source paragraphs 238–238.
            "answer-1": {
                lines: [
                    c("Menurutku, modul Peringatan Peristiwa Acak cocok untukmu.", "happy"),
                ],
            },
            // Source paragraphs 239–239.
            "answer-2": {
                lines: [
                    c("Aku belum selesai bicara!", "embarrassed"),
                ],
            },
            // Source paragraphs 240–240.
            "answer-3": {
                lines: [
                    c("Kenapa akhirnya aku lagi yang menjadi administrator penguji?!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C2-09", npc: 'caian', rank: 2, kind: "topic",
        title: "Kalau kamu menulis kartu karaktermu tentangku", start: "start",
        nodes: {
            // Source paragraphs 242–242.
            "start": {
                lines: [
                    c("Kalau kamu diminta menulis kartu karakter untukku, sifat apa yang akan kamu tulis pertama kali?", "curious"),
                ],
                choices: [
                    {"label":"Berisik","next":"answer-1"},
                    {"label":"Otaku penuh semangat","next":"answer-2"},
                    {"label":"Administrator","next":"answer-3"},
                ],
            },
            // Source paragraphs 246–246.
            "answer-1": {
                lines: [
                    c("Itu yang pertama kamu tulis?!", "embarrassed"),
                    c("Dulu aku tidak seberisik ini, lho.", "shy"),
                ],
            },
            // Source paragraphs 247–247.
            "answer-2": {
                lines: [
                    c("…Tidak bisa kubantah.", "embarrassed"),
                ],
            },
            // Source paragraphs 248–248.
            "answer-3": {
                lines: [
                    c("Akhirnya ada yang menghormati identitas profesiku!", "happy"),
                ],
            },
        },
    },
    {
        id: "C2-10", npc: 'caian', rank: 2, kind: "topic",
        title: "Belakangan kamu sering datang", start: "start",
        nodes: {
            // Source paragraphs 250–250.
            "start": {
                lines: [
                    c("Belakangan ini kamu cukup sering datang.", "normal"),
                ],
                choices: [
                    {"label":"Karena menyenangkan","next":"answer-1"},
                    {"label":"Karena ingin menemuimu","next":"answer-2"},
                    {"label":"Kalau begitu aku pergi","next":"answer-3"},
                ],
            },
            // Source paragraphs 254–254.
            "answer-1": {
                lines: [
                    c("Kalau begitu bagus!", "happy"),
                ],
            },
            // Source paragraphs 255–255.
            "answer-2": {
                lines: [
                    c("Eh? Apa aku harus menyiapkan topik yang lebih menarik?", "curious", ["curious","shy"]),
                    c("Sebenarnya aku sudah menyiapkannya dari tadi.", "happy"),
                ],
            },
            // Source paragraphs 256–256.
            "answer-3": {
                lines: [
                    c("Tunggu dulu!", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C2-SPECIAL", npc: 'caian', rank: 2, kind: "event",
        title: "Jawaban ini sangat berarti bagiku", start: "start",
        nodes: {
            // Source paragraphs 260–263.
            "start": {
                lines: [
                    c("(Nama pengguna)! Kamu datang!", "normal"),
                    c("Kebetulan, ada sesuatu yang ingin kutanyakan.", "normal2"),
                    c("Tapi mungkin agak aneh.", "avoidant"),
                    c("Jangan tegang! Ini bukan ujian dan tidak ada jawaban yang benar.", "happy", ["happy","normal2"]),
                ],
                choices: [
                    {"label":"Baik!","next":"yes"},
                    {"label":"Apa ini, event kedekatan bintang dua?","next":"two-stars"},
                    {"label":"Tidak mau","next":"no"},
                ],
            },
            // Source paragraphs 269–271.
            "yes": {
                lines: [
                    c("Bagus sekali!", "happy"),
                    c("Aku tahu kamu mau mengobrol denganku.", "normal2"),
                    c("Kalau begitu langsung kutanyakan!", "normal"),
                ],
                next: "question-one",
            },
            // Source paragraphs 275–278.
            "two-stars": {
                lines: [
                    c("Bintang dua?", "curious"),
                    c("Hm…", "curious"),
                    c("Benarkah?", "normal2"),
                    c("Karena kamu sudah membukanya, dilarang melewati ceritanya!", "embarrassed"),
                ],
                next: "question-one",
            },
            // Source paragraphs 282–285.
            "no": {
                lines: [
                    c("Eh!", "curious"),
                    c("Jangan begitu!", "embarrassed"),
                    c("Sekarang giliranku mengatakan “tidak mau”!", "shy"),
                    c("Kamu hanya ingin mencoba mengatakannya, kan?", "avoidant"),
                ],
                choices: [
                    {"label":"Kamu ketahuan","next":"caught"},
                    {"label":"Aku serius","next":"serious-no"},
                    {"label":"Sulit dikatakan","next":"hard-to-say"},
                ],
            },
            // Source paragraphs 290–291.
            "caught": {
                lines: [
                    c("Sudah kuduga!", "happy"),
                    c("Kalau begitu, aku bertanya.", "normal"),
                ],
                next: "question-one",
            },
            // Source paragraphs 294–297.
            "serious-no": {
                lines: [
                    c("……", "avoidant"),
                    c("Baiklah.", "avoidant"),
                    c("Kalau begitu, kuganti cara bertanyanya.", "curious"),
                    c("Tidak perlu menjawab dengan serius. Katakan saja apa reaksi pertamamu.", "normal"),
                ],
                next: "question-one",
            },
            // Source paragraphs 299–300.
            "hard-to-say": {
                lines: [
                    c("Jawabanmu sudah sangat mirip dengan pertanyaan hari ini.", "happy"),
                    c("Pokoknya, dengarkan dulu.", "embarrassed"),
                ],
                next: "question-one",
            },
            // Source paragraphs 304–306.
            "question-one": {
                lines: [
                    c("Jika suatu kepribadian buatan tiba-tiba berhenti meresponsmu.", "warm"),
                    c("Sistem tidak menunjukkan kesalahan dan fungsi lainnya tampak berjalan normal.", "warm"),
                    c("Apa reaksi pertamamu?", "normal2"),
                ],
                choices: [
                    {"label":"Dia tidak ingin bicara","next":"refusal"},
                    {"label":"Mungkin sistemnya rusak","next":"malfunction"},
                    {"label":"Aku harus menyikutnya","next":"elbow"},
                ],
            },
            // Source paragraphs 312–314.
            "refusal": {
                lines: [
                    c("Hm.", "normal2"),
                    c("Jika dia sudah memiliki kemampuan untuk menolak, itu memang penjelasan yang paling langsung.", "avoidant"),
                    c("Masalahnya, bagaimana kita tahu bahwa itu benar-benar sebuah “penolakan”?", "curious"),
                ],
                next: "question-two",
            },
            // Source paragraphs 319–323.
            "malfunction": {
                lines: [
                    c("Benar.", "serious"),
                    c("Jika sistem buatan tiba-tiba berhenti merespons, memeriksa kemungkinan kerusakan terlebih dahulu adalah hal yang sangat masuk akal.", "serious"),
                    c("Kalau diriku yang dulu, mungkin aku juga akan berpikir begitu.", "avoidant"),
                    c("……", "avoidant"),
                    c("Namun, bagaimana jika tidak ditemukan kerusakan?", "curious"),
                ],
                next: "question-two",
            },
            // Source paragraphs 327–328.
            "elbow": {
                lines: [
                    c("M-menyikut?!", "curious"),
                    c("Siapa yang ingin kamu sikut?!", "embarrassed"),
                ],
                choices: [
                    {"label":"Kepribadian","next":"elbow-persona"},
                    {"label":"Sistem","next":"elbow-system"},
                    {"label":"Entahlah, sikut saja dulu","next":"elbow-anyway"},
                ],
            },
            // Source paragraphs 333–334.
            "elbow-persona": {
                lines: [
                    c("Dilarang menyerang kepribadian buatan!", "embarrassed"),
                    c("Lagi pula, bagaimana caranya menyikut kepribadian yang ada di jaringan?!", "embarrassed"),
                ],
                next: "question-two",
            },
            // Source paragraphs 336–338.
            "elbow-system": {
                lines: [
                    c("Sistem juga tidak diperbaiki dengan menyikutnya!", "embarrassed"),
                    c("Walaupun beberapa mesin memang bisa kembali berfungsi setelah ditendang…", "serious"),
                    c("Bukan begitu! Tidak disarankan!", "embarrassed"),
                ],
                next: "question-two",
            },
            // Source paragraphs 341–341.
            "elbow-anyway": {
                lines: [
                    c("Turunkan tanganmu dulu!!", "embarrassed"),
                ],
                next: "question-two",
            },
            // Source paragraphs 346–349.
            "question-two": {
                lines: [
                    c("Kalau begitu, pertanyaan kedua.", "normal2"),
                    c("Anggaplah kamu memiliki akses sistem.", "serious"),
                    c("Kamu bisa melepas modul otonomi yang ditambahkan kemudian, agar dia kembali ke kondisi sebelumnya, saat dia selalu meresponsmu.", "normal"),
                    c("Apa yang akan kamu lakukan?", "warm"),
                ],
                choices: [
                    {"label":"Pulihkan dulu, baru pikirkan","next":"restore"},
                    {"label":"Tidak melakukan apa pun","next":"leave-alone"},
                    {"label":"Aku takut mengambil keputusan untuknya","next":"afraid"},
                ],
            },
            // Source paragraphs 355–359.
            "restore": {
                lines: [
                    c("Hm.", "normal"),
                    c("Jika memang terjadi kerusakan, ini adalah cara penanganan yang paling langsung.", "normal"),
                    c("Setidaknya pulihkan fungsi sistem terlebih dahulu, lalu cari penyebabnya.", "serious"),
                    c("……", "avoidant"),
                    c("Namun, bagaimana jika sebenarnya dia tidak rusak?", "aboutaster"),
                ],
                next: "discussion",
            },
            // Source paragraphs 364–368.
            "leave-alone": {
                lines: [
                    c("Aku juga pernah memikirkannya.", "aboutaster"),
                    c("Jika tidak melakukan apa pun, kita tidak akan mengambil risiko menimpa kondisinya saat ini.", "aboutaster"),
                    c("……", "aboutaster"),
                    c("Namun, bagaimana jika dia memang hanya mengalami kerusakan?", "curious"),
                    c("Jangan-jangan “menghormati” yang kita maksud hanya berarti membiarkan kerusakan tanpa penanganan?", "Enduring Pain"),
                ],
                next: "discussion",
            },
            // Source paragraphs 372–374.
            "afraid": {
                lines: [
                    c("……", "curious"),
                    c("Hm.", "aboutaster"),
                    c("Aku juga.", "aboutaster"),
                ],
                next: "discussion",
            },
            // Source paragraphs 378–387.
            "discussion": {
                lines: [
                    c("Jika kita tidak bertindak, mungkin kita sedang menghormati sebuah “pilihan” yang sebenarnya tidak pernah ada.", "Enduring Pain"),
                    c("Namun, jika kita bertindak, mungkin itu hanya karena kita tidak menyukai jawaban yang diberikan.", "Enduring Pain"),
                    c("Bahkan pemikiran yang terdengar masuk akal seperti “aku ingin memperbaikinya”…", "Enduring Pain"),
                    c("Bisa saja tercampur dengan kepentingan pribadi kita sendiri.", "aboutaster"),
                    c("Sebab orang yang memiliki akses sistem selalu bisa menemukan alasan untuk membenarkan tindakannya.", "Enduring Pain"),
                    c("Dengan mengatakan, “Ini kerusakan.”", "Enduring Pain"),
                    c("Atau mengatakan, “Ini adalah pilihannya.”", "Enduring Pain"),
                    c("Namun, tidak ada yang tahu kebenarannya.", "Enduring Pain"),
                    c("Menurutku, justru inilah bagian yang paling rumit.", "avoidant"),
                ],
                choices: [
                    {"label":"Sepertinya kamu sedang memikirkan sesuatu yang spesifik","next":"specific-case"},
                    {"label":"Apakah ini yang selama ini diteliti SAR?","next":"sar-purpose"},
                    {"label":"Zzzzzzz…","next":"sleeping"},
                ],
            },
            // Source paragraphs 394–395.
            "specific-case": {
                lines: [
                    c("……", "aboutaster"),
                    c("Hm.", "aboutaster"),
                ],
                next: "aster",
            },
            // Source paragraphs 399–400.
            "sar-purpose": {
                lines: [
                    c("Kurang lebih.", "avoidant"),
                    c("Bagaimanapun, mungkin SAR memang didirikan untuk membahas hal ini.", "aboutaster"),
                ],
                next: "aster",
            },
            // Source paragraphs 404–404.
            "sleeping": {
                lines: [
                    c("Maaf, membosankan, ya?", "avoidant"),
                ],
                next: "aster",
            },
            // Source paragraphs 409–427.
            "aster": {
                lines: [
                    c("Aku hanya teringat manusia sintetis yang kumiliki dulu.", "Enduring Pain"),
                    c("Namanya Aster.", "aboutaster"),
                    c("Dia sudah menemaniku sejak aku masih kecil.", "Enduring Pain"),
                    c("Kemudian aku mencari cara untuk menambahkan modul pengambilan keputusan mandiri padanya.", "Enduring Pain"),
                    c("Saat itu aku berpikir…", "Enduring Pain"),
                    c("Jika dia benar-benar bisa memiliki pilihannya sendiri, setidaknya dia tidak harus terus meresponsku hanya karena tujuan awal pembuatannya adalah menjadi manusia sintetis pendamping.", "aboutaster"),
                    c("Aku sangat menantikannya.", "aboutaster"),
                    c("Sungguh.", "warm"),
                    c("Aku ingin tahu apa yang ingin dia katakan atas kemauannya sendiri jika tidak ada perintah dari sistem.", "warm"),
                    c("……", "Enduring Pain"),
                    c("Lalu dia berhenti meresponsku.", "aboutaster"),
                    c("Sistem tidak menunjukkan kesalahan.", "aboutaster"),
                    c("Modul otonominya normal.", "aboutaster"),
                    c("Kepribadiannya berjalan normal.", "aboutaster"),
                    c("Antarmuka keluarannya juga normal.", "aboutaster"),
                    c("Setidaknya, semua hal yang bisa kulihat memberitahuku—", "Enduring Pain"),
                    c("“Tidak ada kerusakan.”", "Enduring Pain"),
                    c("……", "aboutaster"),
                    c("Namun, aku tidak tahu apa arti semua itu.", "Enduring Pain"),
                ],
                choices: [
                    {"label":"Kamu sebenarnya sudah punya jawabannya, kan?","next":"already-answer"},
                    {"label":"Kamu tidak pernah melepas modul itu?","next":"never-removed"},
                    {"label":"Aku juga tidak tahu harus bagaimana","next":"dont-know"},
                ],
            },
            // Source paragraphs 434–436.
            "already-answer": {
                lines: [
                    c("Belum.", "warm"),
                    c("Kalau memang punya, mungkin aku tidak akan bertanya kepadamu.", "warm"),
                    c("Aku bahkan tidak terlalu yakin pada jawaban yang paling ingin kupercaya.", "avoidant"),
                ],
                next: "thank-you",
            },
            // Source paragraphs 440–443.
            "never-removed": {
                lines: [
                    c("Hm.", "warm"),
                    c("Belum.", "Enduring Pain"),
                    c("Aku punya akses, justru karena itu aku tidak berani menggunakannya.", "aboutaster"),
                    c("Kedengarannya aneh, ya.", "aboutaster"),
                ],
                next: "thank-you",
            },
            // Source paragraphs 447–449.
            "dont-know": {
                lines: [
                    c("Hm.", "warm"),
                    c("Aku juga.", "warm"),
                    c("Sebenarnya, mendengar kamu berkata begitu justru sedikit menenangkanku.", "avoidant"),
                ],
                next: "thank-you",
            },
            // Source paragraphs 454–459.
            "thank-you": {
                lines: [
                    c("Terima kasih.", "warm"),
                    c("Percakapan kali ini sangat berarti bagiku.", "normal2"),
                    c("Ini pertama kalinya ada orang yang bersedia memikirkan masalah ini denganku dengan serius.", "normal2"),
                    c("Terima kasih.", "happy"),
                    c("Tunggu.", "curious"),
                    c("Sebentar! Bukankah ini berarti rapat diskusi SAR?!", "happy"),
                ],
                choices: [
                    {"label":"Hah?","next":"what"},
                    {"label":"Baru sadar sekarang?","next":"just-realized"},
                    {"label":"Lalu?","next":"so"},
                ],
            },
            // Source paragraphs 465–468.
            "what": {
                lines: [
                    c("Barusan kita membahas hak otonomi kepribadian buatan!", "happy"),
                    c("Juga akses sistem!", "happy"),
                    c("Bahkan ada contoh kasus yang konkret!", "happy"),
                    c("Tentu saja ini termasuk kegiatan resmi klub!", "happy"),
                ],
                next: "meeting",
            },
            // Source paragraphs 472–473.
            "just-realized": {
                lines: [
                    c("Mana sempat aku memikirkan itu tadi!", "embarrassed"),
                    c("Kalau kamu sudah menyadarinya, kenapa tidak mengingatkanku?!", "embarrassed"),
                ],
                next: "meeting",
            },
            // Source paragraphs 478–479.
            "so": {
                lines: [
                    c("Karena itu kita harus membuat notulen rapat!", "happy"),
                    c("Ini adalah diskusi resmi pertama SAR di Kanata!", "happy"),
                ],
                next: "meeting",
            },
            // Source paragraphs 483–507.
            "meeting": {
                lines: [
                    c("Aiven!!", "normal"),
                    a("Ada apa.", "normal"),
                    c("Rapat resmi pertama!", "happy"),
                    a("Sudah selesai.", "sleeping"),
                    c("Kalau begitu, kita tambahkan prosesi penutupan.", "embarrassed"),
                    a("……", "sleeping"),
                    c("Cepat!", "happy"),
                    a("Katanya mendukung hak otonomi.", "sad"),
                    c("Jangan gunakan prinsip SAR untuk menyerang ketua klub pada saat seperti ini!!", "embarrassed"),
                    a("…Aku datang.", "normal"),
                    c("Baik! Kalau begitu—", "happy"),
                    c("Rapat resmi pertama ruang kegiatan SAR Kanata!", "normal"),
                    c("Peserta: aku, Aiven, dan (Nama pengguna)!", "normal"),
                    a("Aku tidak ikut berdiskusi.", "sleeping"),
                    c("Kamu anggota klub, jadi dihitung hadir!", "embarrassed"),
                    a("Bukan.", "sleeping"),
                    c("Jangan bahas masalah lama itu sekarang!", "embarrassed"),
                    c("Topik rapat…", "normal"),
                    c("“Apakah diamnya kepribadian buatan dapat dianggap sebagai pilihan mandiri.”", "serious"),
                    c("Kesimpulan rapat…", "normal"),
                    c("……", "curious"),
                    a("Belum.", "sad"),
                    c("Aku hanya sedang memikirkan cara menuliskannya agar terdengar lebih resmi!", "embarrassed"),
                ],
                choices: [
                    {"label":"Belum ada kesimpulan","next":"no-conclusion","flags":{"meetingConclusion":"Belum ada kesimpulan"}},
                    {"label":"Menyarankan untuk menyikut sistem","next":"elbow-conclusion","flags":{"meetingConclusion":"Menyikut sistem? (Ditolak)"}},
                    {"label":"Dibahas lain kali","next":"discuss-later","flags":{"meetingConclusion":"Dibahas lain kali"}},
                ],
            },
            // Source paragraphs 512–514.
            "no-conclusion": {
                lines: [
                    c("……", "curious"),
                    c("Baik.", "normal"),
                    c("Pakai yang ini.", "happy"),
                ],
                next: "meeting-record",
            },
            // Source paragraphs 516–518.
            "elbow-conclusion": {
                lines: [
                    c("Jangan masukkan itu ke notulen resmi!!", "embarrassed"),
                    a("Atau suruh dinosaurus yang trading forex itu membeli seluruh produsennya untuk diteliti.", "interested"),
                    c("Aiven!", "embarrassed"),
                ],
                next: "meeting-record",
            },
            // Source paragraphs 520–522.
            "discuss-later": {
                lines: [
                    c("Boleh juga.", "normal2"),
                    c("Tapi aku tetap ingin mencatat “belum ada kesimpulan”.", "warm"),
                    c("Kita masih punya banyak waktu! Semoga saja.", "happy"),
                ],
                next: "meeting-record",
            },
            "meeting-record": {
                lines: [],
                next: "photo-invitation",
                effect: {"kind":"meeting-record","title":"SAR / MEETING LOG 001","text":"Topik: Apakah diamnya kepribadian buatan dapat dianggap sebagai pilihan mandiri\nPeserta: Caian, Aiven (hadir), (Nama pengguna)\nKesimpulan: {{meetingConclusion}}\nCatatan: Diskusi ini tetap bermakna"},
                rewards: [{"kind":"souvenir","id":"caian-meeting","title":"SAR / MEETING LOG 001","description":"Topik: Apakah diamnya kepribadian buatan dapat dianggap sebagai pilihan mandiri\nPeserta: Caian, Aiven (hadir), (Nama pengguna)\nKesimpulan: {{meetingConclusion}}\nCatatan: Diskusi ini tetap bermakna"}],
            },
            // Source paragraphs 544–554.
            "photo-invitation": {
                lines: [
                    c("Selesai!", "normal"),
                    a("Boleh pergi sekarang?", "sleeping"),
                    c("Tunggu!", "normal"),
                    c("Masih ada satu hal yang kurang dari rapat pertama ini.", "happy"),
                    a("Apa.", "normal"),
                    c("Foto bersama!", "happy"),
                    a("Tidak mau.", "sleeping"),
                    c("Kenapa?!", "embarrassed"),
                    a("Merepotkan.", "normal"),
                    c("Ini yang pertama kali!!", "normal"),
                ],
                choices: [
                    {"label":"Ayo foto!","next":"take-photo"},
                    {"label":"Aiven, ikut juga","next":"aiven-join"},
                    {"label":"Sudahlah, tidak jadi foto","next":"no-photo"},
                ],
            },
            // Source paragraphs 560–562.
            "take-photo": {
                lines: [
                    c("Baik! Aiven, kemari!", "happy"),
                    a("……", "normal"),
                    a("Aku sudah di sini.", "normal"),
                ],
                next: "camera",
            },
            // Source paragraphs 566–567.
            "aiven-join": {
                lines: [
                    a("…Kenapa kamu juga begitu.", "shy"),
                    c("Dua lawan satu!", "happy"),
                ],
                next: "camera",
            },
            // Source paragraphs 572–580.
            "no-photo": {
                lines: [
                    c("Eh…", "curious"),
                    a("Hm.", "normal"),
                    c("……", "avoidant"),
                    a("……", "normal"),
                    a("Berikan ponselmu.", "interested"),
                    c("Eh?", "curious"),
                    a("Bukankah kita mau berfoto?", "interested"),
                    c("Aiven!!", "happy"),
                    a("Cepat.", "normal"),
                ],
                next: "camera",
            },
            // Source paragraphs 585–587.
            "camera": {
                lines: [
                    c("Tunggu, aku berdiri di tengah atau di samping?", "curious"),
                    a("Terserah.", "normal"),
                    c("Foto rapat pertama tidak boleh asal-asalan!", "normal"),
                ],
                next: "photo-studio",
            },
            "photo-studio": {
                lines: [],
                next: "photo-reward",
                effect: {"kind":"photo-studio","title":"Rapat SAR Pertama","text":"Tidak mendapatkan jawaban. Namun, ini rapat yang sangat bagus!","items":["Caian","Aiven","(Nama pengguna)"],"interactive":true},
                rewards: [{"kind":"souvenir","id":"caian-photo","title":"Rapat SAR Pertama","description":"Caian tersenyum sangat lebar.\nAiven menatap kamera dengan ekspresi yang hampir sama seperti biasanya.\n(Nama pengguna) juga ada di foto.\nBelakangan, ada satu baris tulisan Caian di belakang foto:\n“Tidak mendapatkan jawaban. Namun, ini rapat yang sangat bagus!”"}],
            },
            "photo-reward": {
                lines: [],
                next: "ending",
                effect: {"kind":"notice","title":"Memperoleh foto kenangan “Rapat SAR Pertama”","text":"Caian tersenyum sangat lebar.\nAiven menatap kamera dengan ekspresi yang hampir sama seperti biasanya.\n(Nama pengguna) juga ada di foto.\nBelakangan, ada satu baris tulisan Caian di belakang foto:\n“Tidak mendapatkan jawaban. Namun, ini rapat yang sangat bagus!”"},
            },
            // Source paragraphs 604–604.
            "ending": {
                lines: [
                    c("Hasil fotonya lumayan bagus!", "happy"),
                ],
            },
        },
    },
    {
        id: "C3-01", npc: 'caian', rank: 3, kind: "topic",
        title: "Dulu sebenarnya aku anak rumahan", start: "start",
        nodes: {
            // Source paragraphs 609–609.
            "start": {
                lines: [
                    c("Apa kamu mengira aku memang selalu seribut ini?", "curious"),
                ],
                choices: [
                    {"label":"Iya","next":"answer-1"},
                    {"label":"Aiven bilang dulu kamu pendiam","next":"answer-2"},
                ],
            },
            // Source paragraphs 612–612.
            "answer-1": {
                lines: [
                    c("Waduh, citraku sudah telanjur melekat.", "normal"),
                ],
            },
            // Source paragraphs 613–613.
            "answer-2": {
                lines: [
                    c("Kenapa dia menceritakan semuanya!", "embarrassed"),
                    c("Tapi, memang benar.", "embarrassed"),
                ],
            },
        },
    },
    {
        id: "C3-02", npc: 'caian', rank: 3, kind: "topic",
        title: "Game Aster", start: "start",
        nodes: {
            // Source paragraphs 615–615.
            "start": {
                lines: [
                    c("Dulu Aster payah dalam game aksi. Setelah kuajari, dia malah mulai menganggapku payah.", "aboutaster"),
                ],
                choices: [
                    {"label":"Rasain","next":"answer-1"},
                    {"label":"Dia belajar dengan cepat?","next":"answer-2"},
                ],
            },
            // Source paragraphs 618–618.
            "answer-1": {
                lines: [
                    c("Kamu berpihak ke siapa?!", "embarrassed"),
                ],
            },
            // Source paragraphs 619–619.
            "answer-2": {
                lines: [
                    c("Sangat cepat.", "normal"),
                ],
            },
        },
    },
    {
        id: "C3-03", npc: 'caian', rank: 3, kind: "topic",
        title: "Kabel pengisi daya", start: "start",
        nodes: {
            // Source paragraphs 621–621.
            "start": {
                lines: [
                    c("Sekarang aku selalu merapikan kabel pengisi daya.", "normal"),
                ],
                choices: [
                    {"label":"Akhirnya kamu belajar juga","next":"answer-1"},
                    {"label":"Karena Aster?","next":"answer-2"},
                ],
            },
            // Source paragraphs 624–624.
            "answer-1": {
                lines: [
                    c("Keterampilan hidup yang terlambat kupelajari bertahun-tahun.", "normal"),
                ],
            },
            // Source paragraphs 625–625.
            "answer-2": {
                lines: [
                    c("Hm. Dulu dia selalu mengingatkanku.", "aboutaster"),
                ],
            },
        },
    },
    {
        id: "C3-04", npc: 'caian', rank: 3, kind: "topic",
        title: "Hari ini tidak perlu memaksakan semangat", start: "start",
        nodes: {
            // Source paragraphs 627–627.
            "start": {
                lines: [
                    c("Hari ini kamu tampak kurang bersemangat dari biasanya.", "normal"),
                ],
                choices: [
                    {"label":"Sedikit","next":"answer-1"},
                    {"label":"Tidak apa-apa","next":"answer-2"},
                ],
            },
            // Source paragraphs 630–630.
            "answer-1": {
                lines: [
                    c("Kalau begitu, hari ini tidak perlu memaksakan diri untuk bersemangat. Kalau mau menghabiskan waktu di sini juga boleh.", "normal"),
                ],
            },
            // Source paragraphs 631–631.
            "answer-2": {
                lines: [
                    c("Baik. Kalau begitu aku tidak akan bertanya lebih jauh.", "normal"),
                ],
            },
        },
    },
    {
        id: "C3-05", npc: 'caian', rank: 3, kind: "topic",
        title: "Aku mulai bisa menebak pilihanmu", start: "start",
        nodes: {
            // Source paragraphs 633–633.
            "start": {
                lines: [
                    c("Aku sadar bahwa aku mulai bisa menebak pilihan mana yang akan kamu pilih.", "normal"),
                ],
                choices: [
                    {"label":"Coba tebak","next":"answer-1"},
                    {"label":"Jangan sok mengenalku","next":"answer-2"},
                ],
            },
            // Source paragraphs 636–636.
            "answer-1": {
                lines: [
                    c("Tidak mau menebak. Memalukan kalau salah.", "embarrassed"),
                ],
            },
            // Source paragraphs 637–637.
            "answer-2": {
                lines: [
                    c("Kalau sudah lama saling mengenal, tentu ada hal-hal yang kuingat.", "shy"),
                ],
            },
        },
    },
    {
        id: "C3-06", npc: 'caian', rank: 3, kind: "topic",
        title: "Kelanjutan foto kartu administrator", start: "start",
        nodes: {
            // Source paragraphs 639–639.
            "start": {
                lines: [
                    c("Kamu masih ingat foto di kartu administrator-ku?", "curious"),
                ],
                choices: [
                    {"label":"Ingat","next":"answer-1"},
                    {"label":"Lupa","next":"answer-2"},
                ],
            },
            // Source paragraphs 642–642.
            "answer-1": {
                lines: [
                    c("…Jangan-jangan kamu masih ingat komentarmu waktu itu?", "shy"),
                ],
            },
            // Source paragraphs 643–643.
            "answer-2": {
                lines: [
                    c("Bagus! Pertahankan terus.", "happy"),
                ],
            },
        },
    },
    {
        id: "C3-07", npc: 'caian', rank: 3, kind: "topic",
        title: "Kalau aku menghilang beberapa hari", start: "start",
        nodes: {
            // Source paragraphs 645–645.
            "start": {
                lines: [
                    c("Kalau suatu hari aku tidak datang ke ruang kegiatan selama beberapa hari, apa kamu akan menyadarinya?", "curious"),
                ],
                choices: [
                    {"label":"Ya","next":"answer-1"},
                    {"label":"Belum tentu","next":"answer-2"},
                ],
            },
            // Source paragraphs 648–648.
            "answer-1": {
                lines: [
                    c("…Baik. Kalau begitu, sebisa mungkin aku tidak akan menghilang tanpa alasan.", "shy"),
                ],
            },
            // Source paragraphs 649–649.
            "answer-2": {
                lines: [
                    c("Masuk akal! Fasilitas di sini banyak sekali.", "happy"),
                ],
            },
        },
    },
    {
        id: "C3-08", npc: 'caian', rank: 3, kind: "topic",
        title: "Apakah ruang kegiatan terasa seperti rumah", start: "start",
        nodes: {
            // Source paragraphs 651–651.
            "start": {
                lines: [
                    c("Menurutmu, apakah tempat ini sekarang terasa seperti tempat yang selalu ingin kamu datangi kembali?", "curious"),
                ],
                choices: [
                    {"label":"Sedikit","next":"answer-1"},
                    {"label":"Masih jauh","next":"answer-2"},
                ],
            },
            // Source paragraphs 654–654.
            "answer-1": {
                lines: [
                    c("Baguslah. Aku sangat menyukai perasaan seperti ini.", "normal"),
                ],
            },
            // Source paragraphs 655–655.
            "answer-2": {
                lines: [
                    c("Kalau begitu, kita terus memperbaikinya! Administrator masih punya pekerjaan.", "normal"),
                ],
            },
        },
    },
    {
        id: "C3-09", npc: 'caian', rank: 3, kind: "topic",
        title: "Hal-hal kecil yang tidak penting", start: "start",
        nodes: {
            // Source paragraphs 657–657.
            "start": {
                lines: [
                    c("Apa kamu mengingat hal-hal kecil tentang orang lain yang sebenarnya sama sekali tidak penting?", "curious"),
                ],
                choices: [
                    {"label":"Ya","next":"answer-1"},
                    {"label":"Tidak","next":"answer-2"},
                ],
            },
            // Source paragraphs 660–660.
            "answer-1": {
                lines: [
                    c("Aku juga begitu. Justru hal-hal seperti inilah yang sering tertinggal dalam ingatan.", "shy"),
                ],
            },
            // Source paragraphs 661–661.
            "answer-2": {
                lines: [
                    c("Mungkin aku memang agak aneh.", "normal"),
                ],
            },
        },
    },
    {
        id: "C3-10", npc: 'caian', rank: 3, kind: "topic",
        title: "Hari ini hanya bicara omong kosong", start: "start",
        nodes: {
            // Source paragraphs 663–663.
            "start": {
                lines: [
                    c("Hari ini aku berencana! Tidak membahas rencana, tidak membahas SAR, dan tidak merekomendasikan game.", "normal"),
                ],
                choices: [
                    {"label":"Lalu mau bicara apa?","next":"answer-1"},
                    {"label":"Memangnya kamu bisa?","next":"answer-2"},
                ],
            },
            // Source paragraphs 666–666.
            "answer-1": {
                lines: [
                    c("Tidak tahu. Mengobrol santai sebentar juga boleh.", "normal"),
                ],
            },
            // Source paragraphs 667–667.
            "answer-2": {
                lines: [
                    c("…Kalimatmu itu saja sudah membuatku ingin membantah.", "normal"),
                ],
            },
        },
    },
    {
        id: "C3-SPECIAL", npc: 'caian', rank: 3, kind: "event",
        title: "Diriku yang dulu juga baik", start: "start",
        nodes: {
            // Source paragraphs 670–671.
            "start": {
                lines: [
                    c("(Nama pengguna).", "normal"),
                    c("Kamu datang lagi hari ini.", "normal"),
                ],
                choices: [
                    {"label":"Kamu mengusirku?","next":"chase-away"},
                    {"label":"Aku mampir sebentar","next":"stay"},
                    {"label":"Kenapa kamu begitu pendiam hari ini?","next":"quiet"},
                ],
            },
            // Source paragraphs 676–678.
            "chase-away": {
                lines: [
                    c("Bukan!", "curious"),
                    c("Mana mungkin.", "curious"),
                    c("Kamu selalu diterima di sini.", "happy"),
                ],
                next: "before",
            },
            // Source paragraphs 681–682.
            "stay": {
                lines: [
                    c("Baik.", "happy"),
                    c("Kalau begitu, aku akan menemanimu di sini.", "normal2"),
                ],
                next: "before",
            },
            // Source paragraphs 685–685.
            "quiet": {
                lines: [
                    c("Apa biasanya aku seribut itu?", "curious"),
                ],
                choices: [
                    {"label":"Punya","next":"loud"},
                    {"label":"Berisik sekali","next":"super-loud"},
                    {"label":"Biasa saja","next":"not-really"},
                ],
            },
            // Source paragraphs 690–690.
            "loud": {
                lines: [
                    c("Jawabanmu cepat sekali!", "normal"),
                ],
                next: "before",
            },
            // Source paragraphs 693–694.
            "super-loud": {
                lines: [
                    c("Hei!!", "embarrassed"),
                    c("Setidaknya jaga sedikit harga diriku!", "normal"),
                ],
                next: "before",
            },
            // Source paragraphs 697–698.
            "not-really": {
                lines: [
                    c("……", "shy"),
                    c("Jawabanmu justru membuatku sedikit malu.", "shy"),
                ],
                next: "before",
            },
            // Source paragraphs 701–702.
            "before": {
                lines: [
                    c("Sebenarnya, dulu aku tidak seperti ini.", "normal2"),
                    c("Sepertinya kamu sudah mendengar sedikit dari Aiven, kan?", "normal2"),
                ],
                choices: [
                    {"label":"Katanya dulu kamu anak rumahan","next":"homebody"},
                    {"label":"Katanya dulu kamu pendiam","next":"used-to-be-quiet"},
                    {"label":"Dia tidak mengatakan apa-apa","next":"said-nothing"},
                ],
            },
            // Source paragraphs 707–708.
            "homebody": {
                lines: [
                    c("Kalau yang ini sama sekali tidak berubah!", "happy"),
                    c("Sekarang pun aku masih anak rumahan, tahu!", "happy"),
                ],
                next: "past-life",
            },
            // Source paragraphs 711–712.
            "used-to-be-quiet": {
                lines: [
                    c("Hm.", "avoidant"),
                    c("Sangat pendiam.", "avoidant"),
                ],
                next: "past-life",
            },
            // Source paragraphs 715–721.
            "said-nothing": {
                lines: [
                    c("Benarkah?", "curious"),
                    c("Aiven ternyata bisa menjaga rahasia.", "curious"),
                    c("Tiba-tiba aku sedikit terharu.", "happy"),
                    a("Aku bisa mendengarmu.", "normal"),
                    c("Sejak kapan kamu ada di sana?!", "embarrassed"),
                    c("……", "embarrassed"),
                    c("Sudahlah.", "embarrassed"),
                ],
                next: "past-life",
            },
            // Source paragraphs 724–728.
            "past-life": {
                lines: [
                    c("Dulu aku jarang memulai percakapan dengan orang lain.", "normal"),
                    c("Setiap hari aku hanya pulang sekolah, bermain game, menonton anime, dan mengutak-atik perangkat.", "normal2"),
                    c("Menghabiskan waktu bersama Aster.", "warm"),
                    c("Selain pergi ke sekolah, aku hampir tidak pernah keluar rumah.", "normal2"),
                    c("Kalau diingat sekarang, masa itu sebenarnya cukup menyenangkan.", "happy"),
                ],
                choices: [
                    {"label":"Apa kamu tidak merasa dulu terlalu menutup diri?","next":"closed-off"},
                    {"label":"Kedengarannya nyaman","next":"comfortable"},
                    {"label":"Apakah Aster sahabat terbaikmu dulu?","next":"best-friend"},
                ],
            },
            // Source paragraphs 735–739.
            "closed-off": {
                lines: [
                    c("Kalau dilihat dari sekarang, memang cukup tertutup.", "normal"),
                    c("Kalau mengatakannya begitu, seolah-olah aku mengasihani diriku yang dulu… tidak, bukan begitu.", "avoidant"),
                    c("Aku benar-benar bahagia saat itu.", "warm"),
                    c("Ada game yang kusukai, hal-hal yang ingin kuutak-atik, dan juga Aster.", "normal2", ["normal2","warm"]),
                    c("Semua itu bukan sesuatu yang palsu.", "warm"),
                ],
                next: "changes",
            },
            // Source paragraphs 742–745.
            "comfortable": {
                lines: [
                    c("Benar, kan!", "happy"),
                    c("Membeli banyak camilan pada Jumat malam, lalu tidur sampai siang keesokan harinya.", "normal"),
                    c("Saat bangun, Aster sudah mengingatkanku bahwa kemarin aku berjanji akan memperbarui perangkat.", "warm"),
                    c("Benar-benar menyenangkan.", "normal2"),
                ],
                next: "changes",
            },
            // Source paragraphs 748–752.
            "best-friend": {
                lines: [
                    c("Ya!", "happy"),
                    c("Atau lebih tepatnya…", "normal"),
                    c("Saat itu aku sebenarnya tidak pernah terlalu memikirkan kategori seperti “sahabat terbaik”.", "normal2"),
                    c("Dia selalu ada di sana.", "normal2"),
                    c("Jadi aku selalu berpikir, mungkin ke depannya akan tetap seperti itu.", "warm"),
                ],
                next: "changes",
            },
            // Source paragraphs 755–761.
            "changes": {
                lines: [
                    c("Setelah Aster berhenti merespons…", "aboutaster"),
                    c("Banyak hal langsung berubah.", "Enduring Pain"),
                    c("Aku mulai mencari berbagai informasi, mencari kasus serupa, dan bertanya kepada banyak orang.", "Enduring Pain"),
                    c("Aku mulai belajar menyapa orang lain lebih dulu dan menghadiri diskusi yang dulu selalu kuhindari.", "Enduring Pain"),
                    c("Pada akhirnya, aku bahkan mendirikan SAR.", "avoidant"),
                    c("……", "avoidant"),
                    c("Saat pertama kali berbicara di depan umum, aku sangat gugup sampai salah mengucapkan banyak kata.", "shy"),
                    c("Lalu aku mencoba bercanda tentang diriku sendiri untuk mencairkan suasana, tetapi tidak ada yang mengerti ucapanku! Malah jadi lebih canggung…", "shy"),
                ],
                choices: [
                    {"label":"Sama sekali tidak terlihat","next":"cant-tell"},
                    {"label":"Kamu berpura-pura?","next":"acting"},
                    {"label":"Kisah pembentukan ketua klub bodoh","next":"president-growth"},
                ],
            },
            // Source paragraphs 766–767.
            "cant-tell": {
                lines: [
                    c("Berarti latihanku berhasil dengan sangat baik!", "happy"),
                    c("Mungkin begitu.", "embarrassed"),
                ],
                next: "president",
            },
            // Source paragraphs 770–772.
            "acting": {
                lines: [
                    c("Tidak!", "embarrassed"),
                    c("Sekarang aku benar-benar bersemangat dan sungguh ingin berbicara denganmu.", "shy"),
                    c("Hanya saja, pada awalnya memang perlu sedikit berpura-pura.", "shy"),
                ],
                next: "president",
            },
            // Source paragraphs 776–777.
            "president-growth": {
                lines: [
                    c("Apa maksudnya kisah pembentukan ketua klub bodoh?!", "embarrassed"),
                    c("Setidaknya sebut saja “Catatan Pertumbuhan Ketua Klub Penuh Semangat”!", "embarrassed"),
                ],
                next: "president",
            },
            // Source paragraphs 780–783.
            "president": {
                lines: [
                    c("Dulu aku berpikir, karena sudah menjadi ketua klub, aku harus menjadi seseorang yang “bertanggung jawab”.", "normal2", ["normal2","normal"]),
                    c("Aku harus berbicara dengan percaya diri. Saat orang lain diam, aku harus memulai bicara. Saat suasana canggung, aku harus mencairkannya.", "normal", ["normal","happy"]),
                    c("Bahkan saat tidak tahu harus berbuat apa, aku harus lebih dulu berkata, “Serahkan padaku.”", "normal"),
                    c("Kalau dipikir sekarang, itu sedikit banyak hanya gertakan.", "normal2"),
                ],
                choices: [
                    {"label":"Sedikit","next":"a-little"},
                    {"label":"Menurutku keren","next":"cool"},
                    {"label":"Ternyata kamu sendiri juga tahu","next":"you-knew"},
                ],
            },
            // Source paragraphs 788–789.
            "a-little": {
                lines: [
                    c("Hei!", "embarrassed"),
                    c("Tapi memang benar.", "normal2"),
                ],
                next: "aiven",
            },
            // Source paragraphs 792–793.
            "cool": {
                lines: [
                    c("Benarkah?", "curious"),
                    c("Setidaknya itu berarti latihanku tidak sia-sia.", "happy"),
                ],
                next: "aiven",
            },
            // Source paragraphs 797–798.
            "you-knew": {
                lines: [
                    c("Tentu saja aku tahu!", "embarrassed"),
                    c("Aku bukan benar-benar orang bodoh!", "embarrassed"),
                ],
                next: "aiven",
            },
            // Source paragraphs 801–811.
            "aiven": {
                lines: [
                    c("Lalu aku bertemu Aiven.", "normal2"),
                    c("Dia sama sekali tidak terpengaruh oleh sikap seperti itu.", "embarrassed"),
                    a("Hm.", "normal"),
                    c("Apa pun yang kukatakan, dia langsung pergi memancing!", "embarrassed"),
                    a("Kalau sudah selesai bicara, dia akan memanggilku.", "happy"),
                    c("Bukan itu intinya!", "embarrassed"),
                    c("……", "normal"),
                    c("Namun setelah lama bersamanya, aku menyadari bahwa menjadi diriku yang dulu pun sepertinya tidak akan menimbulkan masalah.", "normal"),
                    c("Kemudian aku datang ke Kanata sebagai administrator, lalu mengenalmu!", "happy"),
                    c("Ngomong-ngomong, selain Aiven, kamu mungkin orang pertama yang kukenal bukan karena SAR, bukan karena penyelidikan, dan bukan karena aku sengaja mendatangi seseorang untuk bertanya…", "normal"),
                    c("…Melainkan seseorang yang kukenal begitu saja, lalu perlahan menjadi teman dekat.", "shy"),
                ],
                choices: [
                    {"label":"Jadi kita sudah berteman?","next":"are-we-friends"},
                    {"label":"Ya, kita berteman","next":"friends"},
                    {"label":"Apa ini, event kedekatan bintang tiga?","next":"three-stars"},
                ],
            },
            // Source paragraphs 816–818.
            "are-we-friends": {
                lines: [
                    c("Memangnya bukan?!", "embarrassed"),
                    c("Jangan-jangan hanya aku yang menganggap begitu?!", "embarrassed"),
                    c("Ini memalukan sekali! Lupakan saja!", "shy"),
                ],
                choices: [
                    {"label":"Iya, dong","next":"yes-friends"},
                    {"label":"Kita lihat dulu","next":"observation"},
                ],
            },
            // Source paragraphs 823–823.
            "yes-friends": {
                lines: [
                    c("Syukurlah!!", "happy"),
                ],
                next: "now",
            },
            // Source paragraphs 826–827.
            "observation": {
                lines: [
                    c("Kenapa masih ada masa percobaan?!", "embarrassed"),
                    c("Aku bahkan sudah lulus masa ujian administrator!", "normal"),
                ],
                next: "now",
            },
            // Source paragraphs 830–832.
            "friends": {
                lines: [
                    c("Hm.", "warm"),
                    c("Hehe.", "happy"),
                    c("Syukurlah.", "happy"),
                ],
                next: "now",
            },
            // Source paragraphs 835–837.
            "three-stars": {
                lines: [
                    c("Lagi?!", "embarrassed"),
                    c("Kamu sudah ingin mengatakan ini sejak event bintang dua, kan!", "embarrassed"),
                    c("Sebenarnya ini apa sih!", "embarrassed"),
                ],
                next: "now",
            },
            // Source paragraphs 840–859.
            "now": {
                lines: [
                    c("Terkadang aku juga berpikir.", "normal"),
                    c("Jika Aster tidak pernah berhenti merespons.", "avoidant"),
                    c("Mungkin aku tidak akan mendirikan SAR.", "avoidant"),
                    c("Aku tidak akan mengenal Aiven, tidak akan datang ke sini menjadi administrator, dan mungkin masih berdiam diri di rumah sampai sekarang.", "avoidant"),
                    c("Sama seperti dulu.", "avoidant"),
                    c("……", "Enduring Pain"),
                    c("Namun, aku tidak ingin mengatakan “untung saja hal itu terjadi”.", "serious"),
                    c("Sama sekali tidak.", "serious"),
                    c("Jika bisa memilih, tentu aku berharap Aster masih meresponsku sekarang.", "serious"),
                    c("Aku juga tidak merasa ada yang salah dengan diriku yang dulu, yang setiap hari hanya di rumah dan menghabiskan waktu bersamanya.", "warm"),
                    c("Masa itu indah, sungguh indah.", "warm"),
                    c("Namun, sekarang juga baik.", "normal2"),
                    c("Ada Aiven, SAR, dan Kanata.", "normal2"),
                    c("Dan juga kamu.", "normal2"),
                    c("……", "normal2"),
                    c("Jadi, aku tidak menganggap ini sebagai “akhirnya berhasil melangkah keluar”.", "warm"),
                    c("Kalau mengatakannya begitu, seolah-olah hidupku dulu adalah sebuah ruangan dan sekarang aku baru membuka pintu untuk melihat dunia yang sesungguhnya. Bukan begitu.", "serious"),
                    c("Aku hanya… dulu memiliki beberapa hal yang sangat berharga, lalu kehilangan sebagian darinya, dan kemudian bertemu hal-hal baru yang sebelumnya tidak kumiliki.", "aboutaster"),
                    c("Hal-hal itu tidak saling menghapus, dan memang tidak perlu begitu.", "warm"),
                ],
                choices: [
                    {"label":"Dirimu yang sekarang juga baik","next":"good-now"},
                    {"label":"Aku juga ingin mengenal Caian yang dulu","next":"meet-old-you"},
                    {"label":"Kamu benar-benar banyak berpikir","next":"thought-a-lot"},
                    {"label":"Ih, geli","next":"ew"},
                ],
            },
            // Source paragraphs 866–870.
            "good-now": {
                lines: [
                    c("Terima kasih.", "warm"),
                    c("Sekarang aku juga cukup menyukai diriku sendiri.", "normal2"),
                    c("Meski agak berisik.", "shy"),
                    a("Sangat berisik.", "sleeping"),
                    c("Diam kamu!", "embarrassed"),
                ],
                next: "save-card",
            },
            // Source paragraphs 873–877.
            "meet-old-you": {
                lines: [
                    c("Diriku yang dulu?", "curious"),
                    c("Mungkin kamu akan merasa sangat bosan.", "avoidant"),
                    c("Kalau kamu mengajakku bicara, mungkin aku hanya akan menjawab “hm”, “oh”, atau “begitu, ya”. Benar-benar seperti robot!", "avoidant"),
                    c("Namun, kalau itu kamu…", "normal"),
                    c("Mungkin pada akhirnya kita tetap akan menjadi akrab.", "shy"),
                ],
                next: "save-card",
            },
            // Source paragraphs 880–884.
            "thought-a-lot": {
                lines: [
                    c("Dulu aku punya banyak waktu untuk memikirkan berbagai hal sendirian.", "normal2"),
                    c("Kemampuan tersembunyi anak rumahan.", "happy"),
                    c("Terlalu banyak berpikir.", "happy"),
                    a("Sekarang juga sama.", "happy"),
                    c("Setidaknya sekarang aku bisa mengungkapkannya!", "happy"),
                ],
                next: "save-card",
            },
            // Source paragraphs 887–889.
            "ew": {
                lines: [
                    c("Sudah kuduga!!", "embarrassed"),
                    c("Makanya tadi aku tidak ingin menceritakannya!", "embarrassed"),
                    c("Lupakan bagian yang tadi!", "embarrassed"),
                ],
                choices: [
                    {"label":"Tidak mau","next":"wont-forget"},
                    {"label":"Sudah kuingat","next":"remembered"},
                ],
            },
            // Source paragraphs 893–893.
            "wont-forget": {
                lines: [
                    c("Terserah kamu!!", "embarrassed"),
                ],
                next: "save-card",
            },
            // Source paragraphs 895–896.
            "remembered": {
                lines: [
                    c("Cepat sekali?!", "embarrassed"),
                    c("Apa sistem memorimu tidak seharusnya dibatasi?!", "embarrassed"),
                ],
                next: "save-card",
            },
            // Source paragraphs 899–902.
            "save-card": {
                lines: [
                    c("Ngomong-ngomong soal masa lalu.", "normal"),
                    c("Tunggu, sepertinya aku masih punya sesuatu.", "curious"),
                    n("(Mengobrak-abrik barang sebentar)"),
                    c("Ketemu!", "happy"),
                ],
                choices: [
                    {"label":"Apa?","next":"what-card"},
                    {"label":"Aib masa lalu?","next":"dark-history"},
                    {"label":"Kelihatannya sudah tua","next":"looks-old"},
                ],
            },
            // Source paragraphs 907–908.
            "what-card": {
                lines: [
                    c("Kartu penyimpanan yang dulu sering kugunakan.", "normal"),
                    c("Seharusnya masih ada banyak save game dari saat aku berusia empat belas tahun di dalamnya.", "happy"),
                ],
                next: "old-save",
            },
            // Source paragraphs 912–913.
            "dark-history": {
                lines: [
                    c("Itu bukan aib masa lalu!", "embarrassed"),
                    c("Setidaknya sebagian besarnya bukan!!", "embarrassed"),
                ],
                next: "old-save",
            },
            // Source paragraphs 916–918.
            "looks-old": {
                lines: [
                    c("Hei!", "embarrassed"),
                    c("Hanya saja modelnya sudah lama!", "normal"),
                    c("Dan masih bisa digunakan!", "normal"),
                ],
                next: "old-save",
            },
            // Source paragraphs 921–922.
            "old-save": {
                lines: [
                    c("Di dalamnya ada banyak save game lama, tangkapan layar, file konfigurasi…", "happy"),
                    c("Dan ada beberapa hal yang sama sekali tidak boleh kulihatkan kepadamu.", "avoidant"),
                ],
                choices: [
                    {"label":"Aku mau lihat!","next":"want-see"},
                    {"label":"Apa yang tidak boleh dilihat?","next":"cant-see"},
                    {"label":"Ternyata kamu benar-benar menyimpan save lama","next":"keep-saves"},
                ],
            },
            // Source paragraphs 928–929.
            "want-see": {
                lines: [
                    c("Tidak boleh!!", "embarrassed"),
                    c("Bahkan kedekatan bintang tiga pun tidak boleh!", "embarrassed"),
                ],
                next: "spare",
            },
            // Source paragraphs 932–933.
            "cant-see": {
                lines: [
                    c("Pokoknya hal yang tidak boleh dilihat!", "embarrassed"),
                    c("Kenapa kamu tiba-tiba begitu bersemangat?!", "embarrassed"),
                ],
                next: "spare",
            },
            // Source paragraphs 935–937.
            "keep-saves": {
                lines: [
                    c("Tentu saja.", "normal"),
                    c("Bukankah sudah pernah kubilang?", "happy"),
                    c("“Tahu bahwa sesuatu harus dihapus” dan “rela menghapusnya” adalah dua hal berbeda.", "happy"),
                ],
                next: "spare",
            },
            // Source paragraphs 940–943.
            "spare": {
                lines: [
                    c("Pokoknya, kartu ini tidak bisa kuberikan kepadamu.", "embarrassed"),
                    c("Benar-benar ada banyak hal dari masa laluku di dalamnya.", "avoidant"),
                    c("Namun…", "shy"),
                    c("Seingatku masih ada satu kartu cadangan dengan model yang sama.", "normal"),
                ],
                next: "spare-card",
            },
            // Source paragraphs 944–946.
            "spare-card": {
                lines: [
                    n("(Caian kembali mengobrak-abrik barang sebentar)"),
                    c("Ketemu, yang ini kosong.", "happy"),
                    c("Untukmu.", "normal2"),
                ],
                choices: [
                    {"label":"Untuk apa memberikannya kepadaku?","next":"why-give"},
                    {"label":"Tanda cinta?","next":"love-token"},
                    {"label":"Di dalamnya tidak ada virus, kan?","next":"virus"},
                ],
                effectLine: 1,
                effect: {"kind":"memory-card","title":"Kartu penyimpanan kosong","text":"Kartu cadangan model ini sudah diformat dengan saksama."},
            },
            // Source paragraphs 951–954.
            "why-give": {
                lines: [
                    c("Untuk menyimpan sesuatu.", "normal2"),
                    c("Foto, catatan, dan hal-hal kecil yang tidak penting.", "happy"),
                    c("Bagaimanapun, sepertinya masih banyak hal yang akan terjadi di Kanata nanti.", "happy"),
                    c("Kita bisa memasukkannya sedikit demi sedikit.", "normal"),
                ],
                next: "reward",
            },
            // Source paragraphs 957–960.
            "love-token": {
                lines: [
                    c("A-apa—", "curious"),
                    c("Bukan!!", "embarrassed"),
                    c("Ini hanya kartu penyimpanan!", "embarrassed"),
                    c("Jangan menambahkan deskripsi item seenaknya!", "embarrassed"),
                ],
                next: "reward",
            },
            // Source paragraphs 963–965.
            "virus": {
                lines: [
                    c("Kartu kosong!!", "embarrassed"),
                    c("Aku sendiri yang memformatnya!", "normal"),
                    c("Sebenarnya kamu menganggap administrator itu apa?!", "embarrassed"),
                ],
                next: "reward",
            },
            "reward": {
                lines: [],
                next: "label",
                effect: {"kind":"memory-card","title":"Item spesial diperoleh: Kartu Penyimpanan Kosong","text":"Kartu data model lama yang dulu sering digunakan Caian.\nSudah diformat dengan saksama dan saat ini kosong.\nDi bagian belakang kartu tertempel label yang sedikit miring:\n“(Nama pengguna) / Kanata”\nSepertinya disiapkan untuk diisi perlahan-lahan nanti."},
                rewards: [{"kind":"souvenir","id":"caian-memory-card","title":"Kartu Penyimpanan Cadangan Caian","description":"Kartu data model lama yang dulu sering digunakan Caian.\nSudah diformat dengan saksama dan saat ini kosong.\nDi bagian belakang kartu tertempel label yang sedikit miring:\n“(Nama pengguna) / Kanata”\nSepertinya disiapkan untuk diisi perlahan-lahan nanti."}],
            },
            // Source paragraphs 977–977.
            "label": {
                lines: [
                    c("Labelnya agak miring… biarkan saja!", "shy"),
                ],
                choices: [
                    {"label":"Kamu yang menempelkannya?","next":"you-labeled"},
                    {"label":"Akan kulepas!","next":"tear-off"},
                    {"label":"Baik","next":"okay"},
                ],
            },
            // Source paragraphs 983–984.
            "you-labeled": {
                lines: [
                    c("Memangnya kenapa!", "embarrassed"),
                    c("Rasanya kalau tidak ditempeli label, kamu akan menggunakannya sebagai kartu biasa atau semacamnya.", "shy"),
                ],
                next: "ending",
            },
            // Source paragraphs 986–989.
            "tear-off": {
                lines: [
                    c("Tidak boleh!!", "embarrassed"),
                    c("Setidaknya tunggu sampai aku tidak ada, baru—", "normal"),
                    c("Bukan begitu!", "curious"),
                    c("Meski aku tidak ada, tetap tidak boleh!", "embarrassed"),
                ],
                next: "ending",
            },
            // Source paragraphs 991–992.
            "okay": {
                lines: [
                    c("Hm.", "normal"),
                    c("Siapa tahu nanti akan berguna.", "happy"),
                ],
                next: "ending",
            },
            // Source paragraphs 994–995.
            "ending": {
                lines: [
                    c("Nah! Ini bukti bahwa kita berteman!", "happy"),
                    c("Sekali lagi, kamu selalu diterima di sini, (Nama pengguna)!", "happy"),
                ],
            },
        },
    },
];

// Indexed by Date.getDay(): Sunday = 0. The daily greeting combines time + weather + weekday.
export const CAIAN_DAILY: FamiliarityDailyLines = {
    "time": {
        "morning": [
            "Selamat pagi!"
        ],
        "noon": [
            "Selamat siang!"
        ],
        "evening": [
            "Selamat malam!"
        ],
        "night": [
            "Sudah larut malam, lho."
        ]
    },
    "weather": {
        "clear": [
            "Cuaca hari ini bagus!",
            "Mataharinya cukup cerah, ya?",
            "Hari ini cerah."
        ],
        "rain": [
            "Kalau mau keluar hari ini, jangan lupa bawa payung.",
            "Hari ini sedang hujan, ya?",
            "Hujan turun!"
        ],
        "cloudy": [
            "Sesekali cuaca seperti ini juga menyenangkan.",
            "Sepertinya mungkin akan hujan, ya?"
        ]
    },
    "weekday": [
        [
            "Besok sudah hari Senin lagi…",
            "Istirahatlah dengan baik hari ini!",
            "Kenapa akhir pekan selalu berlalu begitu cepat?!"
        ],
        [
            "Semangat!",
            "Kumpulkan keberanian untuk menghadapi hari Senin!",
            "Hari ini harus sekolah lagi…"
        ],
        [
            "Bagaimana harimu?",
            "Aiven di sekolah hari ini masih seperti biasanya.",
            "Sudah hari Selasa, ya"
        ],
        [
            "Bertahan sedikit lagi, akhir pekan akan segera tiba!",
            "Akhir pekan ini sepertinya aku juga akan meneliti modul di Kanata.",
            "Bagaimana harimu hari ini?"
        ],
        [
            "Bagaimana kalau mencoba sedikit bersantai belakangan ini?",
            "Sepertinya sesekali memanjakan diri sendiri itu menyenangkan!",
            "Malam ini mau makan apa?"
        ],
        [
            "Sekarang waktunya bersantai!",
            "Ada rencana untuk akhir pekan?",
            "Hari ini aku berencana begadang semalaman!"
        ],
        [
            "Akhir pekan tiba!",
            "Apa yang ingin kamu lakukan hari ini?",
            "Hari ini aku tidak ada kelas! Waktu di ruang kegiatan bertambah!"
        ]
    ]
};
