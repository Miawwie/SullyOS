import React, { useEffect, useRef } from 'react';
import { useOS } from '../context/OSContext';
import { DB } from '../utils/db';
import { getLocalDateKey } from '../utils/localDate';
import { buildMomentContext, hasFired, markFired, momentToday } from '../utils/specialMoments';

/** Mengecek hari istimewa selagi aplikasi terbuka; balasannya dikerjakan TokomiBillWorker (satu antrean). */
const SpecialMomentScheduler: React.FC = () => {
    const { characters, userProfile } = useOS();
    const latest = useRef({ characters, userProfile });
    latest.current = { characters, userProfile };

    useEffect(() => {
        let running = false;
        const check = async () => {
            if (running || document.visibilityState !== 'visible') return;
            const enabled = latest.current.characters.filter(char => char.specialMomentMode);
            if (!enabled.length) return;
            running = true;
            try {
                const anniversaries = await DB.getAllAnniversaries();
                const today = getLocalDateKey();
                for (const char of enabled) {
                    const mode = char.specialMomentMode!;
                    const key = `${char.id}:${today}`;
                    const title = momentToday(anniversaries, char.id, today);
                    if (!title || hasFired(key)) continue;
                    markFired(key);
                    window.dispatchEvent(new CustomEvent('sully:special-moment', {
                        detail: {
                            orderId: `moment:${key}:${Date.now()}`,
                            characterId: char.id,
                            bill: { kind: 'moment', firedKey: key, mode, context: buildMomentContext(title, latest.current.userProfile.name, mode) },
                        },
                    }));
                }
            } catch (error) {
                console.warn('[momen] gagal mengecek hari istimewa', error);
            } finally {
                running = false;
            }
        };
        // Beri waktu data karakter dimuat dulu.
        const first = window.setTimeout(() => void check(), 5000);
        const timer = window.setInterval(() => void check(), 60_000);
        const onVisible = () => void check();
        document.addEventListener('visibilitychange', onVisible);
        return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
    }, []);

    return null;
};

export default SpecialMomentScheduler;
