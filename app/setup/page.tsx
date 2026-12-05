"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {Building2,MapPin,ArrowRight,ShieldCheck,Sparkles} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

export default function PropertySetupPage(){
  const router=useRouter();
  const [name,setName]=useState("");
  const [city,setCity]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function createProperty(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError("");
    try{
      const supabase=getSupabaseBrowserClient();
      if(!supabase)throw new Error("HotelOS database connection is not configured.");
      const {data:{user}}=await supabase.auth.getUser();
      if(!user)throw new Error("Please sign in again to create your property.");
      const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+user.id.slice(0,6);
      const {data:propertyId,error:rpcError}=await supabase.rpc("create_hotel_property",{p_name:name.trim(),p_slug:slug,p_city:city.trim()||null});
      if(rpcError||!propertyId)throw new Error(rpcError?.message??"Property could not be created.");
      router.replace("/dashboard");
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"Unable to create property.");setBusy(false)}
  }
  return <main className="auth-screen">
    <div className="auth-art"><div className="auth-art-orbit"/><div className="auth-art-copy"><span className="brand-lockup"><span className="brand-symbol">H</span> HOTEL<span>OS</span></span><p>Every great stay<br/><em>starts here.</em></p><small>YOUR PROPERTY. YOUR PEOPLE. ONE CONNECTED WORKSPACE.</small></div><div className="auth-art-footer">FRONT DESK · HOUSEKEEPING · GUEST EXPERIENCE</div></div>
    <section className="auth-panel"><div className="auth-form-wrap"><div className="auth-icon"><Building2 size={22}/></div><span className="eyebrow">WELCOME TO HOTELos</span><h1>Set up your<br/>property.</h1><p className="auth-sub">Create your hotel workspace. You will become its owner and can invite your team afterwards.</p>
      <form onSubmit={createProperty} className="auth-form"><label>Hotel or property name</label><div className="auth-input"><Building2 size={17}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. The Grand Meridian" minLength={2} required/></div><label>City (optional)</label><div className="auth-input"><MapPin size={17}/><input value={city} onChange={e=>setCity(e.target.value)} placeholder="e.g. New Delhi"/></div><button className="primary-btn full" type="submit" disabled={busy}>{busy?"Creating your workspace…":"Create hotel workspace"} <ArrowRight size={15}/></button></form>
      {error&&<div className="auth-error" role="alert">{error}</div>}<div className="auth-secure"><ShieldCheck size={15}/> Your hotel records are isolated by property-level database permissions.</div>
      <div className="setup-next"><Sparkles size={15}/><span><b>What happens next?</b><small>Your owner workspace opens first. Add rooms, team members, rates and guest records as you go.</small></span></div>
    </div><p className="auth-bottom">HotelOS · Hospitality, in perfect rhythm.</p></section>
  </main>;
}
