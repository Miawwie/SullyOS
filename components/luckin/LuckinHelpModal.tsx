import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

/**
 * 瑞一杯 使用说明 (首次启动自动弹一次, 之后收在 banner 的 ? 里随时看)
 *
 * 瑞幸 MCP 跟麦当劳逻辑不同: 拉不到整本菜单, 是"告诉角色哪家店的哪杯"由角色去点。
 */
const LuckinHelpModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { t } = useLanguage();
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gradient-to-b from-[#FAF7F0] to-[#F3EFE6] w-full sm:max-w-sm rounded-2xl overflow-hidden shadow-2xl flex flex-col" style={{ maxHeight: 'calc(100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem)' }} onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0B1F3A] to-[#1E4D8C] rounded-t-2xl shrink-0">
                    <div className="flex items-center gap-2">
                        <span className="text-xl">🦌</span>
                        <div>
                            <div className="text-[13px] font-bold text-white">{t('auto_32a8d9bd')}</div>
                            <div className="text-[9px] text-white/70">{t('auto_179b7645')}</div>
                        </div>
                    </div>
                    <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white active:scale-90">✕</button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px] text-slate-700 leading-relaxed">
                    {/* 核心 */}
                    <div className="bg-white rounded-xl border border-[#E6DFCF] p-3">
                        <div className="text-[12px] font-bold text-[#0B1F3A] mb-1">{t('auto_01167cfc')}</div>
                        <div>{t('auto_91fdd353')}<b>{t('auto_a6c605d3')}</b>{t('auto_e1a478ff')}</div>
                        <div className="mt-2 bg-[#0B1F3A]/5 rounded-lg px-2.5 py-2 text-[11px] text-[#0B1F3A]">{t('auto_1e6a83d2')}<br />{t('auto_dba95680')}<b>{t('auto_edf7df7c')}</b>{t('auto_0746bd62')}<b>{t('auto_f7cc7c63')}</b>」
                        </div>
                    </div>

                    {/* 门店 */}
                    <div className="flex gap-2">
                        <span className="text-[15px] shrink-0">📍</span>
                        <div><b>{t('auto_b9313cc3')}</b>{t('auto_aa082b87')}<b>{t('auto_6f794dc2')}</b>{t('auto_429781a1')}<span className="text-amber-700">{t('auto_ef414e8d')}</span>{' '}{t('auto_b51c3354')}</div>
                    </div>

                    {/* 自动选 */}
                    <div className="flex gap-2">
                        <span className="text-[15px] shrink-0">🎯</span>
                        <div><b>{t('auto_879008e8')}</b>{t('auto_db931df3')}<b>{t('auto_be14bea4')}</b>{' '}{t('auto_e70d7b16')}</div>
                    </div>

                    {/* 测试版优惠 */}
                    <div className="flex gap-2">
                        <span className="text-[15px] shrink-0">🧪</span>
                        <div><b>{t('auto_7d5b1b64')}</b>{t('auto_9e4a9768')}{' '}<b>{t('auto_af164132')}</b>{t('auto_6021e928')}</div>
                    </div>

                    <div className="text-[10px] text-slate-400 text-center pt-1">{t('auto_fe64a730')}</div>
                </div>

                <div className="border-t border-[#DDD3BC] bg-gradient-to-r from-[#EFE9DC] to-[#E7DFC9] px-3 py-2.5 shrink-0">
                    <button onClick={onClose} className="w-full px-3 py-2.5 bg-[#0B1F3A] text-white text-[13px] font-bold rounded-xl active:scale-95">{t('auto_3285050a')}</button>
                </div>
            </div>
        </div>
    );
};

export default LuckinHelpModal;
