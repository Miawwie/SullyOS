import SettingsSelect from '../settings/SettingsSelect';
import { CafePetDesigner } from './CafePetDesigner';
import React, { useState } from 'react';
import type { BankFullState, CharacterProfile, DollhouseState, ShopStaff } from '../../types';
import { getLocalDateKey } from '../../utils/localDate';
import { parseLedgerAmount } from '../../utils/bankLedger';
import { relationKey, relationName } from '../../utils/bank/cafeWeatherAndZine';
import { DEFAULT_POSTER_THEME, RefinedRosetteSeal, StaffPortrait, staffOwnerLabel, posterStyle, themes } from './CafePosterTheme';
import { BankMochiPetSvg, MOCHI_PRESET_TEMPLATES } from './BankMochiPetSvg';
import { candidates, drawCandidate } from '../../utils/bank/cafeRecruitment';
import TokenImg from '../os/TokenImg';
import { useLanguage } from '../../context/LanguageContext';
import { tx } from '../../context/LanguageContext';

interface Props {
    room: boolean;
    onRoom: (open: boolean) => void;
    state: BankFullState;
    characters: CharacterProfile[];
    dollhouse: DollhouseState;
    onUpdate: (fn: (prev: BankFullState) => BankFullState) => Promise<BankFullState>;
    onDeposit: (id: string, amount: number) => Promise<void>;
    onFeed: (id: string) => Promise<void>;
    onHire: (staff: ShopStaff) => Promise<void>;
    onFire: (id: string) => Promise<void>;
    onRehire: (id: string) => Promise<void>;
    onDeleteStaff: (id: string) => Promise<void>;
    onEdit: (staff: ShopStaff) => void;
    onAddGoal: () => void;
    onDeleteGoal: (id: string) => Promise<void>;
    onLayout: () => void;
    onEvent: (event: string) => void;
    onToast: (message: string) => void;
}
export function hirePrice(state: BankFullState) {
    const count = state.shop.staff.length;
    const capacity = state.shop.patisserieStudio?.staffSlots ?? Math.max(1, count);
    return count < capacity ? 0 : ([0, 180, 260, 340, 420][count] ?? Infinity);
}
export default function BankGameMenu({
    state, room, onRoom,
    characters,
    dollhouse,
    onUpdate,
    onDeposit,
    onFeed,
    onHire,
    onFire,
    onRehire,
    onDeleteStaff,
    onEdit,
    onAddGoal,
    onDeleteGoal,
    onLayout,
    onEvent,
    onToast,
}: Props) {
  const { t } = useLanguage();
    const shop = state.shop,
        studio = shop.patisserieStudio!;
    const [shopName, setShopName] = useState(shop.shopName);
    const [budget, setBudget] = useState(String(state.config.dailyBudget));
    const [petName, setPetName] = useState('');
    const [owner, setOwner] = useState('');
    const [pet, setPet] = useState(MOCHI_PRESET_TEMPLATES[0].config);
    const [roomTab, setRoomTab] = useState<'staff' | 'recruit' | 'create'>('staff');
    const [revealing, setRevealing] = useState(false);
    const [applicantOwner, setApplicantOwner] = useState('');
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const [archive, setArchive] = useState(false);
    const stickers = (dollhouse.rooms || []).flatMap((r) =>
        (r.stickers || [])
            .filter(
                (s) =>
                    /^(https?:|data:|blob)/i.test(s.url) &&
                    !s.url.startsWith('https://cdnjs.cloudflare.com/ajax/libs/twemoji/'),
            )
            .map((s) => ({ ...s, room: r.name })),
    );
    const owned = studio.unlockedThemes || [];
    const application = studio.recruitment?.date === studio.openingDate ? studio.recruitment : undefined;
    const candidate = candidates.find((c) => c.id === application?.candidateId);
    const duty = shop.staff.find(s => s.id === studio.dutyStaffId) || shop.staff[0];
    if (room) return (
        <main className="cafe-scroll cafe-form"><div className="cafe-content">                <section className="cafe-sheet cafe-flow">
                    <button className="cafe-room-back" onClick={() => onRoom(false)}>{t('auto_f06c8fee')}</button>
                    <h2>{t('auto_c023e773')}</h2>
                    <div className="cafe-news-tabs">{([['staff','在职团子'],['recruit','每日抽卡招募'],['create','捏新团子入职']] as const).map(([key,label]) =>
                        <button key={key} aria-pressed={roomTab === key} onClick={() => setRoomTab(key)}>{label}</button>)}</div>
                    {roomTab === 'staff' && <>
                    <div className="cafe-picker-field">{t('auto_d39bdc14')}<SettingsSelect label={t('auto_d39bdc14')} value={duty?.id || ''}
                                options={shop.staff.map(s => ({value: s.id, label: s.name, description: staffOwnerLabel(s, characters)}))} onChange={id => void onUpdate(p => ({...p, shop: {...p.shop, patisserieStudio: {...p.shop.patisserieStudio!, dutyStaffId: id}}}))} />
                    </div>
                    <div className="cafe-roster-grid">{shop.staff.map((s) => (
                        <div className="cafe-staff" key={s.id}>
                            <StaffPortrait staff={s} />
                            <div>
                                <div className="cafe-row" style={{ justifyContent: 'center', gap: 5 }}>
                                    <b>{s.name}</b>
                                    {s.recruitRarity && (
                                        <span className="cafe-genre-pill">{s.recruitRarity}</span>
                                    )}
                                    {s.inHouseCat && (
                                        <span className="cafe-genre-pill">{t('auto_6cd28612')}</span>
                                    )}
                                </div>
                                <p>{tx('{p} ·{p2}精力 {p3}/{maxFatigue}', { p: staffOwnerLabel(s, characters), p2: ' ', p3: Math.max(0, s.maxFatigue - s.fatigue), maxFatigue: s.maxFatigue })}</p>
                                <div className="cafe-row">
                                    <button onClick={() => onEdit(s)}>{t('auto_8c59a69b')}</button>
                                    <button
                                        disabled={shop.actionPoints < 20}
                                        onClick={() => void onFeed(s.id)}
                                    >{t('auto_27c499fd')}</button>
                                    <button onClick={() => void onFire(s.id)}>{t('auto_6fdd7882')}</button>
                                </div>
                            </div>
                        </div>
                    ))}
                    </div>
                    {shop.staff.flatMap((a, i) =>
                        shop.staff.slice(i + 1).map((b) => (
                            <small key={relationKey(a.id, b.id)}>
                                {a.name} × {b.name} ·{' '}
                                {relationName(studio.petRelations?.[relationKey(a.id, b.id)] || 0)}
                            </small>
                        )),
                    )}
                    </>}
                    {roomTab === 'recruit' && (
                        <section className="cafe-flow">
                            <div className="cafe-row">
                                <h3>{t('auto_7266e861')}</h3>
                                <span className="cafe-genre-pill">{tx('共 {length} 只限定团子', { length: candidates.length })}</span>
                            </div>
                            <small>{t('auto_934f7289')}</small>
                            {!candidate ? (
                                <button
                                    type="button"
                                    className="cafe-envelope"
                                    onClick={() => {
                                        setRevealing(true);
                                        void onUpdate((p) => {
                                            const s = p.shop.patisserieStudio!;
                                            if (s.recruitment?.date === s.openingDate) return p;
                                            return {
                                                ...p,
                                                shop: {
                                                    ...p.shop,
                                                    patisserieStudio: {
                                                        ...s,
                                                        recruitment: {
                                                            date: s.openingDate!,
                                                            candidateId: drawCandidate().id,
                                                            signed: false,
                                                        },
                                                    },
                                                },
                                            };
                                        });
                                    }}
                                >
                                    <svg
                                        className="cafe-envelope-art"
                                        viewBox="0 0 120 92"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="10"
                                            y="16"
                                            width="100"
                                            height="66"
                                            rx="12"
                                            fill="#FFFDFB"
                                            stroke="#EE8DA8"
                                            strokeWidth="2.5"
                                        />
                                        <path
                                            d="M12 22 L60 56 L108 22"
                                            fill="#FFE9F1"
                                            stroke="#EE8DA8"
                                            strokeWidth="2.5"
                                            strokeLinejoin="round"
                                        />
                                        <path
                                            d="M14 78 L46 50 M106 78 L74 50"
                                            stroke="#F5B8CA"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                        />
                                        <circle cx="60" cy="52" r="13" fill="#EE6387" />
                                        <circle
                                            cx="60"
                                            cy="52"
                                            r="10"
                                            fill="none"
                                            stroke="#FFD8E4"
                                            strokeDasharray="2 2"
                                        />
                                        <text
                                            x="60"
                                            y="56"
                                            textAnchor="middle"
                                            fontSize="12"
                                            fontWeight="bold"
                                            fill="#FFFDFB"
                                        >
                                            ✦
                                        </text>
                                    </svg>
                                    <strong>{t('auto_c58451bb')}</strong>
                                    <small>{t('auto_7a5a39bb')}</small>
                                </button>
                            ) : (
                                <>
                                    <div
                                        className={'cafe-application' + (revealing ? ' is-revealing' : '')}
                                        data-rarity={candidate.rarity}
                                        onAnimationEnd={(e) => {
                                            if (e.animationName === 'cafe-flip') setRevealing(false);
                                        }}
                                    >
                                        <span className="cafe-seal-star" aria-hidden="true">
                                            ✦
                                        </span>
                                        <button
                                            type="button"
                                            className="cafe-gacha-replay"
                                            aria-label={t('auto_21d63c38')}
                                            onClick={() => {
                                                setRevealing(false);
                                                requestAnimationFrame(() => setRevealing(true));
                                            }}
                                        >{t('auto_0b2ebbae')}</button>
                                        <span className="cafe-gacha-ribbon">
                                            {candidate.rarity} · {candidate.title}
                                        </span>
                                        <div className="cafe-gacha-halo">
                                            <BankMochiPetSvg
                                                config={candidate.config}
                                                className="cafe-portrait"
                                            />
                                        </div>
                                        <div>
                                            <b>{candidate.name}</b>
                                            <p>「{candidate.bio}」</p>
                                            <small style={{ opacity: 0.72 }}>{t('auto_6caf4593')}</small>
                                        </div>
                                    </div>
                                    {!application?.signed && (
                                        <div className="cafe-picker-field">{t('auto_5a022d9e')}<SettingsSelect label={t('auto_5a022d9e')} value={applicantOwner}
                                options={[{value: '', label: tx('咖啡店公用班底')}, {value: '@player', label: tx('我自己')}, ...characters.map(c => ({value: c.id, label: c.name}))]} onChange={setApplicantOwner} />
                                        </div>
                                    )}
                                    {!application?.signed && (
                                        <small>{t('auto_4724cac0')}</small>
                                    )}
                                    <button
                                        disabled={application?.signed || shop.actionPoints < hirePrice(state)}
                                        onClick={() =>
                                            void onHire({
                                                id: 'application-' + application!.date,
                                                name: candidate.name,
                                                role: 'waiter',
                                                avatar: '',
                                                fatigue: 0,
                                                maxFatigue: 100,
                                                hireDate: Date.now(),
                                                recruitRarity: candidate.rarity,
                                                personality: candidate.bio,
                                                mochiConfig: candidate.config,
                                                showMochi: true,
                                                belongsToPlayer: applicantOwner === '@player',
                                                ownerCharId:
                                                    applicantOwner && applicantOwner !== '@player'
                                                        ? applicantOwner
                                                        : undefined,
                                                isPet: !!applicantOwner,
                                            })
                                        }
                                    >
                                        {application?.signed
                                            ? t('auto_dbcaf3a6')
                                            : Number.isFinite(hirePrice(state))
                                              ? hirePrice(state) > 0
                                                  ? t('auto_2f5fff65').split('{p}').join(String(hirePrice(state)))
                                                  : t('auto_c04dcdb8')
                                              : t('auto_8a709a64')}
                                    </button>
                                </>
                            )}
                        </section>
                    )}
                    {roomTab === 'create' && (!Number.isFinite(hirePrice(state)) ? <p>{t('auto_47286123')}</p> : (
                        <div>
                            <strong>{tx('签入排班表 · {p} 币', { p: hirePrice(state) })}</strong>
                            <div className="cafe-flow">
                                <label>{t('auto_235f62f0')}<input
                                        maxLength={24}
                                        value={petName}
                                        onChange={(e) => setPetName(e.target.value)}
                                    />
                                </label>
                                <CafePetDesigner value={pet} onChange={setPet} />
                                <div className="cafe-picker-field">{t('auto_7bbd19da')}<SettingsSelect label={t('auto_7bbd19da')} value={owner}
                                options={[{value: '', label: tx('小店员工')}, {value: '@player', label: tx('我的店员')}, ...characters.map(c => ({value: c.id, label: c.name}))]} onChange={setOwner} />
                                </div>
                                <button
                                    disabled={!petName.trim() || shop.actionPoints < hirePrice(state)}
                                    onClick={async () => {
                                        await onHire({
                                            id: crypto.randomUUID(),
                                            name: petName.trim(),
                                            avatar: '',
                                            role: 'waiter',
                                            maxFatigue: 100,
                                            fatigue: 0,
                                            hireDate: Date.now(),
                                            ownerCharId: owner && owner !== '@player' ? owner : undefined,
                                            belongsToPlayer: owner === '@player',
                                            isPet: !!owner,
                                            showMochi: true,
                                            mochiConfig: {...pet},
                                        });
                                        setPetName('');
                                    }}
                                >{t('auto_c860da23')}</button>
                            </div>
                        </div>
                    ))}
                    {roomTab === 'staff' && !!state.firedStaff?.length && (
                        <details>
                            <summary>{t('auto_23cb5ae1')}</summary>
                            {state.firedStaff.map((s) => (
                                <div key={s.id} className="cafe-row">
                                    {s.name}
                                    <button
                                        disabled={shop.actionPoints < hirePrice(state)}
                                        onClick={() => void onRehire(s.id)}
                                    >{t('auto_72163927')}{hirePrice(state)
                                            ? Number.isFinite(hirePrice(state))
                                                ? ' · ' + hirePrice(state) + ' 币扩位'
                                                : t('auto_7c7274a1')
                                            : ''}
                                    </button>
                                    <button onClick={() => void onDeleteStaff(s.id)}>{t('auto_8c0b37b6')}</button>
                                </div>
                            ))}
                        </details>
                    )}
                </section>
            </div>
        </main>
    );
    return (
        <main className="cafe-scroll cafe-form">
            <div className="cafe-content">
                <section className="cafe-sheet cafe-flow">
                    <h2>{t('auto_d8e4b9dc')}</h2>
                    <div className="cafe-shop-fields">
                    <label>{t('auto_ee6ab60f')}<input
                            value={shopName}
                            maxLength={32}
                            onChange={(e) => setShopName(e.target.value)}
                        />
                    </label>
                    <label>{tx('每日预算（{currencySymbol}）', { currencySymbol: state.config.currencySymbol })}<input
                            type="number"
                            min="0"
                            step=".01"
                            value={budget}
                            onChange={(e) => setBudget(e.target.value)}
                        />
                        <small>{t('auto_77d32208')}</small>
                    </label>
                    </div>
                    <button
                        onClick={async () => {
                            const n = Number(budget);
                            if (!shopName.trim() || !budget.trim() || !Number.isFinite(n) || n < 0)
                                return onToast('请填写店名和有效预算');
                            await onUpdate((p) => ({
                                ...p,
                                config: { ...p.config, dailyBudget: n },
                                shop: { ...p.shop, shopName: shopName.trim() },
                            }));
                            onToast('店铺设置已保存');
                        }}
                    >{t('auto_81c44839')}</button>
                    <div className="cafe-theme-gallery">
                        {themes.map((t) => {
                            const activeTheme = studio.posterTheme || DEFAULT_POSTER_THEME;
                            const isCurrent = activeTheme === t.id;
                            const cost = owned.includes(t.id) ? 0 : t.cost;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    aria-pressed={isCurrent}
                                    disabled={isCurrent || shop.actionPoints < cost}
                                    onClick={async () => {
                                        await onUpdate((p) => {
                                            const s = p.shop.patisserieStudio!;
                                            const price = s.unlockedThemes?.includes(t.id) ? 0 : t.cost;
                                            if (p.shop.actionPoints < price) return p;
                                            return {
                                                ...p,
                                                shop: {
                                                    ...p.shop,
                                                    actionPoints: p.shop.actionPoints - price,
                                                    patisserieStudio: {
                                                        ...s,
                                                        posterTheme: t.id,
                                                        unlockedThemes: [
                                                            ...new Set([...(s.unlockedThemes || []), t.id]),
                                                        ],
                                                    },
                                                },
                                            };
                                        });
                                        onEvent('切换存钱罐海报皮肤');
                                    }}
                                >
                                    <span
                                        className="cafe-theme-banner" data-shopfront={t.id}
                                        style={{
                                            ...posterStyle(t.id),
                                            background: t.colors[0],
                                            color: t.colors[6],
                                            fontFamily:
                                                t.id === 'band' ? 'ui-monospace, monospace' : 'Georgia, serif',
                                        }}
                                    >
                                        <i className="cafe-shop-awning" aria-hidden="true" /><span className="cafe-preview-sign">{shopName || shop.shopName}</span>
                                        <small>{t.subtitle}</small>
                                    </span>
                                    <span className="cafe-theme-inks">
                                        {t.colors.slice(0, 5).map((color, i) => (
                                            <i key={i} style={{ background: color }} />
                                        ))}
                                    </span>
                                    <span>
                                        {t.name}
                                        {isCurrent ? tx(' · 使用中') : cost ? tx(' · {cost} 币', { cost }) : tx(' · 免费')}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <div className="cafe-layout-picks" aria-label={t('auto_1e3f6fbc')}>{(['editorial','collage'] as const).map(mode =>
                        <button key={mode} aria-pressed={(studio.layoutMode || 'editorial') === mode} onClick={() => { if ((studio.layoutMode || 'editorial') !== mode) onLayout(); }}>
                            <i data-mode={mode} aria-hidden="true" />{mode === 'editorial' ? t('auto_d1a2d75e') : t('auto_6d33814a')}
                        </button>)}</div>
                </section>
                <button className="cafe-sheet cafe-roster-entry" onClick={() => { setRoomTab('staff'); onRoom(true); }}>
                    {duty && <StaffPortrait staff={duty} />}
                    <span><strong>{tx('今日当班 ·')}{' '}{duty ? duty.name + ' · ' + staffOwnerLabel(duty, characters) : t('auto_835fe603')}</strong>
                    <span className="cafe-mini-roster">{shop.staff.map(s => <StaffPortrait key={s.id} staff={s} />)}</span>{t('auto_79167b0f')}</span>
                </button>
                <section className="cafe-sheet cafe-flow">
                    <div className="cafe-row">
                        <h2>{t('auto_6c454ab3')}</h2>
                        <button onClick={onAddGoal}>{t('auto_21d810da')}</button>
                    </div>
                    {state.goals.map((g) => {
                        const percent = Math.min(
                            100,
                            Math.floor((g.currentAmount / Math.max(0.01, g.targetAmount)) * 100),
                        );
                        return (
                            <div key={g.id} className="cafe-flow">
                                <div className="cafe-row">
                                    <div className="cafe-jar" aria-hidden="true">
                                        <span style={{ height: Math.floor(percent / 25) * 25 + '%' }} />
                                    </div>
                                    <div>
                                        <b>{g.name}</b>
                                        <p>
                                            {state.config.currencySymbol}
                                            {g.currentAmount} / {g.targetAmount} · {percent}%
                                        </p>
                                    </div>
                                </div>
                                {!g.isCompleted && (
                                    <label>{t('auto_7f299f13')}<input
                                            inputMode="decimal"
                                            value={amounts[g.id] || ''}
                                            onChange={(e) =>
                                                setAmounts({ ...amounts, [g.id]: e.target.value })
                                            }
                                        />
                                    </label>
                                )}
                                <div className="cafe-row">
                                    {!g.isCompleted && (
                                        <button
                                            onClick={async () => {
                                                const a = parseLedgerAmount(amounts[g.id] || '');
                                                if (a === null) return onToast('请输入有效金额');
                                                await onDeposit(g.id, a);
                                                setAmounts({ ...amounts, [g.id]: '' });
                                            }}
                                        >{t('auto_30916caf')}</button>
                                    )}
                                    <button onClick={() => void onDeleteGoal(g.id)}>{t('auto_39527cd0')}</button>
                                </div>
                            </div>
                        );
                    })}
                    {studio.completedGoalBadges?.map((b) => (
                        <div className="cafe-row" key={b.goalId}>
                            <RefinedRosetteSeal label={t('auto_8896c65e')} />
                            <strong>{b.name}</strong>
                            <small>{getLocalDateKey(new Date(b.completedAt))}</small>
                        </div>
                    ))}
                </section>
                <section className="cafe-sheet">
                    <h2>{t('auto_45c56b1f')}</h2>
                    {Object.entries(studio.charFavorites || {}).map(([id, f]) => (
                        <article key={id}>
                            <b>{characters.find((c) => c.id === id)?.name || t('auto_be533521')}</b>
                            <p>{tx('{count} 次上餐 · {lastDishName}', { count: f.count, lastDishName: f.lastDishName })}{f.chefSpecial ? ' · 主厨特批「' + f.chefSpecial + '」' : ''}
                            </p>
                            <p>「{f.lastQuote}」</p>
                        </article>
                    ))}
                    {!Object.keys(studio.charFavorites || {}).length && (
                        <p>{t('auto_7974ea2d')}</p>
                    )}
                    {!!studio.legacyOrders?.length && (
                        <details>
                            <summary>{t('auto_25a8ba0b')}</summary>
                            {studio.legacyOrders.map((o) => (
                                <p key={o.id}>
                                    <b>{o.guestName}</b>　{o.requestLine}　
                                    {o.fulfilled ? '已上餐 · ' + (o.servedName || '') : t('auto_bf759ada')}
                                </p>
                            ))}
                        </details>
                    )}
                    {!!shop.guestbook?.length && (
                        <details>
                            <summary>{tx('门廊留言簿存档 · {length}（可在「茶席」续写与管理）', { length: shop.guestbook.length })}</summary>
                            {shop.guestbook.map((g) => (
                                <p key={g.id}>
                                    <b>{g.authorName}</b>　{g.content}
                                </p>
                            ))}
                        </details>
                    )}
                    {stickers.length > 0 && (
                        <details onToggle={(e) => setArchive(e.currentTarget.open)}>
                            <summary>{t('auto_4f276b63')}</summary>
                            {archive &&
                                stickers.map((s) => (
                                    <figure key={s.room + s.id}>
                                        <TokenImg value={s.url} className="w-24 h-24 object-contain" />
                                        <figcaption>{s.room}</figcaption>
                                    </figure>
                                ))}
                        </details>
                    )}
                </section>
            </div>
        </main>
    );
}
