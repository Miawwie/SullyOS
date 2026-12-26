import type { CharacterProfile } from '../types';
import { buildMomentsAgentSnapshot } from './emMomentsAgentSnapshot';
import { isMomentsBackendPaired, pollMomentsBackendInbox, putMomentsBackendSnapshot, upsertMomentsBackendCharacter } from './emMomentsBackend';

/** Sinkronisasi heartbeat Moments. Kegagalan koneksi tidak memengaruhi Moments lokal atau AMSG. */
const MAX_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 600;
let syncInFlight: Promise<void> | null = null;

const isPermanentHttpError = (error: unknown): boolean => {
    const message = error instanceof Error ? error.message : String(error);
    const match = message.match(/Agent Backend HTTP (\d{3})/);
    if (!match) return false;
    const status = Number(match[1]);
    return status >= 400 && status < 500 && status !== 408 && status !== 429;
};

const withRetry = async (operation: () => Promise<unknown>): Promise<void> => {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
        try {
            await operation();
            return;
        } catch (error) {
            if (attempt === MAX_ATTEMPTS - 1 || isPermanentHttpError(error)) throw error;
            await new Promise(resolve => setTimeout(resolve, RETRY_BASE_DELAY_MS * (2 ** attempt)));
        }
    }
};

/**
 * Sinkronisasi hanya berjalan saat halaman terlihat. Satu proses global mencegah
 * interval, event foreground, dan perubahan daftar karakter menumpuk request.
 */
export const syncMomentsAgentBackend = (
    characters: Pick<CharacterProfile, 'id' | 'name'>[],
    userName: string,
): Promise<void> => {
    if (!isMomentsBackendPaired()) return Promise.resolve();
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return Promise.resolve();
    if (syncInFlight) return syncInFlight;

    const run = async (): Promise<void> => {
        // Serialisasi per karakter menghindari burst request saat jaringan seluler lambat.
        for (const character of characters) {
            try {
                await withRetry(async () => {
                    await upsertMomentsBackendCharacter({ charId: character.id, displayName: character.name });
                    const snapshot = await buildMomentsAgentSnapshot(character, userName);
                    await putMomentsBackendSnapshot(snapshot);
                });
            } catch {
                // Karakter yang gagal dicoba lagi pada siklus berikutnya; karakter lain tetap diproses.
            }
        }
        try {
            await withRetry(() => pollMomentsBackendInbox());
        } catch {
            // Inbox akan dipolling ulang pada siklus berikutnya atau saat app kembali foreground.
        }
    };

    syncInFlight = run().finally(() => { syncInFlight = null; });
    return syncInFlight;
};
