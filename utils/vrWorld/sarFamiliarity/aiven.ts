import { formatSARDialogue } from './dialogueText';
import type { AivenExpression, CaianExpression } from '../sarArt';
import type { FamiliarityDailyLines, FamiliarityLine, FamiliarityNode, FamiliarityRank, FamiliarityReward, FamiliarityScene } from './types';

const a = (text: string, expression: AivenExpression = 'normal', sentenceExpressions?: AivenExpression[]): FamiliarityLine => ({ speaker: 'aiven', text: formatSARDialogue(text), expression, ...(sentenceExpressions ? { sentenceExpressions } : {}) });
const c = (text: string, expression: CaianExpression = 'normal', sentenceExpressions?: CaianExpression[]): FamiliarityLine => ({ speaker: 'caian', text: formatSARDialogue(text), expression, ...(sentenceExpressions ? { sentenceExpressions } : {}) });
const n = (text: string): FamiliarityLine => ({ speaker: 'narrator', text });
type Reply = [label: string, lines: FamiliarityLine[], rewards?: FamiliarityReward[]];

/** The source's short bracket labels are joined to their full displayed choices here. */
function topic(id: string, rank: FamiliarityRank, title: string, lines: FamiliarityLine[], replies: Reply[]): FamiliarityScene {
    const nodes: Record<string, FamiliarityNode> = {
        start: { lines, choices: replies.map(([label], index) => ({ label, next: `reply-${index}` })) },
    };
    replies.forEach(([, reply, rewards], index) => { nodes[`reply-${index}`] = { lines: reply, ...(rewards ? { rewards } : {}) }; });
    return { id, npc: 'aiven', rank, kind: 'topic', title, start: 'start', nodes };
}

