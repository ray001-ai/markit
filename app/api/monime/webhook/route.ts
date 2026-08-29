import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    console.log(
      "========== MARKIT MONIME WEBHOOK =========="
    );

    console.log(
      "Webhook received:",
      JSON.stringify(body, null, 2)
    );

    // -----------------------------------------------
    // Extract Monime data
    // -----------------------------------------------

    const result =
      body?.data ||
      body?.result ||
      body?.resource ||
      body;

    const metadata =
      result?.metadata ||
      body?.metadata ||
      {};

    const sellerId =
      metadata?.sellerId;

    const subscriptionPlanId =
      metadata?.subscriptionPlanId;

    const reference =
      result?.reference ||
      body?.reference ||
      "";

    const checkoutSessionId =
      result?.id ||
      body?.id ||
      "";

    const status = String(
      result?.status ||
        body?.status ||
        ""
    ).toLowerCase();

    console.log("Seller ID:", sellerId);
    console.log(
      "Subscription Plan ID:",
      subscriptionPlanId
    );
    console.log(
      "Reference:",
      reference
    );
    console.log(
      "Checkout Session:",
      checkoutSessionId
    );
    console.log(
      "Payment status:",
      status
    );

    // -----------------------------------------------
    // Make sure this is a MARKIT subscription
    // -----------------------------------------------

    if (
      !sellerId ||
      !subscriptionPlanId
    ) {
      console.log(
        "Webhook ignored: missing MARKIT metadata."
      );

      return NextResponse.json({
        success: true,
        ignored: true,
      });
    }

    // -----------------------------------------------
    // Only activate successful payments
    // -----------------------------------------------

    const successfulStatuses = [
      "paid",
      "successful",
      "success",
      "completed",
      "complete",
      "succeeded",
      "settled",
    ];

    if (
      !successfulStatuses.includes(
        status
      )
    ) {
      console.log(
        "Payment is not successful. No subscription activated."
      );

      return NextResponse.json({
        success: true,
        processed: false,
        status,
      });
    }

    // -----------------------------------------------
    // Verify subscription plan
    // -----------------------------------------------

    const {
      data: subscriptionPlan,
      error: planError,
    } = await supabaseAdmin
      .from("subscription_plans")
      .select(
        "id, plan, price, currency, duration_days, is_active"
      )
      .eq(
        "id",
        subscriptionPlanId
      )
      .eq(
        "is_active",
        true
      )
      .maybeSingle();

    if (planError) {
      console.error(
        "Subscription plan lookup error:",
        planError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to verify subscription plan.",
        },
        { status: 500 }
      );
    }

    if (!subscriptionPlan) {
      console.error(
        "Subscription plan not found:",
        subscriptionPlanId
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Subscription plan not found or inactive.",
        },
        { status: 400 }
      );
    }

    // -----------------------------------------------
    // Prevent duplicate payment processing
    // -----------------------------------------------

    if (reference) {
      const {
        data: existingSubscription,
        error: existingError,
      } =
        await supabaseAdmin
          .from(
            "seller_subscriptions"
          )
          .select("id")
          .eq(
            "payment_reference",
            reference
          )
          .maybeSingle();

      if (existingError) {
        console.error(
          "Duplicate payment check error:",
          existingError
        );

        return NextResponse.json(
          {
            success: false,
            error:
              "Unable to check existing subscription.",
          },
          { status: 500 }
        );
      }

      if (existingSubscription) {
        console.log(
          "Payment already processed:",
          reference
        );

        return NextResponse.json({
          success: true,
          alreadyProcessed: true,
        });
      }
    }

    // -----------------------------------------------
    // Calculate subscription dates
    // -----------------------------------------------

    const startDate =
      new Date();

    const endDate =
      new Date(startDate);

    endDate.setDate(
      endDate.getDate() +
        Number(
          subscriptionPlan.duration_days
        )
    );

    // -----------------------------------------------
    // Create active subscription
    // -----------------------------------------------

    const {
      data: subscription,
      error: subscriptionError,
    } =
      await supabaseAdmin
        .from(
          "seller_subscriptions"
        )
        .insert({
          seller_id:
            sellerId,

          subscription_plan_id:
            subscriptionPlan.id,

          status:
            "active",

          start_date:
            startDate.toISOString(),

          end_date:
            endDate.toISOString(),

          payment_reference:
            reference || null,

          payment_session_id:
            checkoutSessionId ||
            null,

          amount:
            subscriptionPlan.price,

          currency:
            subscriptionPlan.currency,
        })
        .select()
        .single();

    if (subscriptionError) {
      console.error(
        "Subscription creation error:",
        subscriptionError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Payment received but subscription could not be activated.",
        },
        { status: 500 }
      );
    }

    // -----------------------------------------------
    // Done
    // -----------------------------------------------

    console.log(
      "========== SUBSCRIPTION ACTIVATED =========="
    );

    console.log(
      "Subscription ID:",
      subscription.id
    );

    console.log(
      "Seller:",
      sellerId
    );

    console.log(
      "Plan:",
      subscriptionPlan.plan
    );

    console.log(
      "Start:",
      startDate.toISOString()
    );

    console.log(
      "End:",
      endDate.toISOString()
    );

    return NextResponse.json({
      success: true,
      processed: true,
      subscriptionId:
        subscription.id,
    });
  } catch (error) {
    console.error(
      "MARKIT Monime webhook error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          "Webhook processing failed.",
      },
      { status: 500 }
    );
  }
}