"use client";

import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {ArrowLeft,CheckCircle2,CloudDownload,FileUp,LockKeyhole,RefreshCw,ShieldAlert} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

const directTables=[
 "properties","property_settings","property_modules","property_role_permissions","hotel_tables","room_types","rooms","guests","reservations","folios","payments","staff_profiles","housekeeping_tasks","inventory_items","rate_plans","vendors","purchase_orders","service_catalog","service_orders","maintenance_requests","guest_requests","room_blocks","staff_shifts","lost_and_found","menu_categories","menu_items","menu_modifier_groups","menu_orders","hotel_intelligence_records","hotel_notifications"
];
type Backup={format:string;version:number;created_at:string;property_id:string;property_name:string;tables:Record<string,any[]>};
export default function PropertyBackupPage(){
 const inputRef=useRef<HTMLInputElement>(null);
 const [propertyId,setPropertyId]=useState("");
 const [propertyName,setPropertyName]=useState("");
 const [loading,setLoading]=useState(true);
 const [working,setWorking]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [backup,setBackup]=useState<Backup|null>(null);
 const [fileName,setFileName]=useState("");
 const [confirmText,setConfirmText]=useState("");
 const [progress,setProgress]=useState("");
 useEffect(()=>{
  const sb=getSupabaseBrowserClient();
  if(!sb){setError("Database client is not configured.");setLoading(false);return}
  sb.auth.getUser().then(async({data:{user}})=>{
   if(!user){window.location.href="/login";return}
   const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
   if(memberError||!member?.property_id){setError(memberError?.message??"No active hotel membership found.");setLoading(false);return}
   if(member.role!=="owner"){setError("Only the property owner can create or restore full property backups.");setLoading(false);return}
   const {data:property,error:propertyError}=await sb.from("properties").select("id,name").eq("id",member.property_id).single();
   if(propertyError){setError(propertyError.message);setLoading(false);return}
   setPropertyId(property.id);setPropertyName(property.name);setLoading(false);
  }).catch(e=>{setError(e.message??"Unable to verify owner access.");setLoading(false)});
 },[]);
 async function fetchAll(table:string,propertyScoped=true){
  const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client unavailable");
  const rows:any[]=[];let start=0;
  while(true){let query=sb.from(table).select("*");if(propertyScoped)query=query.eq("property_id",propertyId);const {data,error}=await query.range(start,start+999);if(error)throw new Error(table+": "+error.message);rows.push(...(data??[]));if((data??[]).length<1000)break;start+=1000;}
  return rows;
 }
 async function fetchChildren(table:string,column:string,ids:string[]){
  const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client unavailable");
  const rows:any[]=[];for(let i=0;i<ids.length;i+=100){const {data,error}=await sb.from(table).select("*").in(column,ids.slice(i,i+100));if(error)throw new Error(table+": "+error.message);rows.push(...(data??[]));}return rows;
 }
 async function createBackup(){
  setWorking(true);setError("");setNotice("");setProgress("Reading property settings and operational records…");
  try{
   const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client unavailable");
   const tables:Record<string,any[]>={};
   for(const table of directTables){setProgress("Backing up "+table.replaceAll("_"," ")+"…");tables[table]=await fetchAll(table,table!=="properties");if(table==="properties"){const {data,error}=await sb.from("properties").select("*").eq("id",propertyId).single();if(error)throw new Error("properties: "+error.message);tables[table]=[data];}}
   const ids=(table:string)=>tables[table].map(x=>x.id).filter(Boolean);
   tables.folio_items=await fetchChildren("folio_items","folio_id",ids("folios"));
   tables.purchase_order_items=await fetchChildren("purchase_order_items","purchase_order_id",ids("purchase_orders"));
   tables.menu_modifier_options=await fetchChildren("menu_modifier_options","group_id",ids("menu_modifier_groups"));
   tables.menu_order_items=await fetchChildren("menu_order_items","order_id",ids("menu_orders"));
   const result:Backup={format:"hotelos-property-backup",version:1,created_at:new Date().toISOString(),property_id:propertyId,property_name:propertyName,tables};
   const blob=new Blob([JSON.stringify(result,null,2)],{type:"application/json"});
   const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="hotelos-backup-"+propertyName.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
   const count=Object.values(tables).reduce((sum,rows)=>sum+rows.length,0);setNotice("Backup exported successfully: "+count+" records across "+Object.keys(tables).length+" tables.");setProgress("");
  }catch(e:any){setError(e.message??"Backup could not be completed.");setProgress("")}finally{setWorking(false)}
 }
 async function readBackup(file:File){
  setError("");setNotice("");setConfirmText("");try{const parsed=JSON.parse(await file.text());if(parsed?.format!=="hotelos-property-backup"||parsed?.version!==1||!parsed?.property_id||typeof parsed.tables!=="object")throw new Error("This is not a supported HotelOS backup file.");if(parsed.property_id!==propertyId)throw new Error("This backup belongs to a different property. Cross-property restore is blocked.");setBackup(parsed);setFileName(file.name);}catch(e:any){setBackup(null);setFileName("");setError(e.message??"Unable to read backup file.");}
 }
 async function restoreBackup(){
  if(!backup||confirmText!=="RESTORE")return;
  const sb=getSupabaseBrowserClient();if(!sb)return;
  if(!window.confirm("Merge this backup into "+propertyName+"? Matching record IDs will be overwritten and missing records added. Newer records will not be deleted."))return;
  setWorking(true);setError("");setNotice("");setProgress("Restoring property records in a single database transaction…");
  const {data,error}=await sb.rpc("restore_hotel_property_backup",{p_property_id:propertyId,p_backup:backup});
  setWorking(false);setProgress("");
  if(error){setError(error.message);return}
  setNotice("Restore completed. "+(data?.records_merged??0)+" records were merged. Existing records not present in this backup were left untouched.");
  setBackup(null);setFileName("");setConfirmText("");if(inputRef.current)inputRef.current.value="";
 }
 if(loading)return <main className="admin-loading"><div className="admin-loader"/><span>Verifying property owner access…</span></main>;
 return <main className="admin-shell">
  <header className="admin-top"><Link href="/admin" className="admin-back"><ArrowLeft size={16}/> Property control</Link><span className="admin-top-title">BACKUP & RESTORE</span></header>
  <section className="admin-hero"><div><span className="admin-kicker">OWNER CONTROL · PROPERTY DATA</span><h1>Backup & restore</h1><p>Create a portable HotelOS property backup and restore it safely when needed.</p></div><div className="admin-hero-mark"><CloudDownload size={32}/></div></section>
  <div className="admin-body"><section className="admin-work admin-backup-work">
   {error&&<div className="admin-alert">{error}</div>}{notice&&<div className="admin-notice"><CheckCircle2 size={15}/>{notice}<button onClick={()=>setNotice("")}>Dismiss</button></div>}
   <div className="admin-section-head"><div><span className="admin-kicker">ACTIVE PROPERTY</span><h2>{propertyName}</h2><p>Only the owner account can export or restore this hotel's records.</p></div><span className="admin-count">OWNER ONLY</span></div>
   <div className="admin-backup-grid">
    <article><span className="admin-backup-icon"><CloudDownload size={20}/></span><small>CREATE BACKUP</small><h3>Export property data</h3><p>Download settings, modules, rooms, guests, reservations, folios, payments, staff operations, inventory, menus, room-service orders and intelligence records.</p><button className="admin-primary" onClick={createBackup} disabled={working}><CloudDownload size={15}/>{working?"Working…":"Download backup"}</button></article>
    <article><span className="admin-backup-icon"><FileUp size={20}/></span><small>RESTORE BACKUP</small><h3>Merge a saved backup</h3><p>Choose a HotelOS JSON backup for this same property. Matching IDs are updated and missing records are added in one database transaction.</p><input ref={inputRef} type="file" accept="application/json,.json" onChange={e=>e.target.files?.[0]&&readBackup(e.target.files[0])}/>{backup&&<div className="admin-backup-selected"><b>{fileName}</b><span>{Object.values(backup.tables).reduce((n,rows)=>n+rows.length,0)} records · {new Date(backup.created_at).toLocaleString()}</span></div>}</article>
   </div>
   {backup&&<section className="admin-restore-confirm"><div><ShieldAlert size={18}/><div><b>Confirm restore</b><p>This restore is restricted to the same property. It does not delete records missing from the backup. Financial and guest data in the file may be sensitive.</p></div></div><label>Type RESTORE to continue<input value={confirmText} onChange={e=>setConfirmText(e.target.value.toUpperCase())} placeholder="RESTORE"/></label><button className="admin-primary" disabled={working||confirmText!=="RESTORE"} onClick={restoreBackup}><RefreshCw size={15}/>{working?"Restoring…":"Restore property data"}</button></section>}
   {progress&&<div className="admin-backup-progress"><RefreshCw size={14}/>{progress}</div>}
   <div className="admin-backup-safety"><LockKeyhole size={17}/><div><b>What is included and excluded</b><p>Exports operational property records and child rows for folios, purchase orders and menu orders. It does not export login passwords, Supabase Auth users, payment gateway secrets, push device endpoints, immutable audit logs, or Storage file contents. Keep the JSON file private: it can contain guest personal data, financial records and the guest Wi-Fi password.</p><p>Restore is a merge, not a destructive rollback. Existing rows not included in the backup are not deleted. Restore is atomic: if a row fails validation, the transaction rolls back.</p></div></div>
  </section></div>
  <footer className="admin-footer">HOTELos · Property recovery controls <span>OWNER ONLY</span></footer>
 </main>;
}