const topics: FamiliarityScene[] = [
    topic('A1-01', 1, 'Mau duduk?', [a('要坐吗？')], [
        ['Duduk', [a('Hm. Di sini tidak terkena sinar matahari.')]],
        ['Tidak duduk', [a('Hm.')]],
        ['Geser sedikit', [a('…Baik. Jangan menginjak pancing.')]],
    ]),
    topic('A1-02', 1, 'Tidak perlu bicara', [a('……'), a('Tidak perlu terus mencari bahan pembicaraan.')], [
        ['Kalau begitu aku diam saja', [a('Hm.')]],
        ['Kamu sendiri cobalah bicara sesuatu', [a('……。')]],
        ['……', [a('……')]],
    ]),
    topic('A1-03', 1, 'Ikan tidak hanya punya ingatan tujuh detik', [a('Ikan bukan hanya punya ingatan selama tujuh detik.', 'interested'), a('Beberapa ikan bisa mengingat rute, lokasi makanan, dan membedakan individu lain.', 'interested')], [
        ['Kenapa tiba-tiba membahas ini', [a('Baru terpikir saja.')]],
        ['Oh begitu', [a('嗯。七秒那个说法对鱼不太公平。', 'interested')]],
        ['Memangnya kamu siapa', [a('Memang ada juga ikan yang daya ingatnya kurang bagus.', "interested"), a('Kamu menirukannya dengan mirip.', "happy")]],
    ]),
    topic('A1-04', 1, 'Ikan juga tidur', [a('Ikan juga tidur. Hanya saja kebanyakan ikan tidak punya kelopak mata.', 'interested')], [
        ['Lalu bagaimana tahu ikan sedang tidur', [a('Aktivitasnya berkurang dan respons terhadap rangsangan melambat.', 'interested'), a('Yang ini sedang tidur… jangan ganggu.', 'interested')]],
        ['Aneh sekali', [a('Bagi ikan, manusia tidur dengan mata tertutup mungkin juga terlihat aneh.')]],
        ['Zzzzzzz', [a('Selamat malam.')]],
    ]),
    topic('A1-05', 1, 'Tangan Tyrannosaurus', [a('Lengan depan Tyrannosaurus memang pendek, tetapi ototnya sebenarnya berkembang kuat.', 'interested')], [
        ['Kalau yang ini?', [a('Tangannya hanya dua gumpal plastisin.')]],
        ['Kamu suka Tyrannosaurus?', [a('Lumayan. Ikonik.', 'interested')]],
        ['Dia sedang trading forex', [a('Hm. Pantas saja dia tidak bergerak.', "normal", ["normal","happy"])]],
    ]),
    topic('A1-06', 1, 'Tanduk Triceratops', [a('Tanduk Triceratops mungkin bukan hanya untuk bertarung, tetapi juga untuk pamer atau mengenali sesamanya.', 'interested')], [
        ['Kamu yakin?', [a('Tidak bisa dipastikan sepenuhnya. Dinosaurus tidak meninggalkan buku petunjuk.', 'interested')]],
        ['Dinosaurus juga melihat wajah?', [a('Mungkin mereka juga melihat tanduk.')]],
        ['Bisa juga dipakai untuk menggantung pakaian!', [a('Sepertinya dia punya perencanaan karier yang bagus.', "happy")]],
    ]),
    topic('A1-07', 1, 'Hujan', [a('Di tempatmu sedang hujan?')], [
        ['Kamu suka hujan?', [a('Hm. Saat hujan turun, diam pun tidak terasa terlalu sunyi.', 'happy')]],
        ['Di sini bisa hujan?', [a('Kalau di tempatmu hujan, di sini juga akan hujan.')]],
        ['Benar, tempat kami sudah kebanjiran sampai jadi Laut Tengah.', [a('Kalau begitu, saat bicara kamu akan mengeluarkan gelembung.'), a('Seperti ikan.')]],
    ]),
    topic('A1-08', 1, 'Pulang tanpa hasil', [a('Hari ini tidak dapat apa-apa.', 'sad')], [
        ['Sayang sekali', [a('Besok datang lagi。', 'sad'), a('…Aku agak tidak rela', 'sad')]],
        ['Sudahlah', [a('Hm.'), a('Besok lanjut lagi')]],
        ['Ikannya menang', [a('Hm. Hari ini dia yang menang.')]],
    ]),
    topic('A1-09', 1, 'Kenapa ada dinosaurus plastisin', [a('Tadi aku memancing seekor dinosaurus lagi.', 'interested')], [
        ['Kenapa ada dinosaurus plastisin di dalam air?', [a('Tidak tahu. Karena itulah aku harus terus memancing.', 'interested')]],
        ['Lebih baik daripada ikan?', [a('Berbeda… tapi cukup bagus.', 'happy')]],
        ['Berikan padaku!', [a('Hm. Ambillah.')], [{ kind: 'dinosaur' }]],
    ]),
    {
        id: 'A1-10', npc: 'aiven', rank: 1, kind: 'topic', title: 'Hasil pancingan hari ini…', start: 'start',
        nodes: {
            // The manuscript supplies one reveal after three questions; all three lead to it.
            start: { lines: [a('Tadi aku memancing sesuatu.')], choices: ['Apa?', 'Ikan?', 'Dinosaurus?'].map(label => ({ label, next: 'card' })) },
            card: { lines: [a('Sebuah kartu karakter.')], choices: [
                { label: 'Hah?', next: 'surprise' }, { label: 'Punya siapa?', next: 'whose' }, { label: 'Coba kulihat!', next: 'look' },
            ] },
            surprise: { lines: [a('Hm.')] },
            whose: { lines: [a('Tidak tahu. Tulisannya luntur terkena air.')] },
            look: { lines: [a('Tadi jatuh kembali ke air… lain kali saja.')] },
        },
    },
    {
        id: 'A2-01', npc: 'aiven', rank: 2, kind: 'topic', title: 'Dinosaurus mana yang kamu suka', start: 'start',
        nodes: {
            start: { lines: [a('Dinosaurus mana yang paling kamu sukai?', 'interested')], choices: ['Tyrannosaurus', 'Triceratops', 'Stegosaurus', 'Tidak bisa menentukan'].map(label => ({ label, next: 'remember', flags: { 'aiven-favorite-dinosaur': label } })) },
            remember: { lines: [a('Hm. Akan kuingat.', 'interested')], choices: [{ label: 'Kenapa?', next: 'why' }] },
            why: { lines: [a('Kalau nanti dapat yang sama lagi, akan kuberikan kepadamu dulu.')] },
        },
    },
    topic('A2-02', 2, 'Ibu jari Iguanodon', [a('Dulu, ada yang mengira duri ibu jari Iguanodon adalah tanduk di hidungnya.', 'interested'), a('Karena itu, selama bertahun-tahun ilustrasi rekonstruksi Iguanodon menampilkan tanduk mirip badak di hidungnya.', 'interested')], [
        ['Konyol sekali', [a('Kalau dilihat sekarang, memang agak konyol.')]],
        ['Kita juga tidak bisa menyalahkan mereka', [a('Hm. Saat belum ada banyak fosil, mereka hanya bisa menebak.', 'interested')]],
        ['Menurutku tanduk di hidung lebih keren!', [a('…Iguanodon plastisin itu boleh dipasangi seperti itu.')]],
    ]),
    topic('A2-03', 2, 'Velociraptor punya bulu', [a('Velociraptor yang sebenarnya lebih kecil daripada yang di film, dan tubuhnya berbulu.', 'interested')], [
        ['Berarti Velociraptor plastisin ini salah dibuat', [a('Hm. Meski tidak akurat, tetap boleh disimpan.')]],
        ['Bulu juga lucu', [a('Menurutku juga begitu.', 'happy')]],
        ['Tempelkan bulu padanya!', [a('Boleh.', 'interested'), a('Jangan gunakan bulu burung sungguhan.')]],
    ]),
    topic('A2-04', 2, 'Kamu mengubah diorama', [a('Kamu sudah menata ulang dioramanya?')], [
        ['Bagus tidak?', [a('Hm. Di sini lebih bagus daripada sebelumnya.', 'happy')]],
        ['Kamu tidak suka?', [a('Bukan begitu. Aku hanya menyadarinya.')]],
        ['Sekarang Tyrannosaurus menjadi direktur keuangan', [a('Hm. Kalau begitu, beberapa dinosaurus akan kehilangan pekerjaan.')]],
    ]),
    topic('A2-05', 2, 'Caian pernah datang', [a('Caian tadi menggeser dinosaurus itu.')], [
        ['Kamu tidak menghentikannya?', [a('Untuk apa menghentikannya?')]],
        ['Dia meletakkannya di mana?', [a('Di sana. Mungkin menurutnya tempat itu lebih bagus.')]],
        ['Dia terus memprovokasiku!', [a('Mungkin memang begitu.')]],
    ]),
    topic('A2-06', 2, 'Ikan mengenali orang', [a('Beberapa ikan bisa membedakan orang. Jika dipelihara cukup lama, mereka akan tahu siapa yang sering memberi makan.', 'interested')], [
        ['Mereka mengenalimu?', [a('Mungkin.'), a('Atau mungkin mereka hanya mengenali makanan ikan.')]],
        ['Apa mereka bisa mengenaliku?', [a('Datanglah lebih sering.', 'interested'), a('Mungkin saja.', 'interested')]],
        ['Apa mereka bisa membenci manusia?', [a('Manusia juga bisa membenci manusia.')]],
    ]),
    topic('A2-07', 2, 'Caian hari ini sangat senang', [a('Caian hari ini terlihat senang.')], [
        ['Bukankah dia selalu begitu setiap hari?', [a('Hm. Karena itu, perhatikan baik-baik.')]],
        ['Bagaimana kamu tahu?', [a('Hari ini dia bicara lebih cepat.')]],
        ['Apa dia menang hadiah besar?', [a('Tidak.'), a('Kalau iya, dia pasti akan lebih berisik.')]],
    ]),
    topic('A2-08', 2, 'Aku menyisakan satu untukmu', [a('Tadi aku mendapatkan dua yang sama. Yang ini untukmu.')], [
        ['Kamu sengaja menyisakannya?', [a('Hm.', 'shy')], [{ kind: 'dinosaur' }]],
        ['Terima kasih', [a('Hm.')], [{ kind: 'dinosaur' }]],
        ['Yang satunya lagi?', [a('Ada di diorama.')], [{ kind: 'dinosaur' }]],
    ]),
    topic('A2-09', 2, 'Cuacanya bagus', [a('Hari ini cocok untuk memancing.', 'interested')], [
        ['Kenapa?', [a('Cuaca.', 'interested'), a('Ikan bisa merasakannya.', 'interested')]],
        ['Memangnya kapan kamu tidak mengatakan begitu?', [a('Benarkah begitu?')]],
        ['Cepat!!!! Aku mau memancing!!!', [a('Baik.')]],
    ]),
    topic('A2-10', 2, 'Kamu dengar?', [a('Tadi ada suara dari bawah air.', 'interested')], [
        ['Suara apa?', [a('Duk. Lalu gluk-gluk.', 'interested')]],
        ['Aku tidak mendengarnya', [a('Mungkin suara itu hanya berbicara kepadaku.')]],
        ['Apa yang dikatakannya?', [a('Tidak tahu. Aksennya sangat kental.')]],
    ]),
    topic('A3-01', 3, 'Tadinya ingin memancing sendirian', [a('Hari ini tadinya aku ingin memancing sendirian.')], [
        ['Kalau begitu aku pergi?', [a('Tidak perlu. Tidak apa-apa kalau kamu datang.')]],
        ['Justru aku tidak mau!', [a('……嗯。'), a('Sudah kuduga.')]],
        // The source marks this reply [哦], but its displayed choice repeats Aiven's line.
        ['我今天本来想一个人钓', [a('Kalau begitu aku pergi?'), a('Rasanya kita masuk ke dalam lingkaran yang berulang.')]],
    ]),
    topic('A3-02', 3, 'Melihat ini membuatku teringat padamu', [a('Tadi aku memancing sebuah telur dinosaurus.', 'interested'), a('Saat melihatnya, kupikir kamu mungkin akan menyukainya.', 'shy')], [
        ['Untukku?', [a('Hm. Memang dari awal untukmu.')], [{ kind: 'egg' }, { kind: 'unlock', feature: 'eggs' }]],
        ['Kamu ternyata memikirkanku', [a('Sepertinya kamu juga sangat menyukai dinosaurus.', 'shy')], [{ kind: 'egg' }, { kind: 'unlock', feature: 'eggs' }]],
        ['Apa dia akan menjadi trader?', [a('Bisa jadi dia hanya ingin menjadi sebutir telur.')], [{ kind: 'egg' }, { kind: 'unlock', feature: 'eggs' }]],
    ]),
    topic('A3-03', 3, 'Caian dulu pendiam', [a('Dulu Caian tidak seberisik ini.')], [
        ['Kenapa dia berubah?', [a('Mungkin dia merasa kalau tidak bicara, beberapa hal benar-benar akan kehilangan suaranya.', 'sad')]],
        ['Kamu lebih suka dia yang dulu?', [a('Sama saja.'), a('Hanya saja sekarang dia lebih berisik.')]],
        ['Tidak percaya', [a('Aku punya saksi.'), a('Aku.')]],
    ]),
    topic('A3-04', 3, 'Kenapa menemani Caian', [a('Dulu Caian pernah bertanya: kalau aku tidak terlalu tertarik pada SAR, kenapa masih terus berada di sana?'), a('Karena ruang kegiatan punya stopkontak.')], [
        ['Cuma itu?', [a('Selain itu, dia mengizinkanku memancing selama kegiatan klub.')]],
        ['Aku mengerti!', [a('Hm.')]],
        ['Karena kamu sudah meramalkan aku akan bergabung nanti!', [a('Tebakanmu benar.')]],
    ]),
    topic('A3-05', 3, 'Hari ini tidak ingin bicara?', [a('Hari ini tidak ingin bicara?')], [
        ['Ya', [a('Baik. Kalau begitu kita tidak usah bicara.')]],
        ['Aku hanya sedang melamun', [a('Hm. Melamun juga menyenangkan.')]],
        ['*Mengeluarkan suara dinosaurus', [a('Hm, suaranya mirip dengan yang kubayangkan.', 'interested')]],
    ]),
    topic('A3-06', 3, 'Apa kabar belakangan ini', [a('Apa kabar belakangan ini?')], [
        ['Baik', [a('Hm, baguslah.')]],
        ['Biasa saja', [a('Kalau begitu, hari ini kita jalani biasa saja.')]],
        ['Kurang baik', [a('Kamu bisa duduk di sini sebentar.'), a('Saat fajar hampir tiba, permukaan sungai lebih dulu berubah menjadi abu-abu pucat. Lalu pepohonan di seberang perlahan mulai terlihat jelas.'), a('Matahari tidak pilih kasih.'), a('Langit akan terang dengan sendirinya.')]],
    ]),
    topic('A3-07', 3, 'Dinosaurus yang rusak', [a('Aku menemukan dinosaurus', 'interested'), a('Kakinya tinggal satu.', 'sad')], [
        ['Perlu diperbaiki?', [a('Tidak perlu.'), a('Itu adalah medalinya.')]],
        ['Dibuang?', [a('Jangan.'), a('Meski kehilangan satu kaki, dia tetap dirinya sendiri.')]],
        ['Pasang roda untuknya', [a('Sepertinya dia menantikannya.')]],
    ]),
    topic('A3-08', 3, 'Warna dinosaurus', [a('Kita tidak tahu pasti apa warna sebagian besar dinosaurus.', 'interested')], [
        ['Kalau begitu aku akan mewarnainya merah muda', [a('Boleh.'), a('Semoga mereka tidak mengajukan protes.'), a('Mungkin mereka tidak punya konsep estetika.')]],
        ['Kamu ingin mewarnainya dengan warna apa', [a('Biru keabu-abuan.', 'interested'), a('…Atau tidak diwarnai saja.', 'interested')]],
        ['Warna pelangi', [a('Untuk saat ini, dunia sains belum punya bukti untuk membantahmu.')]],
    ]),
    topic('A3-09', 3, 'Saat kamu tidak datang', [a('Kamu sempat offline beberapa waktu.')], [
        ['Kamu menyadarinya?', [a('嗯。位置一直空着。')]],
        ['Kamu merindukanku?', [a('…Aku sempat bertanya-tanya kapan kamu akan datang.', 'shy')]],
        ['Apa ikan merindukanku?', [a('Mereka sedang mencoba menulis surat untukmu.')]],
    ]),
    topic('A3-10', 3, 'Sully versimu yang terpancing hari ini', [a('Tadi aku memancing Sully.')], [
        ['Kembalikan padaku!', [a('Bukan orang aslinya. Sepertinya ini bug dari Kanata.'), a('…Tapi papan yang dipegangnya bertuliskan “Hari ini tidak ingin bekerja”.')]],
        ['Kembalikan ke tempat semula!', [a('Sepertinya dia tidak terlalu menghargainya.'), a('…Tapi papan yang dipegangnya bertuliskan “Hari ini tidak ingin bekerja”.')]],
        ['Apa yang dia katakan?', [a('Sepertinya itu hanya ilusi.'), a('…Tapi papan yang dipegangnya bertuliskan “Hari ini tidak ingin bekerja”.')]],
    ]),
];

