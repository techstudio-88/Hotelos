"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SignupPage() {
 const router=useRouter();
 const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [verify,setVerify]=useState(false); const [created,setCreated]=useState(false);
 async function submit(e:FormEvent) {
  e.preventDefault(); setBusy(true); setError("");
  const sb=getSupabaseBrowserClient();
  if(!sb){setError("HotelOS authentication is not configured.");setBusy(false);return;}
  const {data,error}=await sb.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{display_name:name.trim()}}});
  if(error){setError(error.message);setBusy(false);return;}
  if(data.session){setCreated(true);}else{setVerify(true);}
  setBusy(false);
 }
 return <main className="auth-screen">
  <div className="auth-art"><div className="auth-art-orbit"/><div className="auth-art-copy"><span className="brand-lockup"><span className="brand-symbol">H</span> HOTEL<span>OS</span></span><p>Build a better stay.<br/><em>Start with three days.</em></p><small>YOUR PROPERTY · YOUR PEOPLE · ONE CONNECTED WORKSPACE</small></div><div className="auth-art-footer">RESERVATIONS · FRONT DESK · HOUSEKEEPING · INSIGHTS</div></div>
  <section className="auth-panel"><Link href="/" className="back-link">← Back to HotelOS</Link><div className="auth-form-wrap"><div className="auth-icon"><Building2 size={22}/></div><span className="eyebrow">START YOUR HOTEL WORKSPACE</span>
   <h1>{created?"Congratulations!":verify?"Check your inbox.":"Your hotel, in sync."}</h1>
   <p className="auth-sub">{created?"Your account is ready. Create your property to activate your free three-day trial.":verify?"We've sent a confirmation link. Verify your email, then sign in to finish setting up your property.":"Create your account and explore the full HotelOS workspace with a free 3-day trial. No payment gateway is needed to begin."}</p>
   {error&&<div className="auth-error" role="alert">{error}</div>}
   {created?<div className="signup-success"><CheckCircle2 size={36}/><b>Account created successfully</b><p>Your trial begins when you create your hotel workspace.</p><button className="primary-btn full" onClick={()=>router.replace("/setup")}>Set up my hotel <ArrowRight size={15}/></button></div>:verify?<div className="signup-success"><Mail size={32}/><b>Verification email sent</b><p>After verifying, sign in and complete property setup.</p><Link className="primary-btn full" href="/login">Go to sign in <ArrowRight size={15}/></Link></div>:
   <form onSubmit={submit} className="auth-form">
    <label>Your name</label><div className="auth-input"><UserRound size={17}/><input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Your full name" minLength={2} maxLength={80} required/></div>
    <label>Email address</label><div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@yourhotel.com" required/></div>
    <label>Create password</label><div className="auth-input"><LockKeyhole size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" minLength={8} placeholder="At least 8 characters" required/></div>
    <button className="primary-btn full" type="submit" disabled={busy}>{busy?"Creating account…":"Start my free 3-day trial"} <ArrowRight size={15}/></button>
    <p className="signup-terms"><ShieldCheck size={14}/> No card required. Trial access expires automatically after 3 days unless an administrator activates the subscription.</p>
   </form>}
   <div className="auth-signup-note">Already have an account? <Link href="/login">Sign in</Link></div>
  </div><p className="auth-bottom">HotelOS · Hospitality, in perfect rhythm.</p></section>
 </main>;
}
