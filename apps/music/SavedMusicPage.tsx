import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {
  ArrowLeft,ArrowUp,ArrowDown,ArrowRight,SkipBack,SkipForward,CloudArrowUp,MusicNote,Play,Pause,Heart,MagnifyingGlass,Plus,Trash,
  ShareNetwork,Disc,Users,ClockCounterClockwise,HardDrives,UploadSimple,LinkSimple,X,ChartLine,Queue,SlidersHorizontal,
  CheckCircle,WarningCircle,PencilSimple,Shuffle,Repeat,GoogleLogo,SignOut,Check,ListPlus,
} from '@phosphor-icons/react';
import {useMusic,useMusicProgress,type Song} from '../../context/MusicContext';
import {connectSavedMusic,consumeSavedMusicSession,savedMusicApi,uploadWithProgress} from '../../utils/savedMusic/api';
import {extractAudioMetadata,formatAudioTime,formatBytes,type AudioMetadata} from '../../utils/savedMusic/metadata';
import {SAVED_MUSIC_ACCEPT,SAVED_MUSIC_LIMIT_BYTES,type SavedMusicSection,type SavedMusicTrack,type SavedMusicStorage} from '../../utils/savedMusic/types';

type Props={onBack:()=>void;onOpenPlayer:()=>void;onToast?:(message:string,type?:'success'|'error'|'info')=>void};
type UploadJob={id:string;file:File;meta:AudioMetadata;progress:number;status:'uploading'|'done'|'error'|'cancelled';error?:string;controller:AbortController};
const NAV:{id:SavedMusicSection;label:string;icon:React.ElementType}[]=[
  {id:'overview',label:'Overview',icon:Disc},{id:'songs',label:'All Songs',icon:MusicNote},
  {id:'favorites',label:'Favorites',icon:Heart},{id:'recent',label:'Recently Played',icon:ClockCounterClockwise},
  {id:'albums',label:'Albums',icon:Disc},{id:'artists',label:'Artists',icon:Users},
  {id:'playlists',label:'Playlists',icon:MusicNote},{id:'queue',label:'Play Queue',icon:Queue},{id:'statistics',label:'Statistics',icon:ChartLine},{id:'upload',label:'Upload Music',icon:CloudArrowUp},
  {id:'storage',label:'Storage Manager',icon:HardDrives},{id:'trash',label:'Recently Deleted',icon:Trash},{id:'settings',label:'Settings',icon:SignOut},
];
const panel='rounded-[22px] border border-[#c49a68]/15 bg-gradient-to-br from-[#2b2027]/95 to-[#171318]/98 shadow-[0_18px_55px_rgba(0,0,0,.32)] backdrop-blur-2xl';
const action='inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition active:scale-[.98] disabled:opacity-40';
const accepted=/\.(mp3|flac|wav|m4a|aac|ogg|opus)$/i;
const playerSong=(s:SavedMusicTrack,url:string):Song=>({
  id:-Math.abs(s.id),name:s.title,artists:s.artist,album:s.album,albumPic:s.artworkUrl||'',
  duration:s.duration,fee:0,streamUrl:url,savedMusicId:s.id,localLyrics:s.lyricsText||'',lyricLineTimings:s.lyricTimings||[],
});

