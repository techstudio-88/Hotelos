"use client";
import {useEffect,useMemo,useState,useRef,createElement} from "react";
import Script from "next/script";
import {useParams} from "next/navigation";
import {AnimatePresence,motion} from "framer-motion";
import {ArrowRight,Check,Clock3,Flame,Leaf,Minus,Plus,ShoppingBag,Star,UtensilsCrossed,X,Info,ShieldCheck,Mic} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
type Option={id:string;name:string;price_delta:number};
type Group={id:string;name:string;is_required:boolean;min_select:number;max_select:number;options:Option[]};
type Item={id:string;name:string;description:string;price:number;compare_at_price:number|null;media:Record<string,string>;ingredients:string[];dietary_tags:string[];is_featured:boolean;prep_minutes:number;spicy_level:number;modifier_groups:Group[]};
type Category={id:string;name:string;description:string;cover_image_url:string|null;items:Item[]};
type Menu={property:{name:string;city:string|null;slug:string;currency:string};categories:Category[]};
type BagLine={item:Item;quantity:number;optionIds:string[]};
type SpeechRecognitionResultLike = ArrayLike<{ transcript: string }>;
type SpeechRecognitionEventLike = { results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
const money=(n:number)=>"₹"+Number(n||0).toLocaleString("en-IN");
const mediaKeys=["photo","3d","angle","top","side"] as const;
export default function GuestMenuPage(){
 const params=useParams<{slug:string}>();const slug=params.slug;
 const [menu,setMenu]=useState<Menu|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 const [selected,setSelected]=useState<Item|null>(null);const [view,setView]=useState<(typeof mediaKeys)[number]>("photo");
 const [choices,setChoices]=useState<Record<string,string[]>>({});const [quantity,setQuantity]=useState(1);const [bag,setBag]=useState<BagLine[]>([]);
 const [bagOpen,setBagOpen]=useState(false);const [checkout,setCheckout]=useState(false);const [room,setRoom]=useState("");const [bookingCode,setBookingCode]=useState("");const [guestName,setGuestName]=useState("");const [notes,setNotes]=useState("");const [sending,setSending]=useState(false);const [voiceListening,setVoiceListening]=useState(false);const [voiceMessage,setVoiceMessage]=useState("");const railDrag=useRef<{x:number;scroll:number}|null>(null);const dragMoved=useRef(false);const [dragging,setDragging]=useState(false);const [confirmation,setConfirmation]=useState<{code:string;total:number}|null>(null);
 useEffect(()=>{let live=true;async function load(){const sb=getSupabaseBrowserClient();if(!sb){setError("Menu service is temporarily unavailable.");setLoading(false);return}const {data,error}=await sb.rpc("get_public_hotel_menu",{p_slug:slug});if(!live)return;if(error||!data){setError("This hotel's menu is not published yet.");setLoading(false);return}setMenu(data as Menu);setLoading(false)}load();return()=>{live=false}},[slug]);
 const categories=useMemo(()=>menu?.categories??[],[menu]);
 const subtotal=bag.reduce((sum,line)=>sum+(line.item.price+line.item.modifier_groups.flatMap(g=>g.options).filter(o=>line.optionIds.includes(o.id)).reduce((a,o)=>a+Number(o.price_delta||0),0))*line.quantity,0);
 function startRailDrag(e:React.PointerEvent<HTMLDivElement>){if(e.pointerType==="mouse"&&e.button!==0)return;railDrag.current={x:e.clientX,scroll:e.currentTarget.scrollLeft};dragMoved.current=false;setDragging(true);e.currentTarget.setPointerCapture(e.pointerId)}
 function moveRailDrag(e:React.PointerEvent<HTMLDivElement>){if(!railDrag.current)return;const delta=e.clientX-railDrag.current.x;if(Math.abs(delta)>5)dragMoved.current=true;e.currentTarget.scrollLeft=railDrag.current.scroll-delta}
 function endRailDrag(){railDrag.current=null;setDragging(false)}
 function openItem(item:Item){setSelected(item);setView("photo");setQuantity(1);setChoices({});}
 function toggleOption(group:Group,optionId:string){setChoices(prev=>{const current=prev[group.id]??[];const exists=current.includes(optionId);if(group.max_select===1)return {...prev,[group.id]:exists?[]:[optionId]};return {...prev,[group.id]:exists?current.filter(x=>x!==optionId):current.length<group.max_select?[...current,optionId]:current}})}
 function addToBag(){if(!selected)return;const missing=selected.modifier_groups.find(g=>g.is_required&&(choices[g.id]??[]).length<Math.max(1,g.min_select));if(missing){setError("Please choose "+missing.name+".");return}setBag(prev=>[...prev,{item:selected,quantity,optionIds:Object.values(choices).flat()}]);setSelected(null);setError("");setBagOpen(true)}
 function addQuickItem(query:string){
  const item=categories.flatMap(c=>c.items).find(x=>x.name.toLowerCase().includes(query.toLowerCase()));
  if(!item){setError(query+" is not currently listed on this hotel's menu.");return}
  const required=item.modifier_groups?.some(g=>g.is_required&&g.min_select>0);
  if(required){setSelected(item);setChoices({});setVoiceMessage("Choose the required options for "+item.name+".");return}
  setBag(prev=>[...prev,{item,quantity:1,optionIds:[]}]);setBagOpen(true);setError("");setVoiceMessage(item.name+" added to your bag. Review it before placing the order.");
 }
 function startVoiceOrder(){
  const speechWindow=window as typeof window & {SpeechRecognition?:SpeechRecognitionConstructor;webkitSpeechRecognition?:SpeechRecognitionConstructor};
  const Speech=speechWindow.SpeechRecognition??speechWindow.webkitSpeechRecognition;
  if(!Speech){setVoiceMessage("Voice input is not supported in this browser. You can still use the menu buttons.");return}
  const recognition=new Speech();recognition.lang="en-IN";recognition.interimResults=false;recognition.maxAlternatives=1;
  recognition.onresult=(event)=>{
   const transcript=event.results[0]?.[0]?.transcript?.toLowerCase().trim()??"";
   const items=categories.flatMap(c=>c.items);
   const item=items.find(x=>transcript.includes(x.name.toLowerCase()));
   if(!item){setVoiceMessage(transcript?"I heard: “"+transcript+"”. I couldn't match that to an available menu item. Please try its menu name.":"I couldn't hear an order. Please try again.");return}
   const words:Record<string,number>={one:1,two:2,three:3,four:4,five:5};
   const numeral=transcript.match(/\b([1-9])\b/);
   const word=Object.entries(words).find(([name])=>new RegExp("\\b"+name+"\\b").test(transcript));
   const qty=Math.min(10,Math.max(1,Number(numeral?.[1]??word?.[1]??1)));
   const required=item.modifier_groups?.some(g=>g.is_required&&g.min_select>0);
   if(required){setSelected(item);setChoices({});setQuantity(qty);setVoiceMessage(qty+" × "+item.name+" selected. Choose the required options to continue.");return}
   setBag(prev=>[...prev,{item,quantity:qty,optionIds:[]}]);setBagOpen(true);setError("");setVoiceMessage(qty+" × "+item.name+" added to your bag. Review the order and confirm your room details before sending it to the kitchen.");
  };
  recognition.onerror=(event)=>setVoiceMessage(event.error==="not-allowed"?"Microphone permission is blocked. Allow microphone access in your browser settings.":"Voice input stopped. Please try again.");
  recognition.onend=()=>setVoiceListening(false);
  try{setVoiceListening(true);setVoiceMessage("Listening… say an item exactly as it appears on the menu.");recognition.start()}catch{setVoiceListening(false);setVoiceMessage("Voice input could not start. Please try again.");}
 }
 function changeBag(index:number,delta:number){setBag(prev=>prev.map((line,i)=>i===index?{...line,quantity:Math.max(0,line.quantity+delta)}:line).filter(line=>line.quantity>0))}
 async function placeOrder(e:React.FormEvent){e.preventDefault();const sb=getSupabaseBrowserClient();if(!sb)return;setSending(true);setError("");const items=bag.map(line=>({item_id:line.item.id,quantity:line.quantity,options:line.optionIds.map(option_id=>({option_id}))}));const {data,error:rpcError}=await sb.rpc("create_guest_menu_order",{p_slug:slug,p_room_number:room,p_confirmation_code:bookingCode,p_guest_name:guestName,p_items:items,p_notes:notes});setSending(false);if(rpcError){setError(rpcError.message);return}setConfirmation({code:data.order_code,total:Number(data.total)});setBag([]);setCheckout(false);setBagOpen(false)}
 function itemImage(item:Item){return item.media?.photo||item.media?.photo_url||""}
 function mediaForView(){if(!selected)return "";const key=view==="3d"?"model_3d":view;return selected.media?.[key]||selected.media?.[key+"_url"]||itemImage(selected)}
 function priceFor(item:Item){return item.price+item.modifier_groups.flatMap(g=>g.options).filter(o=>Object.values(choices).flat().includes(o.id)).reduce((s,o)=>s+Number(o.price_delta||0),0)}
 if(loading)return <main className="guest-menu-shell"><div className="guest-menu-loading"><span className="guest-menu-mark">H</span><p>Preparing your menu…</p></div></main>;
 return <main className="guest-menu-shell">
  <Script src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.4.0/model-viewer.min.js" strategy="afterInteractive"/>
  <header className="guest-menu-header"><a href="/" className="guest-menu-brand"><span>H</span><b>hotelOS</b></a><div className="guest-menu-hotel"><small>WELCOME TO</small><strong>{menu?.property.name??"Hotel menu"}</strong><span>YOUR STAY, THOUGHTFULLY HOSTED</span></div><button className="guest-menu-bag" onClick={()=>setBagOpen(true)}><ShoppingBag size={17}/> <span>Bag</span><i>{bag.reduce((n,l)=>n+l.quantity,0)}</i></button></header>
  <section className="guest-menu-intro"><div><span className="guest-menu-kicker"><span/> IN-ROOM DINING · ALL DAY MENU</span><h1>Something<br/><em>delicious awaits.</em></h1><p>Thoughtfully prepared, beautifully served. Explore the menu and make your stay a little more special.</p></div><div className="guest-menu-intro-note"><UtensilsCrossed size={19}/><span>Freshly prepared</span><b>Delivered to your room</b></div></section>
  <section className="guest-voice-panel" aria-label="Voice ordering">
   <div><small>HANDS-FREE MENU</small><b>Order by voice</b><p>Tap the microphone and say an item name, for example “Order Paneer Tikka”. We'll add it to your bag for review.</p></div>
   <button type="button" onClick={startVoiceOrder} disabled={voiceListening}><Mic size={16}/>{voiceListening?"Listening…":"Speak your order"}</button>
   {voiceMessage&&<p className="guest-voice-status" role="status">{voiceMessage}</p>}
   <div className="guest-voice-quick"><span>Quick add</span>{categories.flatMap(c=>c.items).some(x=>x.name.toLowerCase().includes("water"))&&<button type="button" onClick={()=>addQuickItem("water")}>Water</button>}{categories.flatMap(c=>c.items).some(x=>x.name.toLowerCase().includes("juice"))&&<button type="button" onClick={()=>addQuickItem("juice")}>Juice</button>}</div>
  </section>
  {error&&<div className="guest-menu-error"><Info size={15}/>{error}<button onClick={()=>setError("")}><X size={14}/></button></div>}
  {categories.length===0?<section className="guest-menu-empty"><UtensilsCrossed size={32}/><h2>Our menu is being prepared.</h2><p>Please check back shortly or contact the front desk for assistance.</p></section>:<section className="guest-menu-categories">
   <div className="guest-menu-section-title"><div><small>THE KITCHEN COLLECTION</small><h2>Explore the menu</h2></div><span>{categories.length} collections</span></div>
   <nav className="guest-menu-tabs">{categories.map(c=><a key={c.id} href={"#cat-"+c.id}>{c.name}</a>)}</nav>
   {categories.map((category,index)=><section className="guest-menu-category" id={"cat-"+category.id} key={category.id}>
    <div className="guest-menu-category-head"><div><span>0{index+1} / MENU COLLECTION</span><h3>{category.name}</h3>{category.description&&<p>{category.description}</p>}</div><small>{category.items.length} items</small></div>
    {category.items.length===0?<div className="guest-menu-empty-row">New selections are coming soon.</div>:<div className={"guest-menu-rail guest-menu-rail-"+(index%2===0?"forward":"reverse")+(dragging?" is-dragging":"")} onPointerDown={startRailDrag} onPointerMove={moveRailDrag} onPointerUp={endRailDrag} onPointerCancel={endRailDrag} onClickCapture={e=>{if(dragMoved.current){e.preventDefault();e.stopPropagation();dragMoved.current=false}}} aria-label={"Swipe to browse "+category.name}><div className="guest-menu-track">{[...category.items,...category.items].map((item,i)=><motion.button key={item.id+"-"+i} className="guest-menu-card" onClick={()=>openItem(item)} whileHover={{y:-7,scale:1.015}} transition={{type:"spring",stiffness:250,damping:18}}>
      <div className="guest-menu-card-image">{itemImage(item)?<img src={itemImage(item)} alt={item.name}/>:<div className="guest-menu-image-placeholder"><UtensilsCrossed size={28}/></div>}{item.is_featured&&<span className="guest-menu-featured"><Star size={10} fill="currentColor"/> CHEF'S PICK</span>}<span className="guest-menu-view-hint">VIEW DETAILS <ArrowRight size={11}/></span></div>
      <div className="guest-menu-card-copy"><div><h4>{item.name}</h4><b>{money(item.price)}</b></div><p>{item.description||"Prepared fresh by our kitchen."}</p><span><Clock3 size={11}/> {item.prep_minutes||20} min <i/> {item.dietary_tags?.slice(0,2).join(" · ")||"Made with care"}</span></div>
     </motion.button>)}</div></div>}
   </section>)}
  </section>}
  <footer className="guest-menu-footer"><div><span>HOTEL<span>OS</span></span><p>One stay. Every detail, thoughtfully connected.</p></div><small>For assistance, contact your front desk.</small></footer>
  <AnimatePresence>{selected&&<motion.div className="guest-menu-detail-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><motion.section className="guest-menu-detail" initial={{y:45,opacity:0}} animate={{y:0,opacity:1}} exit={{y:35,opacity:0}} transition={{type:"spring",damping:28,stiffness:260}}>
    <button className="guest-menu-close" onClick={()=>setSelected(null)}><X size={19}/></button><div className="guest-menu-detail-visual">
     {view==="3d"&&selected.media?.model_3d?createElement("model-viewer" as any,{src:selected.media.model_3d,"camera-controls":true,"auto-rotate":true,"shadow-intensity":"1",style:{width:"100%",height:"100%",background:"#111"}}):mediaForView()?<img className={"guest-menu-detail-photo view-"+view} src={mediaForView()} alt={selected.name}/>:<div className="guest-menu-image-placeholder large"><UtensilsCrossed size={42}/></div>}
     <div className="guest-menu-view-tabs">{mediaKeys.map(k=><button key={k} className={view===k?"active":""} onClick={()=>setView(k)}>{k==="3d"?"3D":k[0].toUpperCase()+k.slice(1)}</button>)}</div>
    </div><div className="guest-menu-detail-content"><div className="guest-menu-detail-title"><div><span>MADE FRESH FOR YOU</span><h2>{selected.name}</h2></div><b>{money(priceFor(selected))}</b></div><p className="guest-menu-detail-desc">{selected.description}</p>
     {selected.ingredients?.length>0&&<div className="guest-menu-ingredients"><small>INGREDIENTS</small><div>{selected.ingredients.map(x=><span key={x}>{x}</span>)}</div></div>}
     {selected.dietary_tags?.length>0&&<div className="guest-menu-diet"><Leaf size={13}/>{selected.dietary_tags.join(" · ")}</div>}
     {selected.spicy_level>0&&<div className="guest-menu-diet"><Flame size={13}/>{"Spice level: "+"🌶".repeat(selected.spicy_level)}</div>}
     {selected.modifier_groups?.map(group=><section className="guest-menu-options" key={group.id}><div><h3>{group.name}</h3><small>{group.is_required?"REQUIRED":"OPTIONAL"} · Choose {group.max_select===1?"one":"up to "+group.max_select}</small></div>{group.options.map(option=><button key={option.id} className={"guest-menu-option "+((choices[group.id]??[]).includes(option.id)?"chosen":"")} onClick={()=>toggleOption(group,option.id)}><span>{option.name}</span><b>{option.price_delta?"+ "+money(option.price_delta):"Included"}</b><i>{(choices[group.id]??[]).includes(option.id)?<Check size={13}/>:null}</i></button>)}</section>)}
     <div className="guest-menu-detail-bottom"><div className="guest-menu-qty"><button onClick={()=>setQuantity(q=>Math.max(1,q-1))}><Minus size={14}/></button><b>{quantity}</b><button onClick={()=>setQuantity(q=>Math.min(20,q+1))}><Plus size={14}/></button></div><button className="guest-menu-add" onClick={addToBag}>Add to bag · {money(priceFor(selected)*quantity)} <ArrowRight size={15}/></button></div>
    </div></motion.section></motion.div>}</AnimatePresence>
  <AnimatePresence>{bagOpen&&<motion.div className="guest-menu-drawer-bg" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onMouseDown={e=>{if(e.target===e.currentTarget){setBagOpen(false);setCheckout(false)}}}><motion.aside className="guest-menu-drawer" initial={{x:"100%"}} animate={{x:0}} exit={{x:"100%"}} transition={{type:"spring",damping:28,stiffness:250}}><header><div><small>YOUR SELECTION</small><h2>{checkout?"Confirm your order":"Your bag"}</h2></div><button onClick={()=>{setBagOpen(false);setCheckout(false)}}><X size={18}/></button></header>
   {!checkout?<><div className="guest-menu-bag-lines">{bag.map((line,i)=><div className="guest-menu-bag-line" key={i}><div><b>{line.item.name}</b><small>{line.optionIds.length} customisation(s)</small><strong>{money((line.item.price+line.item.modifier_groups.flatMap(g=>g.options).filter(o=>line.optionIds.includes(o.id)).reduce((s,o)=>s+o.price_delta,0))*line.quantity)}</strong></div><div className="guest-menu-qty"><button onClick={()=>changeBag(i,-1)}><Minus size={13}/></button><b>{line.quantity}</b><button onClick={()=>changeBag(i,1)}><Plus size={13}/></button></div></div>)}{bag.length===0&&<div className="guest-menu-empty">Your bag is waiting for something delicious.</div>}</div><div className="guest-menu-drawer-bottom"><div><span>Subtotal</span><b>{money(subtotal)}</b></div><button disabled={!bag.length} onClick={()=>setCheckout(true)}>Continue to room details <ArrowRight size={15}/></button></div></>:<form className="guest-menu-checkout" onSubmit={placeOrder}><p>To protect your stay, confirm the room and booking details printed on your reservation.</p><label>Guest full name<input value={guestName} onChange={e=>setGuestName(e.target.value)} required/></label><label>Room number<input value={room} onChange={e=>setRoom(e.target.value)} placeholder="e.g. 204" required/></label><label>Booking confirmation code<input value={bookingCode} onChange={e=>setBookingCode(e.target.value)} required/></label><label>Special instructions<textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Allergies, delivery preferences…"/></label><div className="guest-menu-secure"><ShieldCheck size={15}/> Your stay is verified before the kitchen receives the order.</div><div className="guest-menu-drawer-bottom"><div><span>Total</span><b>{money(subtotal)}</b></div><button disabled={sending}>{sending?"Sending order…":"Place room-service order"} <ArrowRight size={15}/></button></div></form>}
   </motion.aside></motion.div>}</AnimatePresence>
  <AnimatePresence>{confirmation&&<motion.div className="guest-menu-success-bg" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><motion.div className="guest-menu-success" initial={{scale:.92,y:15}} animate={{scale:1,y:0}}><span><Check size={26}/></span><small>ORDER CONFIRMED</small><h2>Wonderful choice.</h2><p>Your order has reached the hotel team. We'll bring it to your room shortly.</p><div><b>{confirmation.code}</b><strong>{money(confirmation.total)}</strong></div><button onClick={()=>setConfirmation(null)}>Back to the menu <ArrowRight size={14}/></button></motion.div></motion.div>}</AnimatePresence>
 </main>;
}
