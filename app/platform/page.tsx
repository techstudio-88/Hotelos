"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {Activity,Building2,CheckCircle2,ChevronRight,Clock3,LayoutDashboard,LogOut,Menu,RefreshCw,ShieldCheck,SlidersHorizontal} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
type Property={id:string;name:string;city:string|null;created_at:string};
type Subscription={property_id:string;status:string;trial_ends_at:string|null;current_period_end:string|null};
type Row=Property & {subscription?:Subscription};
const fmt=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"—";
const days=(v:string|null|undefined)=>v?Math.max(0,Math.ceil((new Date(v).getTime()-Date.now())/86400000)):0;
export default function PlatformAdminPage(){
 const router=useRouter();const [rows,setRows]=useState<Row[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState("");const [mobileOpen,setMobileOpen]=useState(false);const [query,setQuery]=useState("");const [filter,setFilter]=useState("all");const [email,setEmail]=useState("");
 const load=useCallback(async()=>{
  const sb=getSupabaseBrowserClient();if(!sb){router.replace("/login");return;}
  const {data:{user}}=await sb.auth.getUser();if(!user){router.replace("/login");return;}setEmail(user.email??"");
  const {data:isAdmin,error:adminError}=await sb.rpc("is_hotel_platform_admin");if(adminError||!isAdmin){router.replace("/dashboard");return;}
  const [p,s]=await Promise.all([sb.from("properties").select("id,name,city,created_at").order("created_at",{ascending:false}),sb.from("hotel_subscriptions").select("property_id,status,trial_ends_at,current_period_end")]);
  if(p.error||s.error){setError(p.error?.message||s.error?.message||"Unable to load properties.");setLoading(false);return;}
  const subs=(s.data||[]) as Subscription[];setRows(((p.data||[]) as Property[]).map(x=>({...x,subscription:subs.find(y=>y.property_id===x.id)})));setLoading(false);
 },[router]);
 useEffect(()=>{void load()},[load]);
 const filtered=useMemo(()=>rows.filter(r=>(filter==="all"||(r.subscription?.status||"none")===filter)&&[r.name,r.city||"",r.id].join(" ").toLowerCase().includes(query.toLowerCase())),[rows,filter,query]);
 const stats={total:rows.length,trial:rows.filter(r=>r.subscription?.status==="trialing"&&days(r.subscription.trial_ends_at)>0).length,active:rows.filter(r=>r.subscription?.status==="active"&&days(r.subscription.current_period_end)>0).length,expired:rows.filter(r=>!r.subscription||r.subscription.status==="expired"||r.subscription.status==="suspended"||(r.subscription.status==="trialing"&&days(r.subscription.trial_ends_at)===0)).length};
 async function setStatus(row:Row,status:string){const sb=getSupabaseBrowserClient();if(!sb)return;setBusy(row.id);setError("");setNotice("");const {error}=await sb.rpc("platform_set_hotel_subscription",{p_property_id:row.id,p_status:status,p_days:status==="trialing"?3:30});setBusy("");if(error){setError(error.message);return;}setNotice(row.name+" subscription updated to "+status+".");await load();}
 async function signOut(){const sb=getSupabaseBrowserClient();await sb?.auth.signOut();router.replace("/login");}
 if(loading)return <main className="platform-loading"><span className="platform-spinner"/>Opening HotelOS control centre…</main>;
 return <main className="platform-shell">
  {mobileOpen&&<button className="platform-scrim" aria-label="Close navigation" onClick={()=>setMobileOpen(false)}/>}
  <aside className={mobileOpen?"platform-sidebar open":"platform-sidebar"}>
   <Link href="/" className="platform-brand"><span>H</span><b>HOTEL<span>OS</span></b><small>PLATFORM CONTROL</small></Link>
   <div className="platform-scope"><Building2 size={17}/><span><b>HotelOS platform</b><small>All properties</small></span></div>
   <div className="platform-nav-label">CONTROL CENTRE</div>
   <nav><a className="active" href="#overview" onClick={()=>setMobileOpen(false)}><LayoutDashboard size={17}/>Overview</a><a href="#properties" onClick={()=>setMobileOpen(false)}><Building2 size={17}/>Properties</a><a href="#subscriptions" onClick={()=>setMobileOpen(false)}><SlidersHorizontal size={17}/>Subscriptions</a></nav>
   <div className="platform-sidebar-bottom"><div className="platform-admin-card"><ShieldCheck size={17}/><b>Administrator access</b><small>Protected platform-level controls</small></div><button className="platform-profile" onClick={signOut}><span>{(email[0]||"A").toUpperCase()}</span><i><b>{email||"Platform admin"}</b><small>Sign out securely</small></i><LogOut size={15}/></button></div>
  </aside>
  <section className="platform-main">
   <header className="platform-topbar"><button className="platform-menu" onClick={()=>setMobileOpen(true)} aria-label="Open navigation"><Menu size={19}/></button><div><span>HotelOS</span><ChevronRight size={14}/><b>Platform control</b></div><button className="platform-refresh" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></header>
   <div className="platform-content">
    <div className="platform-heading" id="overview"><div><span className="platform-eyebrow"><i/> PLATFORM ADMINISTRATION</span><h1>Good operations start <em>here.</em></h1><p>Manage hotel workspaces, trial access and subscription status from one control room.</p></div><span className="platform-heading-mark">H<span>OS</span></span></div>
    {error&&<div className="platform-alert error">{error}</div>}{notice&&<div className="platform-alert success"><CheckCircle2 size={15}/>{notice}</div>}
    <div className="platform-metrics"><article><small>ALL PROPERTIES</small><b>{stats.total}</b><span>Registered workspaces</span></article><article><small>TRIALS RUNNING</small><b>{stats.trial}</b><span>Within their 3-day window</span></article><article><small>ACTIVE PLANS</small><b>{stats.active}</b><span>Manually activated</span></article><article><small>EXPIRED / PAUSED</small><b>{stats.expired}</b><span>Access restricted</span></article></div>
    <section className="platform-panel" id="properties"><div className="platform-panel-head"><div><span className="platform-eyebrow">TENANT DIRECTORY</span><h2>Hotel properties</h2><p>Search, review and manage every registered workspace.</p></div><span className="platform-total">{filtered.length} SHOWN</span></div>
     <div className="platform-filters"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search hotel name, city or ID…"/><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="trialing">Trialing</option><option value="active">Active</option><option value="expired">Expired</option><option value="suspended">Suspended</option></select></div>
     <div className="platform-table-wrap"><table className="platform-table"><thead><tr><th>PROPERTY</th><th>CREATED</th><th>SUBSCRIPTION</th><th>ACCESS ENDS</th><th>CONTROL</th></tr></thead><tbody>
      {filtered.map(row=>{const sub=row.subscription;const end=sub?.status==="trialing"?sub.trial_ends_at:sub?.current_period_end;return <tr key={row.id}><td><b>{row.name}</b><small>{row.city||"City not set"} · {row.id.slice(0,8)}</small></td><td>{fmt(row.created_at)}</td><td><span className={"platform-status "+(sub?.status||"none")}>{sub?.status||"not configured"}</span></td><td>{fmt(end)}{sub?.status==="trialing"&&days(end)>0&&<small>{days(end)} days left</small>}</td><td><div className="platform-row-actions"><button disabled={busy===row.id} onClick={()=>void setStatus(row,"active")}>Activate 30d</button><button disabled={busy===row.id} onClick={()=>void setStatus(row,"trialing")}>Restart 3d</button><button disabled={busy===row.id} onClick={()=>void setStatus(row,"expired")}>Expire</button></div></td></tr>})}
      {filtered.length===0&&<tr><td colSpan={5} className="platform-empty">No properties match this filter.</td></tr>}
     </tbody></table></div>
    </section>
    <section className="platform-panel" id="subscriptions"><div className="platform-panel-head"><div><span className="platform-eyebrow">SUBSCRIPTION POLICY</span><h2>Trial & access rules</h2><p>Trial access is evaluated by the database on every protected request.</p></div></div><div className="platform-policy-grid"><article><Clock3 size={18}/><b>3-day trial</b><p>Begins when an owner creates a hotel workspace—not when they merely open the signup form.</p></article><article><ShieldCheck size={18}/><b>Automatic expiry</b><p>Expired trials lose property-data access through row-level security, even if the UI remains open.</p></article><article><Activity size={18}/><b>Admin override</b><p>Platform administrators can activate a property for 30 days or restart its 3-day trial.</p></article></div></section>
    <footer className="platform-footer">HOTELOS PLATFORM CONTROL <span>SECURE · ROLE-BASED · AUDITABLE</span></footer>
   </div>
  </section>
  <nav className="platform-mobile-dock"><a className="active" href="#overview"><LayoutDashboard size={18}/><span>Overview</span></a><a href="#properties"><Building2 size={18}/><span>Properties</span></a><a href="#subscriptions"><SlidersHorizontal size={18}/><span>Plans</span></a></nav>
 </main>;
}
