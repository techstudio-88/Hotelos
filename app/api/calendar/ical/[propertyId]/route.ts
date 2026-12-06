import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ propertyId: string }> }) {
  try {
    const { propertyId } = await context.params;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !publishableKey) return new NextResponse("Calendar feed is not configured.", { status: 503 });
    const incoming = new URL(request.url);
    const token = incoming.searchParams.get("token") ?? "";
    if (!token) return new NextResponse("Calendar feed not found.", { status: 404 });
    const endpoint = new URL(supabaseUrl.replace(/\/$/, "") + "/functions/v1/hotelos-ical-feed");
    endpoint.searchParams.set("propertyId", propertyId);
    endpoint.searchParams.set("token", token);
    const response = await fetch(endpoint, { headers: { apikey: publishableKey }, cache: "no-store" });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new NextResponse("Calendar feed is temporarily unavailable.", { status: 503 });
  }
}
