"use client";
import {useCallback,useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
import {HOTEL_SUITES} from "@/lib/intelligence/catalog";
export type Access={loaded:boolean;error:string;propertyId:string;role:string;enabledKeys:string[]};
export function useSuiteAccess():Access{
 const router=useRouter();
 const [state,setState]=useState<Access>({loaded:false,error:"",propertyId:"",role:"",enabledKeys:[]});
 const load=useCallback(async()=>{
  const sb=getSupabaseBrowserClient();if(!sb){router.replace("/login");return}
  const {data:{user}}=await sb.auth.getUser();if(!user){router.replace("/login");return}
  const {data:m}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();
  if(!m?.property_id){router.replace("/setup");return}
  const {data:trial}=await sb.rpc("get_my_hotel_subscription");
  if(trial&&!trial.is_platform_admin&&!trial.has_access){router.replace("/trial-expired");return}
  const [{data:mods,error:e1},{data:perms,error:e2}]=await Promise.all([
   sb.from("property_modules").select("module_key,enabled").eq("property_id",m.property_id),
   sb.from("property_role_permissions").select("module_key,can_view").eq("property_id",m.property_id).eq("role",m.role).eq("can_view",true)
  ]);
  if(e1||e2){setState(s=>({...s,loaded:true,error:(e1??e2)?.message??"Permissions could not be loaded."}));return}
  const admin=["owner","manager"].includes(m.role),visible=new Set((perms??[]).map(x=>x.module_key)),configured=new Map((mods??[]).map(x=>[x.module_key,x.enabled]));
  const enabledKeys=HOTEL_SUITES.filter(s=>configured.get(s.key)!==false).filter(s=>admin||visible.has(s.key)).map(s=>s.key);
  setState({loaded:true,error:"",propertyId:m.property_id,role:m.role,enabledKeys});
 },[router]);
 useEffect(()=>{void load()},[load]);return state;
}