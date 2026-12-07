"use client";
import Link from "next/link";
import {useParams} from "next/navigation";
import {useEffect,useMemo,useState} from "react";
import {ArrowLeft,ArrowUpRight,RefreshCw,ShieldCheck,Search,Users,CalendarDays,ChartNoAxesCombined,ChevronDown} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
import {HOTEL_SUITES} from "@/lib/intelligence/catalog";
import {useSuiteAccess} from "@/lib/intelligence/useSuiteAccess";
import {getFeatureIcon} from "@/lib/intelligence/feature-icon";
type Stat={label:string;value:string;hint:string};
const INR=(n:number)=>"₹"+Math.round(n).toLocaleString("en-IN");
const today=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
async function loadStats(sb:any,pid:string):Promise<Stat[]>{
 const day=today(),start=new Date(day+"T00:00:00+05:30").toISOString();
 const [{data:reservations,error:e1},{data:rooms,error:e2},{data:payments,error:e3},{data:tasks,error:e4},{data:guests,error:e5},{data:orders,error:e6}]=await Promise.all([
  sb.from("reservations").select("status,check_in,check_out").eq("property_id",pid).limit(1000),
  sb.from("rooms").select("status").eq("property_id",pid),
  sb.from("payments").select("amount,status").eq("property_id",pid).limit(1000),
  sb.from("housekeeping_tasks").select("status").eq("property_id",pid).limit(1000),
  sb.from("guests").select("vip").eq("property_id",pid).limit(1000),
  sb.from("menu_orders").select("status,total,created_at").eq("property_id",pid).gte("created_at",start).limit(1000)
 ]);
 const failure=[e1,e2,e3,e4,e5,e6].find(Boolean);if(failure)throw failure;
 const rr=reservations??[],rm=rooms??[],pay=payments??[],tk=tasks??[],gg=guests??[],oo=orders??[];
 const arrivals=rr.filter((x:any)=>x.check_in===day&&["confirmed","pending"].includes(x.status)).length;
 const occupied=rm.filter((x:any)=>x.status==="occupied").length;
 const collected=pay.filter((x:any)=>x.status==="paid").reduce((s:number,x:any)=>s+Number(x.amount??0),0);
 const open=tk.filter((x:any)=>!["completed","resolved","closed","cancelled","done"].includes(String(x.status))).length;
 const vip=gg.filter((x:any)=>x.vip===true).length;
 const sales=oo.reduce((s:number,x:any)=>s+Number(x.total??0),0);
 return [{label:"Arrivals today",value:String(arrivals),hint:"Confirmed / pending stays"},{label:"Occupancy",value:rm.length?Math.round(occupied/rm.length*100)+"%":"—",hint:occupied+" of "+rm.length+" rooms occupied"},{label:"Payments collected",value:INR(collected),hint:"Verified paid records"},{label:"Open tasks",value:String(open),hint:"Housekeeping tasks awaiting completion"},{label:"VIP guests",value:String(vip),hint:"Guest directory"},{label:"Today's orders",value:String(oo.length),hint:INR(sales)+" order value"}];
}
const groupNames=["Daily work","Planning & coordination","Insights & improvement"];
const groupIcons=[Users,CalendarDays,ChartNoAxesCombined];
export default function SuitePage(){
 const {suite:key}=useParams<{suite:string}>(),access=useSuiteAccess(),suite=HOTEL_SUITES.find(s=>s.key===key);
 const [stats,setStats]=useState<Stat[]|null>(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[q,setQ]=useState("");
 async function refresh(){const sb=getSupabaseBrowserClient();if(!sb||!access.propertyId||!suite)return;setBusy(true);setErr("");try{setStats(await loadStats(sb,access.propertyId))}catch(e){setErr((e as any)?.message??"Analysis load nahi hua");setStats([])}finally{setBusy(false)}}
 useEffect(()=>{if(access.loaded&&access.propertyId)void refresh()},[access.loaded,access.propertyId,key]);
 const groups=useMemo(()=>suite?[suite.features.slice(0,3),suite.features.slice(3,7),suite.features.slice(7)]:[],[suite]);
 if(!suite)return <main className="intel-shell"><div className="intel-empty">Suite nahi mili. <Link href="/suites">Sab suites</Link></div></main>;
 if(access.loaded&&!access.enabledKeys.includes(suite.key))return <main className="intel-shell"><div className="intel-empty">Is suite ka access aapke role/plan mein nahi hai. <Link href="/suites">Wapas</Link></div></main>;
 return <main className="intel-shell"><header className="intel-top"><Link href="/suites"><ArrowLeft size={16}/> All suites</Link><b>HOTEL<span>OS</span></b><span>{suite.title.toUpperCase()}</span></header>
 <nav className="intel-suite-switch" aria-label="Switch suite">{HOTEL_SUITES.filter(s=>access.enabledKeys.includes(s.key)).map(s=><Link key={s.key} href={`/suites/${s.key}`} aria-current={s.key===suite.key?"page":undefined}>{s.title}</Link>)}</nav>
 <section className="intel-detail-hero"><span className="admin-kicker">YOUR WORKSPACE</span><h1>{suite.title}</h1><p>{suite.description}</p><p className="suite-plain-hint">Start with the live overview. Choose a clearly named tool only when you need it.</p></section>
 <div className="intel-content"><section className="intel-analysis"><div className="intel-analysis-head"><div><h2>At a glance</h2><p>Live numbers from your property</p></div><button className="intel-refresh" onClick={refresh} disabled={busy}><RefreshCw size={14}/>{busy?"Loading…":"Refresh"}</button></div>{err&&<div className="admin-alert">{err}</div>}<div className="intel-stat-grid">{(stats??[]).map(s=><article key={s.label}><small>{s.label}</small><strong>{s.value}</strong><small>{s.hint}</small></article>)}{stats===null&&<div className="intel-empty">Loading property data…</div>}</div><p className="intel-data-note">Only recorded property data is shown. Missing records are not replaced with sample numbers.</p></section>
 <section className="suite-tools"><div className="suite-tools-heading"><div><span className="admin-kicker">TOOLS, WITHOUT THE CLUTTER</span><h2>What would you like to do?</h2><p>Search by the name of a task. Each tool opens one focused workspace.</p></div></div><label className="intel-search"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search tools in this suite…"/></label>
 {groups.map((items,index)=>{const filtered=items.filter(f=>(f.name+" "+f.description).toLowerCase().includes(q.toLowerCase()));if(!filtered.length)return null;const Icon=groupIcons[index];return <section className="suite-tool-group" key={groupNames[index]}><header><span className="suite-group-icon"><Icon size={17}/></span><div><h3>{groupNames[index]}</h3><small>{filtered.length} simple tools</small></div></header><div className="suite-tool-list">{filtered.map(f=>{const Icon=getFeatureIcon(f.name);return <Link href={`/intelligence/${f.slug}`} className="suite-tool-row" key={f.slug}><span className="suite-tool-number"><Icon size={18}/></span><span className="suite-tool-copy"><b>{f.name}</b><small>{f.description}</small></span><span className="suite-tool-open">Open <ArrowUpRight size={14}/></span></Link>})}</div></section>})}
 {q&&!groups.some(g=>g.some(f=>(f.name+" "+f.description).toLowerCase().includes(q.toLowerCase())))&&<div className="intel-empty">No tools match that search. Try a shorter word.</div>}
 </section></div><footer className="intel-footer"><ShieldCheck size={14}/> Property-scoped data · Role-aware access</footer></main>
}
