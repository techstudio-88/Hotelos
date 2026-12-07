"use client";

import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {Activity,AlertTriangle,ArrowLeft,ArrowRight,BarChart3,BedDouble,CalendarDays,CheckCircle2,Clock3,Mic,RefreshCw,Sparkles,Users,Utensils,Volume2,Monitor} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

type Room={id:string;room_number:string;floor:string|null;status:string};
type Reservation={id:string;confirmation_code:string;room_id:string|null;check_in:string;check_out:string;status:string;total_amount:number;created_at:string};
type Task={id:string;room_id:string|null;task_type:string;priority:string;status:string;due_at:string|null};
type Maintenance={id:string;title:string;priority:string;status:string;due_at:string|null};
type Order={id:string;order_code:string;guest_name:string;status:string;total:number;created_at:string};
type GuestRequest={id:string;request_type:string;description:string;priority:string;status:string;created_at:string};
type Audit={actor_id:string|null;action:string;entity_type:string;created_at:string};
type Payment={id:string;amount:number;method:string;status:string;currency:string;paid_at:string|null;created_at:string};
const activeReservation=(s:string)=>!["cancelled","checked_out","no_show"].includes((s??"").toLowerCase());
const openStatus=(s:string)=>!["completed","cancelled","resolved","delivered","closed"].includes((s??"").toLowerCase());
function todayKey(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export default function OperationsAssistantPage(){
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState("");
 const [propertyName,setPropertyName]=useState("HotelOS"),[role,setRole]=useState("staff");
 const [rooms,setRooms]=useState<Room[]>([]),[reservations,setReservations]=useState<Reservation[]>([]),[tasks,setTasks]=useState<Task[]>([]),[maintenance,setMaintenance]=useState<Maintenance[]>([]),[orders,setOrders]=useState<Order[]>([]),[requests,setRequests]=useState<GuestRequest[]>([]),[audit,setAudit]=useState<Audit[]>([]),[payments,setPayments]=useState<Payment[]>([]);
 const [question,setQuestion]=useState(""),[answer,setAnswer]=useState("Your live operational briefing will appear here."),[listening,setListening]=useState(false),[tvMode,setTvMode]=useState(false);
 async function load(){
  const sb=getSupabaseBrowserClient();if(!sb){setError("HotelOS database client is not configured.");setLoading(false);return}
  const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}
  const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
  if(memberError||!member?.property_id){setError(memberError?.message??"No active hotel workspace was found.");setLoading(false);return}
  setRole(member.role);
  const [{data:property},{data:r,error:rError},{data:b,error:bError},{data:t,error:tError},{data:m,error:mError},{data:o,error:oError},{data:g,error:gError},{data:a,error:aError}]=await Promise.all([
   sb.from("properties").select("name").eq("id",member.property_id).maybeSingle(),
   sb.from("rooms").select("id,room_number,floor,status").eq("property_id",member.property_id),
   sb.from("reservations").select("id,confirmation_code,room_id,check_in,check_out,status,total_amount,created_at").eq("property_id",member.property_id).order("created_at",{ascending:false}).limit(500),
   sb.from("housekeeping_tasks").select("id,room_id,task_type,priority,status,due_at").eq("property_id",member.property_id).limit(500),
   sb.from("maintenance_requests").select("id,title,priority,status,due_at").eq("property_id",member.property_id).limit(300),
   sb.from("menu_orders").select("id,order_code,guest_name,status,total,created_at").eq("property_id",member.property_id).order("created_at",{ascending:false}).limit(300),
   sb.from("guest_requests").select("id,request_type,description,priority,status,created_at").eq("property_id",member.property_id).order("created_at",{ascending:false}).limit(300),
   sb.from("audit_logs").select("actor_id,action,entity_type,created_at").eq("property_id",member.property_id).order("created_at",{ascending:false}).limit(500)
  ]);
  let paymentRows:Payment[]=[];if(["owner","manager","finance"].includes(member.role)){const {data:paymentData,error:paymentError}=await sb.from("payments").select("id,amount,method,status,currency,paid_at,created_at").eq("property_id",member.property_id).order("created_at",{ascending:false}).limit(1000);if(paymentError)setError("Payment summary unavailable for this role: "+paymentError.message);else paymentRows=paymentData??[];}
  setPropertyName(property?.name??"Your hotel");setRooms(r??[]);setReservations(b??[]);setTasks(t??[]);setMaintenance(m??[]);setOrders(o??[]);setRequests(g??[]);setAudit(a??[]);setPayments(paymentRows);
  const issues=[rError,bError,tError,mError,oError,gError,aError].filter(Boolean).map(x=>x?.message);
  if(issues.length)setError("Some live modules are restricted for this role: "+issues.join(" · "));
  setLoading(false);
 }
 useEffect(()=>{load().catch(e=>{setError(e.message??"Unable to load live hotel data.");setLoading(false)})},[]);
 const metrics=useMemo(()=>{
  const today=todayKey(),now=Date.now();
  const arrivals=reservations.filter(x=>x.check_in===today&&activeReservation(x.status));
  const departures=reservations.filter(x=>x.check_out===today&&activeReservation(x.status));
  const occupied=rooms.filter(x=>["occupied","in_house"].includes((x.status??"").toLowerCase())).length;
  const openTasks=tasks.filter(x=>openStatus(x.status));
  const openMaintenance=maintenance.filter(x=>openStatus(x.status));
  const activeOrders=orders.filter(x=>["received","accepted","preparing","ready"].includes((x.status??"").toLowerCase()));
  const activeRequests=requests.filter(x=>openStatus(x.status));
  const urgent=[...openTasks.map(x=>({id:x.id,label:x.task_type,priority:x.priority,due_at:x.due_at,kind:"Housekeeping"})),...openMaintenance.map(x=>({id:x.id,label:x.title,priority:x.priority,due_at:x.due_at,kind:"Maintenance"})),...activeRequests.map(x=>({id:x.id,label:x.description||x.request_type,priority:x.priority,due_at:x.created_at,kind:"Guest request"}))].sort((a,b)=>{const p=(x:string)=>({urgent:4,high:3,normal:2,low:1}[x?.toLowerCase()]??0);return p(b.priority)-p(a.priority)||(new Date(a.due_at??0).getTime()-new Date(b.due_at??0).getTime())}).slice(0,8);
  const conflicts:{room:string;first:string;second:string}[]=[];
  for(let i=0;i<reservations.length;i++)for(let j=i+1;j<reservations.length;j++){const a=reservations[i],b=reservations[j];if(!a.room_id||a.room_id!==b.room_id||!activeReservation(a.status)||!activeReservation(b.status))continue;if(a.check_in<b.check_out&&b.check_in<a.check_out){const room=rooms.find(x=>x.id===a.room_id);conflicts.push({room:room?.room_number??"Unassigned",first:a.confirmation_code,second:b.confirmation_code});}}
  const oneHour=now-60*60*1000;const recent=audit.filter(x=>new Date(x.created_at).getTime()>oneHour);const actors=new Map<string,number>();recent.forEach(x=>{if(x.actor_id)actors.set(x.actor_id,(actors.get(x.actor_id)??0)+1)});const unusual=[...actors.entries()].filter(([,n])=>n>=12).map(([actor,n])=>({actor:actor.slice(0,8),count:n}));
  const occupancy=rooms.length?Math.round(occupied/rooms.length*100):0;
  const paid=payments.filter(x=>x.status==="paid");const paidToday=paid.filter(x=>(x.paid_at??x.created_at).slice(0,10)===today).reduce((sum,x)=>sum+Number(x.amount||0),0);const paidTotal=paid.reduce((sum,x)=>sum+Number(x.amount||0),0);const pendingPayments=payments.filter(x=>["pending","processing","submitted"].includes(x.status)).length;
  const hkLoad=openTasks.length+arrivals.length;
  const staffHint=rooms.length===0?"Add room inventory to calculate staffing needs.":hkLoad>Math.max(3,Math.ceil(rooms.length*.25))?"Consider assigning an additional housekeeping shift today; open tasks and arrivals are above the current rule-of-thumb threshold.":"Current housekeeping load is within the simple occupancy-based planning threshold.";
  return {arrivals,departures,occupied,openTasks,openMaintenance,activeOrders,activeRequests,urgent,conflicts,unusual,occupancy,staffHint,recentAudit:recent.length,recentActivity:audit.slice(0,10),paidToday,paidTotal,pendingPayments};
 },[rooms,reservations,tasks,maintenance,orders,requests,audit,payments]);
 function makeAnswer(q:string){
  const text=q.toLowerCase();
  if(text.includes("brief")||text.includes("today")||text.includes("summary"))return `Daily briefing for ${propertyName}: ${metrics.arrivals.length} arrivals and ${metrics.departures.length} departures today. ${metrics.occupied} of ${rooms.length} rooms are marked occupied (${metrics.occupancy}% occupancy). There are ${metrics.openTasks.length} open housekeeping tasks, ${metrics.openMaintenance.length} open maintenance requests, ${metrics.activeRequests.length} open guest requests and ${metrics.activeOrders.length} active food orders. ${["owner","manager","finance"].includes(role)?"Recorded collections today: ₹"+metrics.paidToday.toLocaleString("en-IN")+". ":""}${metrics.conflicts.length?metrics.conflicts.length+" possible room booking conflicts need review. ":""}${metrics.unusual.length?metrics.unusual.length+" high-volume activity patterns need review. ":""}${metrics.staffHint}`;
  if(text.includes("arrival")||text.includes("check in"))return `Today's arrivals: ${metrics.arrivals.length}. ${metrics.arrivals.map(x=>x.confirmation_code).slice(0,8).join(", ")||"No arrivals are recorded for today."}`;
  if(text.includes("departure")||text.includes("check out"))return `Today's departures: ${metrics.departures.length}. ${metrics.departures.map(x=>x.confirmation_code).slice(0,8).join(", ")||"No departures are recorded for today."}`;
  if(text.includes("occup")||text.includes("room"))return `${metrics.occupied} of ${rooms.length} rooms are marked occupied (${metrics.occupancy}%). Room statuses: ${Object.entries(rooms.reduce((acc:Record<string,number>,x)=>{const k=x.status||"unknown";acc[k]=(acc[k]??0)+1;return acc},{})).map(([k,v])=>k+": "+v).join(", ")||"No room records"}.`;
  if(text.includes("housekeep")||text.includes("task")||text.includes("priority"))return `There are ${metrics.openTasks.length} open housekeeping tasks. Highest priority first: ${metrics.urgent.filter(x=>x.kind==="Housekeeping").map(x=>x.label+" ("+x.priority+")").slice(0,5).join("; ")||"No open housekeeping tasks."}`;
  if(text.includes("order")||text.includes("kitchen"))return `${metrics.activeOrders.length} food orders are active. ${metrics.activeOrders.slice(0,8).map(x=>x.order_code+" · "+x.status).join("; ")||"No active food orders."}`;
  if(text.includes("duplicate")||text.includes("conflict")||text.includes("booking"))return metrics.conflicts.length?`Found ${metrics.conflicts.length} possible overlapping room bookings. ${metrics.conflicts.slice(0,5).map(x=>"Room "+x.room+": "+x.first+" / "+x.second).join("; ")}. Verify each reservation before making changes.`:"No overlapping room/date bookings were found in the latest 500 reservations.";
  if(text.includes("unusual")||text.includes("activity")||text.includes("alert"))return metrics.unusual.length?`Potential high-volume audit activity in the last hour: ${metrics.unusual.map(x=>x.actor+"… made "+x.count+" logged actions").join("; ")}. Review the audit log before taking action.`:`No actor exceeded the current high-volume threshold in the last hour. ${metrics.recentAudit} audit events were reviewed.`;
  if(text.includes("staff")||text.includes("shift"))return metrics.staffHint;
  if(text.includes("report")||text.includes("revenue")||text.includes("finance"))return ["owner","manager","finance"].includes(role)?`Finance report snapshot: ₹${metrics.paidTotal.toLocaleString("en-IN")} recorded as paid in the latest ${payments.length} payment records; ₹${metrics.paidToday.toLocaleString("en-IN")} collected today; ${metrics.pendingPayments} payments remain pending or processing. Reservation value in the latest ${reservations.length} reservations is ₹${reservations.filter(x=>activeReservation(x.status)).reduce((sum,x)=>sum+Number(x.total_amount||0),0).toLocaleString("en-IN")}. Reservation value is not collected revenue; the paid ledger is the collection source.`:"Financial summaries are restricted to Owner, Manager and Finance roles.";
  return "I can answer questions about today's arrivals/departures, room occupancy, housekeeping priorities, food orders, overlapping bookings, unusual audit activity, staffing load and role-permitted reports. Try: “Give me today's briefing.”";
 }
 function ask(q=question){const prompt=q.trim();if(!prompt)return;setAnswer(makeAnswer(prompt));setQuestion(prompt)}
 function speak(){const w=window as typeof window&{SpeechRecognition?:new()=>any;webkitSpeechRecognition?:new()=>any};const C=w.SpeechRecognition??w.webkitSpeechRecognition;if(!C){setAnswer("Voice input is not supported by this browser. Use the question box instead.");return}const rec=new C();rec.lang="en-IN";rec.interimResults=false;rec.onresult=(e:any)=>{const q=String(e.results?.[0]?.[0]?.transcript??"");setQuestion(q);ask(q)};rec.onerror=()=>setAnswer("Microphone permission was denied or voice input stopped.");rec.onend=()=>setListening(false);setListening(true);rec.start()}
 async function refresh(){setRefreshing(true);await load();setRefreshing(false)}
 if(loading)return <main className={"assistant-shell"+(tvMode?" tv-mode":"")}><div className="assistant-loading"><div className="admin-loader"/>Loading live hotel data…</div></main>;
 return <main className="assistant-shell">
  <header className="assistant-top"><Link href="/dashboard"><ArrowLeft size={15}/> Workspace</Link><span>HOTELos COPILOT</span><button onClick={()=>{setTvMode(v=>!v);if(!tvMode)void document.documentElement.requestFullscreen?.();else if(document.fullscreenElement)void document.exitFullscreen?.()}}><Monitor size={14}/>{tvMode?"Exit TV mode":"TV mode"}</button><button onClick={refresh} disabled={refreshing}><RefreshCw size={14}/>{refreshing?"Refreshing…":"Refresh live data"}</button></header>
  <section className="assistant-hero"><div><span><Sparkles size={14}/> OPERATIONS INTELLIGENCE</span><h1>Your hotel,<br/><em>in clear focus.</em></h1><p>{propertyName} · Live database signals and explainable operational rules</p></div><div className="assistant-hero-orb"><Activity size={38}/></div></section>
  {error&&<div className="assistant-warning"><AlertTriangle size={15}/>{error}</div>}
  <section className="assistant-metrics">
   <article><CalendarDays/><small>ARRIVALS TODAY</small><b>{metrics.arrivals.length}</b><span>{metrics.departures.length} departures</span></article>
   <article><BedDouble/><small>ROOM OCCUPANCY</small><b>{metrics.occupancy}%</b><span>{metrics.occupied} / {rooms.length} rooms marked occupied</span></article>
   <article><CheckCircle2/><small>OPEN TASKS</small><b>{metrics.openTasks.length+metrics.openMaintenance.length}</b><span>Housekeeping + maintenance</span></article>
   <article><Utensils/><small>ACTIVE ORDERS</small><b>{metrics.activeOrders.length}</b><span>{metrics.activeRequests.length} guest requests</span></article>
  </section>
  <section className="assistant-main-grid">
   <div className="assistant-card assistant-brief"><div className="assistant-card-head"><div><small>LIVE DAILY BRIEFING</small><h2>Today's operational picture</h2></div><span>DATA-BACKED</span></div><p>{makeAnswer("daily briefing")}</p><div className="assistant-brief-footer"><span><Activity size={13}/> Based on current property records</span><span>{new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</span></div></div>
   <div className="assistant-card assistant-copilot"><div className="assistant-card-head"><div><small>ASK YOUR HOTEL</small><h2>Operations copilot</h2></div><Mic size={18}/></div><div className="assistant-answer">{answer}</div><form onSubmit={e=>{e.preventDefault();ask()}}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about occupancy, orders, tasks…"/><button type="button" onClick={speak} aria-label="Ask by voice" disabled={listening}><Mic size={16}/></button><button type="submit"><ArrowRight size={16}/></button></form><div className="assistant-prompts">{["Give me today's briefing","Any duplicate bookings?","What needs priority?","How busy is housekeeping?","Show active orders"].map(x=><button key={x} onClick={()=>ask(x)}>{x}</button>)}</div></div>
  </section>
  <section className="assistant-insights-grid">
   <article className="assistant-card"><div className="assistant-card-head"><div><small>BOOKING INTEGRITY</small><h2>Possible overlaps</h2></div><CalendarDays/></div>{metrics.conflicts.length?<ul>{metrics.conflicts.slice(0,5).map((x,i)=><li key={i}>Room {x.room}: {x.first} and {x.second}</li>)}</ul>:<p>No overlapping room/date bookings found in the latest reservation sample.</p>}</article>
   <article className="assistant-card"><div className="assistant-card-head"><div><small>ACTIVITY MONITOR</small><h2>Unusual activity</h2></div><AlertTriangle/></div>{metrics.unusual.length?<ul>{metrics.unusual.map(x=><li key={x.actor}>{x.actor}… · {x.count} audit events in one hour</li>)}</ul>:<p>No actor crossed the current high-volume threshold in the last hour. This is a rule-based signal, not a fraud determination.</p>}</article>
   <article className="assistant-card"><div className="assistant-card-head"><div><small>WORK PRIORITIZATION</small><h2>Next tasks to review</h2></div><Clock3/></div>{metrics.urgent.length?<ul>{metrics.urgent.slice(0,5).map(x=><li key={x.id}><b>{x.priority}</b> · {x.kind}: {x.label}</li>)}</ul>:<p>No open tasks or guest requests in the current data sample.</p>}</article>
   <article className="assistant-card"><div className="assistant-card-head"><div><small>STAFFING PLANNER</small><h2>Suggested coverage</h2></div><Users/></div><p>{metrics.staffHint}</p><small className="assistant-disclaimer">Planning heuristic only. It does not change staff shifts automatically.</small></article>
   <article className="assistant-card assistant-timeline"><div className="assistant-card-head"><div><small>UNIVERSAL ACTIVITY FEED</small><h2>Operational timeline</h2></div><Activity/></div>{metrics.recentActivity.length?<ol>{metrics.recentActivity.map((x,i)=><li key={i}><span className="assistant-timeline-dot"/><div><b>{String(x.action??"Activity").replaceAll("_"," ")}</b><small>{x.entity_type??"Hotel record"} · {new Date(x.created_at).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div></li>)}</ol>:<p>No activity events have been recorded yet.</p>}</article>
  </section>
  <footer className="assistant-disclaimer">This version uses live Supabase data and transparent rules. Generative AI summaries, predictive models and autonomous actions are not enabled until an AI provider and verified operational policies are configured.</footer>
 </main>;
}
