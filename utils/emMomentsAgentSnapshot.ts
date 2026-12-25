import type { CharacterProfile } from '../types';
import { loadUserMomentsForSnapshot } from './emMomentsContext';

export const MOMENTS_AGENT_SNAPSHOT_SCHEMA_VERSION = 1;

/** Snapshot heartbeat khusus Moments; tidak mengimpor subsistem Lilium lainnya. */
export const buildMomentsAgentSnapshot = async (
    character: Pick<CharacterProfile, 'id' | 'name'>,
    userName: string,
) => {
    const builtAt = new Date().toISOString();
    const userMoments = await loadUserMomentsForSnapshot(character.id, userName);
    let timezone = 'UTC';
    try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { /* UTC fallback */ }
    return {
        charId: character.id,
        schemaVersion: MOMENTS_AGENT_SNAPSHOT_SCHEMA_VERSION,
        builtAt,
        payload: {
            identity: { name: character.name },
            user: { name: userName },
            timezone,
            userMoments,
            recentMessages: [],
            todaySchedule: [],
        },
    };
};
