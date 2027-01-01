/** Celengan bareng dan paket misteri: data disimpan seperti data Tokomi lainnya. */
import { createSpaceStorage, rawSpaceStorage, SESSION_SPACE_ID } from './userSpaces';

const storage = (): Storage | null => {
    if (typeof window === 'undefined') return null;
    try { return rawSpaceStorage ? createSpaceStorage(rawSpaceStorage, SESSION_SPACE_ID) : window.localStorage; }
    catch { return window.localStorage; }
};
const read = <T,>(key: string, fallback: T): T => {
    try { const raw = storage()?.getItem('tokomi:' + key); return raw ? JSON.parse(raw) as T : fallback; }
    catch { return fallback; }
};
const write = (key: string, value: unknown) => {
    try { storage()?.setItem('tokomi:' + key, JSON.stringify(value)); } catch { /* penyimpanan penuh atau diblokir */ }
};

export interface SavingGoal {
    id: string;
    charId: string;
    name: string;
    target: number;
    mine: number;
    theirs: number;
    /** YYYY-MM-DD terakhir karakter ikut menyetor. */
    lastChipDay?: string;
    lastReactionAt?: number;
}

export const readGoals = (): SavingGoal[] => read<SavingGoal[]>('celengan', []);
export const writeGoals = (goals: SavingGoal[]) => write('celengan', goals);

/**
 * Setoran pengguna. Karakter ikut menyetor paling banyak sekali sehari (20–60% dari setoran),
 * tidak pernah melewati sisa target.
 */
export const deposit = (goal: SavingGoal, amount: number, today: string, random = Math.random()) => {
    const mineAdded = Math.max(0, Math.min(Math.floor(amount), goal.target - goal.mine - goal.theirs));
    const left = goal.target - goal.mine - goal.theirs - mineAdded;
    const chip = goal.lastChipDay === today || !mineAdded ? 0
        : Math.min(left, Math.round(mineAdded * (0.2 + random * 0.4) / 1000) * 1000);
    const next: SavingGoal = { ...goal, mine: goal.mine + mineAdded, theirs: goal.theirs + chip, ...(chip ? { lastChipDay: today } : {}) };
    return { goal: next, mineAdded, chip, done: next.mine + next.theirs >= next.target };
};

export interface MysteryParcel {
    id: string;
    charId: string;
    name: string;
    emoji: string;
    note: string;
    arriveAt: number;
    openedAt?: number;
}
export interface MysterySettings {
    /** Karakter yang boleh mengirim paket misteri sendiri. */
    enabled: string[];
    /** charId -> hari terakhir sudah diundi. */
    rolled: Record<string, string>;
}

export const PARCEL_CHANGED_EVENT = 'sully:parcel-changed';
export const readParcels = (): MysteryParcel[] => read<MysteryParcel[]>('misteri', []);
export const writeParcels = (parcels: MysteryParcel[]) => {
    write('misteri', parcels.slice(0, 50));
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PARCEL_CHANGED_EVENT));
};
export const readMysterySettings = (): MysterySettings => {
    const value = read<Partial<MysterySettings>>('misteriSettings', {});
    return { enabled: value.enabled ?? [], rolled: value.rolled ?? {} };
};
export const writeMysterySettings = (settings: MysterySettings) => write('misteriSettings', settings);

/** 10–30 menit perjalanan. */
export const shippingDelay = (random = Math.random()) => (10 + Math.floor(random * 21)) * 60_000;
