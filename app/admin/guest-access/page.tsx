"use client";

import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft,Copy,ExternalLink,Link2,LockKeyhole,RefreshCw,ShieldCheck} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

type Room={id:string;room_number:string;floor:string|null;status:string};
export default function GuestAccessLinksPage(){
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [slug,setSlug]=useState("");
 const [propertyName,setPropertyName]=useState("");
 const [rooms,setRooms]=useState<Room[]>([]);
 const [origin,setOrigin]=useState("");
 useEffect(()=>{let active=true;async function load(){
  const sb=getSupabaseBrowserClient();if(!sb){window.location.href="/login";return}
  const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}
  const {data:member}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
  if(!member?.property_id){window.location.href="/";return}
  if(member.role!=="owner"&&member.role!=="manager"){window.location.href="/dashboard";return}
  const [{data:property,error:propertyError},{data:roomRows,error:roomError}]=await Promise.all([
   sb.from("properties").select("id,name,slug").eq("id",member.property_id).single(),
   sb.from("rooms").select("id,room_number,floor,status").eq("property_id",member.property_id).order("floor").order("room_number")
  ]);
  if(!active)return;
  if(propertyError||roomError){setError(propertyError?.message??roomError?.message??"Unable to load guest access links.");setLoading(false);return}
  setPropertyName(property.name);setSlug(property.slug);setRooms(roomRows??[]);setOrigin(window.location.origin);setLoading(false);
 }load().catch(e=>{if(active){setError(e.message??"Unable to load guest access links.");setLoading(false)}});return()=>{active=false}},[]);
 function roomUrl(room:string){return origin+"/guest/"+encodeURIComponent(slug)+"?assistant=1&room="+encodeURIComponent(room)}
 async function copy(url:string){try{await navigator.clipboard.writeText(url);setNotice("Guest assistant link copied. Write this URL to the room's NFC tag.");}catch{setNotice("Clipboard permission was blocked. Select and copy the URL manually.");}}
 if(loading)return <main className="admin-loading"><div className="admin-loader"/><span>Preparing room access links…</span></main>;
 return <main className="admin-shell">
  <header className="admin-top"><Link href="/admin" className="admin-back"><ArrowLeft size={16}/> Property control</Link><span className="admin-top-title">GUEST ACCESS</span></header>
  <section className="admin-hero"><div><span className="admin-kicker">NFC · ROOM SERVICE · GUEST CONCIERGE</span><h1>Room access links</h1><p>Create a room-specific guest assistant URL. Write the copied URL to that room's NFC tag. Tapping it opens the guest assistant first, with the room number prefilled.</p></div><div className="admin-hero-mark"><Link2 size={32}/></div></section>
  <div className="admin-body"><section className="admin-work admin-access-work">
   {error&&<div className="admin-alert">{error}</div>}{notice&&<div className="admin-notice"><ShieldCheck size={15}/>{notice}<button onClick={()=>setNotice("")}>Dismiss</button></div>}
   <div className="admin-section-head"><div><span className="admin-kicker">PROPERTY</span><h2>{propertyName}</h2><p>{rooms.length} rooms · Each link opens the guest concierge for that room.</p></div><button className="admin-secondary" onClick={()=>window.location.reload()}><RefreshCw size={14}/> Refresh</button></div>
   <div className="admin-access-note"><LockKeyhole size={17}/><div><b>Guest verification stays enabled</b><p>The NFC link only pre-fills the room number. Guests must still enter their booking confirmation code and registered name before ordering or viewing Wi-Fi details.</p></div></div>
   <div className="admin-access-list">{rooms.map(room=><article key={room.id}><div><small>ROOM {room.room_number}</small><b>{room.floor? "Floor "+room.floor:"Floor not set"} · {room.status.replaceAll("_"," ")}</b><code>{roomUrl(room.room_number)}</code></div><div className="admin-access-actions"><button onClick={()=>copy(roomUrl(room.room_number))}><Copy size={14}/> Copy NFC link</button><a href={roomUrl(room.room_number)} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Preview</a></div></article>)}{rooms.length===0&&<div className="admin-empty">No rooms have been added to this property yet.</div>}</div>
  </section></div>
  <footer className="admin-footer">HOTELos · Secure guest access <span>PROPERTY CONTROL</span></footer>
 </main>;
}