const SavedMusicPage:React.FC<Props>=({onBack,onOpenPlayer,onToast})=>{
  const {playSong,current,playing,togglePlay,playMode,setPlayMode,queue,nextSong,prevSong,duration,playbackRate,setPlaybackRate,addNextSong,moveQueueItem}=useMusic();
  const {progress}=useMusicProgress();
  const progressRef=useRef(progress);
  useEffect(()=>{progressRef.current=progress;},[progress]);
  const [section,setSection]=useState<SavedMusicSection>('overview');
  const [connected,setConnected]=useState(false);
  const [email,setEmail]=useState('');
  const [songs,setSongs]=useState<SavedMusicTrack[]>([]);
  const [trashedSongs,setTrashedSongs]=useState<SavedMusicTrack[]>([]);
  const [playlists,setPlaylists]=useState<any[]>([]);
  const [storage,setStorage]=useState<SavedMusicStorage>({usedBytes:0,reservedBytes:0,limitBytes:SAVED_MUSIC_LIMIT_BYTES,audioBytes:0,artworkBytes:0,availableBytes:SAVED_MUSIC_LIMIT_BYTES});
  const [loading,setLoading]=useState(true);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState('uploadedAt');
  const [formatFilter,setFormatFilter]=useState('all');
  const [selected,setSelected]=useState<number[]>([]);
  const [jobs,setJobs]=useState<UploadJob[]>([]);
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [editing,setEditing]=useState<SavedMusicTrack|null>(null);
  const [lyricEditing,setLyricEditing]=useState<SavedMusicTrack|null>(null);
  const [lyricDraft,setLyricDraft]=useState('');
  const [shareLink,setShareLink]=useState('');
  const [shareId,setShareId]=useState<number|null>(null);
  const [shareDays,setShareDays]=useState(7);
  const [activeShareDays,setActiveShareDays]=useState(7);
  const [artistFilter,setArtistFilter]=useState('all');
  const [albumFilter,setAlbumFilter]=useState('all');
  const [shareTarget,setShareTarget]=useState<{kind:'song'|'playlist';id:number}|null>(null);
  const [playlistName,setPlaylistName]=useState('');
  const [activePlaylist,setActivePlaylist]=useState<number|null>(null);
  const [dragging,setDragging]=useState(false);
  const [showMobileMore,setShowMobileMore]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null);

  const toast=useCallback((message:string,type:'success'|'error'|'info'='info')=>{
    onToast?.(message,type);
    if(!onToast&&type==='error')console.error('[Saved Music]',message);
  },[onToast]);

  const refresh=useCallback(async()=>{
    setLoading(true);
    try{
      const session=await savedMusicApi.session();
      setConnected(session.connected);setEmail(session.email||'');
      if(!session.connected){setSongs([]);setPlaylists([]);setTrashedSongs([]);return;}
      const [library,storageData,playlistData,trashData]=await Promise.all([savedMusicApi.library(),savedMusicApi.storage(),savedMusicApi.playlists(),savedMusicApi.trash()]);
      setSongs(library.songs||[]);setStorage(storageData.storage);setPlaylists(playlistData.playlists||[]);setTrashedSongs(trashData.songs||[]);
    }catch(e:any){toast(e.message||'Gagal memuat koleksi Saved Music.','error');}
    finally{setLoading(false);}
  },[toast]);

  useEffect(()=>{consumeSavedMusicSession();void refresh();},[refresh]);

  const visibleSongs=useMemo(()=>{
    let rows=[...songs];
    if(section==='favorites')rows=rows.filter(s=>s.favorite);
    if(section==='recent')rows=rows.filter(s=>s.lastPlayedAt).sort((a,b)=>String(b.lastPlayedAt).localeCompare(String(a.lastPlayedAt)));
    if(activePlaylist!==null){const pl=playlists.find(p=>p.id===activePlaylist);const order=pl?.trackIds||[];rows=order.map((id:number)=>rows.find(s=>s.id===id)).filter(Boolean) as SavedMusicTrack[];}
    if(query.trim()){const q=query.toLowerCase();rows=rows.filter(s=>[s.title,s.artist,s.album,s.genre].some(v=>String(v||'').toLowerCase().includes(q)));}
    if(formatFilter!=='all')rows=rows.filter(s=>s.mimeType.toLowerCase().includes(formatFilter));
    if(artistFilter!=='all')rows=rows.filter(s=>s.artist===artistFilter);
    if(albumFilter!=='all')rows=rows.filter(s=>s.album===albumFilter);
    if(section!=='recent'&&activePlaylist===null)rows.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='artist'?a.artist.localeCompare(b.artist):sort==='album'?a.album.localeCompare(b.album):sort==='duration'?a.duration-b.duration:sort==='size'?a.sizeBytes-b.sizeBytes:String(b.uploadedAt).localeCompare(String(a.uploadedAt)));
    return rows;
  },[songs,section,query,sort,formatFilter,artistFilter,albumFilter,activePlaylist,playlists]);

  const play=useCallback(async(track:SavedMusicTrack)=>{
    try{
      const queueTracks=visibleSongs.length?visibleSongs:[track];
      const playback=await savedMusicApi.playbackUrls(queueTracks.map(s=>s.id));
      const queue=queueTracks.filter(s=>playback.urls[s.id]).map(s=>playerSong(s,playback.urls[s.id]));
      if(!queue.length)throw new Error('Tidak ada lagu yang bisa diputar.');
      const index=Math.max(0,queue.findIndex(s=>s.savedMusicId===track.id));
      playSong(queue[index],{replaceQueue:queue,startIdx:index});
      onOpenPlayer();
      void savedMusicApi.history(track.id,0,true).catch(()=>{});
    }catch(e:any){toast(e.message||'Musik tidak dapat diputar.','error');}
  },[visibleSongs,playSong,onOpenPlayer,toast]);

  const playNext=async(track:SavedMusicTrack)=>{
    try{const result=await savedMusicApi.playbackUrl(track.id);addNextSong(playerSong(track,result.url));toast('Ditambahkan ke antrean berikutnya.','success');}
    catch(e:any){toast(e.message||'Gagal menambahkan ke antrean.','error');}
  };
  const toggleFavorite=async(track:SavedMusicTrack)=>{
    try{await savedMusicApi.favorite(track.id,!track.favorite);setSongs(prev=>prev.map(s=>s.id===track.id?{...s,favorite:!s.favorite}:s));}
    catch(e:any){toast(e.message,'error');}
  };
  const removeTracks=async(ids:number[])=>{
    if(!ids.length||!window.confirm('Pindahkan '+ids.length+' lagu ke Recently Deleted? Kamu bisa memulihkannya nanti.'))return;
    setBusy(true);
    try{for(const id of ids)await savedMusicApi.deleteTrack(id);setSongs(prev=>prev.filter(s=>!ids.includes(s.id)));setSelected([]);await refresh();toast('Lagu dipindahkan ke Recently Deleted.','success');}
    catch(e:any){toast(e.message||'Gagal menghapus lagu.','error');}
    finally{setBusy(false);}
  };
  const addFiles=async(input:FileList|File[])=>{
    const files=Array.from(input).filter(f=>accepted.test(f.name));
    if(!files.length){toast('Format yang didukung: MP3, FLAC, WAV, M4A, AAC, OGG, Opus.','error');return;}
    const prepared=await Promise.all(files.map(async file=>({file,meta:await extractAudioMetadata(file)})));
    const next:UploadJob[]=prepared.map(({file,meta})=>({id:crypto.randomUUID(),file,meta,progress:0,status:'uploading',controller:new AbortController()}));
    setJobs(prev=>[...next,...prev]);
    await Promise.all(next.map(async job=>{
      try{
        const track=await uploadWithProgress(job.file,job.meta,p=>setJobs(prev=>prev.map(x=>x.id===job.id?{...x,progress:p}:x)),job.controller.signal);
        setSongs(prev=>[track,...prev]);setJobs(prev=>prev.map(x=>x.id===job.id?{...x,status:'done',progress:100}:x));
      }catch(e:any){setJobs(prev=>prev.map(x=>x.id===job.id?{...x,status:e.name==='AbortError'?'cancelled':'error',error:e.message}:x));}
    }));
    await refresh();
  };
  const importUrl=async()=>{
    if(!url.trim())return;setBusy(true);
    try{const result=await savedMusicApi.importUrl(url.trim());setSongs(prev=>[result.song,...prev]);setUrl('');toast('Musik berhasil diimpor.','success');}
    catch(e:any){toast(e.message||'URL tidak dapat diimpor.','error');}
    finally{setBusy(false);}
  };
  const createPlaylist=async()=>{
    const name=playlistName.trim();if(!name)return;
    try{const result=await savedMusicApi.createPlaylist(name);setPlaylists(prev=>[result.playlist,...prev]);setPlaylistName('');toast('Playlist dibuat.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const addSelectedToPlaylist=async(id:number)=>{
    const pl=playlists.find(p=>p.id===id);if(!pl||!selected.length)return;
    try{await savedMusicApi.updatePlaylist(id,{trackIds:[...new Set([...(pl.trackIds||[]),...selected]) ]});await refresh();toast('Lagu ditambahkan ke playlist.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const movePlaylistTrack=async(id:number,delta:number)=>{
    if(activePlaylist===null)return;const pl=playlists.find(p=>p.id===activePlaylist);if(!pl)return;
    const ids=[...(pl.trackIds||[])],i=ids.indexOf(id),j=i+delta;if(i<0||j<0||j>=ids.length)return;
    [ids[i],ids[j]]=[ids[j],ids[i]];
    try{await savedMusicApi.updatePlaylist(pl.id,{trackIds:ids});await refresh();}
    catch(e:any){toast(e.message,'error');}
  };
  const share=async(kind:'song'|'playlist',id:number)=>{
    try{if(shareId)await savedMusicApi.revokeShare(shareId).catch(()=>{});const result=await savedMusicApi.createShare(kind,id,shareDays===0?null:shareDays);setActiveShareDays(shareDays);setShareTarget({kind,id});setShareId(result.id);setShareLink(result.url);}
    catch(e:any){toast(e.message||'Gagal membuat link sharing.','error');}
  };
  const playPlaylist=async(playlist:any,shuffle=false)=>{
    const tracks=(playlist.trackIds||[]).map((id:number)=>songs.find(s=>s.id===id)).filter(Boolean) as SavedMusicTrack[];
    if(!tracks.length){toast('Playlist ini belum memiliki lagu.','info');return;}
    const ordered=shuffle?[...tracks].sort(()=>Math.random()-0.5):tracks;
    try{
      const playback=await savedMusicApi.playbackUrls(ordered.map(s=>s.id));
      const queue=ordered.filter(s=>playback.urls[s.id]).map(s=>playerSong(s,playback.urls[s.id]));
      if(!queue.length)throw new Error('Tidak ada lagu yang bisa diputar.');
      setPlayMode(shuffle?'shuffle':'loop');playSong(queue[0],{replaceQueue:queue,startIdx:0});onOpenPlayer();
      void savedMusicApi.history(ordered[0].id,0,true).catch(()=>{});
    }catch(e:any){toast(e.message||'Playlist gagal diputar.','error');}
  };
  const updatePlaylistCover=async(id:number,file:File)=>{
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>512*1024){toast('Cover harus PNG, JPEG, atau WebP maksimal 512 KB.','error');return;}
    const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('Gagal membaca cover.'));reader.readAsDataURL(file);});
    try{await savedMusicApi.updatePlaylist(id,{coverUrl:dataUrl});await refresh();toast('Cover playlist diperbarui.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const updateSongArtwork=async(file:File)=>{
    if(!editing)return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>512*1024){toast('Artwork harus PNG, JPEG, atau WebP maksimal 512 KB.','error');return;}
    const dataUrl=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('Gagal membaca artwork.'));reader.readAsDataURL(file);});
    try{const result=await savedMusicApi.saveArtwork(editing.id,dataUrl);setSongs(prev=>prev.map(s=>s.id===editing.id?result.song:s));setEditing(result.song);toast('Artwork diperbarui.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const revokeShare=async()=>{
    if(!shareId)return;
    try{await savedMusicApi.revokeShare(shareId);setShareLink('');setShareId(null);setShareTarget(null);toast('Link sharing berhasil dicabut.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const saveLyrics=async()=>{
    if(!lyricEditing)return;
    const source=lyricDraft.trim();
    const parsed=source.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
      const match=line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
      if(!match)return {text:line,time:null as number|null};
      const fraction=match[3]?Number('0.'+match[3]):0;
      return {text:match[4].trim(),time:Number(match[1])*60+Number(match[2])+fraction};
    }).filter(line=>line.text);
    const hasLrc=parsed.some(line=>line.time!==null);
    const lyricsText=parsed.map(line=>line.text).join('\\n');
    const lyricTimings=hasLrc?parsed.map(line=>line.time??0):[];
    try{
      const result=await savedMusicApi.saveLyrics(lyricEditing.id,lyricsText,lyricTimings);
      setSongs(prev=>prev.map(song=>song.id===lyricEditing.id?result.song:song));
      setLyricEditing(null);setLyricDraft('');toast('Lyrics tersimpan.','success');
    }catch(e:any){toast(e.message||'Gagal menyimpan lyrics.','error');}
  };
  const saveEdit=async()=>{
    if(!editing)return;
    try{const result=await savedMusicApi.updateTrack(editing.id,{title:editing.title,artist:editing.artist,album:editing.album,genre:editing.genre,year:editing.year});setSongs(prev=>prev.map(s=>s.id===editing.id?result.song:s));setEditing(null);toast('Metadata disimpan.','success');}
    catch(e:any){toast(e.message,'error');}
  };
  const disconnect=async()=>{
    if(!window.confirm('Putuskan koneksi Google Drive Saved Music? File tidak akan dihapus.'))return;
    try{await savedMusicApi.disconnect();setConnected(false);setEmail('');toast('Google Drive terputus.','success');}
    catch(e:any){toast(e.message,'error');}
  };

  const pct=Math.min(100,Math.round((storage.usedBytes+storage.reservedBytes)/Math.max(storage.limitBytes,1)*100));
  const albums=useMemo(()=>Array.from(new Map(songs.filter(s=>s.album).map(s=>[s.artist+'::'+s.album,s])).values()),[songs]);
  const artists=useMemo(()=>Array.from(new Set(songs.map(s=>s.artist).filter(Boolean))),[songs]);
  const currentSavedId=(current as any)?.savedMusicId;
  useEffect(()=>{
    if(!currentSavedId)return;
    const savePosition=()=>{void savedMusicApi.history(currentSavedId,progressRef.current,false).catch(()=>{});};
    const timer=window.setInterval(savePosition,15000);
    return()=>{window.clearInterval(timer);savePosition();};
  },[currentSavedId]);
  const TrackRow=({track,index}:{track:SavedMusicTrack;index:number})=><div key={track.id} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[.06] transition">
    <button onClick={()=>currentSavedId===track.id?togglePlay():void play(track)} className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-500/20 flex items-center justify-center">
      {track.artworkUrl?<img src={track.artworkUrl} alt="" className="h-full w-full object-cover"/>:<MusicNote size={20} className="text-[#d8b98d]"/>}
      <span className="absolute inset-0 hidden items-center justify-center bg-black/45 group-hover:flex">{currentSavedId===track.id&&playing?<Pause size={18} weight="fill"/>:<Play size={18} weight="fill"/>}</span>
    </button>
    <button onClick={()=>void play(track)} className="min-w-0 flex-1 text-left"><div className="truncate text-sm font-medium text-white">{track.title}</div><div className="truncate text-xs text-white/50">{track.artist||'Unknown artist'}{track.album?' · '+track.album:''}</div></button>
    <span className="hidden sm:block text-[10px] uppercase text-white/35">{track.mimeType.split('/').pop()}</span>
    <span className="hidden md:block text-[10px] text-white/35">{formatBytes(track.sizeBytes)}</span>
    <span className="w-10 text-right text-xs tabular-nums text-white/45">{formatAudioTime(track.duration)}</span>
    {activePlaylist!==null&&<><button onClick={()=>void movePlaylistTrack(track.id,-1)} className="p-1 text-white/35 hover:text-white"><ArrowUp size={14}/></button><button onClick={()=>void movePlaylistTrack(track.id,1)} className="p-1 text-white/35 hover:text-white"><ArrowDown size={14}/></button></>}
    <button onClick={()=>void playNext(track)} title="Play next" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl p-2 text-white/50 hover:bg-white/5 hover:text-[#f2c17e]"><ListPlus size={16}/></button>
    <button onClick={()=>void toggleFavorite(track)} title="Favorite" className={'grid h-10 w-10 shrink-0 place-items-center rounded-xl '+(track.favorite?'text-pink-300':'text-white/35 hover:text-pink-300')}><Heart size={17} weight={track.favorite?'fill':'regular'}/></button>
    <button onClick={()=>{setLyricEditing(track);setLyricDraft(track.lyricsText||'');}} title="Edit lyrics" className={'hidden sm:inline-flex p-2 '+(track.lyricsText?'text-[#d8b98d]':'text-white/35 hover:text-[#d8b98d]')}><MusicNote size={16}/></button>
    <button onClick={()=>setEditing(track)} title="Edit metadata and artwork" className="hidden sm:inline-flex p-2 text-white/35 hover:text-white"><PencilSimple size={16}/></button>
    <button onClick={()=>void share('song',track.id)} title="Share" className="hidden sm:inline-flex p-2 text-white/35 hover:text-white"><ShareNetwork size={16}/></button>
    <input type="checkbox" aria-label={'Select '+track.title} checked={selected.includes(track.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,track.id]:prev.filter(id=>id!==track.id))} className="hidden accent-amber-400 sm:block"/>
  </div>;

  if(loading)return <div data-statusbar-tone="light" className="absolute inset-0 grid place-items-center bg-[#100b1c] text-white/60" style={{paddingTop:'var(--chrome-top)',boxSizing:'border-box'}}>Memuat Saved Music…</div>;
  return <div data-statusbar-tone="light" className="absolute inset-0 flex flex-col overflow-hidden text-white" style={{paddingTop:'var(--chrome-top)',boxSizing:'border-box',background:'radial-gradient(ellipse at 52% 0%, #30202b 0%, #191218 48%, #0d0b10 100%)'}}>
    <header className="relative z-10 flex min-h-[62px] shrink-0 items-center gap-2 border-b border-[#c49a68]/15 bg-[#100d10]/95 px-3 shadow-[0_8px_32px_rgba(0,0,0,.22)] backdrop-blur-2xl sm:h-[68px] sm:gap-3 sm:px-6">
      <button onClick={onBack} className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-white/[.045] text-white/70 transition hover:border-amber-300/30 hover:bg-[#c49a68]/10"><ArrowLeft size={18}/></button>
      <div className="flex min-w-0 items-center gap-2.5"><div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#e6b66f] to-[#a96c3d] text-[#21111c] shadow-lg shadow-orange-950/40"><MusicNote size={19} weight="fill"/></div><div><div className="text-[13px] font-bold tracking-[.12em]">SULLY<span className="text-[#e7b875]">MUSIC</span></div><div className="hidden text-[9px] tracking-[.18em] text-white/35 sm:block">YOUR PRIVATE SOUNDSPACE</div></div></div>
      <div className="mx-1 hidden w-full max-w-xl items-center gap-2 rounded-full border border-[#d4a06a]/20 bg-black/25 px-4 sm:flex"><MagnifyingGlass size={16} className="text-[#e7b875]"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Navigate your music…" className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-white/30"/></div>
      <div className="ml-auto flex items-center gap-2"><span className="hidden max-w-40 truncate text-[10px] text-[#e6d5c1]/60 sm:block">{connected?email:'Not connected'}</span>{connected&&<select aria-label="Share link expiration" value={shareDays} onChange={e=>setShareDays(Number(e.target.value))} className="max-w-28 rounded-lg border border-white/10 bg-[#201832] px-2 py-2 text-[10px]"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={0}>Never</option></select>}<button onClick={()=>void refresh()} title="Refresh library" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[.04] text-white/65 hover:bg-white/10"><ArrowRight size={15}/></button><button onClick={()=>setSection('settings')} title="Settings" className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[.04] text-white/55 hover:bg-white/10"><SlidersHorizontal size={15}/></button></div>
    </header>
    {!connected?<div className="flex-1 overflow-y-auto p-5">
      <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-white/10 bg-gradient-to-br from-[#2b2027]/95 to-[#19151a]/98 p-7 text-center shadow-2xl backdrop-blur-xl">
        <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-3xl bg-gradient-to-br from-[#c49a68]/20 to-[#9d83a8]/10"><GoogleLogo size={38} className="text-[#e6d5c1]"/></div>
        <h2 className="text-xl font-semibold">Connect your Music Drive</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-white/55">Hubungkan akun Google Drive khusus musik. Koleksi tersimpan di cloud dan bisa diakses lintas perangkat.</p>
        <button onClick={connectSavedMusic} className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#d7a45f] to-[#b97845] px-5 py-3 text-sm font-semibold shadow-lg shadow-black/40"><GoogleLogo size={18}/> Connect Google Drive</button>
        <p className="mt-4 text-[10px] text-white/35">Akses Drive hanya untuk file yang dibuat atau dipilih oleh aplikasi.</p>
      </div>
    </div>:<>
      <div className="flex min-h-0 flex-1">
      <aside className="hidden w-[218px] shrink-0 flex-col border-r border-[#c49a68]/10 bg-[#171318]/80 px-3 py-5 backdrop-blur-xl lg:flex">
        <div className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[.24em] text-[#d8b98d]/35">Your space</div>
        <nav className="space-y-1">{NAV.map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setSection(item.id);setActivePlaylist(null);setSelected([]);}} className={'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[11px] transition '+(section===item.id?'bg-gradient-to-r from-[#d7a45f]/20 to-[#9d83a8]/10 text-[#e6d5c1] shadow-[inset_2px_0_0_#c4a5ff]':'text-white/45 hover:bg-white/[.045] hover:text-white/85')}><Icon size={16} weight={section===item.id?'fill':'regular'}/><span className="flex-1">{item.label}</span>{section===item.id&&<span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_10px_#c4a5ff]"/>}</button>;})}</nav>
        <div className="mt-auto rounded-2xl border border-amber-300/10 bg-gradient-to-br from-[#c49a68]/10 to-[#9d83a8]/[.04] p-3"><div className="mb-2 flex items-center gap-2 text-[10px] font-semibold text-[#e6d5c1]"><HardDrives size={14}/> Cloud space</div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#d7a45f] to-[#b97845]" style={{width:pct+'%'}}/></div><div className="mt-2 flex justify-between text-[9px] text-white/40"><span>{pct}% used</span><span>10 GB</span></div></div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
      <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#c49a68]/15 bg-[#180f1b]/90 px-2 py-2 [scrollbar-width:none] lg:hidden">{NAV.filter(item=>['overview','songs','favorites','playlists','queue'].includes(item.id)).map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setSection(item.id);setActivePlaylist(null);setSelected([]);setShowMobileMore(false);}} className={'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[11px] transition '+(section===item.id?'bg-[#e6a75f]/15 text-[#f1c17f] ring-1 ring-[#e6a75f]/25':'text-white/50 hover:bg-white/5 hover:text-white/85')}><Icon size={15}/>{item.label}</button>;})}<button onClick={()=>setShowMobileMore(v=>!v)} className={'ml-auto inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl px-3 text-[11px] '+(showMobileMore?'bg-[#e6a75f]/15 text-[#f1c17f]':'text-white/50')}><Plus size={15}/> More</button>{showMobileMore&&<div className="absolute left-2 right-2 top-[112px] z-30 grid grid-cols-2 gap-1 rounded-2xl border border-[#d4a06a]/20 bg-[#211426] p-2 shadow-2xl">{NAV.filter(item=>!['overview','songs','favorites','playlists','queue'].includes(item.id)).map(item=>{const Icon=item.icon;return <button key={item.id} onClick={()=>{setSection(item.id);setActivePlaylist(null);setSelected([]);setShowMobileMore(false);}} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-xs text-white/70 hover:bg-white/5"><Icon size={16}/>{item.label}</button>;})}</div>}</nav>
      <main className="min-w-0 flex-1 overflow-y-auto p-3 pb-28 sm:p-5 xl:p-7">
        {section==='statistics'&&<div className="mx-auto max-w-6xl space-y-4">
          <div><div className="text-[10px] uppercase tracking-[.24em] text-[#d2b99c]/55">Your listening world</div><h1 className="mt-1 text-2xl font-semibold">Listening Statistics</h1><p className="mt-1 text-xs text-white/40">A snapshot of your personal music collection.</p></div>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className={panel+' p-4'}><div className="text-xs text-white/45">Total plays</div><div className="mt-3 text-3xl font-semibold tabular-nums">{songs.reduce((n,s)=>n+(s.playCount||0),0).toLocaleString()}</div></div>
            <div className={panel+' p-4'}><div className="text-xs text-white/45">Unique tracks played</div><div className="mt-3 text-3xl font-semibold tabular-nums">{songs.filter(s=>(s.playCount||0)>0).length}</div></div>
            <div className={panel+' p-4'}><div className="text-xs text-white/45">Total library duration</div><div className="mt-3 text-3xl font-semibold tabular-nums">{formatAudioTime(songs.reduce((n,s)=>n+(s.duration||0),0))}</div></div>
            <div className={panel+' p-4'}><div className="text-xs text-white/45">Favorites</div><div className="mt-3 text-3xl font-semibold tabular-nums">{songs.filter(s=>s.favorite).length}</div></div>
          </div>
          <section className={panel+' p-4'}><div className="mb-3 flex items-center gap-2"><ChartLine size={18} className="text-[#d8b98d]"/><h2 className="text-sm font-semibold">Most played</h2></div>
            {([...songs].sort((a,b)=>(b.playCount||0)-(a.playCount||0)).slice(0,8)).map((s,i)=><div key={s.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5"><span className="w-5 text-xs text-white/35">{i+1}</span><div className="h-9 w-9 overflow-hidden rounded-lg bg-[#c49a68]/10">{s.artworkUrl?<img src={s.artworkUrl} alt="" className="h-full w-full object-cover"/>:<MusicNote className="m-2 text-[#d8b98d]"/>}</div><div className="min-w-0 flex-1"><div className="truncate text-xs font-medium">{s.title}</div><div className="truncate text-[10px] text-white/40">{s.artist||'Unknown artist'}</div></div><span className="text-xs tabular-nums text-[#d8b98d]">{s.playCount||0} plays</span></div>)}
            {!songs.length&&<p className="py-8 text-center text-xs text-white/35">Your listening statistics will appear here.</p>}
          </section>
        </div>}
        {section==='queue'&&<div className="mx-auto max-w-6xl space-y-4">
          <div><div className="text-[10px] uppercase tracking-[.24em] text-[#d2b99c]/55">Now and next</div><h1 className="mt-1 text-2xl font-semibold">Play Queue</h1><p className="mt-1 text-xs text-white/40">{queue.length} tracks in the global SullyOS player queue.</p></div>
          <section className={panel+' p-3'}>
            {queue.map((item,i)=><div key={item.id+'-'+i} className={'flex items-center gap-3 rounded-xl px-3 py-3 '+(current?.id===item.id?'bg-amber-400/15':'hover:bg-white/5')}>
              <span className="w-5 text-center text-xs text-white/35">{current?.id===item.id?'♪':i+1}</span><div className="h-10 w-10 overflow-hidden rounded-xl bg-[#c49a68]/10">{item.albumPic?<img src={item.albumPic} alt="" className="h-full w-full object-cover"/>:<MusicNote className="m-3 text-[#d8b98d]"/>}</div><button onClick={()=>playSong(item,{alsoSetQueue:false})} className="min-w-0 flex-1 text-left"><div className="truncate text-xs font-medium">{item.name}</div><div className="truncate text-[10px] text-white/40">{item.artists||'Unknown artist'}</div></button>{current?.id===item.id&&<span className="text-[10px] text-[#d8b98d]">NOW PLAYING</span>}<div className="flex shrink-0 gap-1"><button disabled={i===0} onClick={()=>moveQueueItem(i,i-1)} title="Move up" className="rounded-lg p-2 text-white/35 hover:bg-white/10 hover:text-white disabled:opacity-20"><ArrowUp size={14}/></button><button disabled={i===queue.length-1} onClick={()=>moveQueueItem(i,i+1)} title="Move down" className="rounded-lg p-2 text-white/35 hover:bg-white/10 hover:text-white disabled:opacity-20"><ArrowDown size={14}/></button></div></div>)}
            {!queue.length&&<p className="py-12 text-center text-xs text-white/35">Your play queue is empty.</p>}
          </section>
          <div className="flex gap-2"><button onClick={prevSong} className={action+' border border-white/10 text-white/70'}>Previous</button><button onClick={togglePlay} className={action+' bg-amber-500 text-white'}>{playing?'Pause':'Resume'}</button><button onClick={nextSong} className={action+' border border-white/10 text-white/70'}>Next</button></div>
        </div>}
        {section==='overview'&&<div className="mx-auto max-w-6xl space-y-4">
          <div className="flex items-end justify-between gap-3"><div className="min-w-0"><div className="text-[9px] font-bold uppercase tracking-[.24em] text-[#e8b875]/65">Welcome to your soundspace</div><h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Good music. Good mood.</h1><p className="mt-1 text-[11px] text-white/45 sm:text-xs">A home for every song you love.</p></div><button onClick={()=>setSection('upload')} className={action+' min-h-11 shrink-0 bg-gradient-to-r from-[#e99e4b] to-[#f3bd75] text-[#281521] shadow-lg shadow-orange-950/25'}><UploadSimple size={15}/> <span className="hidden sm:inline">Upload music</span><span className="sm:hidden">Upload</span></button></div>
          <div className="grid gap-4 xl:grid-cols-[1.08fr_.92fr]">
            <section className="group relative min-h-[270px] overflow-hidden rounded-[24px] border border-[#d4a06a]/20 bg-[#21131d] shadow-[0_25px_70px_rgba(4,1,12,.4)] sm:min-h-[310px]">
              {songs[0]?.artworkUrl&&<img src={songs[0].artworkUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45 transition duration-700 group-hover:scale-105"/>}
              <div className="absolute inset-0 bg-gradient-to-br from-[#10080d]/25 via-[#170d18]/55 to-[#090609]/95"/>
              <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full bg-[#d48a3d]/20 blur-[70px]"/>{songs[0]?.artworkUrl&&<div className="absolute left-1/2 top-[48%] h-[42%] max-h-40 w-[42%] max-w-40 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-white/25 shadow-[0_18px_45px_rgba(0,0,0,.55)] sm:left-[58%] sm:top-1/2 sm:h-[52%] sm:w-[34%]"><img src={songs[0].artworkUrl} alt="Featured album artwork" className="h-full w-full object-cover"/><button onClick={()=>void play(songs[0])} aria-label="Play featured album" className="absolute inset-0 m-auto grid h-12 w-12 place-items-center rounded-full border border-white/70 bg-black/35 text-white backdrop-blur-md"><Play size={20} weight="fill"/></button></div>}
              <div className="relative flex h-full min-h-[270px] flex-col justify-between p-5 sm:min-h-[310px] sm:p-8">
                <div className="flex items-start justify-between"><div><div className="text-[9px] font-bold uppercase tracking-[.28em] text-[#e8b875]/80">Featured collection · {songs.length} tracks</div><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Album of the day</h2><p className="mt-1 text-xs text-white/60">Your sound, your own little universe.</p></div><span className="rounded-full border border-white/15 bg-black/20 px-3 py-1.5 text-[9px] tracking-widest text-white/65">SULLY MUSIC</span></div>
                <div className="flex items-end justify-between gap-4"><div className="min-w-0"><div className="truncate text-xl font-semibold">{songs[0]?.album||songs[0]?.title||'Your next favorite song'}</div><div className="mt-1 truncate text-xs text-white/55">{songs[0]?.artist||'Add music to begin your collection'}</div></div><button onClick={()=>songs[0]&&void play(songs[0])} disabled={!songs.length} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ffd38d] to-[#d78332] text-[#21111b] shadow-[0_0_28px_rgba(230,155,75,.35)] transition hover:scale-105 disabled:opacity-40"><Play size={19} weight="fill"/></button></div>
              </div>
            </section>
            <section className="min-w-0"><div className="mb-3 flex items-end justify-between"><div><div className="text-[9px] font-bold uppercase tracking-[.24em] text-[#e8b875]/60">Your collection</div><h2 className="mt-1 text-lg font-semibold">Albums of the week</h2></div><button onClick={()=>setSection('albums')} className="text-[10px] text-[#e8b875] hover:text-white">See all ↗</button></div>
              <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] sm:grid sm:grid-cols-2">{albums.slice(0,4).map((a,i)=><button key={a.id} onClick={()=>{setQuery(a.album);setSection('songs');}} className="group relative aspect-[1.05] w-[72%] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#24172f] text-left shadow-lg sm:aspect-[1.42] sm:w-auto"><div className="absolute inset-0">{a.artworkUrl?<img src={a.artworkUrl} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-110"/>:<div className={'h-full w-full bg-gradient-to-br '+(['from-amber-500/50 to-indigo-950','from-orange-500/40 to-orange-950','from-cyan-500/30 to-amber-950','from-amber-500/30 to-rose-950'][i])}/>}</div><div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"/><div className="absolute bottom-3 left-3 right-3"><div className="truncate text-xs font-semibold">{a.album}</div><div className="truncate text-[9px] text-white/55">{a.artist||'Unknown artist'}</div></div></button>)}{!albums.length&&<div className="col-span-2 grid min-h-28 place-items-center rounded-2xl border border-dashed border-white/10 bg-white/[.025] text-xs text-white/35">Your album artwork will appear here.</div>}</div>
            </section>
          </div>
          <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-4">
            {[['Tracks',songs.length,MusicNote],['Favorites',songs.filter(s=>s.favorite).length,Heart],['Albums',albums.length,Disc],['Artists',artists.length,Users]].map(([label,value,Icon]:any)=><div key={label} className={panel+' p-3 sm:p-4'}><div className="flex items-center justify-between gap-1 text-white/50"><span className="text-[10px] sm:text-xs">{label}</span><Icon size={15}/></div><div className="mt-2 text-xl font-semibold tabular-nums text-[#f2c17e] sm:mt-3 sm:text-2xl">{value}</div></div>)}
          </div>
          <div className={panel+' p-4'}>
            <div className="flex items-center justify-between"><div><div className="text-sm font-semibold">Cloud storage</div><div className="mt-1 text-xs text-white/45">{formatBytes(storage.usedBytes+storage.reservedBytes)} of 10 GB used</div></div><div className="text-lg font-semibold tabular-nums">{pct}%</div></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#e7a34f] to-[#f3c27c]" style={{width:pct+'%'}}/></div>
            <div className="mt-2 flex justify-between text-[10px] text-white/35"><span>{formatBytes(storage.usedBytes)} used</span><span>{formatBytes(storage.availableBytes)} available</span></div>
            {pct>=95&&<p className="mt-2 flex items-center gap-2 text-xs text-rose-200"><WarningCircle size={15}/> Storage almost full.</p>}
            {pct>=80&&pct<95&&<p className="mt-2 flex items-center gap-2 text-xs text-amber-200"><WarningCircle size={15}/> Storage has reached 80%.</p>}
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.35fr_.65fr]">
            <section className={panel+' p-3 sm:p-4'}><div className="mb-3 flex items-center justify-between"><div><div className="text-[9px] uppercase tracking-[.2em] text-[#e8b875]/55">Made for your library</div><h2 className="mt-1 text-base font-semibold">Daily Mix</h2></div><button onClick={()=>setSection('songs')} className="text-[10px] text-[#e8b875]">Explore all ↗</button></div><div className="mb-2 hidden grid-cols-[minmax(0,1fr)_auto_auto] gap-3 px-3 text-[9px] uppercase tracking-wider text-white/30 sm:grid"><span>Title</span><span>Time</span><span>Like</span></div>{songs.slice(0,5).map((s,i)=><TrackRow key={s.id} track={s} index={i}/>)}{!songs.length&&<p className="py-8 text-center text-xs text-white/35">Your cloud library is waiting for its first song.</p>}</section>
            <section className={panel+' p-3 sm:p-4'}><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Your playlists</h2><button onClick={()=>setSection('playlists')} className="text-[10px] text-[#e8b875]">See all</button></div>{playlists.slice(0,5).map(p=><button key={p.id} onClick={()=>{setActivePlaylist(p.id);setSection('songs');}} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-400/15"><MusicNote size={19}/></div><div className="min-w-0 flex-1"><div className="truncate text-xs">{p.name}</div><div className="text-[10px] text-white/40">{p.trackIds?.length||0} songs</div></div></button>)}{!playlists.length&&<p className="py-8 text-center text-xs text-white/35">Create your first playlist.</p>}</section>
          </div>
        </div>}
        {(section==='songs'||section==='favorites'||section==='recent')&&<div className="mx-auto max-w-6xl space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-xl font-semibold">{activePlaylist!==null?playlists.find(p=>p.id===activePlaylist)?.name||'Playlist':NAV.find(n=>n.id===section)?.label}</h1><p className="mt-1 text-[11px] text-white/40">{visibleSongs.length} tracks</p></div><button onClick={()=>setSection('upload')} className={action+' bg-amber-500/20 text-[#e6d5c1]'}><Plus size={14}/> Add music</button></div>
          <div className="flex flex-wrap gap-2"><div className="flex min-w-48 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/15 px-3"><MagnifyingGlass size={15} className="text-white/35"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, artist, album…" className="w-full bg-transparent py-2.5 text-xs outline-none placeholder:text-white/30"/></div><select value={sort} onChange={e=>setSort(e.target.value)} className="rounded-xl border border-white/10 bg-[#201832] px-3 text-xs"><option value="uploadedAt">Recently added</option><option value="title">Title</option><option value="artist">Artist</option><option value="album">Album</option><option value="duration">Duration</option><option value="size">File size</option></select><select value={formatFilter} onChange={e=>setFormatFilter(e.target.value)} className="rounded-xl border border-white/10 bg-[#201832] px-3 text-xs"><option value="all">All formats</option>{['mpeg','flac','wav','mp4','aac','ogg','opus'].map(x=><option key={x} value={x}>{x.toUpperCase()}</option>)}</select><select value={artistFilter} onChange={e=>setArtistFilter(e.target.value)} className="rounded-xl border border-white/10 bg-[#201832] px-3 text-xs"><option value="all">All artists</option>{artists.map(a=><option key={a} value={a}>{a}</option>)}</select><select value={albumFilter} onChange={e=>setAlbumFilter(e.target.value)} className="rounded-xl border border-white/10 bg-[#201832] px-3 text-xs"><option value="all">All albums</option>{albums.map(a=><option key={a.id} value={a.album}>{a.album}</option>)}</select></div>
          {selected.length>0&&<div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#c49a68]/20 bg-[#c49a68]/10 p-2"><span className="mr-auto text-xs">{selected.length} selected</span><select defaultValue="" onChange={e=>{if(e.target.value)void addSelectedToPlaylist(Number(e.target.value));e.target.value='';}} className="rounded-lg bg-[#201832] px-2 py-2 text-xs"><option value="" disabled>Add to playlist…</option>{playlists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><button onClick={()=>void removeTracks(selected)} disabled={busy} className={action+' bg-rose-500/15 text-rose-200'}><Trash size={14}/> Delete</button><button onClick={()=>setSelected([])} className={action+' text-white/50'}>Clear</button></div>}
          <div className={panel+' divide-y divide-white/[.06] p-2'}>{visibleSongs.map((s,i)=><TrackRow key={s.id} track={s} index={i}/>)}{!visibleSongs.length&&<div className="py-14 text-center text-xs text-white/35">No songs found in this view.</div>}</div>
        </div>}
        {section==='albums'&&<div className="mx-auto max-w-6xl"><h1 className="mb-4 text-xl font-semibold">Albums</h1><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{albums.map(a=><button key={a.id} onClick={()=>{setQuery(a.album);setSection('songs');}} className={panel+' p-3 text-left'}><div className="mb-3 grid aspect-square place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-400/15">{a.artworkUrl?<img src={a.artworkUrl} alt="" className="h-full w-full object-cover"/>:<Disc size={36} className="text-[#e6d5c1]/70"/>}</div><div className="truncate text-xs font-medium">{a.album}</div><div className="truncate text-[10px] text-white/40">{a.artist||'Unknown artist'}</div></button>)}</div>{!albums.length&&<p className="text-xs text-white/40">Album grouping appears when album metadata is available.</p>}</div>}
        {section==='artists'&&<div className="mx-auto max-w-6xl"><h1 className="mb-4 text-xl font-semibold">Artists</h1><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{artists.map(a=><button key={a} onClick={()=>{setQuery(a);setSection('songs');}} className={panel+' p-4 text-left'}><div className="mb-3 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-amber-500/30 to-orange-400/15"><Users size={25}/></div><div className="truncate text-xs font-medium">{a}</div><div className="text-[10px] text-white/40">{songs.filter(s=>s.artist===a).length} tracks</div></button>)}</div>{!artists.length&&<p className="text-xs text-white/40">Artists will be grouped from song metadata.</p>}</div>}
        {section==='playlists'&&<div className="mx-auto max-w-6xl space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold">Playlists</h1><p className="text-xs text-white/40">Curate your own listening sessions.</p></div><div className="flex gap-2"><input value={playlistName} onChange={e=>setPlaylistName(e.target.value)} placeholder="New playlist name" className="w-40 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs outline-none"/><button onClick={()=>void createPlaylist()} className={action+' bg-amber-500 text-white'}><Plus size={14}/> Create</button></div></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{playlists.map(p=><div key={p.id} className={panel+' p-3'}><button onClick={()=>{setActivePlaylist(p.id);setSection('songs');}} className="w-full text-left"><div className="mb-3 grid aspect-square place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-400/15">{p.coverUrl?<img src={p.coverUrl} alt="" className="h-full w-full object-cover"/>:<MusicNote size={34}/>}</div><div className="truncate text-sm font-medium">{p.name}</div><div className="text-[10px] text-white/40">{p.trackIds?.length||0} songs</div></button><div className="mt-3 grid grid-cols-3 gap-1"><button onClick={()=>void playPlaylist(p,false)} className={action+' bg-amber-500/15 text-[#e6d5c1]'}><Play size={13}/></button><button onClick={()=>void playPlaylist(p,true)} className={action+' bg-white/5'}><Shuffle size={13}/></button><button onClick={()=>setPlayMode(playMode==='single'?'loop':'single')} title="Repeat one" className={action+' bg-white/5'}><Repeat size={13}/></button></div><div className="mt-2 flex flex-wrap gap-1"><button onClick={()=>void share('playlist',p.id)} className={action+' flex-1 bg-white/5'}><ShareNetwork size={13}/> Share</button><button onClick={()=>{const name=window.prompt('Rename playlist',p.name);if(name?.trim())void savedMusicApi.updatePlaylist(p.id,{name:name.trim()}).then(refresh).catch(e=>toast(e.message,'error'));}} className={action+' text-white/55'}><PencilSimple size={13}/></button><label className={action+' cursor-pointer text-white/55'} title="Change cover">Cover<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void updatePlaylistCover(p.id,file);e.target.value='';}}/></label><button onClick={async()=>{if(window.confirm('Delete playlist?')){try{await savedMusicApi.deletePlaylist(p.id);await refresh();}catch(e:any){toast(e.message,'error');}}}} className={action+' text-rose-200'}><Trash size={13}/></button></div></div>)}</div>{!playlists.length&&<p className="text-xs text-white/40">No playlists yet.</p>}</div>}
        {section==='upload'&&<div className="mx-auto max-w-3xl space-y-4"><div><h1 className="text-xl font-semibold">Upload Music</h1><p className="mt-1 text-xs text-white/40">Upload single or multiple audio files to your private Google Drive music folder.</p></div><button onClick={()=>fileInput.current?.click()} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void addFiles(e.dataTransfer.files);}} className={'flex w-full flex-col items-center justify-center rounded-3xl border border-dashed p-9 text-center transition '+(dragging?'border-amber-300 bg-[#c49a68]/10':'border-white/20 bg-white/[.035] hover:bg-white/[.06]')}><CloudArrowUp size={42} className="text-[#d8b98d]"/><span className="mt-3 text-sm font-semibold">Drop your music here</span><span className="mt-1 text-xs text-white/40">or browse files · MP3, FLAC, WAV, M4A, AAC, OGG, Opus</span><span className="mt-4 rounded-xl bg-amber-500/20 px-4 py-2 text-xs text-[#e6d5c1]">Choose files</span></button><input ref={fileInput} type="file" accept={SAVED_MUSIC_ACCEPT} multiple hidden onChange={e=>{if(e.target.files)void addFiles(e.target.files);e.target.value='';}}/><div className={panel+' p-4'}><h2 className="mb-3 text-sm font-semibold">Import from URL</h2><div className="flex gap-2"><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://example.com/audio.mp3" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-xs outline-none"/><button disabled={busy||!url.trim()} onClick={()=>void importUrl()} className={action+' bg-amber-500 text-white'}><LinkSimple size={14}/> Import</button></div><p className="mt-2 text-[10px] text-white/35">Direct HTTPS audio URLs only. DRM, paywall and protected streaming links are not supported.</p></div>{jobs.length>0&&<div className={panel+' p-4'}><h2 className="mb-3 text-sm font-semibold">Upload queue</h2>{jobs.map(j=><div key={j.id} className="mb-3 last:mb-0"><div className="flex items-center gap-2"><MusicNote size={16} className="text-[#d8b98d]"/><div className="min-w-0 flex-1"><div className="truncate text-xs">{j.file.name}</div><div className="text-[10px] text-white/40">{formatBytes(j.file.size)} · {j.status==='uploading'?j.progress+'%':j.status}</div></div>{j.status==='uploading'&&<button onClick={()=>j.controller.abort()} className="p-2 text-white/50"><X size={15}/></button>}{j.status==='error'&&<button onClick={()=>void addFiles([j.file])} className="text-[10px] text-[#d8b98d]">Retry</button>}{j.status==='cancelled'&&<button onClick={()=>void addFiles([j.file])} className="text-[10px] text-[#d8b98d]">Retry</button>}{j.status==='done'&&<CheckCircle size={16} className="text-emerald-300"/>}</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400" style={{width:j.progress+'%'}}/></div>{j.error&&<p className="mt-1 text-[10px] text-rose-200">{j.error}</p>}</div>)}</div>}</div>}
        {section==='trash'&&<div className="mx-auto max-w-6xl space-y-4">
          <div><div className="text-[10px] uppercase tracking-[.24em] text-[#d2b99c]/55">A second chance</div><h1 className="mt-1 text-2xl font-semibold">Recently Deleted</h1><p className="mt-1 text-xs text-white/40">Restore a track to your library or permanently remove it from Google Drive.</p></div>
          <div className={panel+' divide-y divide-white/[.06] p-2'}>
            {trashedSongs.map(track=><div key={track.id} className="flex items-center gap-3 rounded-xl px-3 py-3">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#c49a68]/10">{track.artworkUrl?<img src={track.artworkUrl} alt="" className="h-full w-full object-cover"/>:<MusicNote className="m-3 text-[#d8b98d]"/>}</div>
              <div className="min-w-0 flex-1"><div className="truncate text-xs font-medium">{track.title}</div><div className="truncate text-[10px] text-white/40">{track.artist||'Unknown artist'} · {formatBytes(track.sizeBytes)}</div></div>
              <button onClick={async()=>{try{await savedMusicApi.restoreTrack(track.id);await refresh();toast('Lagu berhasil dipulihkan.','success');}catch(e:any){toast(e.message,'error');}}} className={action+' bg-amber-500/15 text-[#e6d5c1]'}>Restore</button>
              <button onClick={async()=>{if(!window.confirm('Hapus permanen lagu ini dari Google Drive? Tindakan ini tidak bisa dibatalkan.'))return;try{await savedMusicApi.permanentlyDeleteTrack(track.id);await refresh();toast('Lagu dihapus permanen.','success');}catch(e:any){toast(e.message,'error');}}} className={action+' text-rose-200'}><Trash size={14}/> Delete</button>
            </div>)}
            {!trashedSongs.length&&<div className="py-14 text-center text-xs text-white/35">Recently Deleted is empty.</div>}
          </div>
        </div>}
        {section==='storage'&&<div className="mx-auto max-w-3xl space-y-4"><h1 className="text-xl font-semibold">Storage Manager</h1><div className={panel+' p-5'}><div className="flex items-end justify-between"><div><div className="text-xs text-white/45">Used storage</div><div className="mt-1 text-3xl font-semibold">{formatBytes(storage.usedBytes+storage.reservedBytes)}</div></div><div className="text-right"><div className="text-xs text-white/45">Available</div><div className="mt-1 text-xl font-semibold text-[#d8b98d]">{formatBytes(storage.availableBytes)}</div></div></div><div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400" style={{width:pct+'%'}}/></div><div className="mt-2 flex justify-between text-xs text-white/40"><span>{pct}%</span><span>10 GB limit</span></div></div><div className={panel+' divide-y divide-white/10'}>{[['Audio files',storage.audioBytes],['Artwork',storage.artworkBytes],['Pending uploads',storage.reservedBytes]].map(([name,value]:any)=><div key={name} className="flex justify-between p-4 text-xs"><span className="text-white/55">{name}</span><span>{formatBytes(value)}</span></div>)}</div></div>}
        {section==='settings'&&<div className="mx-auto max-w-3xl space-y-4"><h1 className="text-xl font-semibold">Settings</h1><div className={panel+' p-5'}><div className="flex items-center gap-3"><GoogleLogo size={28} className="text-[#d8b98d]"/><div className="min-w-0 flex-1"><div className="text-sm font-semibold">Google Drive connection</div><div className="truncate text-xs text-white/45">{email||'Connected'}</div></div><span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] text-emerald-200">Connected</span></div><button onClick={()=>void disconnect()} className={action+' mt-4 border border-rose-300/20 text-rose-200'}><SignOut size={14}/> Disconnect</button></div><div className={panel+' p-5'}><div className="text-sm font-semibold">Playback experience</div><p className="mt-1 text-xs text-white/40">Playback speed is applied to the existing SullyOS player.</p><div className="mt-4 flex flex-wrap items-center gap-2"><span className="mr-auto text-xs text-white/60">Playback speed</span>{[0.5,0.75,1,1.25,1.5,1.75,2].map(rate=><button key={rate} onClick={()=>setPlaybackRate(rate)} className={'rounded-xl border px-3 py-2 text-[11px] transition '+(playbackRate===rate?'border-amber-300/40 bg-amber-400/20 text-[#e6d5c1]':'border-white/10 bg-white/[.03] text-white/55 hover:bg-white/10')}>{rate}×</button>)}</div></div><div className={panel+' p-5'}><div className="text-sm font-semibold">Library preferences</div><p className="mt-2 text-xs leading-5 text-white/45">Saved Music uses the existing SullyOS music player. Your private Drive folder is not made public; sharing links grant access only to the selected song or playlist.</p><div className="mt-3 flex items-center justify-between text-xs"><span className="text-white/50">Application storage limit</span><span>10 GB</span></div></div></div>}
      </main>
      </div></div>
    </>}
    {connected&&current&&<div className="absolute bottom-0 left-0 right-0 z-20 border-t border-[#d4a06a]/20 bg-[#21151f]/[.98] px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-12px_40px_rgba(0,0,0,.45)] backdrop-blur-2xl sm:px-3 sm:py-2"><div className="absolute left-0 right-0 top-0 h-[2px] bg-white/10 sm:hidden"><div className="h-full bg-gradient-to-r from-[#e99c42] to-[#ffd18a]" style={{width:Math.min(100,duration?progress/duration*100:0)+'%'}}/></div>
      <div className="mx-auto flex max-w-6xl items-center gap-2 sm:gap-3">
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#d4a06a]/15 sm:h-10 sm:w-10">{current.albumPic?<img src={current.albumPic} alt="" className="h-full w-full object-cover"/>:<MusicNote className="m-3 text-[#d8b98d]"/>}</div>
        <button onClick={onOpenPlayer} className="min-w-0 flex-1 text-left"><div className="truncate text-xs font-semibold">{current.name}</div><div className="truncate text-[10px] text-white/45">{current.artists}</div></button>
        <div className="hidden min-w-[130px] flex-1 items-center gap-2 sm:flex"><span className="text-[9px] tabular-nums text-white/35">{formatAudioTime(progress)}</span><div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#e99c42] to-[#ffd18a]" style={{width:Math.min(100,duration?progress/duration*100:0)+'%'}}/></div><span className="text-[9px] tabular-nums text-white/35">{formatAudioTime(duration)}</span></div>
        <button onClick={prevSong} className="rounded-full p-2 text-white/65 hover:bg-white/10" aria-label="Previous track"><SkipBack size={16}/></button>
        <button onClick={togglePlay} className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#ffd38d] to-[#d78332] text-[#21111b] shadow-[0_0_24px_rgba(230,155,75,.25)] sm:h-9 sm:w-9" aria-label={playing?'Pause':'Play'}>{playing?<Pause size={16} weight="fill"/>:<Play size={16} weight="fill"/>}</button>
        <button onClick={nextSong} className="rounded-full p-2 text-white/65 hover:bg-white/10" aria-label="Next track"><SkipForward size={16}/></button>
        <button onClick={()=>setSection('queue')} className="rounded-xl p-2 text-[#d8b98d] hover:bg-white/10" aria-label="Open queue"><Queue size={17}/></button>
      </div>
    </div>}
    {editing&&<div className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-4"><div className={panel+' w-full max-w-md p-5'}><div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold">Edit metadata</h2><button onClick={()=>setEditing(null)}><X size={18}/></button></div><label className="mb-3 flex items-center gap-3 text-xs text-white/60">{editing.artworkUrl?<img src={editing.artworkUrl} alt="" className="h-12 w-12 rounded-xl object-cover"/>:<div className="grid h-12 w-12 place-items-center rounded-xl bg-white/10"><MusicNote size={20}/></div>}<span>Change cover artwork<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block text-[10px]" onChange={e=>{const file=e.target.files?.[0];if(file)void updateSongArtwork(file);}}/></span></label>{(['title','artist','album','genre','year'] as const).map(field=><label key={field} className="mb-3 block text-[11px] capitalize text-white/50">{field}<input value={String(editing[field]??'')} onChange={e=>setEditing({...editing,[field]:field==='year'?(e.target.value?Number(e.target.value):null):e.target.value})} className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"/></label>)}<div className="flex justify-end gap-2"><button onClick={()=>setEditing(null)} className={action+' text-white/55'}>Cancel</button><button onClick={()=>void saveEdit()} className={action+' bg-amber-500 text-white'}><Check size={14}/> Save changes</button></div></div></div>}
    {lyricEditing&&<div className="absolute inset-0 z-40 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"><div className={panel+' w-full max-w-xl p-5 sm:p-6'}><div className="mb-1 flex items-center justify-between"><div><div className="text-[9px] font-bold uppercase tracking-[.22em] text-[#d2b99c]/55">Track editor</div><h2 className="mt-1 text-lg font-semibold">Lyrics Studio</h2><p className="mt-1 text-xs text-white/45">{lyricEditing.title} · {lyricEditing.artist||'Unknown artist'}</p></div><button onClick={()=>setLyricEditing(null)} className="rounded-xl p-2 text-white/50 hover:bg-white/10"><X size={18}/></button></div><div className="my-4 rounded-2xl border border-amber-200/10 bg-black/20 p-3"><div className="mb-2 text-[10px] font-semibold text-[#e6d5c1]/75">Synced LRC or plain lyrics</div><textarea value={lyricDraft} onChange={e=>setLyricDraft(e.target.value)} placeholder={'[00:12.00] First line of the song\\n[00:17.50] Second line\\n\\nOr paste plain lyrics without timestamps.'} rows={12} className="w-full resize-y rounded-xl border border-white/10 bg-[#100b19]/80 p-3 font-mono text-xs leading-6 text-white outline-none placeholder:text-white/25 focus:border-amber-300/35"/><p className="mt-2 text-[10px] leading-4 text-white/35">LRC timestamps are synchronized with playback. Plain text lyrics will be distributed evenly across the track.</p></div><div className="flex justify-end gap-2"><button onClick={()=>setLyricEditing(null)} className={action+' text-white/55'}>Cancel</button><button onClick={()=>void saveLyrics()} className={action+' bg-gradient-to-r from-[#d7a45f] to-[#b97845] text-white'}><Check size={14}/> Save lyrics</button></div></div></div>}
    {shareLink&&<div className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-4"><div className={panel+' w-full max-w-md p-5'}><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Share link</h2><button onClick={()=>{setShareLink('');setShareTarget(null);setShareId(null);}}><X size={18}/></button></div><p className="mb-2 text-xs text-white/45">Anyone with this link can play the selected content. {activeShareDays===0?'This link does not expire.':'This link expires in '+activeShareDays+' days.'}</p><input readOnly value={shareLink} className="w-full rounded-xl border border-white/10 bg-black/20 p-3 text-xs text-[#e6d5c1]"/><div className="mt-3 flex flex-wrap justify-between gap-2"><button onClick={()=>void navigator.clipboard.writeText(shareLink).then(()=>toast('Link copied.','success'))} className={action+' bg-amber-500 text-white'}>Copy link</button><button onClick={()=>void revokeShare()} className={action+' border border-rose-300/20 text-rose-200'}>Revoke link</button><button onClick={()=>{setShareLink('');setShareTarget(null);setShareId(null);}} className={action+' text-white/55'}>Close</button></div></div></div>}
  </div>;
};
export default SavedMusicPage;
