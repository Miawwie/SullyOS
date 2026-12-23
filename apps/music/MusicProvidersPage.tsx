import React from 'react';
import { C, MizuHeader, BokehBg } from './MusicUI';
import { MusicNote, Cloud, SpotifyLogo } from '@phosphor-icons/react';

interface Props {
  onBack: () => void;
  onOpenLocal: () => void;
  onOpenNetease: () => void;
  onOpenSpotify: () => void;
}

const ProviderCard: React.FC<{
  title: string;
  description: string;
  icon: React.ReactNode;
  accent: string;
  onClick: () => void;
}> = ({ title, description, icon, accent, onClick }) => (
  <button
    onClick={onClick}
    className="w-full rounded-2xl shizuku-glass p-3.5 flex items-center gap-3 text-left transition-all active:scale-[0.99]"
  >
    <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
      style={{ background: `${accent}18`, border: `1px solid ${accent}45`, color: accent }}>
      {icon}
    </div>
    <div className="flex-1 min-w-0">
      <div className="text-sm font-medium" style={{ color: C.text }}>{title}</div>
      <div className="text-[10px] mt-0.5" style={{ color: C.muted }}>{description}</div>
    </div>
    <span className="text-sm" style={{ color: C.accent }}>→</span>
  </button>
);

const MusicProvidersPage: React.FC<Props> = ({ onBack, onOpenLocal, onOpenNetease, onOpenSpotify }) => (
  <div className="flex flex-col h-full relative"
    style={{ background: `linear-gradient(180deg, #ffffff 0%, ${C.bg} 50%, ${C.bgDeep} 100%)` }}>
    <BokehBg />
    <MizuHeader title="Musik" onBack={onBack} />
    <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 shizuku-scrollbar">
      <div className="mb-4 px-1">
        <div className="text-base font-semibold" style={{ color: C.text }}>Pilih sumber musik</div>
        <div className="text-[10px] mt-1" style={{ color: C.muted }}>Gunakan koleksi lokal atau hubungkan layanan musik pilihanmu.</div>
      </div>
      <div className="space-y-3">
        <ProviderCard
          title="Musik Lokal"
          description="Putar dan kelola file musik di perangkat"
          icon={<MusicNote size={20} weight="duotone" />}
          accent={C.primary}
          onClick={onOpenLocal}
        />
        <ProviderCard
          title="Masuk dengan NetEase Cloud"
          description="Akses akun, playlist, pencarian, dan koleksi NetEase"
          icon={<Cloud size={20} weight="duotone" />}
          accent={C.accent}
          onClick={onOpenNetease}
        />
        <ProviderCard
          title="Masuk dengan Spotify"
          description="Hubungkan Spotify untuk playlist, koleksi, pencarian, dan Spotify Connect"
          icon={<SpotifyLogo size={20} weight="fill" />}
          accent="#1DB954"
          onClick={onOpenSpotify}
        />
      </div>
    </div>
  </div>
);

export default MusicProvidersPage;
