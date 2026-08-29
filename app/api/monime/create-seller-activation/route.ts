import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";

const ACTIVATION_AMOUNT = 100;
const ACTIVATION_CURRENCY = "SLE";

export async function POST(request: Request) {
  try {
    const supabase = createClient();

    // --------------------------------------------------
    // Get currently logged-in seller
    // --------------------------------------------------

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "You must be logged in as a seller.",
        },
        { status: 401 }
      );
    }

    const sellerId = user.id;

    // --------------------------------------------------
    // Check whether seller has already paid
    // --------------------------------------------------

    const { data: existingPayment, error: existingError } =
      await supabase
        .from("seller_activation_payments")
        .select(
          "id, status, monime_session_id, payment_reference"
        )
        .eq("seller_id", sellerId)
        .eq("status", "paid")
        .maybeSingle();

    if (existingError) {
      console.error(
        "Existing activation payment check error:",
        existingError
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to check seller activation status.",
        },
        { status: 500 }
      );
    }

    // --------------------------------------------------
    // Seller already activated
    // --------------------------------------------------

    if (existingPayment) {
      return NextResponse.json(
        {
          success: false,
          alreadyPaid: true,
          error:
            "Your seller activation has already been paid.",
        },
        { status: 409 }
      );
    }

    // --------------------------------------------------
    // Environment variables
    // --------------------------------------------------

    const monimeToken =
      process.env.MONIME_ACCESS_TOKEN;

    const monimeSpaceId =
      process.env.MONIME_SPACE_ID;

    if (!monimeToken || !monimeSpaceId) {
      console.error(
        "Missing Monime environment variables."
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Monime payment configuration is missing.",
        },
        { status: 500 }
      );
    }

    // --------------------------------------------------
    // Origin
    // --------------------------------------------------

    const origin =
      request.headers.get("origin") ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    // --------------------------------------------------
    // Unique payment reference
    // --------------------------------------------------

    const reference =
      `MARKIT-ACTIVATION-${sellerId}-${Date.now()}`;

    // --------------------------------------------------
    // Create pending payment record
    // --------------------------------------------------

    const { data: paymentRecord, error: insertError } =
      await supabase
        .from("seller_activation_payments")
        .insert({
          seller_id: sellerId,
          amount: ACTIVATION_AMOUNT,
          currency: ACTIVATION_CURRENCY,
          status: "pending",
          payment_reference: reference,
        })
        .select("id")
        .single();

    if (insertError || !paymentRecord) {
      console.error(
        "Activation payment insert error:",
        insertError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to create the seller activation payment.",
        },
        { status: 500 }
      );
    }

    // --------------------------------------------------
    // Convert SLE to minor unit
    //
    // SLE 100 = 10000
    // --------------------------------------------------

    const amountInMinorUnit =
      Math.round(
        ACTIVATION_AMOUNT * 100
      );

    // --------------------------------------------------
    // Monime checkout payload
    // --------------------------------------------------

    const payload = {
      name: "MARKIT Seller Activation",

      description:
        "One-time MARKIT seller activation fee",

      lineItems: [
        {
          name: "MARKIT Seller Activation",

          price: {
            currency: ACTIVATION_CURRENCY,
            value: amountInMinorUnit,
          },

          type: "custom",

          quantity: 1,

          reference:
            paymentRecord.id,

          description:
            "One-time payment to activate a MARKIT seller account.",
        },
      ],

      cancelUrl:
        `${origin}/seller/activation?payment=cancelled`,

      successUrl:
        `${origin}/seller/activation?payment=success`,

      reference,

      metadata: {
        sellerId,

        activationPaymentId:
          paymentRecord.id,

        amount:
          String(ACTIVATION_AMOUNT),

        currency:
          ACTIVATION_CURRENCY,

        paymentType:
          "seller_activation",

        source:
          "markit",
      },

      paymentOptions: {
        card: {
          disable: false,
        },

        bank: {
          disable: false,
        },

        momo: {
          disable: false,
        },

        wallet: {
          disable: false,
        },
      },

      brandingOptions: {
        primaryColor: "#ff5a2a",
      },
    };

    console.log(
      "========== MARKIT SELLER ACTIVATION =========="
    );

    console.log(
      "Seller ID:",
      sellerId
    );

    console.log(
      "Activation payment ID:",
      paymentRecord.id
    );

    console.log(
      "Monime payload:",
      JSON.stringify(
        payload,
        null,
        2
      )
    );

    // --------------------------------------------------
    // Create Monime checkout
    // --------------------------------------------------

    const response = await fetch(
      "https://api.monime.io/v1/checkout-sessions",
      {
        method: "POST",

        headers: {
          Authorization:
            `Bearer ${monimeToken}`,

          "Content-Type":
            "application/json",

          "Idempotency-Key":
            reference,

          "Monime-Space-Id":
            monimeSpaceId,
        },

        body: JSON.stringify(
          payload
        ),
      }
    );

    const result =
      await response.json();

    console.log(
      "Monime HTTP status:",
      response.status
    );

    console.log(
      "Monime response:",
      JSON.stringify(
        result,
        null,
        2
      )
    );

    // --------------------------------------------------
    // Handle Monime error
    // --------------------------------------------------

    if (!response.ok) {
      console.error(
        "Monime activation checkout error:",
        result
      );

      await supabase
        .from(
          "seller_activation_payments"
        )
        .update({
          status: "failed",
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          paymentRecord.id
        );

      const monimeMessage =
        Array.isArray(
          result?.messages
        )
          ? result.messages
              .map((message: unknown) => {
                if (
                  typeof message ===
                  "string"
                ) {
                  return message;
                }

                if (
                  message &&
                  typeof message ===
                    "object" &&
                  "message" in message
                ) {
                  return String(
                    (
                      message as {
                        message?: unknown;
                      }
                    ).message
                  );
                }

                return "Monime payment error.";
              })
              .join(", ")
          : "Failed to create Monime checkout.";

      return NextResponse.json(
        {
          success: false,
          error: monimeMessage,
        },
        {
          status:
            response.status,
        }
      );
    }

    // --------------------------------------------------
    // Extract checkout information
    // --------------------------------------------------

    const checkout =
      result?.result;

    const checkoutUrl =
      checkout?.redirectUrl;

    const checkoutSessionId =
      checkout?.id;

    if (
      !checkoutUrl ||
      !checkoutSessionId
    ) {
      console.error(
        "Monime returned no checkout URL:",
        result
      );

      await supabase
        .from(
          "seller_activation_payments"
        )
        .update({
          status: "failed",
          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          paymentRecord.id
        );

      return NextResponse.json(
        {
          success: false,
          error:
            "Monime did not return a valid checkout session.",
        },
        { status: 502 }
      );
    }

    // --------------------------------------------------
    // Save Monime session ID
    // --------------------------------------------------

    const { error: updateError } =
      await supabase
        .from(
          "seller_activation_payments"
        )
        .update({
          monime_session_id:
            checkoutSessionId,

          updated_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          paymentRecord.id
        );

    if (updateError) {
      console.error(
        "Failed to save Monime session:",
        updateError
      );

      // We don't cancel the Monime checkout here.
      // The checkout has already been created successfully.
    }

    console.log(
      "========== ACTIVATION CHECKOUT CREATED =========="
    );

    console.log(
      "Checkout session:",
      checkoutSessionId
    );

    console.log(
      "Checkout URL:",
      checkoutUrl
    );

    return NextResponse.json({
      success: true,

      checkoutUrl,

      checkoutSessionId,

      paymentId:
        paymentRecord.id,

      reference,

      amount:
        ACTIVATION_AMOUNT,

      currency:
        ACTIVATION_CURRENCY,
    });
  } catch (error) {
    console.error(
      "Create seller activation checkout error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "An unexpected error occurred while creating the payment.",
      },
      { status: 500 }
    );
  }
}