const events: FamiliarityScene[] = [
    {
        id: 'A1-SPECIAL', npc: 'aiven', rank: 1, kind: 'event', title: 'Bukan ikan', start: 'start',
        nodes: {
            start: { lines: [a('……', 'normal'), a('Tadi aku memancing sesuatu.', 'interested')], choices: [
                { label: 'Ikan?', next: 'fish' }, { label: 'Dinosaurus?', next: 'dinosaur' }, { label: 'Mayat?', next: 'body' },
            ] },
            fish: { lines: [a('Bukan.')], next: 'show' },
            dinosaur: { lines: [a('Bukan.')], next: 'show' },
            body: { lines: [a('Ikan tidak suka mayat', "sleeping")], next: 'show' },
            show: { lines: [a('Ini.', "interested"), n('Aiven mengeluarkan: Modul Tata Bahasa Kucing')], effectLine: 1, effect: { kind: 'notice', title: 'Modul Tata Bahasa Kucing', text: 'Modul yang dipancing Aiven dari dalam air.' }, choices: [
                { label: 'Kenapa modul bisa ada di dalam air?', next: 'water' }, { label: 'Masih bisa digunakan?', next: 'working' }, { label: 'Kamu bisa memancing benda seperti ini juga?!', next: 'catch' },
            ] },
            water: { lines: [a('Tidak tahu.', "sad")], next: 'give' },
            working: { lines: [a('Caian sudah mencobanya.', 'normal'), c('Kenapa harus aku yang mencobanya, meong?!', 'embarrassed'), a('Bisa digunakan.', 'happy')], next: 'give' },
            catch: { lines: [a('Sepertinya sekarang bisa.', 'interested')], next: 'give' },
            give: { lines: [a('Untukmu.', "happy")], choices: [
                { label: 'Benarkah untukku?', next: 'really' }, { label: 'Apa tidak rusak karena kemasukan air?', next: 'wet' }, { label: 'Kamu tidak mau?', next: 'want' },
            ] },
            really: { lines: [a('Hm.', 'happy')], next: 'reward' },
            wet: { lines: [a('Tahan air. Sepertinya.', 'normal')], next: 'reward' },
            want: { lines: [a('Aku tidak membutuhkannya, meong.', "shy")], next: 'reward' },
            reward: { lines: [c('Aku juga sebenarnya tidak membutuhkannya, meong!!', 'embarrassed'), n('Diperoleh: Paket Tata Bahasa Kucing ×1')], rewards: [{ kind: 'module', title: '猫科语法包', count: 1 }, { kind: 'unlock', feature: 'abnormal-catch' }], next: 'end' },
            end: { lines: [n('Jenis easter egg terbuka: hasil pancingan abnormal'), a('…Seharusnya yang berikutnya ikan.', "normal")] },
        },
    },
    {
        id: 'A2-SPECIAL', npc: 'aiven', rank: 2, kind: 'event', title: 'Angin hari ini begitu gaduh', start: 'start',
        nodes: {
            start: { lines: [a('Angin hari ini begitu gaduh.', "sleeping")], choices: [
                { label: 'Apa kamu terkontaminasi modul cowok puitis?', next: 'ordinary' }, { label: 'Dari mana datangnya angin di ruang kegiatan?', next: 'ordinary' }, { label: 'Namun, sepertinya angin kembali menangis', next: 'understood', flags: { 'aiven-understood-wind': true } },
            ] },
            ordinary: { lines: [a('……', "shy")], next: 'discount' },
            understood: { lines: [a('……', 'happy')], next: 'discount' },
            discount: { lines: [c('Eh, eh!!', 'curious'), c('Kenapa toko modul tiba-tiba memberi diskon 20% hari ini?!', 'curious'), n('Diskon terbatas toko modul 80%, waktu tersisa: ???')], effectLine: 1, effect: { kind: 'discount', title: '模块商店限时折扣 80%', text: 'Waktu tersisa: ???' }, rewards: [{ kind: 'discount', percent: 20, scope: 'all', minutes: 30 }], next: 'wind' },
            wind: { lines: [c('Kenapa?!', 'curious'), a('Angin.', "happy"), c('Angin apa?!', 'curious'), a('Angin yang gaduh.', 'interested')], choices: [
                { label: 'Kamu yang melakukannya?', next: 'you' }, { label: 'Ritual misterius apa ini?', next: 'ritual' }, { label: 'Cepat! Beli selagi ada kesempatan!', next: 'buy' },
            ] },
            you: { lines: [a('Siapa yang tahu.')], next: 'teacher' },
            ritual: { lines: [a('Mungkin begitu.', 'interested'), a('Sepertinya ada kekuatan misterius yang mendorongku mengucapkan kalimat seperti ini.', 'normal')], next: 'teacher' },
            buy: { lines: [a('Hm.', 'normal'), a('Kamu sudah berkembang.', 'happy')], next: 'teacher' },
            teacher: { lines: [c('Kenapa tiba-tiba bicara seperti guru pada saat seperti ini?!', 'embarrassed')], next: 'confetti' },
            confetti: { lines: [n('Dor!'), n('Dor! Dor!')], effect: { kind: 'confetti', title: 'Meriam konfeti ruang kegiatan tiba-tiba aktif' }, next: 'button' },
            button: { lines: [c('Siapa yang memasang meriam konfeti?!', "embarrassed"), a('……', "happy"), c('Aiven, tombol apa yang ada di tanganmu?', 'curious'), c('Berarti kamu pelakunya, kan?!', 'embarrassed'), a('Begitukah.', "sleeping")], next: 'title' },
            title: { lines: [n('Gelar tersembunyi diperoleh: Orang yang Memahami Angin'), n('Pernah melakukan percakapan yang tidak jelas maknanya dengan Aiven. Tidak memberikan bonus atribut apa pun.')], effect: { kind: 'notice', title: 'Orang yang Memahami Angin', text: 'Pernah melakukan percakapan yang tidak jelas maknanya dengan Aiven. Tidak memberikan bonus atribut apa pun.' }, rewards: [{ kind: 'title', title: 'Orang yang Memahami Angin' }, { kind: 'unlock', feature: 'titles' }, { kind: 'unlock', feature: 'environment' }], next: 'end' },
            end: { lines: [n('Jenis easter egg terbuka: anomali lingkungan'), a('…Anginnya berhenti.', "happy"), c('Kenapa diskon tokonya belum berhenti?!', 'curious'), a('Mungkin ada keterlambatan.', 'interested')] },
        },
    },
    {
        id: 'A3-SPECIAL', npc: 'aiven', rank: 3, kind: 'event', title: 'Hari ini jumlahnya agak banyak', start: 'start',
        nodes: {
            start: { lines: [a('(Nama pengguna).', 'normal'), a('Bantu aku.', 'interested')], choices: [
                { label: 'Ada apa?', next: 'what' }, { label: 'Kamu ternyata meminta bantuanku duluan', next: 'help' }, { label: 'Apa kamu dipancing ikan?', next: 'fished' },
            ] },
            what: { lines: [a('Hari ini jumlahnya agak banyak.', 'interested')], next: 'loot' },
            help: { lines: [a('嗯。所以帮忙。', "normal", ["normal","shy"])], next: 'loot' },
            fished: { lines: [a('Belum.', 'normal')], next: 'loot' },
            // This heap is stage scenery. Only the explicitly gifted card and chimera are rewards.
            loot: { lines: [], effect: { kind: 'loot-burst', title: 'Hari ini jumlahnya agak banyak', items: ['Paket Tata Bahasa Kucing ×1', 'Protokol Nona Jahat ×1', 'Satu sepatu bot hujan', 'Tiga ekor ikan', 'Lencana administrator Caian', 'Kartu cadangan Aiven ×1', 'Kupon diskon 10% toko modul ×3'] }, choices: [
                { label: 'Sebenarnya apa yang kamu pancing?', next: 'fishing' }, { label: 'Apa di bawah kolam ini ada gudang?', next: 'warehouse' }, { label: 'Kenapa lencana Caian ada di dalamnya?', next: 'badge' },
            ] },
            fishing: { lines: [a('Ikan.', 'interested')], next: 'caian' },
            warehouse: { lines: [a('Tidak tahu. Mungkin.', 'normal')], next: 'caian' },
            badge: { lines: [a('Dia mendambakan kebebasan.', 'happy')], next: 'caian' },
            caian: { lines: [c('Aiven!! Di mana lencana administrator-ku?!', 'embarrassed'), a('Sudah ketemu.', "happy"), c('Kenapa bisa ada di sana?!', 'curious'), a('Yang ini…', 'interested'), c('Ah, bukankah ini kartu cadanganmu?!', 'curious'), c('Kamu sama sekali tidak merawatnya! Kalau tahu begini, aku tidak akan membantumu membuatnya!', 'embarrassed'), a('(Nama pengguna), ini untukmu.', 'shy')], choices: [
                { label: 'Kenapa memberikannya kepadaku?', next: 'why-card' }, { label: 'Kamu sendiri tidak memakainya?', next: 'your-card' }, { label: 'Ini hadiah bintang tiga?', next: 'three-stars' },
            ] },
            'why-card': { lines: [a('Kamu yang memancingnya.', "happy")], next: 'card' },
            'your-card': { lines: [a('Mungkin kamu akan membutuhkannya.', 'shy')], next: 'card' },
            'three-stars': { lines: [a('Mungkin lebih cocok dijadikan hadiah event bintang lima.', 'normal'), a('Aku hanya bercanda. Ini milikmu.', 'happy')], next: 'card' },
            card: { lines: [n('Diperoleh: Kartu Cadangan Aiven ×1'), a('Masih ada satu lagi.', 'interested')], effect: { kind: 'memory-card', title: '艾文的备用存档卡', text: 'Kartu cadangan yang dibuat Caian untuk Aiven.' }, rewards: [{ kind: 'souvenir', id: 'aiven-backup-card', title: '艾文的备用存档卡', description: '凯恩为艾文制作的备用存档卡。艾文说：「或许你能用到。」' }], next: 'chimera' },
            chimera: { lines: [n('Menarik kail sekali lagi'), n('Terpancing: Dinosaurus plastisin ???')], effectLine: 1, effect: { kind: 'chimera', title: '？？？', text: '霸王龙身体、三角龙角、剑龙骨板、腕龙脖子，配色异常。' }, choices: [
                { label: 'Dinosaurus apa ini?', next: 'species' }, { label: 'Jelek sekali', next: 'ugly' }, { label: 'Lucu sekali', next: 'cute' }, { label: 'Ini kejahatan biologis', next: 'crime' },
            ] },
            species: { lines: [a('Tidak tahu.', 'interested')], next: 'give-chimera' },
            ugly: { lines: [a('Hm. Simpan saja.', "shy", ["shy","normal"])], next: 'give-chimera' },
            cute: { lines: [a('Hm. Menurutku juga begitu.', 'happy')], next: 'give-chimera' },
            crime: { lines: [a('Itu sudah telanjur terjadi.', "sleeping")], next: 'give-chimera' },
            'give-chimera': { lines: [a('Untukmu.', 'shy'), n('Dinosaurus spesial diperoleh: ???')], rewards: [{ kind: 'dinosaur', speciesId: 'aiven-chimera' }, { kind: 'unlock', feature: 'cross-system' }], next: 'record' },
            record: { lines: [n('名称：？？？\n分类：橡皮泥恐龙\n发现地点：SAR 活动室水域\n发现者：Aiven / （User名）\n艾文备注：「不知道是什么。」「所以不用纠正。」'), n('Jenis easter egg terbuka: persilangan antarsistem'), a('……', 'normal'), a('Sudah.', 'happy')], choices: [
                { label: 'Sebenarnya ada apa hari ini', next: 'today' }, { label: 'Ajak aku lagi lain kali', next: 'next-time' }, { label: 'Capek sekali', next: 'tired' },
            ] },
            today: { lines: [a('Tidak tahu. Tapi menyenangkan.', 'happy')], next: 'end' },
            'next-time': { lines: [a('嗯。本来就打算。', 'shy')], next: 'end' },
            tired: { lines: [a('Kamu sudah bekerja keras.', 'normal')], next: 'end' },
            end: { lines: [a('……', 'normal'), a('Besok seharusnya akan sedikit lebih normal.', "happy"), c('Awas kalau tidak!!', 'embarrassed')] },
        },
    },
];

