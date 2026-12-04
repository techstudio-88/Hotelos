import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret = process.env.UPI_GATEWAY_WEBHOOK_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!secret || !serviceKey || !url) return NextResponse.json({ error: "Webhook endpoint is not configured." }, { status: 503 });

  const raw = await request.text();
  const signature = request.headers.get("x-signature") ?? "";
  const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(signature);
  if (!match || Math.abs(Math.floor(Date.now() / 1000) - Number(match[1])) > 300) {
    return NextResponse.json({ error: "Invalid or expired signature." }, { status: 401 });
  }
  const expected = createHmac("sha256", secret).update(match[1] + "." + raw).digest("hex");
  const received = Buffer.from(match[2], "hex");
  const calculated = Buffer.from(expected, "hex");
  if (received.length !== calculated.length || !timingSafeEqual(received, calculated)) {
    return NextResponse.json({ error: "Signature verification failed." }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  const orderId = typeof event.data?.order_id === "string" ? event.data.order_id : event.order_id;\n  if (typeof event.event_id !== "string" || typeof orderId !== "string" || typeof event.event !== "string") {
    return NextResponse.json({ error: "Missing event identity." }, { status: 400 });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.rpc("process_gateway_webhook_event", {
    p_event_id: event.event_id,
    p_event_sequence: Number(event.event_sequence ?? 0),
    p_event_type: event.event,
    p_gateway_order_id: orderId,
    p_payload: event,
  });
  if (error) return NextResponse.json({ error: "Could not process the verified gateway event." }, { status: 500 });
  return NextResponse.json(data ?? { received: true });
}