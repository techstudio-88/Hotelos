"use client";

import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {ArrowLeft,ArrowRight,ChefHat,Clock3,RefreshCw,Utensils,CheckCircle2} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
type Order={id:string;order_code:string;guest_name:string;status:string;source:string;notes:string|null;subtotal:number;tax_total:number;total:number;created_at:string;room_id:string|null;table_id:string|null};
type Line={id:string;order_id:string;item_name_snapshot:string;quantity:number;unit_price:number;selected_options:any[];line_total:number};
type Room={id:string;room_number:string};type Table={id:string;table_number:string;area:string};
const next:Record<string,string>={received:"accepted",accepted:"preparing",preparing:"ready",ready:"delivered"};
const money=(v:number)=>"₹"+Number(v||0).toLocaleString("en-IN",{maximumFractionDigits:2});
export default function KitchenOrdersPage(){
 const [orders,setOrders]=useState<Order[]>([]),[lines,setLines]=useState<Line[]>([]),[rooms,setRooms]=useState<Room[]>([]),[tables,setTables]=useState<Table[]>([]);
 const [propertyId,setPropertyId]=useState(""),[propertyName,setPropertyName]=useState("HotelOS"),[role,setRole]=useState(""),[loading,setLoading]=useState(true),[error,setError]=useState(""),[filter,setFilter]=useState("active"),[busy,setBusy]=useState("");
 async function load(id?:string){
  const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client is not configured.");
  let pid=id;
  if(!pid){const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();if(memberError||!member?.property_id)throw new Error(memberError?.message??"No active hotel membership.");if(!["owner","manager","restaurant","kitchen","front_desk"].includes(member.role))throw new Error("Your role does not have access to restaurant orders.");pid=member.property_id;setRole(member.role);}
  if(!pid)throw new Error("No active property workspace was found.");
  const [{data:p},{data:o,error:oError},{data:r},{data:t}]=await Promise.all([
   sb.from("properties").select("name").eq("id",pid).maybeSingle(),
   sb.from("menu_orders").select("id,order_code,guest_name,status,source,notes,subtotal,tax_total,total,created_at,room_id,table_id").eq("property_id",pid).order("created_at",{ascending:false}).limit(150),
   sb.from("rooms").select("id,room_number").eq("property_id",pid),
   sb.from("hotel_tables").select("id,table_number,area").eq("property_id",pid)
  ]);
  if(oError)throw new Error(oError.message);
  const orderIds=(o??[]).map(x=>x.id);let itemRows:Line[]=[];
  if(orderIds.length){const {data:i,error:iError}=await sb.from("menu_order_items").select("id,order_id,item_name_snapshot,quantity,unit_price,selected_options,line_total").in("order_id",orderIds);if(iError)throw new Error(iError.message);itemRows=i??[];}
  setPropertyId(pid);setPropertyName(p?.name??"HotelOS");setOrders(o??[]);setLines(itemRows);setRooms(r??[]);setTables(t??[]);
 }
 useEffect(()=>{let active=true;let channel:any;async function start(){try{const sb=getSupabaseBrowserClient();if(!sb)throw new Error("Database client is not configured.");const {data:{user}}=await sb.auth.getUser();if(!user){window.location.href="/login";return}const {data:member,error:memberError}=await sb.from("hotel_members").select("property_id,role").eq("user_id",user.id).eq("is_active",true).limit(1).maybeSingle();if(memberError||!member?.property_id)throw new Error(memberError?.message??"No active hotel membership.");if(!["owner","manager","restaurant","kitchen","front_desk"].includes(member.role))throw new Error("Your role does not have access to restaurant orders.");setRole(member.role);await load(member.property_id);if(!active)return;channel=sb.channel("hotel-kitchen-"+member.property_id).on("postgres_changes",{event:"*",schema:"public",table:"menu_orders",filter:"property_id=eq."+member.property_id},()=>{void load(member.property_id)}).subscribe();}catch(e:any){if(active)setError(e.message??"Unable to load orders.")}finally{if(active)setLoading(false)}}void start();return()=>{active=false;if(channel){const sb=getSupabaseBrowserClient();sb?.removeChannel(channel)}}},[]);
 const visible=useMemo(()=>orders.filter(o=>filter==="all"||filter==="active"?filter==="all"||!["delivered","cancelled"].includes(o.status):o.status===filter),[orders,filter]);
 async function setStatus(order:Order,status:string){const sb=getSupabaseBrowserClient();if(!sb)return;setBusy(order.id);const {error}=await sb.from("menu_orders").update({status,updated_at:new Date().toISOString()}).eq("id",order.id).eq("property_id",propertyId);setBusy("");if(error){setError(error.message);return}setOrders(prev=>prev.map(x=>x.id===order.id?{...x,status}:x));}
 function location(o:Order){if(o.table_id){const t=tables.find(x=>x.id===o.table_id);return t?"Table "+t.table_number+" · "+t.area:"Restaurant table"}if(o.room_id){const r=rooms.find(x=>x.id===o.room_id);return "Room "+(r?.room_number??"service")}return o.source==="takeaway"?"Takeaway":"Restaurant";}
 const activeCount=orders.filter(o=>!["delivered","cancelled"].includes(o.status)).length;
 if(loading)return <main className="kitchen-shell"><div className="assistant-loading"><div className="admin-loader"/>Loading kitchen orders…</div></main>;
 return <main className="kitchen-shell"><header><Link href="/dashboard"><ArrowLeft size={15}/> Workspace</Link><span>HOTELos · RESTAURANT OPERATIONS</span><button onClick={()=>load().catch(e=>setError(e.message))}><RefreshCw size={14}/> Refresh</button></header>
  <section className="kitchen-hero"><div><small><ChefHat size={14}/> LIVE KITCHEN & RESTAURANT</small><h1>Orders,<br/><em>in motion.</em></h1><p>{propertyName} · Live order queue · {role.replaceAll("_"," ")}</p></div><div className="kitchen-active-count"><b>{activeCount}</b><span>ACTIVE ORDERS</span></div></section>
  {error&&<div className="assistant-warning">{error}</div>}
  <section className="kitchen-toolbar"><div><button className={filter==="active"?"active":""} onClick={()=>setFilter("active")}>Active queue</button><button className={filter==="received"?"active":""} onClick={()=>setFilter("received")}>New</button><button className={filter==="preparing"?"active":""} onClick={()=>setFilter("preparing")}>Preparing</button><button className={filter==="ready"?"active":""} onClick={()=>setFilter("ready")}>Ready</button><button className={filter==="all"?"active":""} onClick={()=>setFilter("all")}>All</button></div><span><Clock3 size={13}/> Auto-refreshes on new order events</span></section>
  <section className="kitchen-order-grid">{visible.map(order=>{const orderLines=lines.filter(x=>x.order_id===order.id);const nextStatus=next[order.status];return <article className={"kitchen-order-card status-"+order.status} key={order.id}><header><div><small>{order.order_code}</small><b>{location(order)}</b></div><span>{order.status.replaceAll("_"," ")}</span></header><div className="kitchen-order-meta"><b>{order.guest_name}</b><small>{new Date(order.created_at).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})} · {order.source.replaceAll("_"," ")}</small></div><div className="kitchen-order-lines">{orderLines.map(line=><div key={line.id}><b>{line.quantity} × {line.item_name_snapshot}</b><span>{money(line.line_total)}</span>{line.selected_options?.length>0&&<small>{line.selected_options.map(x=>x.name).join(", ")}</small>}</div>)}</div>{order.notes&&<p className="kitchen-order-notes">Note: {order.notes}</p>}<footer><b>{money(order.total)}</b><div>{order.status!=="cancelled"&&order.status!=="delivered"&&<button className="kitchen-cancel" onClick={()=>setStatus(order,"cancelled")} disabled={busy===order.id}>Cancel</button>}{nextStatus&&<button onClick={()=>setStatus(order,nextStatus)} disabled={busy===order.id}>{busy===order.id?"Updating…":nextStatus==="accepted"?"Accept":nextStatus==="preparing"?"Start preparing":nextStatus==="ready"?"Mark ready":"Complete"} <ArrowRight size={13}/></button>}</div></footer></article>})}{visible.length===0&&<div className="kitchen-empty"><CheckCircle2 size={28}/><h2>No orders in this view</h2><p>New room-service and table orders will appear here after the guest confirms checkout.</p></div>}</section>
 </main>;
}