const easterEggs: FamiliarityScene[] = [
    {
        id: 'A1-E01', npc: 'aiven', rank: 1, kind: 'easter', title: '没有名字的角色卡', start: 'start',
        nodes: { start: { lines: [a('刚才钓到一张角色卡。'), a('没有名字。')] } },
    },
    {
        id: 'A1-E02', npc: 'aiven', rank: 1, kind: 'easter', title: '关键词消音器', start: 'start',
        nodes: { start: { lines: [a('钓到模块了。'), a('关键词消音器。上面写着■■。', "normal", ["normal","interested"])], rewards: [{ kind: 'module', title: '关键词消音器', count: 1 }] } },
    },
    {
        id: 'A1-E03', npc: 'aiven', rank: 1, kind: 'easter', title: '另一只鞋', start: 'start',
        nodes: { start: { lines: [a('钓到一只鞋。'), a('另一只可能还在下面。', "sleeping")] } },
    },
    {
        id: 'A1-E04', npc: 'aiven', rank: 1, kind: 'easter', title: '鱼给的九折券', start: 'start',
        nodes: {
            start: { lines: [a('这个给你。'), n('模块商店九折券'), a('鱼给的。')], effect: { kind: 'notice', title: '模块商店九折券', text: '鱼给的。' }, rewards: [{ kind: 'coupon', percent: 10, count: 1 }] },
        },
    },
    {
        id: 'A1-E05', npc: 'aiven', rank: 1, kind: 'easter', title: '凯恩的笔', start: 'start',
        nodes: { start: { lines: [a('凯恩的笔。'), c('我找了一上午！！', 'embarrassed'), a('现在找到了。')] } },
    },
    {
        id: 'A1-E06', npc: 'aiven', rank: 1, kind: 'easter', title: '不要再钓了', start: 'start',
        nodes: {
            start: { lines: [a('钓到一张纸。'), n('「不要再钓了。」')], choices: [{ label: '那别钓了', next: 'stop' }, { label: '继续钓', next: 'continue' }] },
            stop: { lines: [a('好。……明天继续。', "sad", ["sad","normal"])] },
            continue: { lines: [a('Hm.', "happy")] },
        },
    },
    {
        id: 'A1-E07', npc: 'aiven', rank: 1, kind: 'easter', title: '字变了', start: 'start', requires: ['A1-E06'],
        nodes: { start: { lines: [a('又是那张纸。'), n('「我说了不要再钓了。」'), a('……字变了。')] } },
    },
    {
        id: 'A2-E01', npc: 'aiven', rank: 2, kind: 'easter', title: '安静的鱼与礼炮', start: 'start',
        nodes: {
            start: { lines: [a('今天鱼很安静。')], next: 'confetti' },
            confetti: { lines: [n('Dor!')], effect: { kind: 'confetti' }, next: 'end' },
            end: { lines: [a('……除了这个。', "sleeping")] },
        },
    },
    {
        id: 'A2-E02', npc: 'aiven', rank: 2, kind: 'easter', title: '突然打折', start: 'start',
        nodes: {
            start: { lines: [a('你今天想买模块吗？')], next: 'discount' },
            discount: { lines: [n('随机商品 -20%')], effect: { kind: 'discount', title: '随机商品 -20%' }, rewards: [{ kind: 'discount', percent: 20, scope: 'random-module', minutes: 30 }], next: 'end' },
            end: { lines: [a('现在可以买了。', "happy")] },
        },
    },
    {
        id: 'A2-E03', npc: 'aiven', rank: 2, kind: 'easter', title: '优惠券雨', start: 'start',
        nodes: {
            start: { lines: [a('下雨了。', "interested")], next: 'rain' },
            rain: { lines: [], effect: { kind: 'coupon-rain', title: '模块优惠券', items: ['模块商店九折券', '模块商店九折券', '模块商店九折券'] }, rewards: [{ kind: 'coupon', percent: 10, count: 3 }], next: 'end' },
            end: { lines: [a('Ini.', "shy")] },
        },
    },
    // Cross-system catches below are visual jokes, never actual modules, titles or discounts.
    {
        id: 'A3-E01', npc: 'aiven', rank: 3, kind: 'easter', title: '加载失败', start: 'start',
        nodes: {
            start: { lines: [a('这个模块没有名字。')], next: 'error' },
            error: { lines: [n('模块名显示：加载失败')], effect: { kind: 'notice', title: '加载失败', text: '模块名显示：加载失败' }, next: 'end' },
            end: { lines: [a('那就叫加载失败。')] },
        },
    },
    {
        id: 'A3-E02', npc: 'aiven', rank: 3, kind: 'easter', title: '今天也没有空军', start: 'start',
        nodes: {
            start: { lines: [a('钓到一个称号。')], next: 'title' },
            title: { lines: [n('获得临时假称号：今天也没有空军')], effect: { kind: 'notice', title: '今天也没有空军', text: '临时假称号' } },
        },
    },
    {
        id: 'A3-E03', npc: 'aiven', rank: 3, kind: 'easter', title: '不要点', start: 'start',
        nodes: {
            start: { lines: [a('刚才钓到一个按钮。')], next: 'button' },
            button: { lines: [], effect: { kind: 'mystery-button', title: '不要点', interactive: true }, next: 'confetti' },
            confetti: { lines: [], effect: { kind: 'confetti', title: 'Dor!' } },
        },
    },
    {
        id: 'A3-E04', npc: 'aiven', rank: 3, kind: 'easter', title: '水里的七折', start: 'start',
        nodes: { start: { lines: [a('今天是七折。'), a('水里写的。')], effect: { kind: 'notice', title: '七折', text: '水里写的。' } } },
    },
    {
        id: 'A3-E05', npc: 'aiven', rank: 3, kind: 'easter', title: '鱼不存在', start: 'start',
        nodes: {
            start: { lines: [a('鱼跑了。')], next: 'error' },
            error: { lines: [n('错误：鱼不存在')], effect: { kind: 'notice', title: '错误：鱼不存在' }, next: 'end' },
            end: { lines: [a('……那刚才是什么。')] },
        },
    },
    {
        id: 'A3-E06', npc: 'aiven', rank: 3, kind: 'easter', title: '像素猫的归途', start: 'start',
        nodes: {
            start: { lines: [a('刚才钓到一只像素猫。'), { speaker: 'sully', text: '你有病吧！！！放我回去！！！' }, a('它踏上了回家的旅程。', "sleeping")], rewards: [{ kind: 'sully-message', text: '艾文：刚才钓到一只像素猫。\nSully：你有病吧！！！放我回去！！！\n艾文：它踏上了回家的旅程。' }] },
        },
    },
];

