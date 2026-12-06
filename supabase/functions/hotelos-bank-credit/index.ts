import { createClient } from "npm:@supabase/supabase-js@2.57.0";

type ParsedCredit = { amount: number; utr: string };

function parseBankCredit(raw: string): ParsedCredit | null {
  const text = raw.replace(/\s+/g, " ").trim();
  if (!/(credited|received|deposited)/i.test(text)) return null;
  const amountMatch =
    text.match(/(?:credited|received|deposited)[^\d₹]{0,40}(?:INR|Rs\.?|₹)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i) ??
    text.match(/(?:INR|Rs\.?|₹)\s*([0-9][0-9,]*(?:\.\d{1,2})?)[^\d]{0,40}(?:credited|received|deposited)/i);
  const utrMatch = text.match(/(?:UTR|UPI\s*(?:REF(?:ERENCE)?|RRN)|RRN|REF(?:ERENCE)?\s*NO\.?)\D{0,20}([0-9]{8,22})/i);
  if (!amountMatch || !utrMatch) return null;
  const amount = Number(amountMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return null;
  return { amount: Math.round(amount * 100) / 100, utr: utrMatch[1] };
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    let modernSecretKey = "";
    if (secretKeysRaw) {
      try { modernSecretKey = JSON.parse(secretKeysRaw)?.default ?? ""; } catch { /* use legacy key when present */ }
    }
    const serviceKey = legacyServiceKey || modernSecretKey;
    if (!supabaseUrl || !serviceKey) return json({ error: "Bank-credit service is not configured." }, 503);

    const rawBody = await request.text();
    if (rawBody.length > 4000) return json({ error: "Request is too large." }, 413);
    let body: { propertyId?: unknown; sms?: unknown };
    try { body = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON body." }, 400); }

    const propertyId = typeof body.propertyId === "string" ? body.propertyId : "";
    const sms = typeof body.sms === "string" ? body.sms : "";
    const secret = request.headers.get("x-hotelos-key") ?? "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(propertyId) ||
        !secret || secret.length > 256 || !sms.trim()) {
      return json({ error: "Unauthorized or incomplete bank alert." }, 401);
    }

    const parsed = parseBankCredit(sms);
    if (!parsed) return json({ ok: true, ignored: "SMS did not contain a supported credited amount and labelled UTR." }, 202);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: secretValid, error: secretError } = await admin.rpc("hotelos_check_webhook_secret", {
      p_property_id: propertyId,
      p_secret: secret,
    });
    if (secretError) return json({ error: "Could not validate webhook credentials." }, 503);
    if (secretValid !== true) return json({ error: "Unauthorized." }, 401);

    const rawHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sms));
    const hash = Array.from(new Uint8Array(rawHash)).map(x => x.toString(16).padStart(2, "0")).join("");
    const { error: insertError } = await admin.from("payment_bank_credits").insert({
      property_id: propertyId, amount: parsed.amount, utr: parsed.utr, raw_hash: hash,
    });
    const duplicate = insertError?.code === "23505";
    if (insertError && !duplicate) return json({ error: "Bank credit could not be recorded." }, 503);

    const { data: matched, error: matchError } = await admin.rpc("hotelos_auto_match_payments", {
      p_property_id: propertyId,
    });
    if (matchError) return json({ error: "Credit saved; automatic matching needs retry." }, 503);
    return json({ ok: true, duplicate, matched: Number(matched ?? 0) });
  } catch {
    return json({ error: "Bank-credit processing failed." }, 500);
  }
});
