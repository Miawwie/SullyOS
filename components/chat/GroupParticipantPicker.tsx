import React from 'react';
import type { GroupParticipantMode } from '../../types';

const OPTIONS: { value: GroupParticipantMode; title: string; desc: string }[] = [
    { value: 'characters', title: '只有角色', desc: '只有选中的角色发言。' },
    { value: 'mixed', title: '角色＋群友', desc: '角色和群友都会接话，不用点名。' },
    { value: 'npc', title: '只有群友', desc: '不选角色，全部由群友聊天。' },
];

/** 建群弹窗和群设置共用的「谁参与聊天」单选。value 缺省 = 旧群，哪个都不高亮。 */
export default function GroupParticipantPicker({ value, onChange, allowNpcOnly = true }: {
    value: GroupParticipantMode | undefined;
    onChange: (value: GroupParticipantMode) => void;
    allowNpcOnly?: boolean;
}) {
    return (
        <div className="flex flex-col gap-2">
            {OPTIONS.filter(option => allowNpcOnly || option.value !== 'npc').map(option => (
                <button type="button" key={option.value} onClick={() => onChange(option.value)} aria-pressed={value === option.value}
                    data-selected={value === option.value || undefined}
                    className={`p-3 rounded-xl border text-left transition-all ${value === option.value ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-slate-200 bg-white'} sully-chat-dialog-choice`}>
                    <div className="text-xs font-bold text-slate-700 sully-chat-dialog-item-title">{option.title}</div>
                    <p className="text-xs text-slate-500 mt-1 leading-normal sully-chat-dialog-item-desc">{option.desc}</p>
                </button>
            ))}
        </div>
    );
}