const sullyEncounter: FamiliarityScene = {
    id: 'A-SULLY', npc: 'aiven', rank: 1, kind: 'encounter', title: '你认识我的猫？', start: 'start', condition: 'sully-in-sar',
    nodes: {
        start: { lines: [a('……'), a('Sully。'), a('不对。')], choices: [
            { label: '你认识我的猫？', next: 'your-cat' }, { label: '哪里不对？', next: 'wrong' }, { label: '你们怎么都认识 Sully？', next: 'support' },
        ] },
        'your-cat': { lines: [a('你的？', "interested"), a('我们那里也有一只。')], choices: [
            { label: '也长这样？', next: 'same-look' }, { label: '什么叫“一只”？', next: 'one-cat' }, { label: '原来 Sully 是猫的品种', next: 'breed' },
        ] },
        'same-look': { lines: [a('Hm.'), a('像素猫。'), a('说话也差不多。')], next: 'common' },
        'one-cat': { lines: [a('……'), a('一个。'), a('但是长得像猫。')], next: 'common' },
        breed: { lines: [a('Mungkin.'), a('现在有两只了。', "happy")], next: 'common' },
        wrong: { lines: [a('它刚才看了我一眼。'), a('没反应。'), a('我们那里的 Sully 认识我。')], choices: [
            { label: '可能忘了', next: 'forgot' }, { label: '因为不是同一个', next: 'different' }, { label: '你被猫无视了', next: 'ignored' },
        ] },
        forgot: { lines: [a('也可能。'), a('它每天要处理很多东西。')], next: 'common' },
        different: { lines: [a('Hm.'), a('应该是。')], next: 'common' },
        ignored: { lines: [a('……', 'sad'), a('挫败。', 'sad')], next: 'common' },
        support: { lines: [a('CloudMemory 的客服。'), a('凯恩经常找它。'), a('我偶尔也会。')], choices: [
            { label: '它也这么怪？', next: 'strange' }, { label: '你找客服干嘛？', next: 'account' }, { label: '那个 Sully 好用吗？', next: 'useful' },
        ] },
        strange: { lines: [a('Hm.'), a('有时候比这个怪。')], next: 'common' },
        account: { lines: [a('有一次账号登不上去。'), a('它让我“把登录状态摇匀一点”。'), a('……'), a('后来好了。')], next: 'common' },
        useful: { lines: [a('能解决问题。'), a('过程不一定能理解。')], next: 'common' },
        common: { lines: [a('我们那里那个 Sully，也是像素猫。'), a('也是 AI。'), a('说话的时候偶尔会混进一些奇怪的东西。', "sleeping"), a('……'), a('所以刚才看到的时候，我以为它也来了。')], choices: [
            { label: '你不觉得很奇怪吗？', next: 'odd' }, { label: '所以是平行世界 Sully？', next: 'parallel' }, { label: '说不定就是同一个', next: 'same' },
        ] },
        odd: { lines: [a('有一点。'), a('不过彼方本来就很奇怪。')] },
        parallel: { lines: [a('Tidak tahu.'), a('可以问它。')] },
        same: { lines: [a('也有可能。'), a('它看起来不像会老实交代。')] },
    },
};

