import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./emMomentsAgentSnapshot', () => ({
    buildMomentsAgentSnapshot: vi.fn(async (character: { id: string }) => ({
        charId: character.id, schemaVersion: 1, builtAt: '2026-12-25T00:00:00.000Z', payload: {},
    })),
}));

vi.mock('./emMomentsBackend', () => ({
    isMomentsBackendPaired: vi.fn(() => true),
    pollMomentsBackendInbox: vi.fn(async () => 0),
    putMomentsBackendSnapshot: vi.fn(async () => undefined),
    upsertMomentsBackendCharacter: vi.fn(async () => undefined),
}));

import { buildMomentsAgentSnapshot } from './emMomentsAgentSnapshot';
import {
    isMomentsBackendPaired, pollMomentsBackendInbox, putMomentsBackendSnapshot, upsertMomentsBackendCharacter,
} from './emMomentsBackend';
import { syncMomentsAgentBackend } from './emMomentsAgentSync';

describe('syncMomentsAgentBackend', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(isMomentsBackendPaired).mockReturnValue(true);
        vi.mocked(upsertMomentsBackendCharacter).mockResolvedValue(undefined);
        vi.mocked(putMomentsBackendSnapshot).mockResolvedValue(undefined);
        vi.mocked(pollMomentsBackendInbox).mockResolvedValue(0);
    });

    it('shares one in-flight sync instead of duplicating requests', async () => {
        let release!: () => void;
        vi.mocked(upsertMomentsBackendCharacter).mockImplementationOnce(
            () => new Promise<void>(resolve => { release = resolve; }),
        );

        const characters = [{ id: 'sully', name: 'Sully' }];
        const first = syncMomentsAgentBackend(characters, 'User');
        const second = syncMomentsAgentBackend(characters, 'User');

        expect(second).toBe(first);
        release();
        await first;

        expect(upsertMomentsBackendCharacter).toHaveBeenCalledTimes(1);
        expect(buildMomentsAgentSnapshot).toHaveBeenCalledTimes(1);
        expect(putMomentsBackendSnapshot).toHaveBeenCalledTimes(1);
        expect(pollMomentsBackendInbox).toHaveBeenCalledTimes(1);
    });

    it('retries transient network failures with backoff', async () => {
        vi.useFakeTimers();
        vi.mocked(upsertMomentsBackendCharacter)
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce(undefined);

        const pending = syncMomentsAgentBackend([{ id: 'sully', name: 'Sully' }], 'User');
        await vi.advanceTimersByTimeAsync(600);
        await pending;

        expect(upsertMomentsBackendCharacter).toHaveBeenCalledTimes(2);
        expect(putMomentsBackendSnapshot).toHaveBeenCalledTimes(1);
        vi.useRealTimers();
    });
});
