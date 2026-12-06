import { createClient } from "npm:@supabase/supabase-js@2.57.0";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
function dateOnly(value: string) { return value.replaceAll("-", ""); }
function stamp(value: Date) {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

Deno.serve(async (request: Request) => {
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let modern = "";
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (secretKeys) { try { modern = JSON.parse(secretKeys)?.default ?? ""; } catch { /* legacy fallback */ } }
    const key = legacy || modern;
    if (!url || !key) return json({ error: "Calendar feed is not configured." }, 503);

    const requestUrl = new URL(request.url);
    const propertyId = requestUrl.searchParams.get("propertyId") ?? "";
    const token = requestUrl.searchParams.get("token") ?? "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(propertyId) ||
        !/^[0-9a-f]{64}$/i.test(token)) return json({ error: "Calendar feed not found." }, 404);

    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    const tokenHash = Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data: tokenRow, error: tokenError } = await admin.from("property_calendar_tokens")
      .select("id").eq("property_id", propertyId).eq("token_hash", tokenHash).is("revoked_at", null).maybeSingle();
    if (tokenError || !tokenRow) return json({ error: "Calendar feed not found." }, 404);

    const [{ data: property, error: propertyError }, { data: reservations, error: reservationError }] = await Promise.all([
      admin.from("properties").select("name,timezone").eq("id", propertyId).maybeSingle(),
      admin.from("reservations").select("id,check_in,check_out,status,rooms(room_number)")
        .eq("property_id", propertyId).in("status", ["confirmed", "reserved", "checked_in"]).order("check_in"),
    ]);
    if (propertyError || reservationError || !property) return json({ error: "Calendar data is temporarily unavailable." }, 503);

    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HotelOS//Private Reservations//EN",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "X-WR-CALNAME:" + escapeIcs((property.name ?? "HotelOS") + " availability"),
      "X-WR-TIMEZONE:" + escapeIcs(property.timezone ?? "Asia/Kolkata"),
    ];
    for (const stay of reservations ?? []) {
      const room = Array.isArray(stay.rooms) ? stay.rooms[0] : stay.rooms;
      lines.push(
        "BEGIN:VEVENT",
        "UID:" + stay.id + "@hotelos",
        "DTSTAMP:" + stamp(new Date()),
        "DTSTART;VALUE=DATE:" + dateOnly(stay.check_in),
        "DTEND;VALUE=DATE:" + dateOnly(stay.check_out),
        "SUMMARY:" + escapeIcs("Reserved · Room " + (room?.room_number ?? "—")),
        "STATUS:CONFIRMED",
        "TRANSP:OPAQUE",
        "END:VEVENT",
      );
    }
    lines.push("END:VCALENDAR");
    return new Response(lines.join("\r\n") + "\r\n", {
      status: 200,
      headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store", "Content-Disposition": 'inline; filename="hotelos-reservations.ics"' },
    });
  } catch {
    return json({ error: "Calendar feed could not be generated." }, 500);
  }
});
