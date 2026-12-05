"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock3, RefreshCw, Search, ShieldCheck, Trash2, UserRound, CalendarClock, Activity, Save, Pencil, X, Gauge, AlertTriangle } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { findFeature, findSuite } from "@/lib/intelligence/catalog";
import { getFeatureBlueprint, getFeatureSignal } from "@/lib/intelligence/blueprints";

type Row = Record<string, any>;
const writers: Record<string, string[]> = {
  "guest-intelligence": ["owner","manager","front_desk","concierge","staff"],
  "arrival-departure": ["owner","manager","front_desk","concierge"],
  "service-quality": ["owner","manager","front_desk","housekeeping","concierge","staff"],
  "revenue-intelligence": ["owner","manager","finance"],
  "financial-intelligence": ["owner","manager","finance"],
  "housekeeping-facilities": ["owner","manager","housekeeping","maintenance"],
  "hr-team": ["owner","manager","hr"],
  "food-retail": ["owner","manager","restaurant","kitchen","front_desk"],
  "ai-automation": ["owner","manager"],
  "future-ecosystem": ["owner","manager"]
};
const statuses = ["open","in_progress","waiting","needs_approval","completed","archived"];
const blank = {title:"",guest_name:"",room_label:"",assigned_to:"",due_at:"",priority:"normal",status:"open",amount:"",consent_status:"not_requested",confidence:"",details:""};
export default function FeaturePage() {
  const p=useParams<{feature:string}>(), router=useRouter();
  const feature=findFeature(String(p.feature??"")), suite=feature?findSuite(feature.suiteKey):undefined;
  const blueprint=feature?getFeatureBlueprint(feature.slug):null;
  const [property,setProperty]=useState(""),[role,setRole]=useState(""),[allowed,setAllowed]=useState(false),[canUpdate,setCanUpdate]=useState(false),[canDelete,setCanDelete]=useState(false),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false);
  const [rows,setRows]=useState<Row[]>([]),[q,setQ]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState(""),[editing,setEditing]=useState<string|null>(null);
  const [form,setForm]=useState({...blank}),[custom,setCustom]=useState<Record<string,string>>({});
  const load=useCallback(async()=>{
    if(!feature||!suite)return;
    const sb=getSupabaseBrowserClient(); if(!sb){router.replace("/login");return;}
    setBusy(true); const {data:{user}}=await sb.auth.getUser(); if(!user){router.replace("/login");return;}
    const {data:m}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
    if(!m?.property_id){router.replace("/setup");return;}
    const {data:trial}=await sb.rpc("get_my_hotel_subscription");
    if(trial&&!trial.is_platform_admin&&!trial.has_access){router.replace("/trial-expired");return;}
    setProperty(m.property_id);setRole(m.role);
    const isAdmin=["owner","manager"].includes(m.role);
    const [{data:mod},{data:permission}]=await Promise.all([
      sb.from("property_modules").select("enabled").eq("property_id",m.property_id).eq("module_key",suite.key).maybeSingle(),
      sb.from("property_role_permissions").select("can_view,can_create,can_update,can_delete").eq("property_id",m.property_id).eq("role",m.role).eq("module_key",suite.key).maybeSingle()
    ]);
    setCanView(isAdmin||!!permission?.can_view);
    setAllowed(isAdmin||!!permission?.can_create);
    setCanUpdate(isAdmin||!!permission?.can_update);
    setCanDelete(isAdmin||!!permission?.can_delete);
    if(!isAdmin&&!permission?.can_view){setError("Your role does not have view access to this intelligence suite. Ask your property owner to grant access.");setRows([]);setBusy(false);return;}
    if(!mod?.enabled){setError("This intelligence suite is disabled by your property administrator.");setRows([]);setBusy(false);return;}
    const {data,error}=await sb.from("hotel_intelligence_records").select("*").eq("property_id",m.property_id).eq("feature_key",feature.slug).order("created_at",{ascending:false}).limit(250);
    if(error)setError(error.message);else setRows(data??[]);setBusy(false);
  },[feature,suite,router]);
  useEffect(()=>{load();},[load]);
  const filtered=useMemo(()=>rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q.toLowerCase())),[rows,q]);
  const counts=useMemo(()=>({open:rows.filter(r=>!["completed","archived"].includes(r.status)).length,urgent:rows.filter(r=>["urgent","high"].includes(r.priority)&&!["completed","archived"].includes(r.status)).length,overdue:rows.filter(r=>r.due_at&&new Date(r.due_at)<new Date()&&!["completed","archived"].includes(r.status)).length,done:rows.filter(r=>r.status==="completed").length}),[rows]);\n  const liveSignal=getFeatureSignal(feature?.slug??"",custom);
  function reset(){setForm({...blank});setCustom({});setEditing(null);}
  async function save(e:React.FormEvent){
    e.preventDefault();if((editing?!canUpdate:!allowed)||!feature||!suite||!blueprint)return;
    const sb=getSupabaseBrowserClient();if(!sb)return;
    if(feature.slug==="stay-dna"&&form.consent_status!=="granted"){setError("Stay DNA requires explicit guest consent before saving a preference profile.");return;}
    if(feature.slug==="guest-privacy-and-trust-centre"&&form.consent_status==="not_requested"){setError("Record the guest privacy request or consent state before saving.");return;}
    setSaving(true);setError("");const {data:{user}}=await sb.auth.getUser();
    const payload={property_id:property,suite_key:suite.key,feature_key:feature.slug,title:form.title.trim(),guest_name:form.guest_name.trim()||null,room_label:form.room_label.trim()||null,assigned_to:form.assigned_to.trim()||null,due_at:form.due_at?new Date(form.due_at).toISOString():null,priority:form.priority,status:form.status,amount:form.amount?Number(form.amount):null,consent_status:form.consent_status,confidence:form.confidence?Number(form.confidence):null,details:form.details.trim()||null,payload:custom,created_by:user?.id};
    const result=editing
      ? await sb.from("hotel_intelligence_records").update({...payload,created_by:undefined}).eq("id",editing).eq("property_id",property).select("*").single()
      : await sb.from("hotel_intelligence_records").insert(payload).select("*").single();
    if(result.error)setError(result.error.message);
    else{setRows(x=>editing?x.map(r=>r.id===editing?result.data:r):[result.data,...x]);setNotice(editing?"Workflow changes saved.":"Saved to the live HotelOS property database.");reset();}
    setSaving(false);
  }
  function edit(r:Row){
    setEditing(r.id);setForm({title:r.title??"",guest_name:r.guest_name??"",room_label:r.room_label??"",assigned_to:r.assigned_to??"",due_at:r.due_at?new Date(r.due_at).toISOString().slice(0,16):"",priority:r.priority??"normal",status:r.status??"open",amount:r.amount==null?"":String(r.amount),consent_status:r.consent_status??"not_requested",confidence:r.confidence==null?"":String(r.confidence),details:r.details??""});setCustom(r.payload??{});window.scrollTo({top:document.body.scrollHeight,behavior:"smooth"});
  }
  async function update(id:string,status:string){const sb=getSupabaseBrowserClient();if(!sb)return;const {data,error}=await sb.from("hotel_intelligence_records").update({status,updated_at:new Date().toISOString()}).eq("id",id).eq("property_id",property).select("*").single();if(error)setError(error.message);else{setRows(x=>x.map(r=>r.id===id?data:r));setNotice("Workflow status updated.");}}
  async function remove(id:string){if(!canDelete)return;const sb=getSupabaseBrowserClient();if(!sb)return;const {error}=await sb.from("hotel_intelligence_records").delete().eq("id",id).eq("property_id",property);if(error)setError(error.message);else{setRows(x=>x.filter(r=>r.id!==id));setNotice("Record deleted.");}}
  if(!feature||!suite||!blueprint)return <main className="intel-shell"><div className="intel-empty">Feature not found. <Link href="/intelligence">Return to all features</Link></div></main>;
  return <main className="intel-shell">
    <header className="intel-top"><Link href="/intelligence"><ArrowLeft size={16}/> All 100 features</Link><b>HOTEL<span>OS</span></b><span>{suite.title.toUpperCase()}</span></header>
    <section className="intel-detail-hero"><span className="admin-kicker">FEATURE {String(feature.number).padStart(2,"0")} / 100 · {suite.title.toUpperCase()}</span><h1>{feature.name}</h1><p>{feature.description}</p><div className="intel-detail-meta"><span><ShieldCheck size={14}/> Property-scoped access</span><span><Activity size={14}/> Live operational records</span><span><Clock3 size={14}/> Owner and due-date tracking</span></div></section>
    <div className="intel-content">
      <section className="intel-blueprint"><div><span className="admin-kicker">FEATURE PLAYBOOK</span><h2>{blueprint.metric}</h2><p>{blueprint.objective}</p></div><div className="intel-checklist">{blueprint.checklist.map((x,i)=><span key={i}><CheckCircle2 size={14}/>{x}</span>)}</div></section>
      <div className="intel-kpi-grid"><article><span>OPEN WORK</span><b>{counts.open}</b><small>Needs follow-through</small></article><article><span>HIGH PRIORITY</span><b>{counts.urgent}</b><small>High or urgent items</small></article><article><span>OVERDUE</span><b>{counts.overdue}</b><small>Past due and not closed</small></article><article><span>COMPLETED</span><b>{counts.done}</b><small>Closed workflows</small></article></div>
      <div className="intel-detail-layout">
        <section className="intel-record-panel"><div className="intel-record-head"><div><span className="admin-kicker">LIVE WORKSPACE</span><h2>{feature.name}</h2><p>{filtered.length} saved records · Supabase</p></div><button onClick={load} className="intel-refresh"><RefreshCw size={14}/> Refresh</button></div>
          {error&&<div className="admin-alert">{error}</div>}{notice&&<div className="admin-notice"><CheckCircle2 size={15}/>{notice}</div>}
          <label className="intel-search"><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search saved records…"/></label>
          <div className="intel-record-list">{busy?<div className="intel-empty">Loading secure property records…</div>:filtered.length?filtered.map(r=><article className="intel-record" key={r.id}>
            <div className="intel-record-top"><span className="intel-record-priority">{r.priority}</span><span className={"intel-record-status status-"+r.status}>{r.status.replaceAll("_"," ")}</span></div>
            <h3>{r.title}</h3><p>{r.details||"No additional notes provided."}</p>
            {r.payload&&Object.keys(r.payload).length>0&&<div className="intel-custom-data">{blueprint.fields.map(f=>r.payload[f.key]!=null&&r.payload[f.key]!==""?<span key={f.key}><small>{f.label}</small><b>{String(r.payload[f.key])}</b></span>:null)}</div>}{getFeatureSignal(feature.slug,r.payload??{})&&<div className="intel-calculated-signal compact"><b>{getFeatureSignal(feature.slug,r.payload??{})!.label}: {getFeatureSignal(feature.slug,r.payload??{})!.value.toLocaleString("en-IN")} {getFeatureSignal(feature.slug,r.payload??{})!.unit}</b><p>{getFeatureSignal(feature.slug,r.payload??{})!.interpretation}</p></div>}
            <div className="intel-record-meta">{r.guest_name&&<span><UserRound size={13}/>{r.guest_name}</span>}{r.room_label&&<span>Room / area: {r.room_label}</span>}{r.assigned_to&&<span>Owner: {r.assigned_to}</span>}{r.due_at&&<span><CalendarClock size={13}/>{new Date(r.due_at).toLocaleString("en-IN")}</span>}{r.amount!==null&&<span>₹{Number(r.amount).toLocaleString("en-IN")}</span>}{r.confidence!==null&&<span>Confidence {r.confidence}%</span>}{r.consent_status!=="not_requested"&&<span>Consent: {r.consent_status}</span>}</div>
            <div className="intel-record-actions"><label>Status <select value={r.status} disabled={!canUpdate} onChange={e=>update(r.id,e.target.value)}>{statuses.map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label>{canUpdate&&<button onClick={()=>edit(r)} aria-label="Edit record"><Pencil size={14}/> Edit</button>}{canDelete&&<button onClick={()=>remove(r.id)} aria-label="Delete record"><Trash2 size={14}/></button>}</div>
          </article>):<div className="intel-empty"><Activity size={25}/><b>No records yet</b><span>Create the first {feature.name.toLowerCase()} workflow for this property.</span></div>}</div>
        </section>
        <aside className="intel-create-panel"><div className="intel-create-head"><span className="admin-kicker">{editing?"EDIT WORKFLOW":"QUICK ENTRY · "+feature.number+"/100"}</span><h2>{editing?"Update record":"Create workflow"}</h2><p>Capture feature-specific evidence, accountability and the next action.</p></div>
          {(allowed||canUpdate)?<form className="intel-form" onSubmit={save}>
            <label>Workflow title<input required minLength={2} maxLength={140} value={form.title} onChange={e=>setForm(x=>({...x,title:e.target.value}))} placeholder={feature.name+" · e.g. Room 204"}/></label>
            <div className="intel-form-grid"><label>Guest / contact<input value={form.guest_name} onChange={e=>setForm(x=>({...x,guest_name:e.target.value}))}/></label><label>Room / area<input value={form.room_label} onChange={e=>setForm(x=>({...x,room_label:e.target.value}))}/></label><label>Accountable owner<input value={form.assigned_to} onChange={e=>setForm(x=>({...x,assigned_to:e.target.value}))}/></label><label>Due date<input type="datetime-local" value={form.due_at} onChange={e=>setForm(x=>({...x,due_at:e.target.value}))}/></label><label>Priority<select value={form.priority} onChange={e=>setForm(x=>({...x,priority:e.target.value}))}>{["low","normal","high","urgent"].map(x=><option key={x}>{x}</option>)}</select></label><label>Status<select value={form.status} onChange={e=>setForm(x=>({...x,status:e.target.value}))}>{statuses.map(x=><option key={x}>{x}</option>)}</select></label></div>
            <div className="intel-specific-fields"><span className="admin-kicker">FEATURE-SPECIFIC DATA</span>{blueprint.fields.map(f=><label key={f.key}>{f.label}{f.type==="select"?<select value={custom[f.key]??""} onChange={e=>setCustom(x=>({...x,[f.key]:e.target.value}))}><option value="">Select…</option>{(f.options??[]).map(o=><option key={o}>{o}</option>)}</select>:<input type={f.type==="date"?"date":f.type==="number"?"number":"text"} step={f.type==="number"?"any":undefined} value={custom[f.key]??""} onChange={e=>setCustom(x=>({...x,[f.key]:e.target.value}))} placeholder={f.placeholder}/>}</label>)}</div>{liveSignal&&<div className="intel-calculated-signal"><span className="admin-kicker">LIVE CALCULATION · EXPLAINABLE</span><b>{liveSignal.label}: {liveSignal.value.toLocaleString("en-IN")} {liveSignal.unit}</b><p>{liveSignal.interpretation}</p></div>}
            <div className="intel-form-grid"><label>Amount / estimate (₹)<input type="number" min="0" step=".01" value={form.amount} onChange={e=>setForm(x=>({...x,amount:e.target.value}))}/></label><label>Signal confidence (%)<input type="number" min="0" max="100" value={form.confidence} onChange={e=>setForm(x=>({...x,confidence:e.target.value}))}/></label><label>Guest consent<select value={form.consent_status} onChange={e=>setForm(x=>({...x,consent_status:e.target.value}))}>{["not_requested","requested","granted","declined","withdrawn"].map(x=><option key={x}>{x}</option>)}</select></label></div>
            <label>Operational notes / evidence<textarea rows={4} value={form.details} onChange={e=>setForm(x=>({...x,details:e.target.value}))}/></label>
            <div className="intel-form-actions"><button className="admin-primary intel-save" disabled={saving}><Save size={15}/>{saving?"Saving…":editing?"Save changes":"Save workflow"}</button>{editing&&<button type="button" className="intel-refresh" onClick={reset}><X size={14}/> Cancel edit</button>}</div>
          </form>:<div className="intel-readonly"><ShieldCheck size={20}/><b>View-only workspace</b><p>Your role ({role.replaceAll("_"," ")}) cannot create records in this suite. Ask an owner to adjust access.</p></div>}
        </aside>
      </div>
    </div>
    <footer className="intel-footer"><ShieldCheck size={14}/> Supabase row-level security enforces property access. Review all recommendations before taking guest, staffing or financial action.</footer>
  </main>;
}
