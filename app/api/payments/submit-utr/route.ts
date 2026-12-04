import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const body = await request.json();
    if (typeof body.paymentId !== "string" || typeof body.utr !== "string" || !/^[A-Za-z0-9-]{8,32}$/.test(body.utr.trim())) {
      return NextResponse.json({ error: "Enter a valid UTR or transaction reference." }, { status: 400 });
    }
    const { data, error } = await supabase.from("payment_submissions").insert({
      payment_id: body.paymentId,
      utr: body.utr.trim(),
      submitted_by: user.id,
      status: "pending_review",
    }).select("id,status").single();
    if (error) return NextResponse.json({ error: "Could not submit the payment reference. It may already be under review." }, { status: 400 });
    return NextResponse.json({ submission: data });
  } catch {
    return NextResponse.json({ error: "Unable to submit payment reference." }, { status: 500 });
  }
}