import React, { useEffect, useRef } from 'react';
import { useOS } from '../../context/OSContext';
import { resolveDialogueApi } from '../../utils/characterApi';
import { fatherSays, tick } from '../../utils/family';

/** Selalu terpasang di shell: pengingat ayah jalan walau aplikasi Keluarga tidak dibuka. */
const FamilyWatcher: React.FC = () => {
    const os = useOS();
    const ref = useRef(os);
    ref.current = os;
    useEffect(() => {
        const run = async () => {
            const { characters, userProfile, apiConfig, apiPresets, addToast, isDataLoaded } = ref.current;
            if (!isDataLoaded || document.visibilityState !== 'visible') return;
            for (const { f, handled } of await tick()) {
                const char = characters.find(c => c.id === f.charId);
                if (!char) continue;
                const situation = handled
                    ? `Bayi kalian, ${f.name}, tadi lapar dan sudah kamu beri susu. Kabari ${userProfile.name} lewat chat.`
                    : `Bayi kalian, ${f.name}, lapar dan minta susu. Ini giliran ${userProfile.name}. Ingatkan lewat chat dan tawarkan bantuan.`;
                await fatherSays(char, userProfile.name, resolveDialogueApi(apiConfig, char, undefined, apiPresets), situation);
                addToast(`Pesan dari ${char.name}`, 'info');
            }
        };
        const safe = () => { run().catch(e => console.warn('[family]', e)); };
        const first = window.setTimeout(safe, 8_000);
        const timer = window.setInterval(safe, 5 * 60_000);
        return () => { window.clearTimeout(first); window.clearInterval(timer); };
    }, []);
    return null;
};

export default FamilyWatcher;
