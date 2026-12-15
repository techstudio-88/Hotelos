import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const body = await request.json();
    if (typeof body.paymentId !== "string") return NextResponse.json({ error: "paymentId is required." }, { status: 400 });
    const { data: payment, error } = await supabase.from("payments").select("id,property_id,amount,currency,status,description").eq("id", body.paymentId).single();
    if (error || !payment) return NextResponse.json({ error: "Payment not found or access denied." }, { status: 404 });
    if (payment.status === "paid") return NextResponse.json({ error: "This payment is already marked as paid." }, { status: 409 });
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Invalid payment amount." }, { status: 400 });

    const base = process.env.UPI_GATEWAY_BASE_URL?.replace(/\/$/, "");
    const apiKey = process.env.UPI_GATEWAY_API_KEY;
    const apiSecret = process.env.UPI_GATEWAY_API_SECRET;
    if (base && apiKey && apiSecret) {
      const gatewayResponse = await fetch(base + "/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": apiKey, "X-Api-Secret": apiSecret },
        body: JSON.stringify({ amount, client_order_id: payment.id }),
        cache: "no-store",
      });
      const payload = await gatewayResponse.json().catch(() => ({}));
      if (!gatewayResponse.ok || !payload?.success || !payload?.data?.order_id) {
        return NextResponse.json({ error: "The payment gateway could not create an order.", detail: payload?.message ?? null }, { status: 502 });
      }
      const { error: saveOrderError } = await supabase.rpc("save_payment_gateway_order", {
        p_payment_id: payment.id,
        p_gateway_order_id: payload.data.order_id,
      });
      if (saveOrderError) {
        return NextResponse.json({ error: "The gateway order was created, but HotelOS could not safely attach it to this payment." }, { status: 503 });
      }
      return NextResponse.json({ mode: "gateway", order: payload.data, upiIntent: payload.data.upi_intent ?? payload.data.payment_url ?? null });
    }

    const { data: configuredUpi, error: upiError } = await supabase.rpc("get_property_upi_id", { p_property_id: payment.property_id });
    if (upiError) return NextResponse.json({ error: "Property merchant UPI settings could not be loaded." }, { status: 503 });
    const upiId = typeof configuredUpi === "string" ? configuredUpi : "";
    if (!upiId) return NextResponse.json({ error: "The owner must configure the hotel merchant UPI ID before collecting payments." }, { status: 503 });
    const payee = process.env.NEXT_PUBLIC_UPI_PAYEE_NAME ?? "HotelOS";
    const note = "HotelOS payment " + payment.id;
    const upiIntent = "upi://pay?pa=" + encodeURIComponent(upiId) + "&pn=" + encodeURIComponent(payee) + "&am=" + amount.toFixed(2) + "&cu=INR&tn=" + encodeURIComponent(note) + "&tr=" + encodeURIComponent(payment.id);
    return NextResponse.json({ mode: "upi_manual_review", upiIntent, amount, currency: payment.currency ?? "INR", paymentId: payment.id, payee, upiId });
  } catch {
    return NextResponse.json({ error: "Unable to start payment. Please try again." }, { status: 500 });
  }
}