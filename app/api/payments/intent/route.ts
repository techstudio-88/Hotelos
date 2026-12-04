import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const body = await request.json();
    if (typeof body.reservationId !== "string") return NextResponse.json({ error: "reservationId is required." }, { status: 400 });

    const { data: reservation, error: reservationError } = await supabase.from("reservations")
      .select("id,property_id,total_amount,confirmation_code")
      .eq("id", body.reservationId).single();
    if (reservationError || !reservation) return NextResponse.json({ error: "Reservation not found or access denied." }, { status: 404 });

    const amount = Number(reservation.total_amount);
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "Reservation has no payable balance." }, { status: 400 });
    const { data: payment, error: insertError } = await supabase.from("payments").insert({
      property_id: reservation.property_id,
      reservation_id: reservation.id,
      amount,
      currency: "INR",
      method: "upi",
      status: "pending",
      description: "Reservation " + reservation.confirmation_code,
      created_by: user.id,
    }).select("id,amount,currency,status").single();
    if (insertError || !payment) return NextResponse.json({ error: "Could not create a payment record." }, { status: 400 });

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
        await supabase.from("payments").update({ status: "failed" }).eq("id", payment.id);
        return NextResponse.json({ error: "The external gateway could not create an order." }, { status: 502 });
      }
      await supabase.from("payments").update({ gateway_order_id: payload.data.order_id }).eq("id", payment.id);
      return NextResponse.json({ mode: "gateway", payment, order: payload.data });
    }

    const vpa = process.env.NEXT_PUBLIC_UPI_ID ?? "8859985492@axl";
    const payee = process.env.NEXT_PUBLIC_UPI_PAYEE_NAME ?? "HotelOS";
    const upiIntent = "upi://pay?pa=" + encodeURIComponent(vpa) + "&pn=" + encodeURIComponent(payee) + "&am=" + amount.toFixed(2) + "&cu=INR&tn=" + encodeURIComponent("HotelOS " + reservation.confirmation_code) + "&tr=" + encodeURIComponent(payment.id);
    return NextResponse.json({ mode: "upi_manual_review", payment, upiIntent, vpa, payee });
  } catch {
    return NextResponse.json({ error: "Unable to start payment." }, { status: 500 });
  }
}