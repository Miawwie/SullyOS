import React, { useEffect, useMemo, useState } from 'react';

type Row = { id: string; title: string; detail?: string; done?: boolean; amount?: number; date?: string };
const STORE = 'sully_lilium_apps_v1';
function useRows(key: string, initial: Row[] = []) {
  const [rows, setRows] = useState<Row[]>(() => {
    try { const raw = localStorage.getItem(`${STORE}:${key}`); return raw ? JSON.parse(raw) : initial; }
    catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(`${STORE}:${key}`, JSON.stringify(rows)); } catch {} }, [key, rows]);
  const add = (row: Omit<Row, 'id'>) => setRows(old => [{ ...row, id: `${Date.now()}-${Math.random()}` }, ...old]);
  const patch = (id: string, changes: Partial<Row>) => setRows(old => old.map(r => r.id === id ? { ...r, ...changes } : r));
  const remove = (id: string) => setRows(old => old.filter(r => r.id !== id));
  return { rows, add, patch, remove };
}
const inputClass = 'w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-800 outline-none focus:border-rose-300';
const buttonClass = 'rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white active:scale-[.98]';
const cardClass = 'rounded-3xl border border-stone-100 bg-white p-4 shadow-sm';
function Page({ title, subtitle, children, tint = 'from-rose-50 to-orange-50' }: { title: string; subtitle: string; children: React.ReactNode; tint?: string }) {
  return <main className={`h-full min-h-0 overflow-y-auto bg-gradient-to-b ${tint} px-4 pb-24 pt-6 text-stone-800`}>
    <header className="mb-5"><div className="text-[10px] font-bold uppercase tracking-[.22em] text-stone-400">SullyOS · Lilium Apps</div><h1 className="mt-2 text-2xl font-black">{title}</h1><p className="mt-1 text-sm text-stone-500">{subtitle}</p></header>
    {children}
    <p className="mt-8 text-center text-[10px] text-stone-400">Data tersimpan di perangkat ini</p>
  </main>;
}
function ListEditor({ rows, add, patch, remove, placeholder = 'Tambah catatan...' }: { rows: Row[]; add: (row: Omit<Row,'id'>) => void; patch: (id:string, changes:Partial<Row>)=>void; remove:(id:string)=>void; placeholder?:string }) {
  const [value,setValue]=useState('');
  return <section className="space-y-3">
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(value.trim()){add({title:value.trim()});setValue('');}}}>
      <input className={inputClass} value={value} onChange={e=>setValue(e.target.value)} placeholder={placeholder}/>
      <button className={buttonClass} type="submit">Tambah</button>
    </form>
    {rows.length===0?<div className={cardClass+' text-center text-sm text-stone-400'}>Belum ada data. Tambahkan item pertama.</div>:rows.map(row=><div key={row.id} className={cardClass+' flex items-center gap-3'}>
      <button onClick={()=>patch(row.id,{done:!row.done})} className={`h-6 w-6 shrink-0 rounded-full border ${row.done?'border-emerald-500 bg-emerald-500 text-white':'border-stone-300'}`}>{row.done?'✓':''}</button>
      <div className="min-w-0 flex-1"><div className={`text-sm font-semibold ${row.done?'text-stone-400 line-through':''}`}>{row.title}</div>{row.detail&&<div className="text-xs text-stone-400">{row.detail}</div>}</div>
      <button onClick={()=>remove(row.id)} className="px-2 text-xs text-rose-400">Hapus</button>
    </div>)}
  </section>;
}
export function HealthApp() {
  const {rows,add,patch,remove}=useRows('health');
  const [water,setWater]=useState(0);
  return <Page title="Kesehatan" subtitle="Catat kebiasaan dan kondisi harianmu.">
    <div className="mb-4 grid grid-cols-2 gap-3"><div className={cardClass}><div className="text-xs text-stone-400">Air putih hari ini</div><div className="my-2 text-2xl font-black">{water}/8 gelas</div><button className="text-xs font-bold text-rose-500" onClick={()=>setWater(v=>Math.min(8,v+1))}>＋ Tambah gelas</button></div><div className={cardClass}><div className="text-xs text-stone-400">Catatan tersimpan</div><div className="my-2 text-2xl font-black">{rows.length}</div><div className="text-xs text-stone-400">riwayat pribadi</div></div></div>
    <h2 className="mb-3 font-bold">Catatan kesehatan</h2><ListEditor rows={rows} add={add} patch={patch} remove={remove} placeholder="Contoh: tidur 7 jam, olahraga..."/>
  </Page>;
}
export function ShoppingApp() {
  const {rows,add,patch,remove}=useRows('shopping');
  const total=useMemo(()=>rows.filter(r=>!r.done).reduce((s,r)=>s+(r.amount||0),0),[rows]);
  const [name,setName]=useState(''); const [price,setPrice]=useState('');
  return <Page title="Belanja" subtitle="Daftar belanja, harga, dan barang yang sudah dibeli." tint="from-cyan-50 to-blue-50">
    <div className={cardClass+' mb-4'}><div className="text-xs text-stone-400">Perkiraan total belum dibeli</div><div className="mt-1 text-2xl font-black">Rp {total.toLocaleString('id-ID')}</div></div>
    <form className="mb-4 grid grid-cols-[1fr_100px_auto] gap-2" onSubmit={e=>{e.preventDefault();if(name.trim()){add({title:name.trim(),amount:Number(price)||0});setName('');setPrice('');}}}><input className={inputClass} value={name} onChange={e=>setName(e.target.value)} placeholder="Nama barang"/><input className={inputClass} value={price} onChange={e=>setPrice(e.target.value)} type="number" min="0" placeholder="Harga"/><button className={buttonClass}>+</button></form>
    <div className="space-y-3">{rows.map(r=><div key={r.id} className={cardClass+' flex items-center gap-3'}><input type="checkbox" checked={!!r.done} onChange={e=>patch(r.id,{done:e.target.checked})}/><div className="min-w-0 flex-1"><div className="font-semibold">{r.title}</div><div className="text-xs text-stone-400">Rp {(r.amount||0).toLocaleString('id-ID')}</div></div><button className="text-xs text-rose-400" onClick={()=>remove(r.id)}>Hapus</button></div>)}</div>
    {!rows.length&&<div className={cardClass+' text-center text-sm text-stone-400'}>Daftar belanja masih kosong.</div>}
  </Page>;
}
export function SmartHomeApp() {
  const defaults:Row[]=[{id:'lamp',title:'Lampu ruang tamu',detail:'Ruang tamu',done:true},{id:'ac',title:'Pendingin ruangan',detail:'Kamar tidur',done:false},{id:'tv',title:'Televisi',detail:'Ruang keluarga',done:false},{id:'fan',title:'Kipas angin',detail:'Kamar',done:false}];
  const {rows,patch}=useRows('smart-home',defaults);
  return <Page title="Rumah Pintar" subtitle="Panel kendali perangkat rumah. Perubahan disimpan sebagai simulasi lokal." tint="from-amber-50 to-orange-50">
    <div className="mb-4 rounded-3xl bg-stone-900 p-5 text-white"><div className="text-xs text-white/60">Status rumah</div><div className="mt-1 text-2xl font-black">{rows.filter(r=>r.done).length} perangkat aktif</div><div className="mt-2 text-xs text-white/60">Mode demonstrasi · belum terhubung ke Home Assistant</div></div>
    <div className="grid grid-cols-2 gap-3">{rows.map(r=><button key={r.id} onClick={()=>patch(r.id,{done:!r.done})} className={`${cardClass} text-left ${r.done?'border-amber-200 bg-amber-50':''}`}><div className="text-2xl">{r.id==='lamp'?'💡':r.id==='ac'?'❄️':r.id==='tv'?'📺':'🌀'}</div><div className="mt-3 font-bold">{r.title}</div><div className="text-xs text-stone-400">{r.detail}</div><div className={`mt-3 text-xs font-bold ${r.done?'text-emerald-600':'text-stone-400'}`}>{r.done?'MENYALA':'MATI'}</div></button>)}</div>
  </Page>;
}
export function MomentsApp() {
  const {rows,add,patch,remove}=useRows('moments');
  const [text,setText]=useState('');
  return <Page title="Momen" subtitle="Ruang untuk menyimpan cerita dan momen sehari-hari." tint="from-pink-50 to-rose-50">
    <form className={cardClass+' mb-4 space-y-3'} onSubmit={e=>{e.preventDefault();if(text.trim()){add({title:text.trim(),detail:new Date().toLocaleString('id-ID')});setText('');}}}><textarea className={inputClass+' min-h-24'} value={text} onChange={e=>setText(e.target.value)} placeholder="Apa yang ingin kamu ceritakan?"/><div className="flex justify-end"><button className={buttonClass}>Bagikan momen</button></div></form>
    <div className="space-y-3">{rows.map(r=><article key={r.id} className={cardClass}><div className="text-sm leading-relaxed">{r.title}</div><div className="mt-3 flex items-center justify-between text-xs text-stone-400"><span>{r.detail}</span><div className="flex gap-3"><button onClick={()=>patch(r.id,{amount:(r.amount||0)+1})}>♡ {r.amount||0}</button><button onClick={()=>remove(r.id)}>Hapus</button></div></div></article>)}</div>
    {!rows.length&&<div className={cardClass+' text-center text-sm text-stone-400'}>Belum ada momen yang dibagikan.</div>}
  </Page>;
}
export function CalendarApp() {
  const {rows,add,patch,remove}=useRows('calendar');
  const [title,setTitle]=useState(''); const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  return <Page title="Kalender" subtitle="Agenda dan pengingat pribadimu." tint="from-indigo-50 to-violet-50">
    <form className={cardClass+' mb-4 grid gap-2'} onSubmit={e=>{e.preventDefault();if(title.trim()){add({title:title.trim(),date,detail:new Date(date+'T00:00:00').toLocaleDateString('id-ID',{dateStyle:'long'})});setTitle('');}}}><input className={inputClass} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Nama kegiatan"/><input className={inputClass} type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className={buttonClass}>Simpan agenda</button></form>
    <div className="space-y-3">{[...rows].sort((a,b)=>(a.date||'').localeCompare(b.date||'')).map(r=><div key={r.id} className={cardClass+' flex items-center gap-3'}><button onClick={()=>patch(r.id,{done:!r.done})} className="text-xl">{r.done?'☑':'□'}</button><div className="flex-1"><div className="font-semibold">{r.title}</div><div className="text-xs text-stone-400">{r.detail}</div></div><button onClick={()=>remove(r.id)} className="text-xs text-rose-400">Hapus</button></div>)}</div>
    {!rows.length&&<div className={cardClass+' text-center text-sm text-stone-400'}>Belum ada agenda.</div>}
  </Page>;
}
export function KitchenApp() {
  const {rows,add,patch,remove}=useRows('kitchen');
  const [name,setName]=useState(''); const [qty,setQty]=useState('1');
  return <Page title="Dapur" subtitle="Kelola stok bahan makanan dan persediaan dapur." tint="from-orange-50 to-amber-50">
    <form className={cardClass+' mb-4 grid grid-cols-[1fr_80px_auto] gap-2'} onSubmit={e=>{e.preventDefault();if(name.trim()){add({title:name.trim(),detail:`${qty} unit`});setName('');setQty('1');}}}><input className={inputClass} value={name} onChange={e=>setName(e.target.value)} placeholder="Nama bahan"/><input className={inputClass} type="number" min="1" value={qty} onChange={e=>setQty(e.target.value)}/><button className={buttonClass}>+</button></form>
    <h2 className="mb-3 font-bold">Isi persediaan</h2><ListEditor rows={rows} add={add} patch={patch} remove={remove} placeholder="Tambah bahan atau catatan..."/>
    <div className={cardClass+' mt-4'}><div className="font-bold">Ide menu sederhana</div><div className="mt-2 grid grid-cols-2 gap-2 text-sm text-stone-600"><div className="rounded-xl bg-orange-50 p-3">🍳 Nasi goreng</div><div className="rounded-xl bg-orange-50 p-3">🍜 Sup sayur</div><div className="rounded-xl bg-orange-50 p-3">🥪 Roti telur</div><div className="rounded-xl bg-orange-50 p-3">🥗 Salad</div></div></div>
  </Page>;
}
export function MachineRoomApp() {
  const [checked,setChecked]=useState(false);
  const checks=[['Penyimpanan lokal','Data aplikasi disimpan di perangkat'],['Antarmuka','Modul UI berhasil dimuat'],['Koneksi internet','Status jaringan perangkat'],['Layanan AI','Memerlukan konfigurasi API']];
  return <Page title="Ruang Mesin" subtitle="Pusat pemeriksaan komponen dan status perangkat." tint="from-slate-100 to-blue-50">
    <div className={cardClass+' mb-4'}><div className="text-xs text-stone-400">Diagnostik perangkat</div><div className="mt-1 text-2xl font-black">{checked?'Pemeriksaan selesai':'Siap diperiksa'}</div><button className={buttonClass+' mt-3'} onClick={()=>setChecked(true)}>Jalankan pemeriksaan</button></div>
    {checks.map(([name,desc],i)=><div key={name} className={cardClass+' mb-3 flex items-center gap-3'}><div className="text-xl">{i===0?'💾':i===1?'🧩':i===2?'🌐':'🤖'}</div><div className="flex-1"><div className="font-semibold">{name}</div><div className="text-xs text-stone-400">{desc}</div></div><span className="text-xs font-bold text-emerald-600">{checked?(i===3?'PERLU SETELAN':'OK'):'SIAP'}</span></div>)}
  </Page>;
}
export function DatePlansApp() {
  const {rows,add,patch,remove}=useRows('date-plans');
  const [title,setTitle]=useState(''); const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  return <Page title="Rencana Kencan" subtitle="Simpan rencana waktu bersama dan hal-hal yang ingin dilakukan." tint="from-fuchsia-50 to-pink-50">
    <form className={cardClass+' mb-4 grid gap-2'} onSubmit={e=>{e.preventDefault();if(title.trim()){add({title:title.trim(),date,detail:new Date(date+'T00:00:00').toLocaleDateString('id-ID',{dateStyle:'long'})});setTitle('');}}}><input className={inputClass} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: piknik, nonton film..."/><input className={inputClass} type="date" value={date} onChange={e=>setDate(e.target.value)}/><button className={buttonClass}>Simpan rencana</button></form>
    <div className="space-y-3">{rows.map(r=><div key={r.id} className={cardClass+' flex items-center gap-3'}><div className="text-2xl">💗</div><div className="min-w-0 flex-1"><div className="font-bold">{r.title}</div><div className="text-xs text-stone-400">{r.detail}</div></div><button onClick={()=>patch(r.id,{done:!r.done})} className="text-xs">{r.done?'Selesai':'Tandai selesai'}</button><button onClick={()=>remove(r.id)} className="text-xs text-rose-400">×</button></div>)}</div>
    {!rows.length&&<div className={cardClass+' text-center text-sm text-stone-400'}>Belum ada rencana.</div>}
  </Page>;
}
export function MapApp() {
  const {rows,add,remove}=useRows('map');
  const [name,setName]=useState(''); const [address,setAddress]=useState('');
  const [location,setLocation]=useState('');
  const locate=()=>{if(!navigator.geolocation){setLocation('Perangkat tidak mendukung lokasi.');return;}navigator.geolocation.getCurrentPosition(p=>setLocation(`Lokasi perangkat: ${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`),()=>setLocation('Izin lokasi ditolak atau lokasi tidak tersedia.'));};
  return <Page title="Peta" subtitle="Simpan tempat penting dan lihat lokasi perangkat." tint="from-emerald-50 to-teal-50">
    <div className={cardClass+' mb-4'}><div className="font-bold">Lokasi saat ini</div><p className="my-2 text-xs text-stone-400">{location||'Lokasi belum diambil.'}</p><button className={buttonClass} onClick={locate}>Gunakan lokasi perangkat</button></div>
    <form className={cardClass+' mb-4 grid gap-2'} onSubmit={e=>{e.preventDefault();if(name.trim()){add({title:name.trim(),detail:address});setName('');setAddress('');}}}><input className={inputClass} value={name} onChange={e=>setName(e.target.value)} placeholder="Nama tempat"/><input className={inputClass} value={address} onChange={e=>setAddress(e.target.value)} placeholder="Alamat atau catatan"/><button className={buttonClass}>Simpan tempat</button></form>
    <div className="space-y-3">{rows.map(r=><div key={r.id} className={cardClass+' flex items-center gap-3'}><div className="text-xl">📍</div><div className="min-w-0 flex-1"><div className="font-semibold">{r.title}</div><div className="text-xs text-stone-400">{r.detail}</div></div><button className="text-xs text-rose-400" onClick={()=>remove(r.id)}>Hapus</button></div>)}</div>
  </Page>;
}
