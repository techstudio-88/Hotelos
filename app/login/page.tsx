"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Hotel, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("HotelOS authentication is not configured yet."); setBusy(false); return; }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setBusy(false); return; }
    const {data:{user}}=await supabase.auth.getUser();
    const {data:membership}=await supabase.from("hotel_members").select("property_id").eq("user_id",user?.id??"").eq("is_active",true).limit(1).maybeSingle();
    router.replace(membership?.property_id?"/dashboard":"/setup");
  }
  async function googleSignIn() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("HotelOS authentication is not configured yet."); return; }
    setBusy(true); setError("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/auth/callback" } });
    if (error) { setError(error.message); setBusy(false); }
  }
  return <main className="auth-screen">
    <div className="auth-art"><div className="auth-art-orbit"/><div className="auth-art-copy"><span className="brand-lockup"><span className="brand-symbol">H</span> HOTEL<span>OS</span></span><p>Hospitality,<br/><em>in perfect rhythm.</em></p><small>ONE CONNECTED WORKSPACE FOR EVERY STAY.</small></div><div className="auth-art-footer">PROPERTY OPERATIONS · GUEST EXPERIENCE · CLARITY</div></div>
    <section className="auth-panel"><Link href="/" className="back-link"><ArrowLeft size={16}/> Back to HotelOS</Link><div className="auth-form-wrap"><div className="auth-icon"><Hotel size={22}/></div><span className="eyebrow">WELCOME BACK</span><h1>Good to have<br/>you here.</h1><p className="auth-sub">Sign in to your property's secure operations workspace.</p>
      <button className="google-btn" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> Continue with Google</button><div className="auth-divider"><span/> OR CONTINUE WITH EMAIL <span/></div>
      <form onSubmit={signIn} className="auth-form"><label>Email address</label><div className="auth-input"><Mail size={17}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@yourhotel.com" required/></div><label>Password</label><div className="auth-input"><LockKeyhole size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/></div><button className="primary-btn full" type="submit" disabled={busy}>{busy?"Signing in…":"Sign in to HotelOS"}</button></form>
      {error&&<div className="auth-error" role="alert">{error}</div>}<div className="auth-secure"><ShieldCheck size={15}/> Your property data is protected by role-based access.</div>
    </div><p className="auth-bottom">Need access? Ask your property owner or administrator.</p></section>
  </main>;
}