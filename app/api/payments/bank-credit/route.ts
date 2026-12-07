import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !publishableKey) {
      return NextResponse.json({ error: "Bank-credit endpoint is not configured." }, { status: 503 });
    }
    const rawBody = await request.text();
    if (rawBody.length > 4000) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    const secret = request.headers.get("x-hotelos-key") ?? "";
    if (!secret || secret.length > 256) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/functions/v1/hotelos-bank-credit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": publishableKey,
        "x-hotelos-key": secret,
      },
      body: rawBody,
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({ error: "Invalid response from payment processor." }));
    return NextResponse.json(payload, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Bank-credit processing is temporarily unavailable." }, { status: 503 });
  }
}
