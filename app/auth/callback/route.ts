import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const providerError = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (providerError) {
    return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(providerError), url.origin));
  }
  if (code) {
    const supabase = await getSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data } = await supabase.rpc("get_my_hotel_subscription");
      const state = data as { property_id?: string; has_access?: boolean; is_platform_admin?: boolean } | null;
      const destination = state?.is_platform_admin ? "/platform" :
        state?.property_id && state.has_access ? "/dashboard" :
        state?.property_id ? "/login?error=Your+3-day+trial+has+ended.+Contact+HotelOS+admin+to+reactivate." : "/setup";
      return NextResponse.redirect(new URL(destination, url.origin));
    }
    return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(error.message), url.origin));
  }
  return NextResponse.redirect(new URL("/login?error=Google+sign-in+did+not+return+an+authorization+code", url.origin));
}
