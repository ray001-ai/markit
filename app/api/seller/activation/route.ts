import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";

export async function GET() {
  try {
    const supabase = createClient();

    // Get logged-in user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "You must be logged in.",
        },
        { status: 401 }
      );
    }

    // Find the seller's latest activation payment
    const { data: payment, error } =
      await supabase
        .from("seller_activation_payments")
        .select(
          `
            id,
            amount,
            currency,
            status,
            monime_session_id,
            payment_reference,
            paid_at,
            created_at
          `
        )
        .eq("seller_id", user.id)
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (error) {
      console.error(
        "Seller activation status error:",
        error
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to check activation status.",
        },
        { status: 500 }
      );
    }

    // No payment has been created yet
    if (!payment) {
      return NextResponse.json({
        success: true,
        paid: false,
        status: "unpaid",
      });
    }

    // Payment completed
    if (payment.status === "paid") {
      return NextResponse.json({
        success: true,
        paid: true,
        status: "paid",
        payment,
      });
    }

    // Payment still waiting for confirmation
    if (payment.status === "pending") {
      return NextResponse.json({
        success: true,
        paid: false,
        status: "pending",
        payment,
      });
    }

    // Failed or cancelled payment
    return NextResponse.json({
      success: true,
      paid: false,
      status: payment.status,
      payment,
    });
  } catch (error) {
    console.error(
      "Activation status API error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "An unexpected error occurred.",
      },
      { status: 500 }
    );
  }
}