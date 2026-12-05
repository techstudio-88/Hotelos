import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await getSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {data:{user}}=await supabase.auth.getUser();
      const {data:membership}=await supabase.from("hotel_members").select("property_id").eq("user_id",user?.id??"").eq("is_active",true).limit(1).maybeSingle();
      return NextResponse.redirect(new URL(membership?.property_id?"/dashboard":"/setup", url.origin));
    }
  }
  return NextResponse.redirect(new URL("/login?error=oauth_callback", url.origin));
}