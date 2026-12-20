import type {PetState} from './state';
import {LANDMARKS} from './islands';
import { tx } from '../../context/LanguageContext';

export const activities = {
    hello:tx('出勤见面'), pat:tx('被摸头'), lift:tx('被拎起'), release:tx('放回地面'), dizzy:tx('被晃晕'), pout:tx('炸毛'),
    sleepy:tx('犯困'), wake:tx('睡醒'), snack:tx('收到点心'), duoGreet:tx('遇到另一只桌宠'), observe:tx('闲时碎碎念'),
    dance:tx('跳舞'), keyboard:tx('给键盘让路'), work:tx('打工回来'), study:tx('上完课'),
};
export const memories = {
    afterSnack:tx('想起吃过的点心'), afterWork:tx('想起做过的工作'), afterStudy:tx('想起上过的课'), afterTrip:tx('想起去过的地方'),
};
export type Experience = {kind:keyof typeof memories; label:string; companion?:string};
export type ReactionKind = keyof typeof activities;
export const cardField = (id:string) => 'post_'+id;
export const corpusFields:Record<string,string> = {...activities,...memories};
// Preserve old postcard fields for round trips. They are never used for new letters.
const legacyLetters = new Set(LANDMARKS.map(s=>cardField(s.id)));
export type Corpus = Record<string,string[]>;
export const lineLimit = (key:string) => key.startsWith('post_') ? 64 : 42;
export const memoryField = (key:string) => Object.hasOwn(memories,key);

export function cleanLines(key:string,value:unknown):string[]{
    if((!Object.hasOwn(corpusFields,key)&&!legacyLetters.has(key))||!Array.isArray(value))return [];
    const valid=value.filter((line):line is string=>typeof line==='string').map(line=>line.trim())
        .filter(line=>line && Array.from(line).length<=lineLimit(key) && !/[\x00-\x1f]/.test(line) &&
            !/<\/?(?:think|thinking|analysis|script)\b/i.test(line) &&
            (memoryField(key) ? line.includes('{名称}') : !line.includes('{名称}')));
    return [...new Set(valid)].slice(0,6);
}
export function cleanCorpus(value:unknown):Corpus {
    const result:Corpus={};
    if(value && typeof value==='object')for(const [key,raw] of Object.entries(value)){
        const lines=cleanLines(key,raw);
        if(lines.length)result[key]=lines;
    }
    return result;
}

// A neutral offline line until the owner writes or generates this part of the pack.
const fallback:Record<ReactionKind,string>={
    hello:tx('我来啦。'),pat:tx('被摸到了。'),lift:tx('飞起来了！'),release:tx('站稳了。'),dizzy:tx('有点晕……'),
    pout:tx('脸都要被戳扁了。'),sleepy:tx('眯一小会儿。'),wake:tx('嗯？'),snack:tx('收到点心了。'),duoGreet:tx('你也来了。'),
    observe:tx('在这里歇一会儿。'),dance:'♪',keyboard:tx('给你腾个位置。'),work:tx('收工了。'),study:tx('下课啦。'),
};
export function recentExperiences(s:PetState,id:string){
    return s.journal.flatMap(e=>(e.trigger==='snack'||e.trigger==='task') && e.experience && memoryField(e.experience.kind) && typeof e.experience.label==='string' && (e.lines[0]?.charId===id || e.experience.companion===id)
        ? [{at:e.timestamp,...e.experience}] : []).sort((a,b)=>b.at-a.at).slice(0,6);
}
const idleLines = [
    fallback.observe, tx('刚才那朵云，好像一块吐司。'), tx('我把口袋里的饼干分你一半。'),
    tx('今天也给你留了靠窗的位置。'), tx('要是现在吹来一阵风就好了。'), tx('嘘，我在数星星。'),
];
export function localReaction(s:PetState,id:string,kind:ReactionKind,random=Math.random,previous?:string):string {
    const bank=s.corpora?.[id];
    const pick=(lines:string[])=>lines[Math.floor(random()*lines.length)];
    if(kind==='observe' && bank && random()<.45){
        const memories=recentExperiences(s,id).map(event=>
            (bank[event.kind]||[]).map(line=>line.replaceAll('{名称}',()=>event.label)).filter(line=>line!==previous)
        ).filter(lines=>lines.length);
        if(memories.length)return pick(memories[Math.floor(random()*memories.length)]);
    }
    if(kind==='observe'){
        const lines=bank?.observe?.length?bank.observe:idleLines;
        const other=lines.filter(line=>line!==previous);
        return pick(other.length?other:lines);
    }
    return bank?.[kind]?.length ? pick(bank[kind]) : fallback[kind];
}
