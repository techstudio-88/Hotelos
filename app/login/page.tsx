"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const message = query.get("error_description") || query.get("message") ||
      hash.get("error_description") || query.get("error");
    if (message) setError(decodeURIComponent(message.replace(/\+/g, " ")).replaceAll("_", " "));
  }, []);

  async function destinationAfterAuth() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return "/setup";
    const { data } = await supabase.rpc("get_my_hotel_subscription");
    const status = data as { property_id?: string; has_access?: boolean; is_platform_admin?: boolean } | null;
    if (status?.is_platform_admin) return "/platform";
    if (status?.property_id && status.has_access) return "/dashboard";
    if (status?.property_id && !status.has_access) return "/login?error=Your+3-day+trial+has+ended.+Contact+HotelOS+admin+to+reactivate+your+workspace.";
    return "/setup";
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("HotelOS authentication is not configured yet."); setBusy(false); return; }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setError(error.message); setBusy(false); return; }
    const next = await destinationAfterAuth();
    router.replace(next);
    router.refresh();
  }

  async function googleSignIn() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("HotelOS authentication is not configured yet."); return; }
    setBusy(true); setError("");
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/+$/, "");
    const redirectTo = new URL("/auth/callback", siteUrl).toString();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { access_type: "offline", prompt: "select_account" } }
    });
    if (error) { setError(error.message); setBusy(false); }
  }

  return <main className="auth-screen">
    <div className="auth-art"><div className="auth-art-orbit"/><div className="auth-art-copy"><span className="brand-lockup"><span className="brand-symbol">H</span> HOTEL<span>OS</span></span><p>Hospitality,<br/><em>in perfect rhythm.</em></p><small>ONE CONNECTED WORKSPACE FOR EVERY STAY.</small></div><div className="auth-art-footer">PROPERTY OPERATIONS · GUEST EXPERIENCE · CLARITY</div></div>
    <section className="auth-panel"><Link href="/" className="back-link"><ArrowLeft size={16}/> Back to HotelOS</Link><div className="auth-form-wrap"><div className="auth-icon"><Hotel size={22}/></div><span className="eyebrow">WELCOME BACK</span><h1>Good to have<br/>you here.</h1><p className="auth-sub">Sign in to your property's secure operations workspace.</p>
      <button type="button" className="google-btn" onClick={googleSignIn} disabled={busy}><span className="google-g">G</span> {busy ? "Connecting to Google…" : "Continue with Google"}</button><div className="auth-divider"><span/> OR CONTINUE WITH EMAIL <span/></div>
      <form onSubmit={signIn} className="auth-form"><label>Email address</label><div className="auth-input"><Mail size={17}/><input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@yourhotel.com" required/></div><label>Password</label><div className="auth-input"><LockKeyhole size={17}/><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/></div><button className="primary-btn full" type="submit" disabled={busy}>{busy?"Signing in…":"Sign in to HotelOS"}</button></form>
      {error&&<div className="auth-error" role="alert">{error}</div>}<div className="auth-secure"><ShieldCheck size={15}/> Your property data is protected by role-based access.</div>
      <div className="auth-signup-note">New to HotelOS? <Link href="/signup">Start your free 3-day trial <ArrowRightSmall/></Link></div>
    </div><p className="auth-bottom">Need access? Ask your property owner or administrator.</p></section>
  </main>;
}
function ArrowRightSmall(){return <span aria-hidden="true">→</span>}
