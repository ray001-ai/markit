import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const supabase = createClient();

    // Get logged-in seller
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

    const body = await request.json();

    const {
      payment_method,
      payment_reference,
      receipt_url,
    } = body;

    if (!payment_method) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select a payment method.",
        },
        { status: 400 }
      );
    }

    if (
      payment_method !== "orange_money" &&
      payment_method !== "afrimoney"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid payment method.",
        },
        { status: 400 }
      );
    }

    if (!receipt_url) {
      return NextResponse.json(
        {
          success: false,
          error: "Please upload your payment receipt.",
        },
        { status: 400 }
      );
    }

    // Get current activation settings
    const { data: settings, error: settingsError } =
      await supabase
        .from("seller_activation_settings")
        .select(
          "activation_fee, currency, is_active"
        )
        .eq("is_active", true)
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

    if (settingsError) {
      console.error(
        "Activation settings error:",
        settingsError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to load activation settings.",
        },
        { status: 500 }
      );
    }

    if (!settings) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Seller activation is currently unavailable.",
        },
        { status: 400 }
      );
    }

    // Check for an existing pending payment
    const { data: existingPayment } =
      await supabase
        .from("seller_activation_payments")
        .select("id, status")
        .eq("seller_id", user.id)
        .eq("status", "pending")
        .limit(1)
        .maybeSingle();

    if (existingPayment) {
      return NextResponse.json(
        {
          success: false,
          error:
            "You already have a payment awaiting verification.",
        },
        { status: 409 }
      );
    }

    // Create payment record
    const { data: payment, error: paymentError } =
      await supabase
        .from("seller_activation_payments")
        .insert({
          seller_id: user.id,
          amount: settings.activation_fee,
          currency: settings.currency,
          status: "pending",
          payment_method,
          payment_reference:
            payment_reference?.trim() || null,
          receipt_url,
        })
        .select(
          `
            id,
            seller_id,
            amount,
            currency,
            status,
            payment_method,
            payment_reference,
            receipt_url,
            created_at
          `
        )
        .single();

    if (paymentError) {
      console.error(
        "Payment creation error:",
        paymentError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to submit your payment for verification.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Payment submitted successfully. It is now awaiting verification.",
      payment,
    });
  } catch (error) {
    console.error(
      "Activation submission error:",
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