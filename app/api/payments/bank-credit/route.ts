import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";

export const runtime = "nodejs";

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

export async function POST(request: Request) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json({ error: "Bank-credit endpoint is not configured." }, { status: 503 });
    }

    const rawBody = await request.text();
    if (rawBody.length > 4000) return NextResponse.json({ error: "Request is too large." }, { status: 413 });

    let body: { propertyId?: unknown; sms?: unknown };
    try {
      body = JSON.parse(rawBody) as { propertyId?: unknown; sms?: unknown };
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const propertyId = typeof body.propertyId === "string" ? body.propertyId : "";
    const sms = typeof body.sms === "string" ? body.sms : "";
    const secret = request.headers.get("x-hotelos-key") ?? "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(propertyId) ||
        !secret || secret.length > 256 || !sms.trim()) {
      return NextResponse.json({ error: "Unauthorized or incomplete bank alert." }, { status: 401 });
    }

    const parsed = parseBankCredit(sms);
    if (!parsed) return NextResponse.json({ ok: true, ignored: "SMS did not contain a supported credited amount and labelled UTR." }, { status: 202 });

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: secretValid, error: secretError } = await admin.rpc("hotelos_check_webhook_secret", {
      p_property_id: propertyId,
      p_secret: secret,
    });
    if (secretError) return NextResponse.json({ error: "Could not validate webhook credentials." }, { status: 503 });
    if (secretValid !== true) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const rawHash = createHash("sha256").update(sms).digest("hex");
    const { error: insertError } = await admin.from("payment_bank_credits").insert({
      property_id: propertyId,
      amount: parsed.amount,
      utr: parsed.utr,
      raw_hash: rawHash,
    });
    const duplicate = insertError?.code === "23505";
    if (insertError && !duplicate) {
      return NextResponse.json({ error: "Bank credit could not be recorded." }, { status: 503 });
    }

    const { data: matched, error: matchError } = await admin.rpc("hotelos_auto_match_payments", {
      p_property_id: propertyId,
    });
    if (matchError) return NextResponse.json({ error: "Credit saved; automatic matching needs retry." }, { status: 503 });

    return NextResponse.json({ ok: true, duplicate, matched: Number(matched ?? 0) }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Bank-credit processing failed." }, { status: 500 });
  }
}
