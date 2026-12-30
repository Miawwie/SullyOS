const MAX_QUOTA = 10 * 1024 * 1024 * 1024;
const MAX_IMPORT_BYTES = 100 * 1024 * 1024;
const AUDIO_TYPES = new Set(['audio/mpeg','audio/flac','audio/wav','audio/x-wav','audio/mp4','audio/aac','audio/ogg','audio/opus','application/ogg','audio/x-m4a']);
const enc = new TextEncoder();
const dec = new TextDecoder();
const now = () => Math.floor(Date.now() / 1000);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', ...headers } });
const error = (message, status = 400) => json({ error: message }, status);
const random = (n = 32) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2,'0')).join(''); };
const sha = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value)))].map(x => x.toString(16).padStart(2,'0')).join('');
const bytesFromHex = value => new Uint8Array((String(value || '').match(/.{2}/g) || []).map(x => parseInt(x,16)));
const safeName = value => String(value || 'Untitled').replaceAll('\\','_').replaceAll('/','_').replaceAll(':','_').replaceAll('*','_').replaceAll('?','_').replaceAll('"','_').replaceAll('<','_').replaceAll('>','_').replaceAll('|','_').trim().slice(0,180) || 'Untitled';
const safeMime = value => String(value || '').toLowerCase().split(';')[0].trim();
const escapeHtml = value => String(value || '').replace(/[&<>"']/g, c => c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;');
const trackFromRow = row => ({
  id:Number(row.id), title:row.title, artist:row.artist || '', album:row.album || '', genre:row.genre || '',
  year:row.year == null ? null : Number(row.year), duration:Number(row.duration || 0), mimeType:row.mime_type,
  sizeBytes:Number(row.size_bytes || 0), uploadedAt:row.uploaded_at, favorite:!!row.favorite,
  playCount:Number(row.play_count || 0), lastPlayedAt:row.last_played_at || null,
  artworkUrl:row.artwork_url || null, lyricsText:row.lyrics_text || '', lyricTimings:(()=>{try{return JSON.parse(row.lyric_timings||'[]')}catch{return []}})(), driveFileId:row.drive_file_id
});
function requireDb(env) { if (!env.SAVED_MUSIC_DB) throw Object.assign(new Error('Saved Music database belum dikonfigurasi.'),{status:503}); return env.SAVED_MUSIC_DB; }
async function encrypt(value, env) {
  const keyBytes = bytesFromHex(env.SAVED_MUSIC_ENCRYPTION_KEY);
  if (keyBytes.length !== 32) throw new Error('SAVED_MUSIC_ENCRYPTION_KEY harus 64 karakter hex.');
  const key = await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(value));
  return [...iv].map(x=>x.toString(16).padStart(2,'0')).join('')+':'+[...new Uint8Array(cipher)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function decrypt(value, env) {
  const [iv,data] = String(value || '').split(':');
  const key = await crypto.subtle.importKey('raw',bytesFromHex(env.SAVED_MUSIC_ENCRYPTION_KEY),'AES-GCM',false,['decrypt']);
  return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytesFromHex(iv)},key,bytesFromHex(data)));
}
async function setting(env,key) {
  const row = await requireDb(env).prepare('SELECT value FROM sm_settings WHERE key=?').bind(key).first();
  return row?.value || '';
}
async function putSetting(env,key,value) {
  await requireDb(env).prepare('INSERT INTO sm_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,value).run();
}
function cookies(request) {
  return Object.fromEntries((request.headers.get('Cookie') || '').split(';').map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf('=');return [x.slice(0,i),x.slice(i+1)];}));
}
async function signStreamTicket(payload,env) {
  const secret=String(env.SAVED_MUSIC_STREAM_SECRET||'');
  if(secret.length<32) throw new Error('SAVED_MUSIC_STREAM_SECRET belum dikonfigurasi.');
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const data=btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
  const sig=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(data)));
  return data+'.'+btoa(String.fromCharCode(...sig)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}
