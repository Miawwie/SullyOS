import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, ChatCircle, Plus, GearSix, ShareNetwork, UserPlus, UserMinus, Heart } from '@phosphor-icons/react';
import { useOS } from '../context/OSContext';
import { AppID, type CharacterProfile } from '../types';

type ForumComment = { id: string; author: string; avatar: string; text: string; createdAt: number; parentId?: string; replyToAuthor?: string; likes?: number; likedByMe?: boolean; ai?: boolean };
type ForumPost = { id: string; author: string; avatar: string; category: string; title: string; body: string; createdAt: number; votes: number; comments: ForumComment[] };
type ForumFriend = { characterId: string; username: string; avatar: string };
type ForumApiConfig = { provider: 'openai'|'gemini'|'anthropic'|'openrouter'|'custom'; apiKey: string; baseUrl: string; model: string; enabled: boolean };
type ForumState = { posts: ForumPost[]; friends: ForumFriend[]; votes: string[]; bookmarks: string[]; readPostIds: string[]; historyPostIds: string[]; newPostIds: string[]; profile: { username: string; avatar: string; followers: number }; settings: { aiComments: boolean; showWelcome: boolean; api: ForumApiConfig } };
const KEY = 'sully_forum_v1';
const CATEGORIES = ['Semua', 'Barang Hilang', 'Curhat', 'Kehidupan', 'Pertemanan', 'Random'];
const now = Date.now();
const SEED: ForumPost[] = [
 { id:'p-wallet', author:'anakKosLiar', avatar:'🧢', category:'Barang Hilang', title:'Dompet hilang di angkot, eh besoknya ada di depan pintu kos dengan catatan...', body:'Kemarin dompetku jatuh di angkot. Isinya ada kartu-kartu penting dan uang. Pagi ini dompetnya malah ada di depan pintu kos, lengkap dengan secarik kertas: “lain kali hati-hati ya”. Uangnya masih utuh. Aku bahkan nggak tahu siapa yang balikin. Kalian pernah ngalamin hal seaneh ini?', createdAt:now-1000*60*18, votes:24, comments:[
  {id:'c1',author:'dompetAjaib',avatar:'🪄',text:'Plot twist yang bikin percaya kalau masih banyak orang baik 😭 Untung semua isinya balik!',createdAt:now-1000*60*12},
  {id:'c2',author:'randomPasserby',avatar:'🌻',text:'Coba cek CCTV kos kalau ada. Bukan buat nuduh, cuma siapa tahu bisa tahu siapa yang nolongin.',createdAt:now-1000*60*9},
  {id:'c3',author:'retiredAt30Lol',avatar:'🐈',text:'Aku bakal traktir orang itu makan kalau ketemu. Baik banget sih.',createdAt:now-1000*60*5,ai:true}
 ]},
 { id:'p-kol', author:'juraganKol', avatar:'🥬', category:'Kehidupan', title:'Resep tumis kol nenekku hilang gara-gara aku masak pakai api besar', body:'Rasanya nggak pernah sama seperti buatan nenek. Ternyata selama ini beliau masak pelan-pelan dan masukin bawang di waktu yang beda. Ada yang punya tips masak rumahan biar rasanya lebih “rumah”?', createdAt:now-1000*60*60*2, votes:17, comments:[{id:'c4',author:'dapurSenja',avatar:'🍳',text:'Api sedang dan jangan buru-buru masukin semua bumbu sekaligus. Tumis bawangnya sampai harum dulu!',createdAt:now-1000*60*90,ai:true}]},
 { id:'p-driver', author:'mildExistential', avatar:'🚕', category:'Random', title:'Driver malam tadi nganter aku ke alamat yang bahkan nggak ada di peta', body:'Awalnya kukira salah jalan. Tapi suasananya tenang banget dan ada warung kecil yang masih buka. Sampai sekarang aku masih kepikiran tempat itu.', createdAt:now-1000*60*60*5, votes:9, comments:[]},
 { id:'p-lunch', author:'napEnthusiast', avatar:'☕', category:'Curhat', title:'Teman kantor pinjam 50 ribu buat makan siang, tapi sampai sekarang belum balik', body:'Bukan nominalnya yang bikin kesal, tapi sudah beberapa kali begini. Gimana cara nagih yang nggak bikin suasana kantor jadi canggung?', createdAt:now-1000*60*60*9, votes:31, comments:[]}
];
function parseAiJson<T = any>(raw: string): T {
 const text = String(raw || '').trim().replace(/^\uFEFF/, '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '');
 const start = text.indexOf('{');
 if (start < 0) throw new Error('Respons AI tidak berisi objek JSON.');
 let depth = 0, inString = false, escaped = false;
 for (let i = start; i < text.length; i++) {
  const ch = text[i];
  if (inString) {
   if (escaped) escaped = false;
   else if (ch === '\\') escaped = true;
   else if (ch === '"') inString = false;
   continue;
  }
  if (ch === '"') inString = true;
  else if (ch === '{') depth++;
  else if (ch === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1)) as T;
 }
 throw new Error('JSON dari AI tidak lengkap atau terpotong. Coba generate lagi atau gunakan model dengan output token lebih besar.');
}
const DEFAULT_API: ForumApiConfig = { provider: 'openrouter', apiKey: '', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.0-flash-exp:free', enabled: false };
const fresh = (): ForumState => ({ posts: SEED.map(p=>({...p,comments:p.comments.map(c=>({...c,likes:Math.floor(Math.random()*36)+1}))})), friends: [], votes: [], bookmarks: [], readPostIds: [], historyPostIds: [], newPostIds: [], profile:{username:'kamu',avatar:'🌙',followers:Math.floor(Math.random()*850)+120}, settings: { aiComments: true, showWelcome: true, api: DEFAULT_API } });
function readState(): ForumState {
 try { const raw = localStorage.getItem(KEY); if (!raw) return fresh(); const parsed = JSON.parse(raw); const posts = Array.isArray(parsed.posts) && parsed.posts.length ? parsed.posts : SEED; posts.forEach((p: ForumPost) => { p.author = p.author = p.author.replace(/_/g, ' ').replace(/\\s+/g, ' ').trim(); p.comments = (p.comments || []).map((c: ForumComment) => ({ ...c, author: c.author.replace(/_/g, ' ').replace(/\\s+/g, ' ').trim() })); }); const friends = Array.isArray(parsed.friends) ? parsed.friends.map((f: ForumFriend) => ({ ...f, username: f.username.replace(/_/g, ' ') })) : []; const defaults=fresh(); const profile={...defaults.profile,...(parsed.profile||{})}; profile.username=String(profile.username||'kamu').trim().replace(/\s+/g,' ').slice(0,32); posts.forEach((p:ForumPost)=>p.comments=(p.comments||[]).map((c:ForumComment)=>({...c,likes:Number.isFinite(c.likes)?c.likes:Math.floor(Math.random()*36)+1}))); return { ...defaults, ...parsed, profile, posts, friends, votes: Array.isArray(parsed.votes) ? parsed.votes : [], bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [], readPostIds: Array.isArray(parsed.readPostIds) ? parsed.readPostIds : [], historyPostIds: Array.isArray(parsed.historyPostIds) ? parsed.historyPostIds : [], newPostIds: Array.isArray(parsed.newPostIds) ? parsed.newPostIds : [], settings: { ...fresh().settings, ...(parsed.settings || {}), api: { ...DEFAULT_API, ...(parsed.settings?.api || {}) } } }; } catch { return fresh(); }
}
async function forumGenerate(config: ForumApiConfig & { maxTokens?: number }, prompt: string, output: 'posts' | 'comments' = 'posts'): Promise<string> {
 if (!config.enabled || !config.apiKey.trim() || !config.model.trim()) throw new Error('Aktifkan API dan lengkapi API Key serta model.');
 const base = config.baseUrl.trim().replace(/\/+$/, '');
 const maxTokens = Math.max(256, Math.min(12000, config.maxTokens || 8000));
 const schema = output === 'comments' ? {
  type: 'object',
  properties: {
   comments: {
    type: 'array',
    items: {
     type: 'object',
     properties: { author: { type: 'string' }, avatar: { type: 'string' }, text: { type: 'string' } },
     required: ['author', 'avatar', 'text']
    }
   }
  },
  required: ['comments']
 } : {
  type: 'object',
  properties: {
   posts: {
    type: 'array',
    items: {
     type: 'object',
     properties: {
      category: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' },
      author: { type: 'string' }, avatar: { type: 'string' },
      comments: {
       type: 'array',
       items: {
        type: 'object',
        properties: {
         author: { type: 'string' }, avatar: { type: 'string' }, text: { type: 'string' },
         replies: {
          type: 'array',
          items: {
           type: 'object',
           properties: { author: { type: 'string' }, avatar: { type: 'string' }, text: { type: 'string' } },
           required: ['author', 'avatar', 'text']
          }
         }
        },
        required: ['author', 'avatar', 'text', 'replies']
       }
      }
     },
     required: ['category', 'title', 'body', 'author', 'avatar', 'comments']
    }
   }
  },
  required: ['posts']
 };
 const addNoExtraProperties=(node:any):any=>{
  if(!node||typeof node!=='object')return node;
  const result:any={...node};
  if(result.type==='object')result.additionalProperties=false;
  if(result.properties)result.properties=Object.keys(result.properties).reduce((acc:any,key:string)=>{acc[key]=addNoExtraProperties(result.properties[key]);return acc;},{});
  if(result.items)result.items=addNoExtraProperties(result.items);
  return result;
 };
 const anthropicSchema=addNoExtraProperties(schema);
 let response: Response;
 let data: any;
 const request = async (structured: boolean) => {
  if (config.provider === 'gemini') {
   const url = (base || 'https://generativelanguage.googleapis.com/v1beta') + '/models/' + encodeURIComponent(config.model) + ':generateContent?key=' + encodeURIComponent(config.apiKey);
   return fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    contents:[{parts:[{text:prompt}]}],
    generationConfig:{temperature:0.9,maxOutputTokens:maxTokens,...(structured?{responseMimeType:'application/json',responseSchema:schema}:{})}
   }) });
  }
  if (config.provider === 'anthropic') {
   return fetch((base || 'https://api.anthropic.com/v1') + '/messages', { method:'POST', headers:{'Content-Type':'application/json','x-api-key':config.apiKey,'anthropic-version':'2023-06-01'}, body:JSON.stringify({
    model:config.model,max_tokens:maxTokens,messages:[{role:'user',content:prompt}],
    ...(structured?{output_config:{format:{type:'json_schema',schema:anthropicSchema}}}:{})
   }) });
  }
  const url = base || (config.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : 'https://api.openai.com/v1');
  return fetch(url + '/chat/completions', { method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.apiKey}, body:JSON.stringify({
   model:config.model,messages:[{role:'user',content:prompt}],temperature:0.9,max_tokens:maxTokens,
   ...(structured?{response_format:{type:'json_object'}}:{})
  }) });
 };
 response = await request(true);
 data = await response.json().catch(()=>({}));
 if (!response.ok) {
  const errorText = String(data?.error?.message || data?.message || '');
  const structuredUnsupported = /response.?format|json.?schema|response.?schema|structured output|output_format|unsupported parameter|unknown parameter|not supported/i.test(errorText);
  if (structuredUnsupported && (response.status === 400 || response.status === 404 || response.status === 422)) {
   response = await request(false);
   data = await response.json().catch(()=>({}));
  }
 }
 if (!response.ok) throw new Error('HTTP '+response.status+': '+(data?.error?.message || data?.message || 'Permintaan API gagal'));
 const collectText = (value: any): string => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(collectText).filter(Boolean).join('');
  if (value && typeof value === 'object') {
   if (typeof value.text === 'string') return value.text;
   if (typeof value.output_text === 'string') return value.output_text;
   if (Array.isArray(value.content)) return collectText(value.content);
   if (Array.isArray(value.parts)) return collectText(value.parts);
  }
  return '';
 };
 let result = '';
 if (config.provider === 'gemini') {
  const candidate = data?.candidates?.[0];
  result = collectText(candidate?.content?.parts);
  if (!result.trim() && candidate?.finishReason) throw new Error('Gemini menghentikan respons: '+candidate.finishReason+'. Coba ganti model atau sederhanakan prompt.');
  if (!result.trim() && data?.promptFeedback?.blockReason) throw new Error('Prompt diblokir Gemini: '+data.promptFeedback.blockReason+'.');
 } else if (config.provider === 'anthropic') {
  result = collectText(data?.content);
  if (!result.trim() && data?.stop_reason) throw new Error('Anthropic tidak menghasilkan teks (stop_reason: '+data.stop_reason+').');
 } else {
  const choice = data?.choices?.[0];
  result = collectText(choice?.message?.content) || collectText(choice?.text) || collectText(data?.output_text) || collectText(data?.output);
  if (!result.trim() && choice?.finish_reason) throw new Error('Provider mengakhiri respons tanpa teks (finish_reason: '+choice.finish_reason+').');
 }
 if (typeof result !== 'string' || !result.trim()) {
  const detail = data?.error?.message || data?.message || data?.candidates?.[0]?.finishReason || data?.choices?.[0]?.finish_reason || data?.status || 'format respons tidak dikenali';
  throw new Error('Respons '+config.provider+' tidak berisi teks ('+detail+'). Periksa model dan konfigurasi provider.');
 }
 return result.trim();
}
async function forumGenerateWithRetry(config: ForumApiConfig & { maxTokens?: number }, prompt: string, output: 'posts' | 'comments' = 'posts'): Promise<string> {
 let delay = 2500;
 while (true) {
  try {
   return await forumGenerate(config, prompt, output);
  } catch (error) {
   const message = error instanceof Error ? error.message : String(error);
   const temporary = error instanceof TypeError || /high.?demand|rate.?limit|too many requests|http (429|500|502|503|504|529)|overload|temporarily unavailable|server error|resource exhausted|capacity|try again|network|failed to fetch|timeout/i.test(message);
   if (!temporary) throw error;
   await new Promise(resolve => setTimeout(resolve, delay));
   delay = Math.min(30000, Math.round(delay * 1.7));
  }
 }
}
const relative = (time:number) => { const mins=Math.max(1,Math.floor((Date.now()-time)/60000)); if(mins<60)return mins+' menit lalu'; const hrs=Math.floor(mins/60); if(hrs<24)return hrs+' jam lalu'; return Math.floor(hrs/24)+' hari lalu'; };
const makeId = () => Math.random().toString(36).slice(2,10);
const commentIdeas = (post:ForumPost) => {
 const topic=post.title.toLowerCase();
 if(topic.includes('dompet')) return ['Untung masih ada orang baik yang mau repot-repot balikin. Semoga kamu bisa ketemu orangnya!','Aku bakal lega banget kalau jadi kamu. Kartu penting itu ribet ngurusnya 😭','Coba pasang ucapan terima kasih di grup warga sekitar, siapa tahu yang balikin baca.'];
 if(topic.includes('kol')||topic.includes('resep')) return ['Masakan nenek memang sering punya satu trik kecil yang nggak tertulis di resep.','Coba api kecil setelah bawang harum, rasanya biasanya lebih keluar.','Jadi pengin makan masakan rumah sekarang. Ada resep lain dari nenek?'];
 if(topic.includes('driver')||topic.includes('alamat')) return ['Tempat yang nggak ada di peta justru kadang paling susah dilupain.','Kamu masih ingat patokan jalan atau nama warungnya?','Aku bakal penasaran juga kalau ngalamin begitu.'];
 return ['Menurutku kamu bisa ngomong baik-baik tapi jelas soal batasannya.','Aku pernah ada di posisi mirip. Yang bikin capek memang kejadian berulangnya.','Semoga cepat ketemu jalan tengah yang nggak bikin kamu terbebani.'];
};
function Avatar({value}:{value:string}) { return <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xl shrink-0 overflow-hidden">{value?.startsWith('data:image/')||value?.startsWith('https://')||value?.startsWith('http://')?<img src={value} alt="Foto profil" className="w-full h-full object-cover"/>:(value||'🙂')}</div>; }

export default function ForumApp() {
 const { openApp, addCharacter, updateCharacter, setActiveCharacterId, characters, registerBackHandler } = useOS();
 const [state,setState] = useState<ForumState>(()=>readState());
 const [category,setCategory] = useState('Semua');
 const [sort,setSort] = useState<'Terbaru'|'Terpopuler'>('Terbaru');
 const [screen,setScreen] = useState<'feed'|'detail'|'profile'|'settings'|'compose'|'friends'|'bookmarks'|'history'>('feed');
 const [feedControlsVisible,setFeedControlsVisible] = useState(true);
 const feedScrollRef = useRef<HTMLDivElement|null>(null);
 const feedScrollPosition = useRef(0);

 const navigationStack = useRef<Array<{screen: typeof screen; selected: string | null}>>([]);
 const backHandlerRef = useRef<() => boolean>(() => false);
 const [selected,setSelected] = useState<string|null>(null);
 const [draftTitle,setDraftTitle] = useState('');
 const [draftBody,setDraftBody] = useState('');
 const [draftCategory,setDraftCategory] = useState('Curhat');
 const [commentText,setCommentText] = useState('');
 const [replyTarget,setReplyTarget] = useState<{id:string;author:string}|null>(null);
 const [viewReplies,setViewReplies] = useState<Record<string,boolean>>({});
 const [profileName,setProfileName] = useState('');
 const [busy,setBusy] = useState(false);
 const aiCommentQueue=useRef<Promise<void>>(Promise.resolve());
 useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}},[state]);
 useEffect(()=>registerBackHandler(()=>backHandlerRef.current()),[registerBackHandler]);
 useEffect(()=>{if(screen==='feed'&&feedScrollRef.current)feedScrollRef.current.scrollTop=feedScrollPosition.current;},[screen]);
 const navigate=(next:typeof screen,postId?:string|null)=>{const nextSelected=postId===undefined?selected:postId;if(screen!==next||selected!==nextSelected)navigationStack.current.push({screen,selected});if(screen==='feed'&&feedScrollRef.current)feedScrollPosition.current=feedScrollRef.current.scrollTop;if(postId!==undefined)setSelected(postId);setScreen(next);};
 const openPost=(postId:string)=>{feedScrollPosition.current=feedScrollRef.current?.scrollTop||0;setSelected(postId);setState(s=>({...s,readPostIds:s.readPostIds.includes(postId)?s.readPostIds:[...s.readPostIds,postId],historyPostIds:[postId,...s.historyPostIds.filter(id=>id!==postId)].slice(0,50)}));navigate('detail',postId);};
 const back=()=>{const previous=navigationStack.current.pop();if(previous){setScreen(previous.screen);setSelected(previous.selected);}else{setScreen('feed');setSelected(null);}};
 backHandlerRef.current=()=>{if(screen==='feed')return false;back();return true;};
 const posts = useMemo(()=>state.posts.slice().sort((a,b)=>b.createdAt-a.createdAt).slice(0,12).filter(p=>category==='Semua'||p.category===category).sort((a,b)=>sort==='Terbaru'?b.createdAt-a.createdAt:b.votes-a.votes),[state.posts,category,sort]);
 const post = state.posts.find(p=>p.id===selected) || null;
 const isOwnProfile = profileName===state.profile.username || profileName==='kamu';
 const receivedLikes = state.posts.reduce((total,p)=>total+(p.author===state.profile.username?p.votes:0)+p.comments.filter(c=>c.author===state.profile.username||c.author==='kamu').reduce((n,c)=>n+(c.likes||0),0),0);
 const patchPost = (id:string, patch:Partial<ForumPost>)=>setState(s=>({...s,posts:s.posts.map(p=>p.id===id?{...p,...patch}:p)}));
 const vote = (p:ForumPost)=>setState(s=>({...s,votes:s.votes.includes(p.id)?s.votes.filter(x=>x!==p.id):[...s.votes,p.id],posts:s.posts.map(x=>x.id===p.id?{...x,votes:Math.max(0,x.votes+(s.votes.includes(p.id)?-1:1))}:x)}));
 const generatePost = async ()=>{
  if(busy)return;
  setBusy(true);
  try{
   const generated:ForumPost[]=[];
   const usedAuthors=new Set(state.posts.map(p=>p.author.toLocaleLowerCase('id')));
   const fallbackTexts=[
    'Wah, aku paham maksudmu. Ada pengalaman lain yang mirip?',
    'Menarik juga sudut pandangnya. Semoga ada perkembangan baik!',
    'Kalau aku jadi kamu, mungkin juga bakal kepikiran hal itu.',
    'Setuju, hal kecil seperti ini kadang justru paling berkesan.'
   ];
   const cleanName=(value:any,fallback:string)=>String(value||fallback).trim().replace(/[_]+/g,' ').replace(/\s+/g,' ').slice(0,32)||fallback;
   const cleanText=(value:any,fallback:string,max=500)=>String(value||'').trim().slice(0,max)||fallback;
   const promptForBatch=(batchNumber:number)=>'Buat TEPAT 2 postingan baru untuk forum komunitas Indonesia (batch '+batchNumber+'/3). Setiap postingan punya topik berbeda dan terasa ditulis anggota komunitas sungguhan: menarik, random, lucu, relatable, kadang absurd, tidak clickbait. Pilih kategori dari: Barang Hilang, Curhat, Kehidupan, Pertemanan, Random. Setiap postingan harus punya penulis berbeda. Username 2-3 kata natural dipisahkan SPASI, tanpa underscore, camelCase, atau angka. Jangan gunakan username berikut: '+Array.from(usedAuthors).join(', ')+'. Setiap postingan wajib punya tepat 4 komentar utama dan setiap komentar tepat 2 reply. Tulis semua teks secara lengkap dan relevan. Balas HANYA JSON valid berbentuk {"posts":[{"category":"Curhat","title":"judul","body":"isi","author":"Kucing nakal","avatar":"🐈","comments":[{"author":"Pecinta senja","avatar":"🌻","text":"komentar","replies":[{"author":"Nama Dua Kata","avatar":"🐈","text":"reply"},{"author":"Nama Tiga Kata","avatar":"☕","text":"reply"}]}]}]}. Objek comments harus berisi 4 item; setiap replies berisi 2 item.';
   for(let batch=1;batch<=3;batch++){
    const raw=await forumGenerate({...state.settings.api,maxTokens:8000},promptForBatch(batch));
    const data=parseAiJson<any>(raw);
    if(!Array.isArray(data.posts)||data.posts.length!==2)throw new Error('Batch '+batch+' gagal: AI harus mengembalikan tepat 2 postingan. Tidak ada postingan baru yang ditampilkan.');
    const batchPosts:ForumPost[]=data.posts.map((item:any,index:number)=>{
     if(!item||typeof item!=='object')throw new Error('Batch '+batch+' berisi data postingan yang tidak valid.');
     const author=cleanName(item.author,'Anggota Forum '+(batch*2-1+index));
     const title=cleanText(item.title,'Cerita baru dari anggota forum',120);
     const body=cleanText(item.body,'Ada cerita baru dari komunitas hari ini.',1200);
     const sourceComments=Array.isArray(item.comments)?item.comments.slice(0,4):[];
     while(sourceComments.length<4)sourceComments.push({});
     const comments:ForumComment[]=[];
     sourceComments.forEach((c:any,commentIndex:number)=>{
      const rootId=makeId();
      const rootAuthor=cleanName(c?.author,'Teman Forum '+(commentIndex+1));
      const rootText=cleanText(c?.text,fallbackTexts[commentIndex%fallbackTexts.length]);
      comments.push({id:rootId,author:rootAuthor,avatar:String(c?.avatar||'🙂').slice(0,120),text:rootText,createdAt:Date.now(),likes:Math.floor(Math.random()*46)+1});
      const sourceReplies=Array.isArray(c?.replies)?c.replies.slice(0,2):[];
      while(sourceReplies.length<2)sourceReplies.push({});
      sourceReplies.forEach((reply:any,replyIndex:number)=>{
       comments.push({
        id:makeId(),
        author:cleanName(reply?.author,'Teman Diskusi '+(replyIndex+1)),
        avatar:String(reply?.avatar||'🙂').slice(0,120),
        text:cleanText(reply?.text,replyIndex===0?'Aku ikut menyimak, semoga ada cerita lanjutannya.':'Setuju, menarik juga kalau dilihat dari sisi itu.'),
        createdAt:Date.now()+comments.length,
        parentId:rootId,
        replyToAuthor:rootAuthor,
        likes:Math.floor(Math.random()*36)+1
       });
      });
     });
     const categoryValue=CATEGORIES.includes(item.category)&&item.category!=='Semua'?item.category:'Random';
     usedAuthors.add(author.toLocaleLowerCase('id'));
     comments.forEach(c=>usedAuthors.add(c.author.toLocaleLowerCase('id')));
     return{id:makeId(),author,avatar:String(item.avatar||'🙂').slice(0,8),category:categoryValue,title,body,createdAt:Date.now()-(batch*2-2+index)*60000,votes:Math.floor(Math.random()*18),comments};
    });
    generated.push(...batchPosts);
   }
   if(generated.length!==6)throw new Error('Generate belum menghasilkan 6 postingan lengkap.');
   setState(s=>{const all=[...s.posts,...generated].sort((a,b)=>a.createdAt-b.createdAt);const latest=all.slice(-12);const protectedOlder=all.filter(p=>s.bookmarks.includes(p.id)||s.historyPostIds.includes(p.id)).filter(p=>!latest.some(x=>x.id===p.id));const retained=[...latest,...protectedOlder];const retainedIds=new Set(retained.map(p=>p.id));return {...s,posts:retained,votes:s.votes.filter(id=>retainedIds.has(id)),readPostIds:s.readPostIds.filter(id=>retainedIds.has(id)),historyPostIds:s.historyPostIds.filter(id=>retainedIds.has(id)),newPostIds:generated.map(p=>p.id)};});
   setCategory('Semua');
   setSort('Terbaru');
   setSelected(null);
   setScreen('feed');
  }catch(e){
   window.alert('Generate postingan gagal: '+(e instanceof Error?e.message:'Kesalahan API')+' Feed lama tetap dipertahankan.');
  }finally{
   setBusy(false);
  }
 };
 const generateInitialComments = async (created:ForumPost,apiConfig:ForumApiConfig)=>{
  const usedAuthors=new Set<string>([state.profile.username.toLocaleLowerCase('id'),'kamu']);
  state.posts.forEach(p=>{usedAuthors.add(p.author.toLocaleLowerCase('id'));p.comments.forEach(c=>usedAuthors.add(c.author.toLocaleLowerCase('id')));});
  let added=0;
  try{
   while(added<10){
    const existing=created.comments.map(c=>c.text).join(' | ');
    const prompt='Buat SATU komentar untuk postingan forum komunitas Indonesia berikut. Ini komentar ke-'+(added+1)+' dari 10. Pahami judul, isi, dan kategori; tanggapi detail spesifik. Buat karakter akun terasa berbeda-beda: ada yang ceplas-ceplos, observatif, kalem, kritis, suportif, sedikit usil, atau punya pengalaman relevan. Variasikan panjang kalimat dan pembuka. Humor boleh spontan dan cerdas jika konteks cocok, jangan dipaksakan. Hindari kalimat template, pujian kosong, nasihat generik, dan pengulangan. Jangan mengulang komentar sebelumnya. Username 2-3 kata natural, tanpa underscore, camelCase, atau angka. Username yang sudah dipakai: '+Array.from(usedAuthors).join(', ')+'. Komentar sebelumnya: '+(existing||'belum ada')+'. Postingan: Judul: '+created.title+'. Kategori: '+created.category+'. Isi: '+created.body+'. Balas HANYA JSON valid: {"comments":[{"author":"Nama Akun","avatar":"emoji","text":"isi komentar"}]}. Array wajib tepat SATU objek.';
    const raw=await forumGenerateWithRetry({...apiConfig,maxTokens:512},prompt,'comments');
    const data=parseAiJson<any>(raw);
    const item=Array.isArray(data.comments)?data.comments[0]:null;
    const author=String(item?.author||'').trim().replace(/[_]+/g,' ').replace(/\s+/g,' ').slice(0,32);
    const text=String(item?.text||'').trim().slice(0,500);
    const normalizedAuthor=author.toLocaleLowerCase('id');
    const normalizedText=text.toLocaleLowerCase('id').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(!author||!text||data.comments.length!==1||usedAuthors.has(normalizedAuthor)||created.comments.some(existing=>existing.text.toLocaleLowerCase('id').replace(/[^\p{L}\p{N}]+/gu,' ').trim()===normalizedText)){
     await new Promise(resolve=>setTimeout(resolve,1200));
     continue;
    }
    usedAuthors.add(normalizedAuthor);
    const comment:ForumComment={id:makeId(),author,avatar:String(item?.avatar||'🙂').slice(0,120),text,createdAt:Date.now(),likes:Math.floor(Math.random()*36)+1,ai:true};
    created.comments=[...created.comments,comment];
    setState(s=>({...s,posts:s.posts.map(p=>p.id===created.id?{...p,comments:[...p.comments,comment]}:p)}));
    added++;
    if(added<10)await new Promise(resolve=>setTimeout(resolve,1200));
   }
  }catch(e){
   window.alert('Postingan sudah terbit. Komentar AI berhasil dibuat '+added+'/10. Proses berhenti karena: '+(e instanceof Error?e.message:'Kesalahan API')+'.');
  }
 };
 const createPost = ()=>{
  const title=draftTitle.trim(),body=draftBody.trim();
  if(!title||!body||busy)return;
  const created:ForumPost={id:makeId(),author:state.profile.username,avatar:state.profile.avatar,category:draftCategory,title,body,createdAt:Date.now(),votes:0,comments:[]};
  setState(s=>{const all=[...s.posts,created].sort((a,b)=>a.createdAt-b.createdAt);const latest=all.slice(-12);const protectedOlder=all.filter(p=>s.bookmarks.includes(p.id)||s.historyPostIds.includes(p.id)).filter(p=>!latest.some(x=>x.id===p.id));const retained=[...latest,...protectedOlder];const ids=new Set(retained.map(p=>p.id));return {...s,posts:retained,votes:s.votes.filter(id=>ids.has(id)),readPostIds:s.readPostIds.filter(id=>ids.has(id)),historyPostIds:s.historyPostIds.filter(id=>ids.has(id)),newPostIds:[created.id,...s.newPostIds].slice(0,6)};});
  setDraftTitle('');
  setDraftBody('');
  navigate('feed');

 };
 const generateAiReplyChain = async (targetPost:ForumPost,userComment:ForumComment,target:ForumComment,apiConfig:ForumApiConfig)=>{
  const isOwnPost=targetPost.author===state.profile.username||targetPost.author==='kamu';
  if(isOwnPost||(!target.ai&&target.author===state.profile.username)||target.author==='kamu')return;
  const avatarByAuthor=new Map<string,string>();
  state.posts.forEach(p=>{
   avatarByAuthor.set(p.author,p.avatar);
   p.comments.forEach(c=>avatarByAuthor.set(c.author,c.avatar));
  });
  const memberAuthors=Array.from(avatarByAuthor.keys()).filter(name=>name&&name!==state.profile.username&&name!=='kamu'&&name!==target.author);
  for(let i=memberAuthors.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [memberAuthors[i],memberAuthors[j]]=[memberAuthors[j],memberAuthors[i]];
  }
  const otherCount=Math.min(memberAuthors.length,Math.random()<0.5?2:3);
  if(otherCount<2)return;
  const selectedOthers=memberAuthors.slice(0,otherCount);
  const expectedAuthors=[target.author,...selectedOthers];
  const styles=[
   'Gaya santai dan spontan; boleh memakai humor ringan jika nyambung.',
   'Gaya observatif; tanggapi detail spesifik yang mungkin terlewat.',
   'Gaya suportif tetapi tidak berlebihan; berikan respons yang terasa tulus.',
   'Gaya kritis namun ramah; boleh punya sudut pandang berbeda.',
   'Gaya penasaran; ajukan pertanyaan lanjutan yang relevan.',
   'Gaya ceplas-ceplos tetapi tetap sopan dan masuk akal.'
  ];
  const shuffledStyles=[...styles].sort(()=>Math.random()-0.5);
  const styleInstructions=expectedAuthors.map((author,index)=>author+': '+shuffledStyles[index%shuffledStyles.length]).join('\n');
  const prompt='Buat tepat '+expectedAuthors.length+' BALASAN KOMENTAR yang terdengar seperti percakapan alami di forum komunitas Indonesia. Konteks postingan oleh '+targetPost.author+': "'+targetPost.title+'" — '+targetPost.body+'. Komentar pengguna yang harus dijawab langsung: "'+userComment.text+'".\nURUTAN WAJIB: balasan pertama harus ditulis oleh akun "'+target.author+'" karena pengguna sedang membalas komentar akun tersebut. Setelah itu, masing-masing akun berikut memberi satu balasan langsung terhadap komentar pengguna yang sama: '+selectedOthers.join(', ')+'. Gunakan nama akun persis seperti daftar dan urutan tersebut.\nSEMUA balasan menjawab komentar pengguna "'+userComment.text+'" secara langsung, bukan membalas balasan sebelumnya. Setiap balasan harus relevan dengan isi komentar pengguna dan konteks postingan. Buat isi yang benar-benar beragam: sudut pandang, maksud, panjang, pembuka, dan pilihan katanya berbeda. Jangan mengulang ide, frasa, pola persetujuan, atau nasihat yang sama. Boleh setuju, tidak setuju dengan alasan, berbagi pengalaman, bercanda, memberi informasi, atau bertanya—pilih yang paling masuk akal untuk konteksnya. Hindari pujian kosong, jawaban generik, dan kalimat template. Setiap akun punya gaya berbeda:\n'+styleInstructions+'\nPanjang 1–3 kalimat per balasan. Jangan menulis komentar tambahan atau mengubah username. Keluarkan HANYA JSON valid dengan bentuk {"comments":[{"author":"username","avatar":"emoji","text":"isi balasan"}]}. Array harus tepat '+expectedAuthors.length+' objek dan sesuai urutan akun di atas.';
  let items:any[]=[];
  let lastError:unknown;
  for(let attempt=0;attempt<3;attempt++){
   try{
    const raw=await forumGenerate({...apiConfig,maxTokens:1800},prompt,'comments');
    const data=parseAiJson<any>(raw);
    const generated=Array.isArray(data?.comments)?data.comments:[];
    const normalizedTexts=generated.map((item:any)=>String(item?.text||'').toLocaleLowerCase('id').replace(/[^\p{L}\p{N}]+/gu,' ').trim());
    const valid=generated.length===expectedAuthors.length&&generated.every((item:any,index:number)=>{
     const author=String(item?.author||'').trim().replace(/[_]+/g,' ').replace(/\s+/g,' ').slice(0,32);
     const text=String(item?.text||'').trim();
     return author===expectedAuthors[index]&&text.length>=8&&text.length<=500&&normalizedTexts[index]&&normalizedTexts.indexOf(normalizedTexts[index])===index;
    });
    if(valid){items=generated;break;}
    lastError=new Error('Format atau urutan balasan AI tidak sesuai.');
   }catch(error){lastError=error;}
   if(attempt<2)await new Promise(resolve=>setTimeout(resolve,900));
  }
  if(items.length!==expectedAuthors.length)throw lastError instanceof Error?lastError:new Error('AI tidak menghasilkan balasan yang valid.');
  const replies:ForumComment[]=items.map((item:any,index:number)=>({
   id:makeId(),
   author:expectedAuthors[index],
   avatar:String(item?.avatar||avatarByAuthor.get(expectedAuthors[index])||target.avatar||'🙂').slice(0,120),
   text:String(item.text).trim().slice(0,500),
   createdAt:Date.now()+index,
   parentId:userComment.id,
   replyToAuthor:userComment.author,
   likes:Math.floor(Math.random()*24)+1,
   ai:true
  }));
  setState(s=>({...s,posts:s.posts.map(p=>p.id===targetPost.id?{...p,comments:[...p.comments,...replies]}:p)}));
 };
 const addComment = async ()=>{
  if(!post||!commentText.trim()||busy)return;
  const text=commentText.trim();
  const target=replyTarget?post.comments.find(c=>c.id===replyTarget.id):undefined;
  const comment:ForumComment={id:makeId(),author:state.profile.username,avatar:state.profile.avatar,text,createdAt:Date.now(),likes:Math.floor(Math.random()*8),...(target?{parentId:target.id,replyToAuthor:target.author}:{})};
  setState(s=>({...s,posts:s.posts.map(p=>p.id===post.id?{...p,comments:[...p.comments,comment]}:p)}));
  setCommentText('');
  setReplyTarget(null);
  if(!target||post.author===state.profile.username||post.author==='kamu'||(target.author===state.profile.username||target.author==='kamu')||!state.settings.aiComments||!state.settings.api.enabled)return;
  const apiConfig={...state.settings.api};
  setBusy(true);
  aiCommentQueue.current=aiCommentQueue.current.catch(()=>{}).then(()=>generateAiReplyChain(post,comment,target,apiConfig));
  try{
   await aiCommentQueue.current;
  }catch(e){
   window.alert('Balasan AI gagal: '+(e instanceof Error?e.message:'Kesalahan API'));
  }finally{
   setBusy(false);
  }
 };
 const openFriendChat = async (username:string, avatar:string, contextPost:ForumPost) => {
  setBusy(true);
  try {
   const existing=state.friends.find(f=>f.username===username);
   let char:CharacterProfile|undefined=existing?characters.find(c=>c.id===existing.characterId):undefined;
   if(!char){char=await addCharacter();const prompt='Kamu adalah '+username+', pengguna virtual Forum SullyOS. Avatar: '+avatar+'. Kamu adalah teman online yang punya kepribadian konsisten, berbicara santai dalam bahasa Indonesia, tidak mengaku sebagai AI, dan mengingat konteks forum berikut: '+contextPost.title+'. '+contextPost.body+'. Saat chat dimulai, sapa pengguna secara natural dan singgung konteks postingan tersebut. Jangan mengarang bahwa kamu manusia sungguhan di dunia nyata.';await updateCharacter(char.id,{name:username,description:'Teman virtual dari Forum SullyOS.',systemPrompt:prompt});setState(s=>({...s,friends:[...s.friends,{characterId:char!.id,username,avatar}]}));}
   setActiveCharacterId(char.id);openApp(AppID.Chat);
  } catch { window.alert('Gagal menambahkan teman. Coba lagi.'); } finally {setBusy(false);}
 };
 
 const toggleBookmark=(id:string)=>setState(s=>({...s,bookmarks:s.bookmarks.includes(id)?s.bookmarks.filter(x=>x!==id):[...s.bookmarks,id]}));
 const clearOldPosts=()=>{const targets=[...state.posts].filter(p=>!state.bookmarks.includes(p.id)).sort((a,b)=>a.createdAt-b.createdAt).slice(0,10);if(!targets.length){window.alert('Tidak ada postingan lama yang bisa dibersihkan.');return;}if(!window.confirm('Hapus '+targets.length+' postingan paling lama yang tidak di-bookmark, termasuk komentar, balasan, dan vote terkait? Profil, teman, pengaturan, bookmark, dan data SullyOS lainnya tidak akan diubah.'))return;const ids=new Set(targets.map(p=>p.id));setState(s=>({...s,posts:s.posts.filter(p=>!ids.has(p.id)),votes:s.votes.filter(id=>!ids.has(id)),readPostIds:s.readPostIds.filter(id=>!ids.has(id)),historyPostIds:s.historyPostIds.filter(id=>!ids.has(id)),newPostIds:s.newPostIds.filter(id=>!ids.has(id))}));window.alert(targets.length+' postingan berhasil dibersihkan.');};
 const Header=({title,action}:{title:string;action?:React.ReactNode})=><div className="h-14 flex items-center justify-between px-4 border-b border-white/10 shrink-0"><button onClick={back} className="p-2 -ml-2 text-white/80"><ArrowLeft size={21}/></button><div className="font-semibold text-base">{title}</div><div className="w-8 flex justify-end">{action}</div></div>;
 const renderComment = (c:ForumComment, depth=0):React.ReactNode => { const children=post?.comments.filter(item=>item.parentId===c.id)||[]; const expanded=depth===0?!!viewReplies[c.id]:true; return <div key={c.id} className="relative"><div className="flex gap-3 px-4 pb-4"><button onClick={()=>{setProfileName(c.author==='kamu'?state.profile.username:c.author);navigate('profile',selected);}}><Avatar value={c.avatar}/></button><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><button onClick={()=>{setProfileName(c.author==='kamu'?state.profile.username:c.author);navigate('profile',selected);}} className="font-semibold text-sm">{c.author==='kamu'?state.profile.username:c.author}</button>{c.replyToAuthor&&<><span className="text-white/35 text-xs">▸</span><span className="text-white/45 text-xs">{c.replyToAuthor==='kamu'?state.profile.username:c.replyToAuthor}</span></>}<span className="ml-auto text-[10px] text-white/35">{relative(c.createdAt)}</span></div><p className="text-sm text-white/75 mt-1 leading-relaxed">{c.text}</p><div className="flex items-center gap-4 mt-2"><button onClick={()=>setState(s=>({...s,posts:s.posts.map(p=>p.id===post?.id?{...p,comments:p.comments.map(x=>x.id===c.id?{...x,likes:Math.max(0,(x.likes||0)+(x.likedByMe?-1:1)),likedByMe:!x.likedByMe}:x)}:p)}))} className={'inline-flex items-center gap-1 text-xs '+(c.likedByMe?'text-pink-400':'text-white/45')}><Heart size={14} weight={c.likedByMe?'fill':'regular'}/>{c.likes||0}</button><button onClick={()=>{setReplyTarget({id:c.id,author:c.author});setCommentText('');}} className="text-xs text-white/45 font-medium">Balas</button>{depth===0&&children.length>0&&<button onClick={()=>setViewReplies(s=>({...s,[c.id]:!s[c.id]}))} className="text-xs text-white/45 font-medium">{expanded?'Sembunyikan balasan':`Lihat balasan (${children.length})`}</button>}</div></div></div>{children.length>0&&expanded&&<div className={depth===0?"ml-10":depth===1?"ml-5":"ml-2.5"}>{children.map(child=>renderComment(child,depth+1))}</div>}</div>; };

 const topSafePadding = 'max(12px, var(--chrome-top))';
 return <div data-statusbar-tone="light" className="h-full w-full flex flex-col bg-[#090a0d] text-white overflow-hidden">
  <style>{'[data-statusbar-tone="light"] *{scrollbar-width:none;-ms-overflow-style:none}[data-statusbar-tone="light"] *::-webkit-scrollbar{display:none;width:0;height:0}'}</style>
  <div className="min-h-0 flex-1 flex flex-col overflow-hidden" style={{paddingTop:topSafePadding}}>
  {screen==='feed'&&<><div className="h-14 px-4 flex items-center justify-between border-b border-white/10"><div className="font-bold text-xl tracking-wide">Forum</div><div className="flex items-center gap-2"><span className="rounded-full bg-white/10 px-3 py-1 text-xs">✦ 2</span><button onClick={generatePost} disabled={busy||!state.settings.api.enabled||!state.settings.api.apiKey.trim()||!state.settings.api.model.trim()} title="Generate postingan anggota Forum" className="rounded-full bg-white/10 px-3 py-2 text-xs disabled:opacity-40">{busy?'Membuat...':'✦ Generate'}</button><button onClick={()=>navigate('settings')} className="p-2"><GearSix size={21}/></button></div></div>
   <div className={'overflow-hidden border-b border-white/10 transition-all duration-200 ease-out '+(feedControlsVisible?'max-h-32 opacity-100 translate-y-0':'max-h-0 opacity-0 -translate-y-2 pointer-events-none')}><div className="forum-category-scroll flex gap-2 overflow-x-auto px-3 py-3">{CATEGORIES.map(c=><button key={c} onClick={()=>setCategory(c)} className={'whitespace-nowrap rounded-full px-3 py-1.5 text-xs '+(category===c?'bg-white text-black':'bg-white/10 text-white/70')}>{c}</button>)}</div></div>
   <div className="flex justify-end px-4 py-2"><select value={sort} onChange={e=>setSort(e.target.value as any)} className="bg-transparent text-xs text-white/70 outline-none"><option className="bg-[#111]">Terbaru</option><option className="bg-[#111]">Terpopuler</option></select></div>
   <div ref={feedScrollRef} onScroll={e=>{const top=e.currentTarget.scrollTop;feedScrollPosition.current=top;setFeedControlsVisible(top<=1);}} className="flex-1 overflow-y-auto pb-24">{posts.map(p=><article key={p.id} className="px-4 py-4 border-b border-white/10"><div className="flex items-center gap-2"><button onClick={()=>{setProfileName(p.author==='kamu'?state.profile.username:p.author);navigate('profile',p.id);}}><Avatar value={p.author==='kamu'?state.profile.avatar:p.avatar}/></button><button onClick={()=>{setProfileName(p.author);navigate('profile',p.id);}} className="font-semibold text-sm">{p.author==='kamu'?state.profile.username:p.author}</button><span className="rounded-full bg-white/10 px-2 py-1 text-[10px] text-white/65">{p.category}</span>{state.newPostIds.includes(p.id)&&<span className="rounded-full bg-emerald-500/15 text-emerald-300 px-2 py-1 text-[10px]">Baru</span>}{!state.readPostIds.includes(p.id)&&<span className="w-1.5 h-1.5 rounded-full bg-sky-400" title="Belum dibaca"/>}<span className="ml-auto text-[10px] text-white/40">{relative(p.createdAt)}</span></div><button onClick={()=>openPost(p.id)} className="text-left block w-full mt-3"><div className="font-semibold text-[15px] leading-snug">{p.title}</div><p className="mt-1 text-sm leading-relaxed text-white/65 line-clamp-2">{p.body}</p></button><div className="flex items-center gap-2 mt-3"><button onClick={()=>toggleBookmark(p.id)} className={'flex items-center gap-1 rounded-full px-3 py-1.5 text-xs '+(state.bookmarks.includes(p.id)?'bg-amber-300 text-black':'bg-white/10 text-white/75')}>{state.bookmarks.includes(p.id)?'★ Tersimpan':'☆ Simpan'}</button><button onClick={()=>vote(p)} className={'flex items-center gap-1 rounded-full px-3 py-1.5 text-xs '+(state.votes.includes(p.id)?'bg-white text-black':'bg-white/10 text-white/75')}><ArrowUp size={14}/>{p.votes}</button><button onClick={()=>openPost(p.id)} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/75"><ChatCircle size={14}/>{p.comments.length}</button></div></article>)}</div>
   <button onClick={()=>navigate('compose')} className="absolute bottom-7 right-5 w-14 h-14 rounded-full bg-white text-black shadow-xl flex items-center justify-center"><Plus size={27}/></button></>}
  {screen==='detail'&&post&&<><Header title="Detail postingan" action={<button onClick={()=>{if(navigator.share)navigator.share({title:post.title,text:post.body}).catch(()=>{});else navigator.clipboard?.writeText(post.title+'\n'+post.body);}}><ShareNetwork size={20}/></button>}/><div className="flex-1 overflow-y-auto"><div className="p-4 border-b border-white/10"><div className="flex items-center gap-2"><Avatar value={post.avatar}/><div><div className="font-semibold text-sm">{post.author}</div><div className="text-xs text-white/40">{post.category} · {relative(post.createdAt)}</div></div></div><h2 className="text-lg font-bold mt-4">{post.title}</h2><p className="text-sm leading-relaxed text-white/75 mt-2 whitespace-pre-wrap">{post.body}</p><div className="flex gap-2 mt-4"><button onClick={()=>vote(post)} className="rounded-full bg-white/10 px-3 py-2 text-xs flex items-center gap-1"><ArrowUp size={14}/>{post.votes}</button><span className="rounded-full bg-white/10 px-3 py-2 text-xs">{post.comments.length} komentar</span></div></div><div className="px-4 py-4 font-semibold text-sm">Komentar ({post.comments.length})</div>{post.comments.filter(c=>!c.parentId).map(c=>renderComment(c))}</div><div className="p-3 border-t border-white/10">{replyTarget&&<div className="flex items-center justify-between px-2 pb-2 text-xs text-white/55"><span>Membalas <b className="text-white/80">{replyTarget.author}</b></span><button onClick={()=>setReplyTarget(null)} className="text-white/45">Batal ×</button></div>}<div className="flex gap-2"><input value={commentText} onChange={e=>setCommentText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addComment()} placeholder={replyTarget?'Balas komentar '+replyTarget.author+'...':'Tulis komentar...'} className="flex-1 rounded-full bg-white/10 px-4 py-3 text-sm outline-none"/><button onClick={addComment} disabled={busy} className="rounded-full bg-white text-black px-4 text-xs font-semibold disabled:opacity-50">{busy?'...':'Kirim ✦2'}</button></div></div></>}
   {screen==='profile'&&<>
    <Header title={profileName}/>
    <div className="flex-1 overflow-y-auto p-5">
     <div className="flex flex-col items-center pt-5">
      <div className="w-24 h-24 rounded-full bg-white/10 flex items-center justify-center text-5xl overflow-hidden">
       <Avatar value={isOwnProfile?state.profile.avatar:(state.posts.find(p=>p.author===profileName)?.avatar||'🙂')}/>
      </div>
      <div className="font-bold text-lg mt-3">{isOwnProfile?state.profile.username:profileName}</div>
      <div className="flex gap-7 mt-4 text-center">
       <div><div className="font-bold text-lg">{isOwnProfile?state.profile.followers:Math.floor(profileName.length*37+91)}</div><div className="text-xs text-white/45">Pengikut</div></div>
       <div><div className="font-bold text-lg">{isOwnProfile?receivedLikes:state.posts.filter(p=>p.author===profileName).reduce((n,p)=>n+p.votes,0)+state.posts.reduce((n,p)=>n+p.comments.filter(c=>c.author===profileName).reduce((x,c)=>x+(c.likes||0),0),0)}</div><div className="text-xs text-white/45">Likes diterima</div></div>
      </div>
      {isOwnProfile ? <div className="w-full mt-5 space-y-3">
       <label className="block text-xs text-white/55">Username</label>
       <input value={state.profile.username} onChange={e=>{const username=e.target.value.replace(/[_]+/g,' ').replace(/\s+/g,' ').slice(0,32);setProfileName(username);setState(s=>({...s,profile:{...s.profile,username}}));}} className="w-full rounded-xl bg-white/10 p-3 text-sm outline-none"/>
       <label className="block text-xs text-white/55">Foto profil</label>
       <input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>setState(s=>({...s,profile:{...s.profile,avatar:String(reader.result||s.profile.avatar)}}));reader.readAsDataURL(file);}} className="w-full text-xs text-white/65"/>
       <div className="text-xs text-white/35">Foto disimpan di perangkat ini.</div>
      </div> : <div className="flex gap-2 mt-5">
       <button disabled={busy} onClick={()=>{const p=state.posts.find(x=>x.id===selected)||state.posts[0];if(p)openFriendChat(profileName,state.posts.find(x=>x.author===profileName)?.avatar||'🙂',p);}} className="rounded-full bg-white text-black px-5 py-2 text-sm font-semibold disabled:opacity-50"><UserPlus size={15} className="inline mr-1"/>Tambah teman</button>
       <button onClick={()=>setState(s=>({...s,friends:s.friends.filter(f=>f.username!==profileName)}))} className="rounded-full border border-red-400 text-red-300 px-4 py-2 text-sm"><UserMinus size={15} className="inline mr-1"/>Hapus dari forum</button>
      </div>}
     </div>
     <div className="mt-8 flex border-b text-sm"><span className="py-3 border-b-2 border-white">Postingan</span></div>
     {state.posts.filter(p=>p.author===profileName || (profileName===state.profile.username&&p.author==='kamu')).map(p=><button key={p.id} onClick={()=>{openPost(p.id);}} className="block w-full text-left py-4 border-b border-white/10"><div className="font-semibold text-sm">{p.title}</div><div className="text-xs text-white/45 mt-1">{p.category} · {p.votes} likes</div></button>)}
    </div>
   </>}
  {screen==='compose'&&<><Header title="Buat postingan"/><div className="p-4 flex flex-col gap-4"><select value={draftCategory} onChange={e=>setDraftCategory(e.target.value)} className="bg-white/10 rounded-xl p-3 text-sm"><option>Curhat</option>{CATEGORIES.filter(c=>c!=='Semua'&&c!=='Curhat').map(c=><option key={c}>{c}</option>)}</select><input value={draftTitle} onChange={e=>setDraftTitle(e.target.value)} placeholder="Judul postingan" className="bg-white/10 rounded-xl p-3 text-sm outline-none"/><textarea value={draftBody} onChange={e=>setDraftBody(e.target.value)} placeholder="Ceritakan sesuatu..." rows={7} className="bg-white/10 rounded-xl p-3 text-sm outline-none resize-none"/><button onClick={createPost} disabled={busy||!draftTitle.trim()||!draftBody.trim()} className="bg-white text-black rounded-full py-3 font-semibold disabled:opacity-40">'Publikasikan'</button></div></>}
  {screen==='settings'&&<><Header title="Pengaturan Forum"/><div className="flex-1 overflow-y-auto p-4 space-y-4"><div className="rounded-xl bg-white/5 p-4 space-y-3"><div className="font-semibold text-sm">API AI Forum</div><p className="text-xs text-white/50">Konfigurasi ini terpisah dari API global SullyOS. API Key disimpan di penyimpanan lokal perangkat ini.</p><label className="block text-xs text-white/60">Provider</label><select value={state.settings.api.provider} onChange={e=>{const provider=e.target.value as ForumApiConfig['provider'];const defaults:Record<string,{baseUrl:string;model:string}>={openai:{baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini'},gemini:{baseUrl:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-2.0-flash'},anthropic:{baseUrl:'https://api.anthropic.com/v1',model:'claude-3-5-haiku-latest'},openrouter:{baseUrl:'https://openrouter.ai/api/v1',model:'google/gemini-2.0-flash-exp:free'},custom:{baseUrl:'',model:''}};setState(s=>({...s,settings:{...s.settings,api:{...s.settings.api,provider,...defaults[provider]}}}));}} className="w-full rounded-xl bg-[#17191e] p-3 text-sm"><option value="openai">OpenAI</option><option value="gemini">Gemini</option><option value="anthropic">Anthropic</option><option value="openrouter">OpenRouter</option><option value="custom">Custom API (OpenAI-compatible)</option></select><label className="block text-xs text-white/60">API Key</label><input type="password" autoComplete="off" value={state.settings.api.apiKey} onChange={e=>setState(s=>({...s,settings:{...s.settings,api:{...s.settings.api,apiKey:e.target.value}}}))} placeholder="Masukkan API Key" className="w-full rounded-xl bg-white/10 p-3 text-sm outline-none"/><label className="block text-xs text-white/60">Base URL</label><input value={state.settings.api.baseUrl} onChange={e=>setState(s=>({...s,settings:{...s.settings,api:{...s.settings.api,baseUrl:e.target.value}}}))} placeholder="https://..." className="w-full rounded-xl bg-white/10 p-3 text-sm outline-none"/><label className="block text-xs text-white/60">Model</label><input value={state.settings.api.model} onChange={e=>setState(s=>({...s,settings:{...s.settings,api:{...s.settings.api,model:e.target.value}}}))} placeholder="Nama model" className="w-full rounded-xl bg-white/10 p-3 text-sm outline-none"/><label className="flex items-center justify-between text-sm"><span>Aktifkan API AI Forum (konten & komentar)</span><input type="checkbox" checked={state.settings.api.enabled} onChange={e=>setState(s=>({...s,settings:{...s.settings,api:{...s.settings.api,enabled:e.target.checked}}}))}/></label><button onClick={async()=>{setBusy(true);try{await forumGenerate({...state.settings.api,enabled:true},'Balas hanya dengan: koneksi berhasil');window.alert('Koneksi API berhasil.');}catch(e){window.alert('Test API gagal: '+(e instanceof Error?e.message:'Kesalahan API'));}finally{setBusy(false);}}} disabled={busy||!state.settings.api.apiKey.trim()||!state.settings.api.model.trim()} className="w-full rounded-full bg-white text-black py-3 text-sm font-semibold disabled:opacity-40">{busy?'Menguji...':'Test Connection'}</button></div><div className="rounded-xl bg-white/5 p-4"><div className="font-semibold text-sm">Komentar komunitas</div><p className="text-xs text-white/50 mt-1">Balasan otomatis hanya dibuat melalui API yang kamu konfigurasi di atas.</p><label className="flex items-center justify-between mt-4 text-sm"><span>Aktifkan komentar otomatis</span><input type="checkbox" checked={state.settings.aiComments} onChange={e=>setState(s=>({...s,settings:{...s.settings,aiComments:e.target.checked}}))}/></label></div><button onClick={()=>navigate('friends')} className="w-full rounded-xl bg-white/5 p-4 text-left text-sm">Teman Forum <span className="float-right text-white/50">{state.friends.length} →</span></button><div className="grid grid-cols-2 gap-2"><button onClick={()=>navigate('bookmarks')} className="rounded-xl bg-white/5 p-4 text-left text-sm">Tersimpan <span className="block text-xs text-white/45 mt-1">{state.bookmarks.length} postingan →</span></button><button onClick={()=>navigate('history')} className="rounded-xl bg-white/5 p-4 text-left text-sm">Riwayat Dibaca <span className="block text-xs text-white/45 mt-1">{state.historyPostIds.length} postingan →</span></button></div><div className="rounded-xl bg-white/5 p-4 space-y-3"><div className="font-semibold text-sm">Penyimpanan Forum</div><p className="text-xs text-white/55">Bersihkan hingga 10 postingan paling lama yang tidak di-bookmark. Komentar, balasan, dan vote terkait ikut dihapus. Data profil, teman, pengaturan, serta bookmark tetap dipertahankan.</p><button onClick={clearOldPosts} className="w-full rounded-full border border-red-400/50 text-red-300 py-3 text-sm font-semibold">Bersihkan Penyimpanan (maks. 10 postingan)</button></div><div className="text-xs text-amber-200/70">Posting otomatis 6 jam belum aktif; memerlukan backend terjadwal dan penyimpanan feed bersama.</div></div></>}
  {screen==='bookmarks'&&<><Header title="Postingan Tersimpan"/><div className="flex-1 overflow-y-auto">{state.posts.filter(p=>state.bookmarks.includes(p.id)).sort((a,b)=>b.createdAt-a.createdAt).map(p=><article key={p.id} className="p-4 border-b border-white/10"><button onClick={()=>openPost(p.id)} className="block text-left w-full"><div className="font-semibold text-sm">{p.title}</div><div className="text-xs text-white/45 mt-1">{p.author} · {p.category}</div><p className="text-xs text-white/60 mt-2 line-clamp-2">{p.body}</p></button><button onClick={()=>toggleBookmark(p.id)} className="text-xs text-amber-300 mt-2">Hapus bookmark</button></article>)}</div></>}
  {screen==='history'&&<><Header title="Riwayat Dibaca"/><div className="flex-1 overflow-y-auto">{state.historyPostIds.map(id=>state.posts.find(p=>p.id===id)).filter((p):p is ForumPost=>!!p).map(p=><button key={p.id} onClick={()=>openPost(p.id)} className="block w-full text-left p-4 border-b border-white/10"><div className="font-semibold text-sm">{p.title}</div><div className="text-xs text-white/45 mt-1">{p.author} · {p.category}</div></button>)}</div></>}
  {screen==='friends'&&<><Header title="Teman Forum"/><div className="flex-1 overflow-y-auto">{state.friends.map(f=><div key={f.characterId} className="p-4 border-b border-white/10 flex items-center gap-3"><Avatar value={f.avatar}/><div className="flex-1 font-semibold text-sm">{f.username}</div><button onClick={()=>{setActiveCharacterId(f.characterId);openApp(AppID.Chat);}} className="rounded-full bg-white text-black px-4 py-2 text-xs">Pesan</button><button onClick={()=>setState(s=>({...s,friends:s.friends.filter(x=>x.characterId!==f.characterId)}))} className="text-red-300 text-xs">Hapus</button></div>)}</div></>}
 </div>
 </div>;
}
