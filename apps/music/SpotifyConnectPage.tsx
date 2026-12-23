import React, { useCallback, useEffect, useState } from 'react';
import { useOS } from '../../context/OSContext';
import { C, MizuHeader, BokehBg } from './MusicUI';

const CLIENT_ID = '8e698632280b46798b28c36fc39beeb2';
const REDIRECT_URI = 'https://sully-os-delta-ten.vercel.app/';
const TOKEN_KEY = 'sully_spotify_token_v1';
const VERIFIER_KEY = 'sully_spotify_pkce_verifier';
const STATE_KEY = 'sully_spotify_oauth_state';
const SCOPES = [
  'user-read-private',
  'user-read-email',
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-read-currently-playing',
  'user-modify-playback-state',
].join(' ');

type SpotifyToken = { access_token: string; refresh_token?: string; expires_at: number; scope?: string };
type SpotifyTrack = {
  id: string; uri: string; name: string; duration_ms: number;
  artists: { name: string }[]; album: { name: string; images?: { url: string }[] };
};
type SpotifyDevice = { id: string; name: string; type: string; is_active: boolean };
type SpotifyPlayback = { is_playing: boolean; progress_ms: number; item?: SpotifyTrack | null; device?: SpotifyDevice };

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}
function randomString(length = 64): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}
async function createChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}
function readToken(): SpotifyToken | null {
  try {
    const value = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as SpotifyToken | null;
    return value?.access_token ? value : null;
  } catch { return null; }
}
async function tokenRequest(body: URLSearchParams): Promise<SpotifyToken> {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'Spotify token request failed');
  const previous = readToken();
  const token: SpotifyToken = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || previous?.refresh_token,
    expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
    scope: data.scope || previous?.scope,
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  return token;
}
async function refreshToken(token: SpotifyToken): Promise<SpotifyToken> {
  if (!token.refresh_token) throw new Error('Sesi Spotify berakhir. Silakan hubungkan ulang akun.');
  return tokenRequest(new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: token.refresh_token,
    client_id: CLIENT_ID,
  }));
}

let spotifyRefreshPromise: Promise<SpotifyToken> | null = null;
function refreshTokenOnce(token: SpotifyToken): Promise<SpotifyToken> {
  if (!spotifyRefreshPromise) {
    spotifyRefreshPromise = refreshToken(token).finally(() => { spotifyRefreshPromise = null; });
  }
  return spotifyRefreshPromise;
}

const SpotifyConnectPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { addToast } = useOS();
  const [token, setToken] = useState<SpotifyToken | null>(() => readToken());
  const [profile, setProfile] = useState<any>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SpotifyTrack[]>([]);
  const [searchType, setSearchType] = useState<'track' | 'album' | 'artist' | 'playlist'>('track');
  const [searchAlbums, setSearchAlbums] = useState<any[]>([]);
  const [searchArtists, setSearchArtists] = useState<any[]>([]);
  const [searchPlaylists, setSearchPlaylists] = useState<any[]>([]);
  const [artistAlbums, setArtistAlbums] = useState<any[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<any>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<any>(null);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [savedTracks, setSavedTracks] = useState<SpotifyTrack[]>([]);
  const [devices, setDevices] = useState<SpotifyDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [playback, setPlayback] = useState<SpotifyPlayback | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<'search' | 'playlists' | 'library'>('search');
  const [selectedPlaylist, setSelectedPlaylist] = useState<any>(null);
  const [playlistTracks, setPlaylistTracks] = useState<SpotifyTrack[]>([]);
  const [error, setError] = useState('');

  const api = useCallback(async (path: string, init: RequestInit = {}, retry = true): Promise<any> => {
    let current = readToken();
    if (!current) throw new Error('Akun Spotify belum terhubung.');
    if (current.expires_at < Date.now() + 60000) {
      current = await refreshTokenOnce(current);
      setToken(current);
    }
    const response = await fetch(`https://api.spotify.com/v1${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${current.access_token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    if (response.status === 401 && retry && current.refresh_token) {
      const renewed = await refreshTokenOnce(current);
      setToken(renewed);
      return api(path, init, false);
    }
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (response.status === 403) {
      throw new Error('Spotify menolak akses. Periksa status Premium pemilik aplikasi, daftar pengguna yang diizinkan, dan izin endpoint Development Mode.');
    }
    if (response.status === 429) {
      const wait = response.headers.get('Retry-After');
      throw new Error(`Batas permintaan Spotify tercapai. Coba lagi ${wait ? `dalam ${wait} detik` : 'sebentar lagi'}.`);
    }
    if (!response.ok) throw new Error(data.error?.message || `Spotify API error (${response.status})`);
    return data;
  }, []);

  const loadAccount = useCallback(async () => {
    const [me, lists, saved, deviceData, now] = await Promise.all([
      api('/me'),
      api('/me/playlists?limit=50').catch(() => ({ items: [] })),
      api('/me/tracks?limit=50').catch(() => ({ items: [] })),
      api('/me/player/devices').catch(() => ({ devices: [] })),
      api('/me/player').catch(() => null),
    ]);
    setProfile(me);
    setPlaylists(lists.items || []);
    setSavedTracks((saved.items || []).map((item: any) => item.track).filter(Boolean));
    setDevices(deviceData.devices || []);
    setSelectedDeviceId(deviceData.devices?.find((d: SpotifyDevice) => d.is_active)?.id || deviceData.devices?.[0]?.id || '');
    setPlayback(now);
  }, [api]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const returnedState = params.get('state');
    const authError = params.get('error');
    if (!code && !authError) return;
    const expectedState = sessionStorage.getItem(STATE_KEY);
    const verifier = sessionStorage.getItem(VERIFIER_KEY);
    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(VERIFIER_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    if (authError) { setError(authError === 'access_denied' ? 'Login Spotify dibatalkan.' : authError); return; }
    if (!expectedState || returnedState !== expectedState || !verifier || !code) {
      setError('Verifikasi OAuth tidak cocok. Silakan hubungkan ulang Spotify.');
      return;
    }
    let active = true;
    void tokenRequest(new URLSearchParams({
      grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI,
      client_id: CLIENT_ID, code_verifier: verifier,
    })).then(value => {
      if (active) { setToken(value); setError(''); addToast('Spotify berhasil dihubungkan', 'success'); }
    }).catch(e => { if (active) setError(e.message || 'Gagal menghubungkan Spotify.'); });
    return () => { active = false; };
  }, [addToast]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setBusy(true);
    loadAccount().catch(e => {
      if (!active) return;
      setError(/403|forbidden/i.test(e.message || '') ? 'Akses Spotify ditolak. Pastikan akun pemilik aplikasi memiliki Spotify Premium dan akun yang dipakai termasuk daftar pengguna aplikasi di Developer Dashboard.' : (e.message || 'Gagal memuat akun Spotify.'));
      if (/expired|invalid[_ ]grant|revoked/i.test(e.message || '')) {
        localStorage.removeItem(TOKEN_KEY); setToken(null);
      }
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [token?.access_token, loadAccount]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      api('/me/player').then(setPlayback).catch(() => {});
    }, 15000);
    return () => window.clearInterval(timer);
  }, [token?.access_token, api]);

  const connect = async () => {
    try {
      const verifier = randomString(64);
      const state = randomString(32);
      const challenge = await createChallenge(verifier);
      sessionStorage.setItem(VERIFIER_KEY, verifier);
      sessionStorage.setItem(STATE_KEY, state);
      const params = new URLSearchParams({
        client_id: CLIENT_ID, response_type: 'code', redirect_uri: REDIRECT_URI,
        state, scope: SCOPES, code_challenge_method: 'S256', code_challenge: challenge,
      });
      window.location.assign(`https://accounts.spotify.com/authorize?${params.toString()}`);
    } catch (e: any) { setError(e.message || 'Tidak bisa memulai login Spotify.'); }
  };

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true); setError('');
    try {
      const data = await api(`/search?type=track,album,artist,playlist&limit=30&q=${encodeURIComponent(query.trim())}`);
      setResults(data.tracks?.items || []);
      setSearchAlbums(data.albums?.items || []);
      setSearchArtists(data.artists?.items || []);
      setSearchPlaylists(data.playlists?.items || []);
      setSelectedPlaylist(null); setSelectedAlbum(null); setSelectedArtist(null);
      setActiveTab('search');
    } catch (e: any) { setError(e.message || 'Pencarian gagal.'); }
    finally { setBusy(false); }
  };

  const loadPlaylist = async (playlist: any) => {
    setSelectedPlaylist(playlist); setBusy(true); setError('');
    try {
      const data = await api(`/playlists/${encodeURIComponent(playlist.id)}/tracks?limit=100`);
      setPlaylistTracks((data.items || []).map((x: any) => x.track).filter(Boolean));
    } catch (e: any) { setError(e.message || 'Gagal membuka playlist.'); }
    finally { setBusy(false); }
  };

  const loadAlbum = async (album: any) => {
    setSelectedAlbum(album); setSelectedPlaylist(null); setBusy(true); setError('');
    try {
      const data = await api(`/albums/${encodeURIComponent(album.id)}/tracks?limit=50`);
      setPlaylistTracks((data.items || []).map((track: any) => ({
        ...track, album: { name: album.name, images: album.images || [] },
      })));
    } catch (e: any) { setError(e.message || 'Gagal membuka album.'); }
    finally { setBusy(false); }
  };

  const loadArtist = async (artist: any) => {
    setSelectedArtist(artist); setSelectedAlbum(null); setSelectedPlaylist(null); setBusy(true); setError('');
    try {
      const data = await api(`/artists/${encodeURIComponent(artist.id)}/albums?include_groups=album,single&limit=20`);
      setArtistAlbums(data.items || []);
    } catch (e: any) { setError(e.message || 'Gagal membuka artis.'); }
    finally { setBusy(false); }
  };

  const play = async (uri: string) => {
    try {
      const activeDevice = devices.find(d => d.id === selectedDeviceId) || devices.find(d => d.is_active) || devices[0];
      await api(`/me/player/play${activeDevice?.id ? `?device_id=${encodeURIComponent(activeDevice.id)}` : ''}`, {
        method: 'PUT', body: JSON.stringify({ uris: [uri] }),
      });
      setPlayback(await api('/me/player').catch(() => null));
    } catch (e: any) {
      setError(e.message || 'Gagal memulai playback.');
      if (/premium|device|active|403|forbidden/i.test(e.message || '')) setError('Playback Spotify memerlukan akun Premium dan perangkat Spotify Connect yang aktif (misalnya aplikasi Spotify di HP/PC). Pastikan juga akun termasuk daftar pengguna aplikasi.');
    }
  };

  const control = async (action: 'play' | 'pause' | 'next' | 'previous') => {
    try {
      const methods: Record<string, [string, string]> = {
        play: ['/me/player/play', 'PUT'], pause: ['/me/player/pause', 'PUT'],
        next: ['/me/player/next', 'POST'], previous: ['/me/player/previous', 'POST'],
      };
      const [path, method] = methods[action];
      await api(path, { method });
      setPlayback(await api('/me/player').catch(() => null));
    } catch (e: any) { setError(e.message || 'Kontrol playback gagal.'); }
  };

  const disconnect = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null); setProfile(null); setPlayback(null); setDevices([]); setSelectedDeviceId('');
    setPlaylists([]); setSavedTracks([]); setResults([]);
    addToast('Spotify diputus dari SullyOS', 'info');
  };

  const currentTracks = selectedPlaylist || selectedAlbum ? playlistTracks : activeTab === 'library' ? savedTracks : results;
  const formatTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
  const currentTitle = playback?.item?.name || 'Belum ada yang diputar';
  const currentArtist = playback?.item?.artists?.map(a => a.name).join(', ') || 'Buka Spotify di perangkatmu';

  return (
    <div className="flex flex-col h-full relative" style={{ background: `linear-gradient(180deg, #ffffff 0%, ${C.bg} 50%, ${C.bgDeep} 100%)` }}>
      <BokehBg />
      <MizuHeader title="Spotify" onBack={onBack} right={token ? <button onClick={disconnect} className="text-[10px] px-2 py-1" style={{ color: C.muted }}>Putuskan</button> : undefined} />
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 pb-8 shizuku-scrollbar">
        {!token ? (
          <div className="mt-10 text-center space-y-4">
            <div className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center text-4xl" style={{ background: '#1DB954', color: 'white' }}>♫</div>
            <div className="space-y-1">
              <div className="text-lg font-semibold" style={{ color: C.text }}>Hubungkan Spotify</div>
              <p className="text-xs leading-relaxed" style={{ color: C.muted }}>Masuk dengan akun Spotify untuk melihat playlist, koleksi, mencari lagu, dan mengontrol Spotify Connect.</p>
            </div>
            <button onClick={connect} className="px-6 py-3 rounded-full text-sm font-semibold text-white" style={{ background: '#1DB954' }}>Lanjutkan dengan Spotify</button>
            <p className="text-[10px]" style={{ color: C.faint }}>SullyOS tidak menerima atau menyimpan password Spotify.</p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl p-3 flex items-center gap-3 shizuku-glass mb-4">
              {profile?.images?.[0]?.url ? <img src={profile.images[0].url} className="w-11 h-11 rounded-full object-cover" alt="" /> : <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: '#1DB954', color: 'white' }}>♫</div>}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate" style={{ color: C.text }}>{profile?.display_name || 'Spotify'}</div>
                <div className="text-[10px] truncate" style={{ color: C.muted }}>{profile?.email || profile?.id || 'Terhubung'}</div>
              </div>
              <span className="text-[9px] px-2 py-1 rounded-full" style={{ color: '#168c45', background: '#1DB95420' }}>Connected</span>
            </div>

            <div className="rounded-2xl p-3 shizuku-glass mb-4">
              <div className="flex items-center gap-3">
                {playback?.item?.album?.images?.[0]?.url ? <img src={playback.item.album.images[0].url} className="w-14 h-14 rounded-xl object-cover" alt="" /> : <div className="w-14 h-14 rounded-xl flex items-center justify-center text-xl" style={{ background: '#1DB95420', color: '#168c45' }}>♫</div>}
                <div className="min-w-0 flex-1">
                  <div className="text-[10px]" style={{ color: C.muted }}>SEDANG DIPUTAR</div>
                  <div className="text-sm font-semibold truncate" style={{ color: C.text }}>{currentTitle}</div>
                  <div className="text-[10px] truncate" style={{ color: C.muted }}>{currentArtist}</div>
                  {playback?.item && <div className="text-[9px] mt-1" style={{ color: C.faint }}>{formatTime(playback.progress_ms || 0)} / {formatTime(playback.item.duration_ms)}</div>}
                </div>
              </div>
              <div className="flex justify-center gap-5 mt-3">
                <button onClick={() => void control('previous')} className="text-lg" style={{ color: C.primary }}>⏮</button>
                <button onClick={() => void control(playback?.is_playing ? 'pause' : 'play')} className="w-10 h-10 rounded-full text-lg" style={{ background: '#1DB954', color: 'white' }}>{playback?.is_playing ? 'Ⅱ' : '▶'}</button>
                <button onClick={() => void control('next')} className="text-lg" style={{ color: C.primary }}>⏭</button>
              </div>
              {devices.length > 0 && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className="text-[9px]" style={{ color: C.faint }}>Perangkat</span>
                  <select value={selectedDeviceId} onChange={async e => {
                    const id = e.target.value; setSelectedDeviceId(id);
                    try { await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [id], play: false }) }); }
                    catch (err: any) { setError(err.message || 'Gagal mengganti perangkat.'); }
                  }} className="max-w-[65%] rounded-lg px-2 py-1 text-[9px] shizuku-glass" style={{ color: C.muted, background: 'white' }}>
                    {devices.map(device => <option key={device.id} value={device.id}>{device.name} · {device.type}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-2 mb-3">
              {(['search', 'playlists', 'library'] as const).map(tab => (
                <button key={tab} onClick={() => { setActiveTab(tab); setSelectedPlaylist(null); setSelectedAlbum(null); setSelectedArtist(null); }}
                  className="flex-1 py-2 rounded-xl text-[11px]"
                  style={{ background: activeTab === tab ? '#1DB954' : 'rgba(255,255,255,.55)', color: activeTab === tab ? 'white' : C.muted }}>
                  {tab === 'search' ? 'Cari lagu' : tab === 'playlists' ? 'Playlist' : 'Koleksi'}
                </button>
              ))}
            </div>

            {activeTab === 'search' && (
              <>
                <form className="flex gap-2 mb-3" onSubmit={e => { e.preventDefault(); void search(); }}>
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari lagu, album, artis, playlist…" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs outline-none shizuku-glass" style={{ color: C.text }} />
                  <button disabled={busy} className="px-4 rounded-xl text-xs text-white disabled:opacity-50" style={{ background: '#1DB954' }}>Cari</button>
                </form>
                <div className="grid grid-cols-4 gap-1.5 mb-3">
                  {(['track', 'album', 'artist', 'playlist'] as const).map(kind => (
                    <button key={kind} onClick={() => { setSearchType(kind); setSelectedAlbum(null); setSelectedArtist(null); setSelectedPlaylist(null); }}
                      className="py-2 rounded-lg text-[10px]"
                      style={{ background: searchType === kind ? '#1DB954' : 'rgba(255,255,255,.55)', color: searchType === kind ? 'white' : C.muted }}>
                      {kind === 'track' ? 'Lagu' : kind === 'album' ? 'Album' : kind === 'artist' ? 'Artis' : 'Playlist'}
                    </button>
                  ))}
                </div>
              </>
            )}
            {activeTab === 'search' && searchType === 'album' && !selectedAlbum && (
              <div className="space-y-2">
                {searchAlbums.map(album => (
                  <button key={album.id} onClick={() => void loadAlbum(album)} className="w-full rounded-xl p-2 flex items-center gap-3 text-left shizuku-glass">
                    {album.images?.[0]?.url ? <img src={album.images[0].url} className="w-10 h-10 rounded-lg object-cover" alt="" /> : <div className="w-10 h-10 rounded-lg" style={{ background: '#1DB95420' }} />}
                    <span className="min-w-0 flex-1"><span className="block text-xs truncate" style={{ color: C.text }}>{album.name}</span><span className="block text-[9px]" style={{ color: C.muted }}>{album.artists?.map((a: any) => a.name).join(', ')}</span></span>
                    <span style={{ color: C.accent }}>›</span>
                  </button>
                ))}
              </div>
            )}
            {activeTab === 'search' && searchType === 'artist' && !selectedArtist && (
              <div className="space-y-2">
                {searchArtists.map(artist => (
                  <button key={artist.id} onClick={() => void loadArtist(artist)} className="w-full rounded-xl p-2 flex items-center gap-3 text-left shizuku-glass">
                    {artist.images?.[0]?.url ? <img src={artist.images[0].url} className="w-10 h-10 rounded-full object-cover" alt="" /> : <div className="w-10 h-10 rounded-full" style={{ background: '#1DB95420' }} />}
                    <span className="min-w-0 flex-1 text-xs truncate" style={{ color: C.text }}>{artist.name}</span><span style={{ color: C.accent }}>›</span>
                  </button>
                ))}
              </div>
            )}
            {activeTab === 'search' && searchType === 'artist' && selectedArtist && (
              <div className="mb-2">
                <button onClick={() => setSelectedArtist(null)} className="text-[10px] underline" style={{ color: C.primary }}>← Hasil artis</button>
                <div className="text-sm mt-2 mb-2" style={{ color: C.text }}>{selectedArtist.name} · Album</div>
                <div className="space-y-2">{artistAlbums.map(album => (
                  <button key={album.id} onClick={() => void loadAlbum(album)} className="w-full rounded-xl p-2 flex items-center gap-3 text-left shizuku-glass">
                    {album.images?.[0]?.url ? <img src={album.images[0].url} className="w-10 h-10 rounded-lg object-cover" alt="" /> : <div className="w-10 h-10 rounded-lg" style={{ background: '#1DB95420' }} />}
                    <span className="text-xs truncate" style={{ color: C.text }}>{album.name}</span>
                  </button>
                ))}</div>
              </div>
            )}
            {activeTab === 'search' && searchType === 'playlist' && !selectedPlaylist && (
              <div className="space-y-2">{searchPlaylists.map(list => (
                <button key={list.id} onClick={() => void loadPlaylist(list)} className="w-full rounded-xl p-2 flex items-center gap-3 text-left shizuku-glass">
                  {list.images?.[0]?.url ? <img src={list.images[0].url} className="w-10 h-10 rounded-lg object-cover" alt="" /> : <div className="w-10 h-10 rounded-lg" style={{ background: '#1DB95420' }} />}
                  <span className="min-w-0 flex-1"><span className="block text-xs truncate" style={{ color: C.text }}>{list.name}</span><span className="block text-[9px]" style={{ color: C.muted }}>{list.owner?.display_name || 'Playlist'}</span></span><span style={{ color: C.accent }}>›</span>
                </button>
              ))}</div>
            )}
            {activeTab === 'playlists' && !selectedPlaylist && (
              <div className="space-y-2">
                {playlists.map(list => (
                  <button key={list.id} onClick={() => void loadPlaylist(list)} className="w-full rounded-xl p-2 flex items-center gap-3 text-left shizuku-glass">
                    {list.images?.[0]?.url ? <img src={list.images[0].url} className="w-10 h-10 rounded-lg object-cover" alt="" /> : <div className="w-10 h-10 rounded-lg" style={{ background: '#1DB95420' }} />}
                    <span className="min-w-0 flex-1"><span className="block text-xs truncate" style={{ color: C.text }}>{list.name}</span><span className="block text-[9px]" style={{ color: C.muted }}>{list.tracks?.total || 0} lagu</span></span>
                    <span style={{ color: C.accent }}>›</span>
                  </button>
                ))}
              </div>
            )}
            {activeTab === 'playlists' && selectedPlaylist && (
              <div className="mb-2"><button onClick={() => setSelectedPlaylist(null)} className="text-[10px] underline" style={{ color: C.primary }}>← Semua playlist</button><div className="text-sm mt-2 mb-2" style={{ color: C.text }}>{selectedPlaylist.name}</div></div>
            )}
            {activeTab === 'search' && selectedPlaylist && (
              <div className="mb-2"><button onClick={() => setSelectedPlaylist(null)} className="text-[10px] underline" style={{ color: C.primary }}>← Hasil pencarian playlist</button><div className="text-sm mt-2 mb-2" style={{ color: C.text }}>{selectedPlaylist.name}</div></div>
            )}
            {activeTab === 'search' && selectedAlbum && (
              <div className="mb-2"><button onClick={() => setSelectedAlbum(null)} className="text-[10px] underline" style={{ color: C.primary }}>← Hasil album</button><div className="text-sm mt-2 mb-2" style={{ color: C.text }}>{selectedAlbum.name}</div></div>
            )}
            {activeTab === 'library' && <div className="text-[10px] mb-2" style={{ color: C.muted }}>Lagu tersimpan · {savedTracks.length}</div>}
            {(activeTab === 'library' || (activeTab === 'playlists' && selectedPlaylist) || (activeTab === 'search' && (searchType === 'track' || selectedPlaylist || selectedAlbum))) ? (
              <div className="space-y-1">
                {currentTracks.map(track => (
                  <button key={track.id} onClick={() => void play(track.uri)} className="w-full rounded-xl p-2 flex items-center gap-2 text-left hover:bg-white/40">
                    {track.album?.images?.[0]?.url ? <img src={track.album.images[0].url} className="w-10 h-10 rounded-lg object-cover" alt="" /> : <div className="w-10 h-10 rounded-lg" style={{ background: '#1DB95420' }} />}
                    <span className="flex-1 min-w-0"><span className="block text-xs truncate" style={{ color: C.text }}>{track.name}</span><span className="block text-[10px] truncate" style={{ color: C.muted }}>{track.artists?.map(a => a.name).join(', ')}</span></span>
                    <span className="text-[10px]" style={{ color: C.faint }}>{formatTime(track.duration_ms)}</span>
                  </button>
                ))}
                {!currentTracks.length && <div className="text-center text-[10px] py-8" style={{ color: C.faint }}>{busy ? 'Memuat…' : 'Belum ada lagu untuk ditampilkan.'}</div>}
              </div>
            ) : null}
          </>
        )}
        {busy && <div className="text-center text-[10px] py-2" style={{ color: C.faint }}>Memuat Spotify…</div>}
        {error && <div className="mt-3 rounded-xl p-3 text-[10px] leading-relaxed" style={{ background: '#ba1a1a10', color: '#a52b2b' }}>{error}</div>}
      </div>
    </div>
  );
};

export default SpotifyConnectPage;
