"use client";
import Link from "next/link";
import {useCallback,useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft,ArrowUpRight,Search,Sparkles,ShieldCheck,Users,CalendarClock,HeartHandshake,ChartNoAxesCombined,Wallet,Building2,UtensilsCrossed,BrainCircuit,Globe2} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
import {HOTEL_SUITES} from "@/lib/intelligence/catalog";
const icons=[Users,CalendarClock,HeartHandshake,ChartNoAxesCombined,Wallet,Building2,Users,UtensilsCrossed,BrainCircuit,Globe2];
export default function IntelligenceIndex(){
 const router=useRouter(),[q,setQ]=useState(""),[enabled,setEnabled]=useState<string[]>([]),[loaded,setLoaded]=useState(false),[error,setError]=useState("");
 const load=useCallback(async()=>{
  const sb=getSupabaseBrowserClient();if(!sb){router.replace("/login");return}
  const {data:{user}}=await sb.auth.getUser();if(!user){router.replace("/login");return}
  const {data:m}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
  if(!m?.property_id){router.replace("/setup");return}
  const {data:trial}=await sb.rpc("get_my_hotel_subscription");if(trial&&!trial.is_platform_admin&&!trial.has_access){router.replace("/trial-expired");return}
  const [{data:mods,error:moduleError},{data:permissions,error:permissionError}]=await Promise.all([
   sb.from("property_modules").select("module_key,enabled").eq("property_id",m.property_id),
   sb.from("property_role_permissions").select("module_key,can_view").eq("property_id",m.property_id).eq("role",m.role).eq("can_view",true)
  ]);
  if(moduleError||permissionError){setError((moduleError??permissionError)?.message??"Unable to load your permissions.");setLoaded(true);return}
  const isAdmin=["owner","manager"].includes(m.role);
  const visible=new Set((permissions??[]).map(x=>x.module_key));
  const configured=new Map((mods??[]).map(x=>[x.module_key,x.enabled]));
  // A missing module row means "use the HotelOS default", not "hide every feature".
  const enabledByDefault=HOTEL_SUITES.filter(s=>configured.get(s.key)!==false).map(s=>s.key);
  setEnabled(enabledByDefault.filter(key=>isAdmin||visible.has(key)));setLoaded(true);
 },[router]);
 useEffect(()=>{load()},[load]);
 const suites=useMemo(()=>HOTEL_SUITES.filter(s=>enabled.includes(s.key)).map(s=>({...s,features:s.features.filter(f=>(f.name+" "+f.description).toLowerCase().includes(q.toLowerCase())),Icon:icons[HOTEL_SUITES.findIndex(x=>x.key===s.key)]})).filter(s=>s.features.length),[q,enabled]);
 return <main className="intel-shell">
  <header className="intel-top"><Link href="/dashboard"><ArrowLeft size={16}/> HotelOS workspace</Link><b>HOTEL<span>OS</span></b><span>HOTEL INTELLIGENCE</span></header>
  <section className="intel-hero"><span className="admin-kicker"><Sparkles size={13}/> THE HOTELOS INTELLIGENCE LAYER</span><h1>100 ways to make<br/><em>every stay exceptional.</em></h1><p>Ten connected suites. One operational source of truth. Every feature opens into its own property workspace.</p><div className="intel-stats"><div><b>100</b><small>WORKFLOWS</small></div><div><b>10</b><small>INTELLIGENCE SUITES</small></div><div><b>1</b><small>CONNECTED PROPERTY</small></div></div></section>
  <div className="intel-content"><label className="intel-search"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Find a feature, workflow or team…"/></label>{error&&<div className="admin-alert">{error}</div>}
   {!loaded?<div className="intel-empty">Loading your enabled HotelOS suites…</div>:suites.map(s=><section className="intel-suite" key={s.key}><div className="intel-suite-head"><div className="intel-suite-icon"><s.Icon size={20}/></div><div><span className="admin-kicker">SUITE {String(HOTEL_SUITES.findIndex(x=>x.key===s.key)+1).padStart(2,"0")} / 10</span><h2>{s.title}</h2><p>{s.description}</p></div><span className="intel-suite-count">{s.features.length} FEATURES</span></div><div className="intel-feature-grid intel-feature-swipe">{s.features.map(f=><Link href={"/intelligence/"+f.slug} className="intel-feature-card" key={f.slug}><span className="intel-feature-number">{String(f.number).padStart(2,"0")}</span><b>{f.name}</b><p>{f.description}</p><span className="intel-open">Open workspace <ArrowUpRight size={13}/></span></Link>)}</div></section>)}
   {loaded&&!suites.length&&<div className="intel-empty">No intelligence suites are enabled for your role. Ask your property admin to enable access in Admin → Roles & permissions.</div>}
  </div><footer className="intel-footer"><ShieldCheck size={14}/> Property-scoped data · Role-aware access · Consent-first guest intelligence</footer>
 </main>
}