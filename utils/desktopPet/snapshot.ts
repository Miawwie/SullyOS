import {resolveLocalObservation} from './localObservation';
import {isSelfPet} from './self';
import {observationModes,parseObservation} from './observation';
import {DB} from '../db';
import {PET_STATE_KEY, PET_API_KEY, parsePetRecord, releasedPets} from './petRecord';
import type {PetState} from './state';
import { tx } from '../../context/LanguageContext';

function appearance(s:PetState) {
    return {
        桌宠已放出: ['0','1','2','3'][releasedPets(s).length],
        桌宠明暗: s.tide === 'night' ? tx('暗版') : tx('亮版'),
        桌宠光点: s.glints === false ? '关' : '开',
        桌宠背景: s.backdropId ? '自定义' : '默认',
        桌宠切回手办: s.stillIds?.length ? tx('有') : '无',
    };
}

export async function petSnapshot() {
    const [raw, slot] = await Promise.all([DB.getAsset(PET_STATE_KEY), DB.getAsset(PET_API_KEY)]);
    const s = resolveLocalObservation(parsePetRecord(raw));
    const packs = Object.values(s.corpora || {});
    let hasPack = false;
    if (packs.length) {
        const {cleanCorpus} = await import('./localReactions');
        hasPack = packs.some(pack => Object.keys(cleanCorpus(pack)).length > 0);
    }
    return {
        ...appearance(s),
        桌宠语料包: hasPack?tx('有'):'无',
        桌宠借眼: observationModes[parseObservation(s.observation)?.mode??'manual'],
        桌宠启用: s.enabled ? '开' : '关',
        桌宠出勤: ['0', '1', '2', '3'][s.active.length],
        桌宠独立API: slot && JSON.parse(slot) ? tx('已设置') : '未设置',
    };
}

export async function petHelpSnapshot() {
    const [raw, slot] = await Promise.all([DB.getAsset(PET_STATE_KEY), DB.getAsset(PET_API_KEY)]);
    const {parsePets,resolvePetScalePx,resolveRoamMode} = await import('./state');
    const s = resolveLocalObservation(parsePets(raw));
    return {
        ...appearance(s),
        桌宠语料包: Object.values(s.corpora||{}).some(pack=>Object.keys(pack).length)?tx('有'):'无',
        桌宠借眼: s.active.length===1 && isSelfPet(s.active[0]) ? tx('仅自己出勤，无法借眼') : observationModes[s.observation?.mode??'manual'],
        桌宠启用: s.enabled ? '开' : '关',
        桌宠出勤: ['0', '1', '2', '3'][s.active.length],
        活动方式: {stroll: tx('自由散步'), edge: tx('贴边巡游'), stay: tx('乖乖定点')}[resolveRoamMode(s)],
        屏幕大小像素: resolvePetScalePx(s),
        贴边收纳: releasedPets(s).filter(id=>s.pets[id].peek).length+' 位',
        本地碎碎念: s.auto ? tx('约每1分钟') : '关',
        桌宠独立API: slot && JSON.parse(slot) ? tx('已设置') : '未设置',
    };
}
