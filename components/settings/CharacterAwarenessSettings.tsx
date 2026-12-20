import React, {useState} from 'react';
import {Check, MagnifyingGlass, MapPin, PencilSimple} from '@phosphor-icons/react';
import type {CharacterProfile} from '../../types';
import {isImageValue, useBlobRefUrl} from '../../utils/blobRef';
import './characterAwarenessSettings.css';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

type Character = Pick<CharacterProfile, 'id'|'name'|'avatar'>;
const searchable = (value: string) => value.normalize('NFKC').toLocaleLowerCase();
function Avatar({character}: {character: Character}) {
    const url = useBlobRefUrl(isImageValue(character.avatar) ? character.avatar : undefined);
    const [failed, setFailed] = useState<string>();
    return <span className="ca-avatar" aria-hidden="true">{url && failed !== url
        ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(url)}/>
        : !isImageValue(character.avatar) && character.avatar || Array.from(character.name || '友')[0]}</span>;
}
function CharacterList({characters, children}: {characters: Character[]; children: (char: Character)=>React.ReactNode}) {
  const { t } = useLanguage();
    const [query, setQuery] = useState(''), [limit, setLimit] = useState(40);
    const words = searchable(query).trim().split(/\s+/).filter(Boolean);
    const filtered = characters.filter(c=>words.every(word=>searchable(c.name).includes(word)));
    return <><label className="ca-search"><MagnifyingGlass size={17}/><input type="search" aria-label={t('auto_b0f674ff')} placeholder={t('auto_dd715981')} value={query} onChange={e=>{setQuery(e.target.value);setLimit(40);}}/></label>
        <div className="ca-list">{filtered.slice(0,limit).map(c=><React.Fragment key={c.id}>{children(c)}</React.Fragment>)}</div>
        {!filtered.length&&<p className="ca-empty">{characters.length?t('auto_b117cd4c'):t('auto_71bae3ea')}</p>}
        {filtered.length>limit&&<button type="button" className="ca-more" onClick={()=>setLimit(v=>v+40)}>{tx('显示更多角色（还有 {p} 位）', { p: filtered.length-limit })}</button>}</>;
}

export function CharacterLocationAudience({characters, value, onChange}: {characters: Character[]; value?: string[]; onChange:(ids:string[]|undefined)=>void}) {
  const { t } = useLanguage();
    const all = value === undefined;
    const selected = new Set(value || []);
    const count = characters.filter(c=>selected.has(c.id)).length;
    return <div className="character-awareness" aria-label={t('auto_9bb908ec')}>
        <div className="ca-intro"><span className="ca-symbol"><MapPin size={23}/></span><h3>{t('auto_98f13880')}</h3><p>{t('auto_7c84a05a')}<br/>{t('auto_f0e47105')}</p></div>
        <div className="ca-segments" aria-label={t('auto_00a67380')}><button type="button" aria-pressed={all} onClick={()=>onChange(undefined)}>{t('auto_1a02c80a')}</button><button type="button" aria-pressed={!all} onClick={()=>{if(all)onChange([]);}}>{t('auto_28ef79c8')}</button></div>
        {all?<p className="ca-note">{t('auto_cd122299')}</p>:<>
            <div className="ca-list-heading"><strong>{tx('已选 {count} / {length}', { count, length: characters.length })}</strong><div><button type="button" onClick={()=>onChange(characters.map(c=>c.id))}>{t('auto_3e44b2a9')}</button><button type="button" onClick={()=>onChange([])}>{t('auto_84fcd70d')}</button></div></div>
            {!count&&<p className="ca-note">{t('auto_fd3ae794')}</p>}
            <CharacterList characters={characters}>{c=><label className="ca-row" data-selected={selected.has(c.id)}><Avatar character={c}/><span className="ca-name">{c.name}</span><input type="checkbox" aria-label={t('auto_68309b85').split('{name}').join(String(c.name))} checked={selected.has(c.id)} onChange={e=>onChange(e.target.checked?[...(value||[]),c.id]:(value||[]).filter(id=>id!==c.id))}/><span className="ca-check" aria-hidden="true">{selected.has(c.id)&&<Check size={15} weight="bold"/>}</span></label>}</CharacterList>
        </>}
    </div>;
}

export function CharacterWeatherCities({characters, value, defaultCity, onChange}: {characters:Character[];value:Record<string,string>;defaultCity:string;onChange:(cities:Record<string,string>)=>void}) {
  const { t } = useLanguage();
    const [editing,setEditing] = useState('');
    const setCity = (id:string, city:string) => {const next={...value};if(city)next[id]=city;else delete next[id];onChange(next);};
    const count=characters.filter(c=>value[c.id]?.trim()).length;
    return <details className="character-awareness ca-weather"><summary><span><strong>{t('auto_ae824cec')}</strong><small>{count?t('auto_7c58c779').split('{count}').join(String(count)):t('auto_179d3ca9')}</small></span><span aria-hidden="true">＋</span></summary>
        <p className="ca-note">{tx('默认：')}{defaultCity.trim()||t('auto_b5561dd5')}{tx('。城市用于天气感知，不改变角色时区，也不使用你的真实定位。')}</p>
        <CharacterList characters={characters}>{c=><div className="ca-weather-person"><button type="button" className="ca-row" aria-label={t('auto_12eddae4').split('{name}').join(String(c.name))} aria-expanded={editing===c.id} onClick={()=>setEditing(editing===c.id?'':c.id)}><Avatar character={c}/><span className="ca-name">{c.name}<small>{value[c.id]?.trim()||`默认 · ${defaultCity.trim()||'未设置'}`}</small></span><PencilSimple size={17}/></button>
            {editing===c.id&&<div className="ca-city-editor"><label>{t('auto_4a7b2b7f')}<input aria-label={t('auto_a10bde54').split('{name}').join(String(c.name))} value={value[c.id]||''} maxLength={100} placeholder={defaultCity||t('auto_36cb1b6f')} onChange={e=>setCity(c.id,e.target.value)}/></label><div><button type="button" onClick={()=>setCity(c.id,'')}>{t('auto_a191935b')}</button><button type="button" onClick={()=>setEditing('')}>{t('auto_33246f6a')}</button></div></div>}</div>}</CharacterList>
    </details>;
}