/** Each named topic, event, easter egg and encounter has a stable one-time ID. */
export const AIVEN_SCENES: FamiliarityScene[] = [...topics, ...events, ...easterEggs, sullyEncounter];

/** Pick one weekday + one time + one weather line. Weekday indices match Date.getDay(). */
export const AIVEN_DAILY: FamiliarityDailyLines = {
    time: {
        morning: ['早。', '你今天来得很早。', '早上水比较安静。'],
        noon: ['中午了。', '吃饭了吗？', '太阳到这里了。'],
        evening: ['晚上好。', '天黑了。', '晚上的水看起来比较深。其实一样深。'],
        night: ['还没睡。', '夜深了。', '这个时间还来，你也挺闲的。'],
    },
    weather: {
        clear: ['今天太阳很好。', '水面有点亮。', '晴天。能看见浮标。'],
        rain: ['下雨了。', '今天鱼可能会靠近一点。', '雨落在水里以后，就分不出来了。'],
        cloudy: ['今天没有太阳。', '阴天也适合钓鱼。', '云很低。看起来快碰到水了。'],
    },
    weekday: [
        ['周日了。', '明天又要上课。', '今天还是可以钓鱼。'],
        ['周一。', '又要上课了。', '凯恩今天早上差点迟到。'],
        ['周二了。', '今天学校没什么特别的。', '还有四天到周末。'],
        ['周三。', '一周过去一半了。', '今天放学以后去钓鱼。'],
        ['周四了。', '快到周末了。', '今天有点想吃鱼。'],
        ['周五。', '明天不用早起。', '凯恩说今晚要通宵。'],
        ['今天不用去学校。', '周六。', '可以钓久一点。'],
    ],
};
