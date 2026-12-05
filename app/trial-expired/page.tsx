"use client";

import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Clock3,ShieldCheck,ArrowRight,LogOut,Building2} from "lucide-react";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";

export default function TrialExpiredPage(){
 const router=useRouter();const [busy,setBusy]=useState(false);
 async function signOut(){setBusy(true);const sb=getSupabaseBrowserClient();if(sb)await sb.auth.signOut();router.replace("/login");}
 return <main className="auth-screen">
  <div className="auth-art"><div className="auth-art-orbit"/><div className="auth-art-copy"><span className="brand-lockup"><span className="brand-symbol">H</span> HOTEL<span>OS</span></span><p>Your hotel.<br/><em>Always in sync.</em></p><small>PROPERTY OPERATIONS · GUEST EXPERIENCE · TEAM CLARITY</small></div><div className="auth-art-footer">A BETTER WAY TO RUN EVERY STAY</div></div>
  <section className="auth-panel"><div className="auth-form-wrap"><div className="auth-icon"><Clock3 size={22}/></div><span className="eyebrow">HOTEL WORKSPACE ACCESS</span><h1>Your 3-day trial<br/>has ended.</h1><p className="auth-sub">Your property data is preserved. Workspace access is paused until the property subscription is activated by its platform administrator.</p><div className="signup-success"><ShieldCheck size={30}/><b>Your hotel records remain protected</b><p>Reservations, guest details, folios, menu items and team settings are retained. No records have been deleted.</p></div><Link className="primary-btn full" href="/login">Sign in with another account <ArrowRight size={15}/></Link><button className="secondary-btn full" onClick={signOut} disabled={busy}><LogOut size={15}/>{busy?"Signing out…":"Sign out"}</button><p className="signup-terms"><Building2 size={14}/> Ask your HotelOS platform administrator to activate a plan for this property.</p></div><p className="auth-bottom">HotelOS · Hospitality, in perfect rhythm.</p></section>
 </main>;
}
