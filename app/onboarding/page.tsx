"use client";

import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRight,CheckCircle2,ClipboardCheck,RefreshCw} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
type Step={id:string;title:string;description:string;href:string;done:boolean;optional?:boolean};
export default function OnboardingPage(){
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState("");
 const [propertyName,setPropertyName]=useState("Your hotel"),[steps,setSteps]=useState<Step[]>([]);
 async function load(){
  const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client is not configured.");
  const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}
  const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();if(memberError||!member?.property_id)throw new Error(memberError?.message??"No active hotel membership.");
  const id=member.property_id;
  const [{data:property},{data:settings},{count:roomCount},{count:typeCount},{count:staffCount},{count:categoryCount},{count:itemCount},{data:modules}]=await Promise.all([
   sb.from("properties").select("name,address,phone,email").eq("id",id).single(),
   sb.from("property_settings").select("preferences").eq("property_id",id).maybeSingle(),
   sb.from("rooms").select("id",{count:"exact",head:true}).eq("property_id",id),
   sb.from("room_types").select("id",{count:"exact",head:true}).eq("property_id",id),
   sb.from("staff_profiles").select("id",{count:"exact",head:true}).eq("property_id",id),
   sb.from("menu_categories").select("id",{count:"exact",head:true}).eq("property_id",id).eq("is_active",true),
   sb.from("menu_items").select("id",{count:"exact",head:true}).eq("property_id",id).eq("is_available",true),
   sb.from("property_modules").select("module_key,enabled").eq("property_id",id)
  ]);
  setPropertyName(property?.name??"Your hotel");
  const menuEnabled=(modules??[]).some(x=>x.module_key==="menu"&&x.enabled);
  setSteps([
   {id:"profile",title:"Complete hotel profile",description:"Add the property's address, phone and contact email.",href:"/admin",done:!!(property?.address&&property?.phone&&property?.email)},
   {id:"rooms",title:"Add room inventory",description:"Create room types and add rooms with floor and status details.",href:"/dashboard",done:(roomCount??0)>0&&(typeCount??0)>0},
   {id:"staff",title:"Set up the team",description:"Add staff profiles and assign each person the correct property role.",href:"/dashboard",done:(staffCount??0)>0},
   {id:"menu",title:"Publish the guest menu",description:menuEnabled?"Add an active menu category and at least one available item.":"Menu module is disabled; enable it if your hotel offers food or room service.",href:"/admin/menu",done:!menuEnabled||((categoryCount??0)>0&&(itemCount??0)>0),optional:!menuEnabled},
   {id:"wifi",title:"Configure guest Wi-Fi",description:"Set the guest SSID and password in owner-only property preferences.",href:"/admin",done:!!(settings?.preferences?.guest_wifi_ssid&&settings?.preferences?.guest_wifi_password)},
   {id:"nfc",title:"Prepare room NFC links",description:"Copy each room-specific guest assistant URL and write it to that room's NFC tag.",href:"/admin/guest-access",done:false,optional:true},
   {id:"push",title:"Enable device notifications",description:"Install HotelOS and allow browser notifications on the devices that need alerts.",href:"/notifications",done:false,optional:true}
  ]);
 }
 useEffect(()=>{let active=true;load().catch(e=>{if(active)setError(e.message??"Unable to load setup checklist")}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 const complete=steps.filter(x=>x.done).length;
 const percent=steps.length?Math.round(complete/steps.length*100):0;
 async function refresh(){setRefreshing(true);setError("");try{await load()}catch(e:any){setError(e.message??"Refresh failed")}finally{setRefreshing(false)}}
 if(loading)return <main className="onboarding-shell"><div className="assistant-loading"><div className="admin-loader"/>Checking your hotel setup…</div></main>;
 return <main className="onboarding-shell"><header><Link href="/dashboard"><ArrowLeft size={15}/> Workspace</Link><span>HOTELos · GETTING STARTED</span><button onClick={refresh} disabled={refreshing}><RefreshCw size={14}/>{refreshing?"Checking…":"Refresh checklist"}</button></header>
  <section className="onboarding-hero"><div><small><ClipboardCheck size={14}/> SMART PROPERTY ONBOARDING</small><h1>Make {propertyName}<br/><em>ready to run.</em></h1><p>Checklist progress is calculated from your hotel's actual settings and records. Complete a step in its workspace, then refresh to verify it.</p></div><div className="onboarding-progress"><b>{percent}%</b><span>SETUP COMPLETE</span><div><i style={{width:percent+"%"}}/></div><small>{complete} of {steps.length} steps</small></div></section>
  {error&&<div className="assistant-warning">{error}</div>}
  <section className="onboarding-list">{steps.map((step,i)=><article key={step.id} className={step.done?"done":""}><div className="onboarding-step-number">{step.done?<CheckCircle2 size={18}/>:String(i+1).padStart(2,"0")}</div><div className="onboarding-step-copy"><b>{step.title}{step.optional&&<small> OPTIONAL</small>}</b><p>{step.description}</p></div><span className="onboarding-status">{step.done?"Complete":"To do"}</span><Link href={step.href}>Open <ArrowRight size={14}/></Link></article>)}</section>
  <footer className="assistant-disclaimer">This checklist does not create demo records or mark tasks complete manually. Status changes only when the underlying property data meets the requirement.</footer>
 </main>;
}
