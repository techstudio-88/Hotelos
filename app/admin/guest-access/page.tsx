"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Copy,ExternalLink,Link2,LockKeyhole,RefreshCw,ShieldCheck,Plus} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

type Room={id:string;room_number:string;floor:string|null;status:string};
type DiningTable={id:string;table_number:string;area:string;status:string;is_active:boolean};
export default function GuestAccessLinksPage(){
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [slug,setSlug]=useState("");
 const [propertyName,setPropertyName]=useState("");
 const [rooms,setRooms]=useState<Room[]>([]);const [tables,setTables]=useState<DiningTable[]>([]);const [propertyId,setPropertyId]=useState("");const [newTable,setNewTable]=useState("");const [newArea,setNewArea]=useState("Main dining");const [savingTable,setSavingTable]=useState(false);
 const [origin,setOrigin]=useState("");
 useEffect(()=>{let active=true;async function load(){
  const sb=getSupabaseBrowserClient();if(!sb){window.location.href="/login";return}
  const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}
  const {data:member}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
  if(!member?.property_id){window.location.href="/";return}
  if(member.role!=="owner"&&member.role!=="manager"){window.location.href="/dashboard";return}
  const [{data:property,error:propertyError},{data:roomRows,error:roomError},{data:tableRows,error:tableError}]=await Promise.all([
   sb.from("properties").select("id,name,slug").eq("id",member.property_id).single(),
   sb.from("rooms").select("id,room_number,floor,status").eq("property_id",member.property_id).order("floor").order("room_number"),
   sb.from("hotel_tables").select("id,table_number,area,status,is_active").eq("property_id",member.property_id).order("area").order("table_number")
  ]);
  if(!active)return;
  if(propertyError||roomError||tableError){setError(propertyError?.message??roomError?.message??tableError?.message??"Unable to load guest access links.");setLoading(false);return}
  setPropertyId(member.property_id);setPropertyName(property.name);setSlug(property.slug);setRooms(roomRows??[]);setTables(tableRows??[]);setOrigin(window.location.origin);setLoading(false);
 }load().catch(e=>{if(active){setError(e.message??"Unable to load guest access links.");setLoading(false)}});return()=>{active=false}},[]);
 function roomUrl(room:string){return origin+"/guest/"+encodeURIComponent(slug)+"?assistant=1&room="+encodeURIComponent(room)}
 function tableUrl(table:string){return origin+"/guest/"+encodeURIComponent(slug)+"?assistant=1&table="+encodeURIComponent(table)}
 async function addTable(e:React.FormEvent){e.preventDefault();const number=newTable.trim();if(!number)return;const sb=getSupabaseBrowserClient();if(!sb)return;setSavingTable(true);const {data,error}=await sb.from("hotel_tables").insert({property_id:propertyId,table_number:number,area:newArea.trim()||"Main dining"}).select("id,table_number,area,status,is_active").single();setSavingTable(false);if(error){setError(error.message);return}setTables(prev=>[...prev,data].sort((a,b)=>a.area.localeCompare(b.area)||a.table_number.localeCompare(b.table_number,undefined,{numeric:true})));setNewTable("");setNotice("Dining table added. Copy its URL to the table NFC tag.");}
 async function copy(url:string){try{await navigator.clipboard.writeText(url);setNotice("Guest assistant link copied. Write this URL to the room's NFC tag.");}catch{setNotice("Clipboard permission was blocked. Select and copy the URL manually.");}}
 if(loading)return <main className="admin-loading"><div className="admin-loader"/><span>Preparing room access links…</span></main>;
 return <main className="admin-shell">
  <header className="admin-top"><Link href="/admin" className="admin-back"><ArrowLeft size={16}/> Property control</Link><span className="admin-top-title">GUEST ACCESS</span></header>
  <section className="admin-hero"><div><span className="admin-kicker">NFC · ROOM SERVICE · TABLE SERVICE</span><h1>Guest access links</h1><p>Create room and dining-table assistant URLs. Write the copied URL to each room or table NFC tag. Tapping it opens the guest concierge first with the right location prefilled.</p></div><div className="admin-hero-mark"><Link2 size={32}/></div></section>
  <div className="admin-body"><section className="admin-work admin-access-work">
   {error&&<div className="admin-alert">{error}</div>}{notice&&<div className="admin-notice"><ShieldCheck size={15}/>{notice}<button onClick={()=>setNotice("")}>Dismiss</button></div>}
   <div className="admin-section-head"><div><span className="admin-kicker">PROPERTY</span><h2>{propertyName}</h2><p>{rooms.length} rooms · {tables.length} dining tables · Each NFC link is location-specific.</p></div><button className="admin-secondary" onClick={()=>window.location.reload()}><RefreshCw size={14}/> Refresh</button></div>
   <div className="admin-access-note"><LockKeyhole size={17}/><div><b>Guest verification stays enabled</b><p>Room NFC links only pre-fill the room number. Room-service orders and Wi-Fi require an active stay verification. Table NFC links open restaurant ordering for that active table; the kitchen receives the order only after the guest confirms it.</p></div></div>
   <div className="admin-access-list">{rooms.map(room=><article key={room.id}><div><small>ROOM {room.room_number}</small><b>{room.floor? "Floor "+room.floor:"Floor not set"} · {room.status.replaceAll("_"," ")}</b><code>{roomUrl(room.room_number)}</code></div><div className="admin-access-actions"><button onClick={()=>copy(roomUrl(room.room_number))}><Copy size={14}/> Copy NFC link</button><a href={roomUrl(room.room_number)} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Preview</a></div></article>)}{rooms.length===0&&<div className="admin-empty">No rooms have been added to this property yet.</div>}</div>
   <div className="admin-table-access-head"><div><span className="admin-kicker">RESTAURANT NFC</span><h2>Dining tables</h2><p>Add your table numbers, then copy each table-specific guest assistant URL.</p></div></div>
   <form className="admin-table-create" onSubmit={addTable}><label>Table number<input value={newTable} onChange={e=>setNewTable(e.target.value)} placeholder="e.g. T01" required/></label><label>Area<input value={newArea} onChange={e=>setNewArea(e.target.value)} placeholder="Main dining"/></label><button type="submit" disabled={savingTable||!newTable.trim()}><Plus size={14}/>{savingTable?"Adding…":"Add table"}</button></form>
   <div className="admin-access-list">{tables.map(table=><article key={table.id}><div><small>TABLE {table.table_number}</small><b>{table.area} · {table.is_active?table.status.replaceAll("_"," "):"inactive"}</b><code>{tableUrl(table.table_number)}</code></div><div className="admin-access-actions"><button onClick={()=>copy(tableUrl(table.table_number))}><Copy size={14}/> Copy NFC link</button><a href={tableUrl(table.table_number)} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Preview</a></div></article>)}{tables.length===0&&<div className="admin-empty">No dining tables added yet. Add your first table above.</div>}</div>
  </section></div>
  <footer className="admin-footer">HOTELos · Secure guest access <span>PROPERTY CONTROL</span></footer>
 </main>;
}
