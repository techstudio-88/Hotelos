"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bell, BellRing, Check, CheckCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Notice = { id:string; title:string; body:string; event_type:string; url:string; created_at:string; read_at:string|null; status:string };
export default function NotificationsPage(){
  const [items,setItems]=useState<Notice[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [userId,setUserId]=useState("");
  const load=useCallback(async()=>{
    const sb=getSupabaseBrowserClient();
    if(!sb){setError("Supabase is not configured.");setLoading(false);return;}
    const {data:{user}}=await sb.auth.getUser();
    if(!user){window.location.assign("/login");return;}
    setUserId(user.id);
    const {data,error}=await sb.from("hotel_notifications").select("id,title,body,event_type,url,created_at,read_at,status").or("recipient_user_id.is.null,recipient_user_id.eq."+user.id).order("created_at",{ascending:false}).limit(100);
    if(error)setError(error.message);else setItems((data??[]) as Notice[]);
    setLoading(false);
  },[]);
  useEffect(()=>{load()},[load]);
  const unread=items.filter(x=>!x.read_at).length;
  async function markRead(id:string){
    const sb=getSupabaseBrowserClient();if(!sb)return;
    const {error}=await sb.from("hotel_notifications").update({read_at:new Date().toISOString()}).eq("id",id).is("read_at",null);
    if(error)setError(error.message);else setItems(xs=>xs.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x));
  }
  async function markAll(){
    const sb=getSupabaseBrowserClient();if(!sb||!userId)return;
    const {error}=await sb.from("hotel_notifications").update({read_at:new Date().toISOString()}).is("read_at",null).or("recipient_user_id.is.null,recipient_user_id.eq."+userId);
    if(error)setError(error.message);else setItems(xs=>xs.map(x=>({...x,read_at:x.read_at??new Date().toISOString()})));
  }
  return <main className="intel-shell">
    <header className="intel-top"><Link href="/dashboard"><ArrowLeft size={16}/> HotelOS workspace</Link><b>HOTEL<span>OS</span></b><span>NOTIFICATION CENTRE</span></header>
    <section className="intel-detail-hero"><span className="admin-kicker"><BellRing size={13}/> PROPERTY ACTIVITY</span><h1>Notifications</h1><p>Reservation, guest request, order, housekeeping, maintenance and settled-payment alerts for your property.</p><div className="intel-detail-meta"><span><Bell size={14}/>{items.length} total</span><span><CheckCheck size={14}/>{unread} unread</span><span><ShieldCheck size={14}/> Property-scoped access</span></div></section>
    <div className="intel-content">
      <section className="intel-record-panel">
        <div className="intel-record-head"><div><span className="admin-kicker">NOTIFICATION HISTORY</span><h2>Recent activity</h2><p>Newest first · up to 100 records</p></div><div style={{display:"flex",gap:8}}><button className="intel-refresh" onClick={load}><RefreshCw size={14}/> Refresh</button><button className="intel-refresh" onClick={markAll} disabled={!unread}><CheckCheck size={14}/> Mark all read</button></div></div>
        {error&&<div className="admin-alert">{error}</div>}
        {loading?<div className="intel-empty">Loading your notification history…</div>:items.length? <div className="intel-record-list">{items.map(n=><article className="intel-record" key={n.id} style={{opacity:n.read_at ? 0.65 : 1}}>
          <div className="intel-record-top"><span className="intel-record-priority">{n.event_type.replaceAll("."," · ")}</span><span className={"intel-record-status "+(n.read_at?"status-completed":"status-open")}>{n.read_at?"read":"unread"}</span></div>
          <h3>{n.title}</h3><p>{n.body}</p>
          <div className="intel-record-meta"><span>{new Date(n.created_at).toLocaleString("en-IN")}</span><span>Delivery queue: {n.status}</span></div>
          <div className="intel-record-actions"><Link href={n.url||"/dashboard"} className="intel-refresh">Open related workspace</Link>{!n.read_at&&<button onClick={()=>markRead(n.id)}><Check size={14}/> Mark read</button>}</div>
        </article>)}</div>:<div className="intel-empty"><Bell size={24}/><b>No notifications yet</b><span>New property activity will appear here once an event is recorded.</span></div>}
      </section>
    </div>
    <footer className="intel-footer"><ShieldCheck size={14}/> Notifications are visible only to active members of the relevant property or their assigned recipient.</footer>
  </main>;
}
