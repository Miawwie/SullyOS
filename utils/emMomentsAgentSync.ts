import type { CharacterProfile } from '../types';
import { buildMomentsAgentSnapshot } from './emMomentsAgentSnapshot';
import { isMomentsBackendPaired, pollMomentsBackendInbox, putMomentsBackendSnapshot, upsertMomentsBackendCharacter } from './emMomentsBackend';

/** Sinkronisasi heartbeat Moments. Kegagalan koneksi tidak memengaruhi Moments lokal atau AMSG. */
export const syncMomentsAgentBackend = async (
    characters: Pick<CharacterProfile, 'id' | 'name' | 'description'>[],
    userName: string,
): Promise<void> => {
    if (!isMomentsBackendPaired()) return;
    await Promise.all(characters.map(async character => {
        try {
            await upsertMomentsBackendCharacter({ charId: character.id, displayName: character.name });
            const snapshot = await buildMomentsAgentSnapshot(character, userName);
            await putMomentsBackendSnapshot(snapshot);
        } catch { /* retry pada siklus berikutnya */ }
    }));
    try { await pollMomentsBackendInbox(); } catch { /* retry pada siklus berikutnya */ }
};