async function verifyStreamTicket(ticket,env) {
  const [data,sig]=String(ticket||'').split('.');
  if(!data||!sig)return null;
  try {
    const key=await crypto.subtle.importKey('raw',enc.encode(String(env.SAVED_MUSIC_STREAM_SECRET||'')),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const bytes=Uint8Array.from(atob(sig.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
    if(!await crypto.subtle.verify('HMAC',key,bytes,enc.encode(data)))return null;
    const payload=JSON.parse(decodeURIComponent(escape(atob(data.replace(/-/g,'+').replace(/_/g,'/')))));
    return payload.exp>now()?payload:null;
  } catch { return null; }
}
async function accessToken(env) {
  const refresh = await setting(env,'google_refresh_token');
  if (!refresh) throw Object.assign(new Error('Hubungkan akun Google Drive khusus musik terlebih dahulu.'),{status:401});
  const refreshToken = await decrypt(refresh,env);
  const response = await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:refreshToken,grant_type:'refresh_token'})});
  const data = await response.json().catch(()=>({}));
  if (!response.ok || !data.access_token) throw Object.assign(new Error('Akses Google Drive kedaluwarsa. Hubungkan ulang akun Google.'),{status:401});
  return data.access_token;
}
async function drive(env,path,options={}) {
  const token = await accessToken(env);
  const headers = new Headers(options.headers || {});
  headers.set('Authorization','Bearer '+token);
  const response = await fetch('https://www.googleapis.com/drive/v3'+path,{...options,headers});
  if (!response.ok) throw new Error('Google Drive API HTTP '+response.status+': '+(await response.text().catch(()=>'' )).slice(0,250));
  return response;
}
async function driveFolder(env) {
  let id = await setting(env,'drive_folder_id');
  if (id) return id;
  const response = await drive(env,'/files?fields=id,name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'SullyOS Saved Music',mimeType:'application/vnd.google-apps.folder'})});
  id = (await response.json()).id;
  await putSetting(env,'drive_folder_id',id);
  return id;
}
async function ownerSession(request,env) {
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const row=await requireDb(env).prepare('SELECT owner_email,expires_at FROM sm_sessions WHERE token_hash=?').bind(await sha(token)).first();
  if (!row || Number(row.expires_at)<=now()) return null;
  return row.owner_email;
}
async function requireOwner(request,env) {
  const owner=await ownerSession(request,env);
  if (!owner) throw Object.assign(new Error('Sesi Saved Music berakhir. Hubungkan ulang Google Drive.'),{status:401});
  return owner;
}
async function storage(env,owner) {
  const db=requireDb(env);
  await db.prepare('DELETE FROM sm_uploads WHERE created_at<?').bind(now()-86400).run();
  const used=await db.prepare('SELECT COALESCE(SUM(size_bytes),0) AS audio,COALESCE(SUM(artwork_bytes),0)+(SELECT COALESCE(SUM(CAST(length(cover_url)*0.75 AS INTEGER)),0) FROM sm_playlists WHERE owner_email=?) AS artwork FROM sm_songs WHERE owner_email=?').bind(owner,owner).first();
  const pending=await db.prepare('SELECT COALESCE(SUM(size_bytes),0) AS n FROM sm_uploads WHERE owner_email=?').bind(owner).first();
  const audioBytes=Number(used?.audio||0),artworkBytes=Number(used?.artwork||0),usedBytes=audioBytes+artworkBytes,reservedBytes=Number(pending?.n||0);
  return {usedBytes,reservedBytes,limitBytes:MAX_QUOTA,audioBytes,artworkBytes,availableBytes:Math.max(0,MAX_QUOTA-usedBytes-reservedBytes)};
}
function validAudioSignature(bytes,mime) {
  const b=new Uint8Array(bytes), s=(a,z)=>String.fromCharCode(...b.slice(a,z));
  if (s(0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224)) return mime==='audio/mpeg';
  if (s(0,4)==='fLaC') return mime==='audio/flac';
  if (s(0,4)==='RIFF'&&s(8,12)==='WAVE') return mime==='audio/wav'||mime==='audio/x-wav';
  if (s(4,8)==='ftyp') return mime==='audio/mp4'||mime==='audio/x-m4a';
  if (s(0,4)==='OggS') return mime==='audio/ogg'||mime==='audio/opus'||mime==='application/ogg';
  if (b[0]===255&&(b[1]&246)===240) return mime==='audio/aac';
  return false;
}
async function verifyDriveFile(env,fileId,mime) {
  const response=await drive(env,'/files/'+encodeURIComponent(fileId)+'?alt=media');
  const reader=response.body.getReader();
  const chunks=[];let size=0;
  while(size<64){const {value,done}=await reader.read();if(done)break;chunks.push(value);size+=value.length;}
  await reader.cancel().catch(()=>{});
  const head=new Uint8Array(size);let at=0;for(const chunk of chunks){head.set(chunk,at);at+=chunk.length;}
  if(!validAudioSignature(head,mime)) throw new Error('Isi file tidak cocok dengan format audio yang diizinkan.');
}
async function getSong(env,owner,id) {
  return requireDb(env).prepare('SELECT * FROM sm_songs WHERE id=? AND owner_email=? AND deleted_at IS NULL').bind(id,owner).first();
}
async function createUploadSession(env,owner,body) {
  const name=safeName(body.name), mime=safeMime(body.mimeType), size=Number(body.size);
  if(!AUDIO_TYPES.has(mime)) throw new Error('Format audio tidak didukung.');
  if(!Number.isSafeInteger(size)||size<=0||size>MAX_QUOTA) throw new Error('Ukuran file tidak valid.');
  await requireDb(env).prepare('DELETE FROM sm_uploads WHERE created_at<?').bind(now()-86400).run();
  const current=await storage(env,owner);
  if(size>current.availableBytes) throw new Error('Kuota Saved Music 10 GB tidak mencukupi.');
  const uploadId=random(16),folder=await driveFolder(env),token=await accessToken(env);
  const response=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,md5Checksum',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(size)},
    body:JSON.stringify({name,mimeType:mime,parents:[folder]})
  });
  if(!response.ok) throw new Error('Gagal memulai upload Google Drive (HTTP '+response.status+').');
  const uploadUrl=response.headers.get('Location');
  if(!uploadUrl) throw new Error('Google Drive tidak mengembalikan upload session.');
  const reservation=await requireDb(env).prepare(`INSERT INTO sm_uploads(id,owner_email,file_name,mime_type,size_bytes,upload_url,created_at)
    SELECT ?,?,?,?,?,?,? WHERE
    (SELECT COALESCE(SUM(size_bytes),0) FROM sm_songs WHERE owner_email=?) +
    (SELECT COALESCE(SUM(size_bytes),0) FROM sm_uploads WHERE owner_email=?) + ? <= ?`)
    .bind(uploadId,owner,name,mime,size,uploadUrl,now(),owner,owner,size,MAX_QUOTA).run();
  if(!reservation.meta.changes) throw new Error('Kuota Saved Music 10 GB tidak mencukupi (upload lain sedang berjalan).');
  return {uploadId,uploadUrl};
}
function publicTrack(row) { const t=trackFromRow(row); delete t.driveFileId; return t; }
async function handle(request,env) {
  const url=new URL(request.url),path=url.pathname.replace(/^\/(?:api\/)?saved-music/,'').replace(/\/+$/,'')||'/';
  const db=requireDb(env);
  if(path==='/auth/google'&&request.method==='GET'){
    if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.GOOGLE_REDIRECT_URI||!env.OWNER_EMAIL) return error('Google OAuth Worker belum dikonfigurasi.',503);
    const state=random(24);
    const query=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.GOOGLE_REDIRECT_URI,response_type:'code',scope:'openid email https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent',state});
    return new Response(null,{status:302,headers:{Location:'https://accounts.google.com/o/oauth2/v2/auth?'+query.toString(),'Set-Cookie':'sm_oauth_state='+state+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600'}});
  }
  if(path==='/auth/callback'&&request.method==='GET'){
    const state=cookies(request).sm_oauth_state;
    if(!state||state!==url.searchParams.get('state')||!url.searchParams.get('code')) return error('OAuth state tidak valid.',400);
    const tokenRes=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:url.searchParams.get('code'),client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:env.GOOGLE_REDIRECT_URI,grant_type:'authorization_code'})});
    const tokens=await tokenRes.json().catch(()=>({}));
    if(!tokenRes.ok||!tokens.refresh_token||!tokens.access_token) return error('Google tidak memberikan refresh token. Cabut izin aplikasi lalu hubungkan ulang.',400);
    const infoRes=await fetch('https://www.googleapis.com/oauth2/v2/userinfo',{headers:{Authorization:'Bearer '+tokens.access_token}});
    const info=await infoRes.json().catch(()=>({}));
    const email=String(info.email||'').toLowerCase();
    if(!info.verified_email||email!==String(env.OWNER_EMAIL||'').toLowerCase()) return error('Pilih akun Google Drive khusus musik yang sudah ditentukan.',403);
    await putSetting(env,'google_refresh_token',await encrypt(tokens.refresh_token,env));
    await putSetting(env,'owner_email',email);
    await driveFolder(env);
    const session=random(32);
    await db.prepare('INSERT INTO sm_sessions(token_hash,owner_email,expires_at,created_at) VALUES(?,?,?,?)').bind(await sha(session),email,now()+60*60*24*30,now()).run();
    const appOrigin=String(env.APP_ORIGIN||'').replace(/\/+$/,'');
    if(!appOrigin) return error('APP_ORIGIN belum dikonfigurasi.',503);
    return new Response(null,{status:302,headers:{Location:appOrigin+'/#saved-music-session='+session,'Set-Cookie':'sm_oauth_state=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0','Cache-Control':'no-store'}});
  }
  if(path==='/session'&&request.method==='GET'){
    const owner=await ownerSession(request,env);
    if(!owner) return json({connected:false});
    return json({connected:true,email:owner});
  }
  if(path==='/session'&&request.method==='DELETE'){
    const owner=await requireOwner(request,env);
    const token=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
    await db.prepare('DELETE FROM sm_sessions WHERE token_hash=?').bind(await sha(token)).run();
    return json({ok:true});
  }
  const owner=await requireOwner(request,env);
  if(path==='/library'&&request.method==='GET'){
    const rows=await db.prepare('SELECT * FROM sm_songs WHERE owner_email=? AND deleted_at IS NULL ORDER BY uploaded_at DESC').bind(owner).all();
    return json({songs:(rows.results||[]).map(publicTrack)});
  }
  if(path==='/trash'&&request.method==='GET'){
    const rows=await db.prepare('SELECT * FROM sm_songs WHERE owner_email=? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC').bind(owner).all();
    return json({songs:(rows.results||[]).map(publicTrack)});
  }
  const trashAction=path.match(/^\/trash\/(\d+)$/);
  if(trashAction&&request.method==='POST'){
    const id=Number(trashAction[1]),row=await db.prepare('SELECT id FROM sm_songs WHERE id=? AND owner_email=? AND deleted_at IS NOT NULL').bind(id,owner).first();
    if(!row)return error('Lagu tidak ditemukan di Recently Deleted.',404);
    await db.prepare('UPDATE sm_songs SET deleted_at=NULL WHERE id=? AND owner_email=?').bind(id,owner).run();
    return json({ok:true});
  }
  if(trashAction&&request.method==='DELETE'){
    const id=Number(trashAction[1]),row=await db.prepare('SELECT * FROM sm_songs WHERE id=? AND owner_email=? AND deleted_at IS NOT NULL').bind(id,owner).first();
    if(!row)return error('Lagu tidak ditemukan di Recently Deleted.',404);
    await drive(env,'/files/'+encodeURIComponent(row.drive_file_id),{method:'DELETE'});
    await db.batch([
      db.prepare('DELETE FROM sm_playlist_items WHERE song_id=?').bind(id),
      db.prepare('DELETE FROM sm_shares WHERE target_id=? AND kind=?').bind(id,'song'),
      db.prepare('DELETE FROM sm_history WHERE song_id=? AND owner_email=?').bind(id,owner),
      db.prepare('DELETE FROM sm_songs WHERE id=? AND owner_email=?').bind(id,owner)
    ]);
    return json({ok:true,permanentlyDeleted:true});
  }
  if(path==='/storage'&&request.method==='GET') return json({storage:await storage(env,owner)});
  if(path==='/upload/init'&&request.method==='POST'){
    const body=await request.json();
    return json(await createUploadSession(env,owner,body));
  }
  const cancelUpload=path.match(/^\/upload\/([a-f0-9]{32})$/);
  if(cancelUpload&&request.method==='DELETE'){await db.prepare('DELETE FROM sm_uploads WHERE id=? AND owner_email=?').bind(cancelUpload[1],owner).run();return json({ok:true});}
  if(path==='/upload/complete'&&request.method==='POST'){
    const body=await request.json(),upload=await db.prepare('SELECT * FROM sm_uploads WHERE id=? AND owner_email=?').bind(body.uploadId,owner).first();
    if(!upload) return error('Sesi upload tidak ditemukan atau sudah kedaluwarsa.',404);
    const fileRes=await drive(env,'/files/'+encodeURIComponent(body.driveFileId)+'?fields=id,name,mimeType,size,md5Checksum,parents');
    const file=await fileRes.json(),size=Number(file.size||0),mime=safeMime(file.mimeType||upload.mime_type);
    if(!file.parents?.includes(await driveFolder(env))||size!==Number(upload.size_bytes)||mime!==upload.mime_type) throw new Error('File Drive tidak sesuai dengan sesi upload.');
    await verifyDriveFile(env,file.id,mime);
    const duplicate=file.md5Checksum?await db.prepare('SELECT id FROM sm_songs WHERE owner_email=? AND md5_checksum=?').bind(owner,file.md5Checksum).first():null;
    if(duplicate){await drive(env,'/files/'+encodeURIComponent(file.id),{method:'DELETE'}).catch(()=>{});await db.prepare('DELETE FROM sm_uploads WHERE id=?').bind(upload.id).run();return error('Lagu yang sama sudah ada di Saved Music.',409);}
    const title=String(body.title||upload.file_name.replace(/\.[^.]+$/,'')).slice(0,240);
    const artist=String(body.artist||'').slice(0,240),album=String(body.album||'').slice(0,240);
    const duration=Math.max(0,Math.min(86400,Number(body.duration)||0));
    const result=await db.prepare('INSERT INTO sm_songs(owner_email,drive_file_id,md5_checksum,title,artist,album,genre,year,duration,mime_type,size_bytes,uploaded_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(owner,file.id,file.md5Checksum||null,title,artist,album,String(body.genre||'').slice(0,100),Number.isFinite(Number(body.year))?Number(body.year):null,duration,mime,size,new Date().toISOString()).run();
    await db.prepare('DELETE FROM sm_uploads WHERE id=?').bind(upload.id).run();
    const row=await getSong(env,owner,result.meta.last_row_id);
    return json({song:publicTrack(row)});
  }
  if(path==='/import-url'&&request.method==='POST'){
    const body=await request.json();let target;
    try{target=new URL(String(body.url||''));}catch{return error('URL tidak valid.');}
    const host=target.hostname.toLowerCase();
    if(target.protocol!=='https:'||target.username||target.password||target.port||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||host==='metadata.google.internal'||/^\d{1,3}(\.\d{1,3}){3}$/.test(host)||host.includes(':')) return error('Hanya URL HTTPS publik yang aman yang dapat diimpor.');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
      const source=await fetch(target.toString(),{method:'GET',redirect:'manual',signal:controller.signal});
      if([301,302,303,307,308].includes(source.status)) return error('URL redirect tidak didukung. Gunakan direct audio URL.',400);
      if(!source.ok) return error('Sumber audio mengembalikan HTTP '+source.status,502);
      const mime=safeMime(source.headers.get('content-type'));
      const length=Number(source.headers.get('content-length')||0);
      if(!AUDIO_TYPES.has(mime)||!length||length>MAX_IMPORT_BYTES) return error('Import hanya menerima direct audio URL maksimal 100 MB.',415);
      const current=await storage(env,owner);if(length>current.availableBytes)return error('Kuota Saved Music 10 GB tidak mencukupi.',413);
      const bytes=await source.arrayBuffer();
      if(bytes.byteLength>MAX_IMPORT_BYTES||!validAudioSignature(bytes.slice(0,64),mime)) return error('Konten URL bukan file audio yang valid.',415);
      const folder=await driveFolder(env),token=await accessToken(env),name=safeName(decodeURIComponent(target.pathname.split('/').pop()||'Imported audio'));
      const upload=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,md5Checksum,parents',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'multipart/related; boundary=sully_music_boundary'},body:new Blob([enc.encode('--sully_music_boundary\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'),enc.encode(JSON.stringify({name,mimeType:mime,parents:[folder]})),enc.encode('\r\n--sully_music_boundary\r\nContent-Type: '+mime+'\r\n\r\n'),bytes,enc.encode('\r\n--sully_music_boundary--')])});
      if(!upload.ok) return error('Gagal menyimpan file ke Google Drive.',502);
      const file=await upload.json(),result=await db.prepare('INSERT INTO sm_songs(owner_email,drive_file_id,md5_checksum,title,artist,album,genre,year,duration,mime_type,size_bytes,uploaded_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(owner,file.id,file.md5Checksum||null,name.replace(/\.[^.]+$/,''),'','','',null,0,mime,bytes.byteLength,new Date().toISOString()).run();
      return json({song:publicTrack(await getSong(env,owner,result.meta.last_row_id))});
    }catch(e){return error(e.name==='AbortError'?'Import URL timeout.':e.message||'Import gagal.',502);}
    finally{clearTimeout(timer);}
  }
  const match=path.match(/^\/library\/(\d+)$/);
  if(match&&request.method==='GET'){const row=await getSong(env,owner,Number(match[1]));return row?json({song:publicTrack(row)}):error('Lagu tidak ditemukan.',404);}
  if(match&&request.method==='PATCH'){
    const id=Number(match[1]),body=await request.json(),allowed=['title','artist','album','genre','year','duration'];
    const fields=allowed.filter(k=>Object.prototype.hasOwnProperty.call(body,k));
    if(!fields.length)return error('Tidak ada metadata untuk diperbarui.');
    const columns={title:'title',artist:'artist',album:'album',genre:'genre',year:'year',duration:'duration'};
    const values=fields.map(k=>k==='year'?(body[k]==null?null:Number(body[k])):k==='duration'?Math.max(0,Math.min(86400,Number(body[k])||0)):String(body[k]||'').slice(0,k==='genre'?100:240));
    await db.prepare('UPDATE sm_songs SET '+fields.map(k=>columns[k]+'=?').join(',')+' WHERE id=? AND owner_email=?').bind(...values,id,owner).run();
    const row=await getSong(env,owner,id);return row?json({song:publicTrack(row)}):error('Lagu tidak ditemukan.',404);
  }
  if(match&&request.method==='DELETE'){
    const id=Number(match[1]),row=await getSong(env,owner,id);if(!row)return error('Lagu tidak ditemukan.',404);
    await db.batch([
      db.prepare('UPDATE sm_songs SET deleted_at=? WHERE id=? AND owner_email=? AND deleted_at IS NULL').bind(new Date().toISOString(),id,owner),
      db.prepare('UPDATE sm_shares SET revoked=1 WHERE target_id=? AND kind=? AND owner_email=?').bind(id,'song',owner)
    ]);
    return json({ok:true,trashed:true});
  }
  const artwork=path.match(/^\/artwork\/(\d+)$/);
  if(artwork&&request.method==='POST'){
    const id=Number(artwork[1]),row=await getSong(env,owner,id);if(!row)return error('Lagu tidak ditemukan.',404);
    const body=await request.json(),dataUrl=String(body.dataUrl||'');
    const match=dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if(!match)return error('Artwork harus berupa PNG, JPEG, atau WebP.');
    const bytes=Uint8Array.from(atob(match[2]),ch=>ch.charCodeAt(0));
    if(bytes.length>512*1024)return error('Artwork maksimal 512 KB.',413);
    const valid=match[1]==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:match[1]==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
    if(!valid)return error('Signature artwork tidak valid.');
    const current=await storage(env,owner),oldBytes=Number(row.artwork_bytes||0);
    if(bytes.length-oldBytes>current.availableBytes)return error('Kuota Saved Music 10 GB tidak mencukupi untuk artwork.',413);
    await db.prepare('UPDATE sm_songs SET artwork_url=?,artwork_bytes=? WHERE id=? AND owner_email=?').bind(dataUrl,bytes.length,id,owner).run();
    const updated=await getSong(env,owner,id);return json({song:publicTrack(updated)});
  }
  const lyrics=path.match(/^\/lyrics\/(\d+)$/);
  if(lyrics&&request.method==='PUT'){
    const id=Number(lyrics[1]),row=await getSong(env,owner,id);if(!row)return error('Lagu tidak ditemukan.',404);
    const body=await request.json(),lyricsText=String(body.lyricsText||'').slice(0,50000);
    const timings=Array.isArray(body.lyricTimings)?body.lyricTimings.slice(0,3000).map(v=>Math.max(0,Math.min(86400,Number(v)||0))):[];
    const nonEmpty=lyricsText.split(/\r?\n/).filter(line=>line.trim()&&!/^\[[^\]]+\]$/.test(line.trim()));
    if(timings.length&&timings.length!==nonEmpty.length)return error('Jumlah timestamp harus sama dengan jumlah baris lirik.');
    await db.prepare('UPDATE sm_songs SET lyrics_text=?,lyric_timings=? WHERE id=? AND owner_email=?').bind(lyricsText,JSON.stringify(timings),id,owner).run();
    return json({song:publicTrack(await getSong(env,owner,id))});
  }
  const favorite=path.match(/^\/favorites\/(\d+)$/);
  if(favorite&&(request.method==='POST'||request.method==='DELETE')){
    const row=await getSong(env,owner,Number(favorite[1]));if(!row)return error('Lagu tidak ditemukan.',404);
    await db.prepare('UPDATE sm_songs SET favorite=? WHERE id=? AND owner_email=?').bind(request.method==='POST'?1:0,Number(favorite[1]),owner).run();
    return json({ok:true});
  }
  if(path==='/history'&&request.method==='GET'){
    const rows=await db.prepare('SELECT s.* FROM sm_history h JOIN sm_songs s ON s.id=h.song_id WHERE h.owner_email=? AND s.deleted_at IS NULL GROUP BY s.id ORDER BY MAX(h.played_at) DESC LIMIT 100').bind(owner).all();
    return json({songs:(rows.results||[]).map(publicTrack)});
  }
  if(path==='/history'&&request.method==='POST'){
    const body=await request.json(),row=await getSong(env,owner,Number(body.id));if(!row)return error('Lagu tidak ditemukan.',404);
    const playedAt=new Date().toISOString(),position=Math.max(0,Number(body.position)||0);
    if(body.started===true){
      await db.batch([
        db.prepare('INSERT INTO sm_history(owner_email,song_id,position,played_at) VALUES(?,?,?,?)').bind(owner,row.id,position,playedAt),
        db.prepare('UPDATE sm_songs SET play_count=play_count+1,last_played_at=? WHERE id=? AND owner_email=?').bind(playedAt,row.id,owner)
      ]);
    }else{
      const latest=await db.prepare('SELECT id FROM sm_history WHERE owner_email=? AND song_id=? ORDER BY id DESC LIMIT 1').bind(owner,row.id).first();
      if(latest)await db.prepare('UPDATE sm_history SET position=?,played_at=? WHERE id=? AND owner_email=?').bind(position,playedAt,latest.id,owner).run();
    }
    return json({ok:true});
  }
  if(path==='/playlists'&&request.method==='GET'){
    const rows=await db.prepare('SELECT * FROM sm_playlists WHERE owner_email=? ORDER BY created_at DESC').bind(owner).all();
    const playlists=await Promise.all((rows.results||[]).map(async p=>{const items=await db.prepare('SELECT i.song_id FROM sm_playlist_items i JOIN sm_songs s ON s.id=i.song_id WHERE i.playlist_id=? AND s.deleted_at IS NULL ORDER BY i.position').bind(p.id).all();return{id:p.id,name:p.name,description:p.description,coverUrl:p.cover_url,createdAt:p.created_at,trackIds:(items.results||[]).map(x=>Number(x.song_id))};}));
    return json({playlists});
  }
  if(path==='/playlists'&&request.method==='POST'){
    const body=await request.json(),name=String(body.name||'').trim().slice(0,100);if(!name)return error('Nama playlist wajib diisi.');
    const result=await db.prepare('INSERT INTO sm_playlists(owner_email,name,description,created_at) VALUES(?,?,?,?)').bind(owner,name,String(body.description||'').slice(0,500),new Date().toISOString()).run();
    return json({playlist:{id:result.meta.last_row_id,name,description:String(body.description||''),coverUrl:null,createdAt:new Date().toISOString(),trackIds:[]}});
  }
  const playlist=path.match(/^\/playlists\/(\d+)$/);
  if(playlist&&request.method==='PATCH'){
    const id=Number(playlist[1]),body=await request.json(),row=await db.prepare('SELECT id FROM sm_playlists WHERE id=? AND owner_email=?').bind(id,owner).first();if(!row)return error('Playlist tidak ditemukan.',404);
    if(typeof body.name==='string')await db.prepare('UPDATE sm_playlists SET name=? WHERE id=? AND owner_email=?').bind(body.name.trim().slice(0,100),id,owner).run();
    if(typeof body.description==='string')await db.prepare('UPDATE sm_playlists SET description=? WHERE id=? AND owner_email=?').bind(body.description.slice(0,500),id,owner).run();
    if(typeof body.coverUrl==='string'){
      const dataUrl=body.coverUrl;
      if(dataUrl && !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl))return error('Format cover playlist tidak valid.');
      if(dataUrl.length>700000)return error('Cover playlist maksimal 512 KB.',413);
      const current=await storage(env,owner),old=await db.prepare('SELECT cover_url FROM sm_playlists WHERE id=?').bind(id).first();
      const oldBytes=Math.round(String(old?.cover_url||'').length*0.75),newBytes=Math.round(dataUrl.length*0.75);
      if(newBytes-oldBytes>current.availableBytes)return error('Kuota Saved Music 10 GB tidak mencukupi untuk cover playlist.',413);
      await db.prepare('UPDATE sm_playlists SET cover_url=? WHERE id=? AND owner_email=?').bind(dataUrl||null,id,owner).run();
    }
    if(Array.isArray(body.trackIds)){
      const ids=[...new Set(body.trackIds.map(Number))].filter(Number.isSafeInteger);
      const placeholders=ids.map(()=>'?').join(',');
      if(ids.length){const owned=await db.prepare('SELECT id FROM sm_songs WHERE owner_email=? AND deleted_at IS NULL AND id IN ('+placeholders+')').bind(owner,...ids).all();if(owned.results.length!==ids.length)return error('Playlist berisi lagu yang bukan milik akun ini.',403);}
      await db.prepare('DELETE FROM sm_playlist_items WHERE playlist_id=?').bind(id).run();
      for(let i=0;i<ids.length;i+=1)await db.prepare('INSERT INTO sm_playlist_items(playlist_id,song_id,position) VALUES(?,?,?)').bind(id,ids[i],i).run();
    }
    return json({playlist:{id,...await db.prepare('SELECT name,description,cover_url,created_at FROM sm_playlists WHERE id=?').bind(id).first(),trackIds:(await db.prepare('SELECT i.song_id FROM sm_playlist_items i JOIN sm_songs s ON s.id=i.song_id WHERE i.playlist_id=? AND s.deleted_at IS NULL ORDER BY i.position').bind(id).all()).results.map(x=>Number(x.song_id))}});
  }
  if(playlist&&request.method==='DELETE'){
    const id=Number(playlist[1]);await db.batch([db.prepare('DELETE FROM sm_playlist_items WHERE playlist_id=?').bind(id),db.prepare('DELETE FROM sm_shares WHERE target_id=? AND kind=?').bind(id,'playlist'),db.prepare('DELETE FROM sm_playlists WHERE id=? AND owner_email=?').bind(id,owner)]);return json({ok:true});
  }
  if(path==='/shares'&&request.method==='POST'){
    const body=await request.json(),kind=body.kind==='playlist'?'playlist':'song',id=Number(body.id);
    const target=kind==='song'?await getSong(env,owner,id):await db.prepare('SELECT id FROM sm_playlists WHERE id=? AND owner_email=?').bind(id,owner).first();
    if(!target)return error('Konten tidak ditemukan.',404);
    const token=random(32),days=body.expiresInDays==null?null:Math.max(1,Math.min(365,Number(body.expiresInDays)||7));
    const expires=days?now()+days*86400:null;
    const result=await db.prepare('INSERT INTO sm_shares(owner_email,kind,target_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?,?)').bind(owner,kind,id,await sha(token),expires,now()).run();
    return json({id:result.meta.last_row_id,token,url:new URL('/api/saved-music/share/'+token,request.url).toString()});
  }
  const revoke=path.match(/^\/shares\/(\d+)$/);
  if(revoke&&request.method==='DELETE'){await db.prepare('UPDATE sm_shares SET revoked=1 WHERE id=? AND owner_email=?').bind(Number(revoke[1]),owner).run();return json({ok:true});}
  if(path==='/playback'&&request.method==='POST'){
    const body=await request.json(),ids=[...new Set((Array.isArray(body.ids)?body.ids:[]).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))].slice(0,200),urls={};
    for(const id of ids){const row=await getSong(env,owner,id);if(!row)continue;const ticket=await signStreamTicket({id:row.id,owner,exp:now()+21600},env);urls[id]=new URL('/api/saved-music/stream/'+id+'?ticket='+ticket,request.url).toString();}
    return json({urls});
  }
  const playback=path.match(/^\/playback\/(\d+)$/);
  if(playback&&request.method==='GET'){
    const row=await getSong(env,owner,Number(playback[1]));if(!row)return error('Lagu tidak ditemukan.',404);
    const ticket=await signStreamTicket({id:row.id,owner,exp:now()+21600},env);
    return json({url:new URL('/api/saved-music/stream/'+row.id+'?ticket='+ticket,request.url).toString()});
  }
  const stream=path.match(/^\/stream\/(\d+)$/);
  if(stream&&request.method==='GET'){
    const ticket=await verifyStreamTicket(url.searchParams.get('ticket'),env);
    const session=await ownerSession(request,env);
    const streamOwner=ticket&&Number(ticket.id)===Number(stream[1])?ticket.owner:session;
    if(!streamOwner||(ticket&&ticket.owner!==streamOwner))return error('Akses streaming tidak valid atau kedaluwarsa.',401);
    const row=await getSong(env,streamOwner,Number(stream[1]));if(!row)return error('Lagu tidak ditemukan.',404);
    const headers={Authorization:'Bearer '+await accessToken(env)};
    const range=request.headers.get('Range');if(range)headers.Range=range;
    const upstream=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(row.drive_file_id)+'?alt=media',{headers});
    if(!upstream.ok&&upstream.status!==206)return error('File Google Drive tidak dapat diputar.',502);
    const out=new Headers({'Content-Type':row.mime_type,'Accept-Ranges':'bytes','Cache-Control':'private, no-store'});
    for(const h of ['Content-Length','Content-Range'])if(upstream.headers.get(h))out.set(h,upstream.headers.get(h));
    return new Response(upstream.body,{status:upstream.status,headers:out});
  }
  const publicStream=path.match(/^\/share\/([a-f0-9]{64})\/stream(?:\/(\d+))?$/);
  if(publicStream&&request.method==='GET'){
    const share=await db.prepare('SELECT * FROM sm_shares WHERE token_hash=? AND revoked=0').bind(await sha(publicStream[1])).first();
    if(!share||(share.expires_at&&Number(share.expires_at)<=now()))return error('Link tidak tersedia.',404);
    let row=null;
    if(share.kind==='song'&&!publicStream[2]) row=await getSong(env,share.owner_email,share.target_id);
    if(share.kind==='playlist'&&publicStream[2]) row=await db.prepare('SELECT s.* FROM sm_songs s JOIN sm_playlist_items i ON i.song_id=s.id JOIN sm_playlists p ON p.id=i.playlist_id WHERE p.id=? AND p.owner_email=? AND s.id=?').bind(share.target_id,share.owner_email,Number(publicStream[2])).first();
    if(!row)return error('Lagu tidak tersedia dalam link ini.',404);
    const headers={Authorization:'Bearer '+await accessToken(env)};
    const range=request.headers.get('Range');if(range)headers.Range=range;
    const upstream=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(row.drive_file_id)+'?alt=media',{headers});
    if(!upstream.ok&&upstream.status!==206)return error('Audio tidak dapat diputar.',502);
    const out=new Headers({'Content-Type':row.mime_type,'Accept-Ranges':'bytes','Cache-Control':'private, no-store','Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'Content-Length,Content-Range,Accept-Ranges'});
    for(const h of ['Content-Length','Content-Range'])if(upstream.headers.get(h))out.set(h,upstream.headers.get(h));
    return new Response(upstream.body,{status:upstream.status,headers:out});
  }
  if(path.startsWith('/share/')&&request.method==='GET'){
    const token=path.split('/')[2]||'',share=await db.prepare('SELECT * FROM sm_shares WHERE token_hash=? AND revoked=0').bind(await sha(token)).first();
    if(!share||(share.expires_at&&Number(share.expires_at)<=now()))return error('Link sharing tidak tersedia atau kedaluwarsa.',404);
    let title='Saved Music',artist='',audio='';
    if(share.kind==='song'){
      const row=await getSong(env,share.owner_email,share.target_id);if(!row)return error('Lagu tidak ditemukan.',404);
      title=row.title;artist=row.artist||'';
      audio='<audio controls preload="metadata" src="/api/saved-music/share/'+token+'/stream"></audio>';
    } else {
      const p=await db.prepare('SELECT * FROM sm_playlists WHERE id=? AND owner_email=?').bind(share.target_id,share.owner_email).first();if(!p)return error('Playlist tidak ditemukan.',404);
      title=p.name;
      const rows=await db.prepare('SELECT s.* FROM sm_playlist_items i JOIN sm_songs s ON s.id=i.song_id WHERE i.playlist_id=? AND s.deleted_at IS NULL ORDER BY i.position').bind(p.id).all();
      audio=(rows.results||[]).map(row=>'<section><b>'+escapeHtml(row.title)+'</b><small>'+escapeHtml(row.artist||'')+'</small><audio controls preload="none" src="/api/saved-music/share/'+token+'/stream/'+row.id+'"></audio></section>').join('');
    }
    const html='<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(title)+' · Saved Music</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at top,#563b8a,#160e27 70%);color:#fff;font:16px system-ui}.card{width:min(560px,calc(100% - 36px));padding:28px;border:1px solid #ffffff24;border-radius:28px;background:#ffffff0d;backdrop-filter:blur(18px);box-shadow:0 24px 80px #0005}h1{font-size:25px;margin:0 0 6px}p,small{color:#c8bde0}audio{width:100%;margin-top:18px}section{padding:14px 0;border-top:1px solid #ffffff20}section small{display:block;margin-top:4px}</style><main class="card"><p>SULLYOS · SAVED MUSIC</p><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(artist)+'</p>'+audio+'<p>Shared music · Link access only</p></main></html>';
    return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
  }
  return error('Saved Music endpoint tidak ditemukan.',404);
}
export async function handleSavedMusic(request,env) {
  try {
    const url=new URL(request.url);
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':request.headers.get('Origin')||'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization,Accept,Range,Content-Range','Access-Control-Expose-Headers':'Content-Length,Content-Range,Accept-Ranges,Content-Type'}});
    if(url.pathname==='/saved-music/auth/google') return handle(new Request(new URL('/api/saved-music/auth/google',url),request),env);
    if(url.pathname==='/saved-music/auth/callback') return handle(new Request(new URL('/api/saved-music/auth/callback',url),request),env);
    if(!url.pathname.startsWith('/api/saved-music/')) return null;
    return await handle(request,env);
  } catch(e) { return error(e.message||'Saved Music Worker error.',e.status||500); }
}
