/** Minta AI memilih isi paket misteri, lalu simpan sebagai paket yang sedang dikirim. */
import { safeFetchJson } from './safeApi';
import { AppID, type APIConfig, type CharacterProfile } from '../types';
import { readParcels, shippingDelay, writeParcels } from './tokomiExtras';

export const sendMysteryParcel = async (character: CharacterProfile, userName: string, apiConfig: APIConfig): Promise<void> => {
    if (!apiConfig.baseUrl || !apiConfig.apiKey || !apiConfig.model) throw new Error('Atur API percakapan terlebih dahulu di Settings');
    const personality = [character.description, character.systemPrompt, character.worldview].filter(Boolean).join('; ').slice(0, 1800);
    const recent = readParcels().filter(item => item.charId === character.id).slice(0, 5).map(item => item.name).join(', ');
    const prompt = `Karakter fiksi ini diam-diam mengirim satu hadiah kejutan kepada ${userName}. Pilih barang yang spesifik dan sesuai kepribadiannya, lalu tulis pesan pendek (1-2 kalimat) yang diselipkan di paket. Tulis dalam bahasa Indonesia.${recent ? ` Jangan mengulang: ${recent}.` : ''}\nKarakter: ${character.name}\nKepribadian/konteks: ${personality || 'Ikuti nama dan persona karakter.'}\nBalas HANYA JSON valid: {"name":"nama barang","emoji":"satu emoji","note":"pesan di paket"}`;
    const data = await safeFetchJson(`${apiConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` }, body: JSON.stringify({ model: apiConfig.model, messages: [{ role: 'user', content: prompt }], temperature: 0.95, max_tokens: 2000, stream: false }) }, 0, 45000, { appId: AppID.Tokomi, appName: 'Tokomi', charId: character.id, charName: character.name, purpose: 'Paket misteri' });
    const json = String(data?.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/)?.[0];
    if (!json) throw new Error('AI tidak mengembalikan data paket yang valid');
    const parsed = JSON.parse(json);
    const name = String(parsed.name || '').trim().slice(0, 80);
    if (!name) throw new Error('Isi paket kosong');
    const now = Date.now();
    writeParcels([{ id: `PKT-${now.toString(36)}`, charId: character.id, name, emoji: String(parsed.emoji || '🎁').trim().slice(0, 8), note: String(parsed.note || '').trim().slice(0, 240), arriveAt: now + shippingDelay() }, ...readParcels()]);
};
