"use client";

import {Fragment,useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRight,BedDouble,CalendarDays,CheckCircle2,Clock3,RefreshCw,Users} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
type Room={id:string;room_number:string;floor:string|null;status:string;room_type_id:string|null};
type Reservation={id:string;confirmation_code:string;room_id:string|null;check_in:string;check_out:string;status:string;guest_id:string|null};
const liveStatus=(s:string)=>!["cancelled","checked_out","no_show"].includes((s??"").toLowerCase());
const dayKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export default function FloorMapPage(){
 const [rooms,setRooms]=useState<Room[]>([]),[reservations,setReservations]=useState<Reservation[]>([]);
 const [propertyName,setPropertyName]=useState("Hotel"),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const [view,setView]=useState<"map"|"calendar">("map"),[floor,setFloor]=useState("all"),[selected,setSelected]=useState<Room|null>(null),[refreshing,setRefreshing]=useState(false);
 async function load(propertyId?:string){
  const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client is not configured.");
  let id=propertyId;
  if(!id){const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();if(memberError||!member?.property_id)throw new Error(memberError?.message??"No active hotel membership.");id=member.property_id;}
  const today=dayKey(new Date()),end=new Date();end.setDate(end.getDate()+13);
  const [{data:p},{data:r,error:roomError},{data:b,error:bookingError}]=await Promise.all([
   sb.from("properties").select("name").eq("id",id).maybeSingle(),
   sb.from("rooms").select("id,room_number,floor,status,room_type_id").eq("property_id",id).order("floor").order("room_number"),
   sb.from("reservations").select("id,confirmation_code,room_id,check_in,check_out,status,guest_id").eq("property_id",id).gte("check_out",today).lte("check_in",dayKey(end)).order("check_in")
  ]);
  if(roomError)throw new Error(roomError.message);if(bookingError)throw new Error(bookingError.message);
  setPropertyName(p?.name??"Hotel");setRooms(r??[]);setReservations(b??[]);
 }
 useEffect(()=>{let active=true;let channel:any;async function start(){try{const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client is not configured.");const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();if(memberError||!member?.property_id)throw new Error(memberError?.message??"No active hotel membership.");await load(member.property_id);if(!active)return;channel=sb.channel("hotel-floor-map-"+member.property_id).on("postgres_changes",{event:"*",schema:"public",table:"rooms",filter:"property_id=eq."+member.property_id},()=>{void load(member.property_id)}).on("postgres_changes",{event:"*",schema:"public",table:"reservations",filter:"property_id=eq."+member.property_id},()=>{void load(member.property_id)}).subscribe();}catch(e:any){if(active)setError(e.message??"Unable to load the floor map.");}finally{if(active)setLoading(false)}}void start();return()=>{active=false;if(channel){const sb=getSupabaseBrowserClient();sb?.removeChannel(channel)}}},[]);
 const today=dayKey(new Date());
 const currentReservation=(roomId:string)=>reservations.find(r=>r.room_id===roomId&&r.status==="checked_in"&&r.check_in<=today&&r.check_out>today);
 const floors=useMemo(()=>Array.from(new Set(rooms.map(r=>r.floor||"Unassigned"))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),[rooms]);
 const filtered=rooms.filter(r=>floor==="all"||(r.floor||"Unassigned")===floor);
 const occupied=rooms.filter(r=>!!currentReservation(r.id)).length;
 const available=rooms.filter(r=>!currentReservation(r.id)&&!["maintenance","out_of_order","blocked"].includes((r.status??"").toLowerCase())).length;
 const blocked=rooms.length-occupied-available;
 const days=Array.from({length:14},(_,i)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+i);return d});
 function reservationsFor(room:Room,day:Date){const key=dayKey(day);return reservations.filter(r=>r.room_id===room.id&&liveStatus(r.status)&&r.check_in<=key&&r.check_out>key)}
 async function refresh(){setRefreshing(true);try{await load()}catch(e:any){setError(e.message??"Refresh failed")}finally{setRefreshing(false)}}
 if(loading)return <main className="floor-shell"><div className="assistant-loading"><div className="admin-loader"/>Loading hotel floor data…</div></main>;
 return <main className="floor-shell">
  <header className="floor-top"><Link href="/dashboard"><ArrowLeft size={15}/> Workspace</Link><span>HOTELos · SPACE & STAYS</span><button onClick={refresh} disabled={refreshing}><RefreshCw size={14}/>{refreshing?"Refreshing…":"Refresh"}</button></header>
  <section className="floor-hero"><div><small>PROPERTY OPERATIONS</small><h1>{propertyName}<br/><em>at a glance.</em></h1><p>Room status and the next 14 days of reservations, updated from the live property database.</p></div><div className="floor-hero-icon"><BedDouble size={36}/></div></section>
  {error&&<div className="assistant-warning">{error}</div>}
  <section className="floor-stats"><article><BedDouble/><small>TOTAL ROOMS</small><b>{rooms.length}</b></article><article><Users/><small>OCCUPIED</small><b>{occupied}</b></article><article><CheckCircle2/><small>AVAILABLE</small><b>{available}</b></article><article><Clock3/><small>BLOCKED / SERVICE</small><b>{blocked}</b></article></section>
  <section className="floor-toolbar"><div className="floor-tabs"><button className={view==="map"?"active":""} onClick={()=>setView("map")}><BedDouble size={15}/> Live room map</button><button className={view==="calendar"?"active":""} onClick={()=>setView("calendar")}><CalendarDays size={15}/> Reservation calendar</button></div><select value={floor} onChange={e=>setFloor(e.target.value)}><option value="all">All floors</option>{floors.map(x=><option key={x} value={x}>{x}</option>)}</select></section>
  {view==="map"?<section className="floor-map-groups">{floors.filter(x=>floor==="all"||x===floor).map(f=><div className="floor-group" key={f}><header><div><small>HOTEL LEVEL</small><h2>{f}</h2></div><span>{rooms.filter(r=>(r.floor||"Unassigned")===f).length} rooms</span></header><div className="floor-room-grid">{rooms.filter(r=>(r.floor||"Unassigned")===f).map(room=>{const stay=currentReservation(room.id);const raw=(room.status??"available").toLowerCase();const status=stay?"occupied":raw;return <button key={room.id} className={"floor-room-card status-"+status.replaceAll(" ","_")} onClick={()=>setSelected(room)}><span className="floor-room-number">{room.room_number}</span><b>{stay?"In house":raw.replaceAll("_"," ")}</b><small>{stay?stay.confirmation_code:"Tap for room details"}</small></button>})}</div></div>)}</section>:<section className="floor-calendar"><div className="floor-calendar-head"><div><small>14-DAY VIEW</small><h2>Reservations by room</h2></div><span>Each cell shows an active reservation covering that date.</span></div><div className="floor-calendar-scroll"><div className="floor-calendar-grid"><div className="floor-calendar-room-head">ROOM</div>{days.map(d=><div className="floor-calendar-day" key={dayKey(d)}><b>{d.toLocaleDateString("en-IN",{weekday:"short"})}</b><small>{d.getDate()} {d.toLocaleDateString("en-IN",{month:"short"})}</small></div>)}{filtered.map(room=><Fragment key={room.id}><div className="floor-calendar-room">{room.room_number}</div>{days.map(day=>{const bookings=reservationsFor(room,day);return <div className="floor-calendar-cell" key={room.id+dayKey(day)}>{bookings.map(b=><button key={b.id} title={b.confirmation_code} onClick={()=>setSelected(room)} className={"floor-calendar-booking "+(b.status==="checked_in"?"in-house":"reserved")}>{b.confirmation_code}</button>)}</div>})}</Fragment>)}</div></div></section>}
  {selected&&<div className="floor-detail-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><aside className="floor-detail"><button className="floor-detail-close" onClick={()=>setSelected(null)}>×</button><small>ROOM DETAILS</small><h2>Room {selected.room_number}</h2><p>{selected.floor||"Floor not set"} · {selected.status.replaceAll("_"," ")}</p>{currentReservation(selected.id)?<div className="floor-stay-card"><b>Current checked-in stay</b><span>Booking: {currentReservation(selected.id)?.confirmation_code}</span><span>Check-out: {currentReservation(selected.id)?.check_out}</span></div>:<div className="floor-stay-card"><b>No checked-in reservation</b><span>This room has no active checked-in stay in the current data.</span></div>}<button className="floor-detail-action" onClick={()=>window.location.href="/dashboard"}>Open Rooms workspace <ArrowRight size={14}/></button></aside></div>}
  <footer className="assistant-disclaimer">Room occupancy is calculated from checked-in reservations. Room service/maintenance status comes from the room record. The calendar shows reservations from the next 14 days.</footer>
 </main>;
}
