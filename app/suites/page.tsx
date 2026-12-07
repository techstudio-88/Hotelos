"use client";
import Link from "next/link";
import {useMemo,useState} from "react";
import {ArrowLeft,ArrowUpRight,Search,Sparkles,ShieldCheck,Users,CalendarClock,HeartHandshake,ChartNoAxesCombined,Wallet,Building2,UtensilsCrossed,BrainCircuit,Globe2} from "lucide-react";
import {HOTEL_SUITES} from "@/lib/intelligence/catalog";
import {useSuiteAccess} from "@/lib/intelligence/useSuiteAccess";
import {getFeatureIcon} from "@/lib/intelligence/feature-icon";
const ICONS=[Users,CalendarClock,HeartHandshake,ChartNoAxesCombined,Wallet,Building2,Users,UtensilsCrossed,BrainCircuit,Globe2];
export default function SuitesHub(){
 const access=useSuiteAccess();const [q,setQ]=useState("");
 const suites=useMemo(()=>HOTEL_SUITES.filter(s=>access.enabledKeys.includes(s.key)),[access.enabledKeys]);
 const matches=useMemo(()=>{const t=q.trim().toLowerCase();if(!t)return[];return suites.flatMap(s=>s.features.filter(f=>(f.name+" "+f.description).toLowerCase().includes(t)).map(f=>({suite:s,feature:f})))},[q,suites]);
 return <main className="intel-shell"><header className="intel-top"><Link href="/dashboard"><ArrowLeft size={16}/> Dashboard</Link><b>HOTEL<span>OS</span></b><span>SUITES</span></header>
 <section className="intel-hero" style={{paddingBottom:12}}><span className="admin-kicker"><Sparkles size={13}/> ALL YOUR TOOLS, ONE PLACE</span><h1 style={{fontSize:"clamp(30px,7vw,52px)"}}>Choose a <em>workspace.</em></h1><p>Har suite ka apna analysis aur uske saare features ek jagah.</p></section>
 <div className="intel-content"><label className="intel-search"><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Koi bhi feature dhoondho…"/></label>
 {access.error&&<div className="admin-alert">{access.error}</div>}{!access.loaded&&<div className="intel-empty">Loading your workspaces…</div>}
 {q.trim()?<section style={{display:"grid",gap:10,margin:"14px 0"}}><b>{matches.length} feature mile</b>{matches.map(({suite,feature})=>{const Icon=getFeatureIcon(feature.name);return <Link key={feature.slug} href={`/suites/${suite.key}#${feature.slug}`} className="intel-feature-card"><span className="intel-feature-number"><Icon size={18}/></span><b>{feature.name}</b><p>{feature.description}</p><small>{suite.title}</small></Link>})}{!matches.length&&<div className="intel-empty">Kuch nahi mila. Doosra shabd try karo.</div>}</section>:<div className="intel-suite-grid">{suites.map(s=>{const i=HOTEL_SUITES.findIndex(x=>x.key===s.key),Icon=ICONS[i]??Sparkles;return <Link key={s.key} href={`/suites/${s.key}`} className="intel-suite"><span className="intel-suite-top"><span className="intel-suite-icon"><Icon size={22}/></span><small>{s.features.length} FEATURES</small></span><b>{s.title}</b><span>{s.description}</span><strong>Open workspace <ArrowUpRight size={14}/></strong></Link>})}</div>}
 {access.loaded&&!suites.length&&<div className="intel-empty">Aapke role ke liye koi suite enabled nahi hai. Owner se access maangein.</div>}</div><footer className="intel-footer"><ShieldCheck size={14}/> Property-scoped data · Role-aware access</footer></main>
}