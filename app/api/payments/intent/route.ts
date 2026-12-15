import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await request.json();
    if (typeof body.reservationId !== "string") {
      return NextResponse.json({ error: "reservationId is required." }, { status: 400 });
    }

    const { data: payment, error: paymentError } = await supabase.rpc("create_payment_intent", {
      p_reservation_id: body.reservationId,
    });
    if (paymentError || !payment) {
      return NextResponse.json({ error: paymentError?.message ?? "Could not create a payment record." }, { status: 400 });
    }

    const amount = Number(payment.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Reservation has no payable balance." }, { status: 400 });
    }

    const base = process.env.UPI_GATEWAY_BASE_URL?.replace(/\/$/, "");
    const apiKey = process.env.UPI_GATEWAY_API_KEY;
    const apiSecret = process.env.UPI_GATEWAY_API_SECRET;
    if (base && apiKey && apiSecret) {
      const response = await fetch(base + "/api/v1/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": apiKey, "X-Api-Secret": apiSecret },
        body: JSON.stringify({ amount, client_order_id: payment.id }),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success || !payload?.data?.order_id) {
        return NextResponse.json({ error: "The external gateway could not create an order." }, { status: 502 });
      }
      const { error: saveError } = await supabase.rpc("save_payment_gateway_order", {
        p_payment_id: payment.id,
        p_gateway_order_id: payload.data.order_id,
      });
      if (saveError) {
        return NextResponse.json({ error: "The gateway order was created, but HotelOS could not safely attach it to the payment." }, { status: 503 });
      }
      return NextResponse.json({ mode: "gateway", payment, order: payload.data });
    }

    const { data: configuredUpi, error: upiError } = await supabase.rpc("get_property_upi_id", {
      p_property_id: payment.property_id,
    });
    if (upiError) return NextResponse.json({ error: "Property merchant UPI settings could not be loaded." }, { status: 503 });
    const vpa = typeof configuredUpi === "string" ? configuredUpi : "";
    if (!vpa) {
      return NextResponse.json({ error: "The property owner must configure the merchant UPI ID before collecting payments." }, { status: 503 });
    }

    const payee = process.env.NEXT_PUBLIC_UPI_PAYEE_NAME ?? "HotelOS";
    const upiIntent = "upi://pay?pa=" + encodeURIComponent(vpa) + "&pn=" + encodeURIComponent(payee) +
      "&am=" + amount.toFixed(2) + "&cu=INR&tn=" + encodeURIComponent(payment.description ?? "HotelOS payment") +
      "&tr=" + encodeURIComponent(payment.id);
    return NextResponse.json({ mode: "upi_manual_review", payment, upiIntent, vpa, payee });
  } catch {
    return NextResponse.json({ error: "Unable to start payment." }, { status: 500 });
  }
}
