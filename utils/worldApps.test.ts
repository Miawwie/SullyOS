import { describe, expect, it } from 'vitest';
import { parseEdition, parseWatchComments } from './worldApps';

describe('Nonton Bareng', () => {
    it('membaca JSON berpagar dan membuang nama yang tidak diundang', () => {
        const raw = '```json\n[{"name":"Aria","text":"Seru!"},{"name":"Orang lain","text":"hai"}]\n```';
        expect(parseWatchComments(raw, ['Aria'])).toEqual([{ name: 'Aria', text: 'Seru!' }]);
    });
    it('cadangan baris "Nama: teks" dan jawaban polos satu karakter', () => {
        expect(parseWatchComments('Aria: wah\nBima: hmm', ['Aria', 'Bima'])).toHaveLength(2);
        expect(parseWatchComments('wah keren', ['Aria'])).toEqual([{ name: 'Aria', text: 'wah keren' }]);
        expect(parseWatchComments('wah keren', ['Aria', 'Bima'])).toEqual([]);
    });
});

describe('Koran Harian', () => {
    it('membaca edisi dan menolak yang kosong', () => {
        const edition = parseEdition('Ini: {"name":"Pos","articles":[{"title":"Judul","body":"Isi"}]}', 1);
        expect(edition).toMatchObject({ name: 'Pos', headline: 'Judul', articles: [{ section: 'Kabar' }] });
        expect(() => parseEdition('maaf')).toThrow();
    });
});
