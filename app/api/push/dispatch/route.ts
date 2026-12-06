import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { createHash } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

type Notice = {
  id: string; property_id: string; recipient_user_id: string | null; title: string;
  body: string; url: string; event_type: string; attempt_count: number;
};

export async function POST(request: Request) {
  const secret = process.env.PUSH_DISPATCH_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!url || !serviceKey || !publicKey || !privateKey || !subject) {
    return NextResponse.json({ error: "Push sender environment is incomplete." }, { status: 503 });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const now = new Date().toISOString();
  const { data: pending, error: queueError } = await admin.from("hotel_notifications")
    .select("id,property_id,recipient_user_id,title,body,url,event_type,attempt_count")
    .in("status", ["queued", "failed"]).lte("next_attempt_at", now)
    .lt("attempt_count", 5).order("created_at", { ascending: true }).limit(40);
  if (queueError) return NextResponse.json({ error: queueError.message }, { status: 500 });

  let sent = 0, failed = 0, skipped = 0, devices = 0;
  for (const notice of (pending ?? []) as Notice[]) {
    let query = admin.from("hotel_push_subscriptions").select("id,user_id,endpoint,p256dh,auth")
      .eq("property_id", notice.property_id);
    if (notice.recipient_user_id) query = query.eq("user_id", notice.recipient_user_id);
    const { data: subscriptions, error: subscriptionError } = await query;
    if (subscriptionError) {
      failed++;
      await admin.from("hotel_notifications").update({
        status: "failed", attempt_count: notice.attempt_count + 1,
        last_error: subscriptionError.message,
        next_attempt_at: new Date(Date.now() + Math.min(3600, 60 * 2 ** notice.attempt_count) * 1000).toISOString(),
      }).eq("id", notice.id);
      continue;
    }
    if (!subscriptions?.length) {
      skipped++;
      await admin.from("hotel_notifications").update({ status: "skipped", last_error: "No subscribed devices for this recipient." }).eq("id", notice.id);
      continue;
    }

    let delivered = 0;
    const errors: string[] = [];
    for (const sub of subscriptions) {
      devices++;
      const endpointHash = createHash("sha256").update(sub.endpoint).digest("hex");
      try {
        await webpush.sendNotification({
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        }, JSON.stringify({
          title: notice.title, body: notice.body, url: notice.url,
          tag: notice.id, eventType: notice.event_type,
        }), { TTL: 60 * 60 * 24 });
        delivered++;
        await admin.from("hotel_notification_deliveries").insert({
          notification_id: notice.id, subscription_id: sub.id, endpoint_hash: endpointHash, status: "sent", http_status: 201,
        });
      } catch (error) {
        const statusCode = typeof error === "object" && error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : null;
        const message = error instanceof Error ? error.message.slice(0, 1000) : "Push delivery failed.";
        errors.push(message);
        await admin.from("hotel_notification_deliveries").insert({
          notification_id: notice.id, subscription_id: sub.id, endpoint_hash: endpointHash,
          status: statusCode === 404 || statusCode === 410 ? "expired" : "failed",
          http_status: statusCode, error: message,
        });
        if (statusCode === 404 || statusCode === 410) {
          await admin.from("hotel_push_subscriptions").delete().eq("id", sub.id);
        }
      }
    }

    const nextAttempt = notice.attempt_count + 1;
    const hasDelivery = delivered > 0;
    await admin.from("hotel_notifications").update({
      status: hasDelivery ? "sent" : "failed",
      attempt_count: nextAttempt,
      sent_at: hasDelivery ? new Date().toISOString() : null,
      last_error: hasDelivery ? null : errors.slice(0, 3).join(" | ").slice(0, 2000),
      next_attempt_at: new Date(Date.now() + Math.min(3600, 60 * 2 ** notice.attempt_count) * 1000).toISOString(),
    }).eq("id", notice.id);
    if (hasDelivery) sent++; else failed++;
  }

  return NextResponse.json({ processed: (pending ?? []).length, sent, failed, skipped, devices });
}
