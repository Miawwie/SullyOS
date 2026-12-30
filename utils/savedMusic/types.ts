export type SavedMusicSection = 'overview'|'songs'|'favorites'|'recent'|'albums'|'artists'|'playlists'|'upload'|'storage'|'trash'|'statistics'|'queue'|'settings';
export interface SavedMusicTrack {
  id:number; title:string; artist:string; album:string; genre:string; year:number|null;
  duration:number; mimeType:string; sizeBytes:number; uploadedAt:string; favorite:boolean;
  lyricsText?:string; lyricTimings?:number[];
  playCount:number; lastPlayedAt:string|null; artworkUrl?:string|null; streamUrl?:string; deletedAt?:string|null;
}
export interface SavedMusicPlaylist {
  id:number; name:string; description:string; coverUrl:string|null; createdAt:string; trackIds:number[];
}
export interface SavedMusicStorage {
  usedBytes:number; reservedBytes:number; limitBytes:number; audioBytes:number; artworkBytes:number; availableBytes:number;
}
export const SAVED_MUSIC_LIMIT_BYTES=10*1024*1024*1024;
export const SAVED_MUSIC_ACCEPT='.mp3,.flac,.wav,.m4a,.aac,.ogg,.opus,audio/mpeg,audio/flac,audio/wav,audio/mp4,audio/aac,audio/ogg,audio/opus';
