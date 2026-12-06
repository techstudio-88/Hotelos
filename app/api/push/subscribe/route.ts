"use client";
import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

type PushKeys = { p256dh?: string; auth?: string };
type PushPayload = { endpoint?: string; keys?: PushKeys };

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await request.json() as PushPayload;
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const p256dh = typeof body.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const auth = typeof body.keys?.auth === "string" ? body.keys.auth : "";
    if (!endpoint.startsWith("https://") || !p256dh || !auth || endpoint.length > 2048) {
      return NextResponse.json({ error: "Invalid push subscription." }, { status: 400 });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("hotel_members")
      .select("property_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    if (membershipError || !membership?.property_id) {
      return NextResponse.json({ error: "No active HotelOS property membership found." }, { status: 403 });
    }

    const { error } = await supabase.from("hotel_push_subscriptions").upsert({
      property_id: membership.property_id,
      user_id: user.id,
      endpoint,
      p256dh,
      auth,
      user_agent: request.headers.get("user-agent")?.slice(0, 500) ?? null,
      updated_at: new Date().toISOString(),
      last_seen_at: new Date().toISOString(),
    }, { onConflict: "endpoint" });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save this device subscription." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const body = await request.json() as { endpoint?: string };
    if (!body.endpoint) return NextResponse.json({ error: "Subscription endpoint required." }, { status: 400 });
    const { error } = await supabase.from("hotel_push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", body.endpoint);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not remove this device subscription." }, { status: 500 });
  }
}
