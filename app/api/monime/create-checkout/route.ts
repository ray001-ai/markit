import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    console.log(
      "========== MARKIT MONIME CHECKOUT =========="
    );

    console.log(
      "Request body:",
      body
    );

    const {
      plan,
      sellerId,
      subscriptionPlanId,
      price,
      currency,
    } = body;

    // ==================================================
    // VALIDATE REQUEST
    // ==================================================

    if (
      !plan ||
      !sellerId ||
      !subscriptionPlanId ||
      price === undefined ||
      !currency
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing required payment information.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      plan !== "monthly" &&
      plan !== "yearly"
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Invalid subscription plan.",
        },
        {
          status: 400,
        }
      );
    }

    // ==================================================
    // MONIME CREDENTIALS
    // ==================================================

    const monimeToken =
      process.env.MONIME_ACCESS_TOKEN;

    const monimeSpaceId =
      process.env.MONIME_SPACE_ID;

    console.log(
      "Monime token exists:",
      Boolean(monimeToken)
    );

    console.log(
      "Monime space ID exists:",
      Boolean(monimeSpaceId)
    );

    if (
      !monimeToken ||
      !monimeSpaceId
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Monime environment variables are not configured.",
        },
        {
          status: 500,
        }
      );
    }

    // ==================================================
    // PRICE
    // ==================================================

    const numericPrice =
      Number(price);

    if (
      !Number.isFinite(
        numericPrice
      ) ||
      numericPrice <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Invalid subscription price.",
        },
        {
          status: 400,
        }
      );
    }

    /*
     * Monime expects the smallest currency unit.
     *
     * SLE 15
     * becomes
     * 1500
     */

    const amountInMinorUnit =
      Math.round(
        numericPrice * 100
      );

    // ==================================================
    // ORIGIN
    // ==================================================

    const origin =
      request.headers.get(
        "origin"
      ) ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "http://localhost:3000";

    // ==================================================
    // REFERENCE
    // ==================================================

    const reference =
      `MARKIT-SUB-${sellerId}-${subscriptionPlanId}-${Date.now()}`;

    // ==================================================
    // MONIME CHECKOUT PAYLOAD
    // ==================================================

    const checkoutPayload = {
      name:
        "MARKIT Seller Subscription",

      description:
        `MARKIT ${plan} seller subscription`,

      lineItems: [
        {
          name:
            `MARKIT Seller - ${
              plan === "monthly"
                ? "Monthly"
                : "Yearly"
            }`,

          price: {
            currency,
            value:
              amountInMinorUnit,
          },

          type:
            "custom",

          quantity: 1,

          reference:
            subscriptionPlanId,

          description:
            `MARKIT seller ${
              plan === "monthly"
                ? "monthly"
                : "yearly"
            } subscription`,
        },
      ],

      cancelUrl:
        `${origin}/seller/subscription?payment=cancelled`,

      successUrl:
        `${origin}/seller/subscription?payment=success`,

      reference,

      metadata: {
        sellerId,

        subscriptionPlanId,

        plan,

        amount:
          String(
            numericPrice
          ),

        currency,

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
        primaryColor:
          "#ff5a2a",
      },
    };

    console.log(
      "Monime payload:",
      JSON.stringify(
        checkoutPayload,
        null,
        2
      )
    );

    // ==================================================
    // SEND TO MONIME
    // ==================================================

    const response =
      await fetch(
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

          body:
            JSON.stringify(
              checkoutPayload
            ),
        }
      );

    // ==================================================
    // READ MONIME RESPONSE
    // ==================================================

    const responseText =
      await response.text();

    console.log(
      "Monime HTTP status:",
      response.status
    );

    console.log(
      "Monime raw response:",
      responseText
    );

    let result: any;

    try {
      result =
        responseText
          ? JSON.parse(
              responseText
            )
          : {};
    } catch {
      result = {
        raw:
          responseText,
      };
    }

    // ==================================================
    // MONIME ERROR
    // ==================================================

    if (!response.ok) {
      console.error(
        "========== MONIME ERROR =========="
      );

      console.error(
        "Status:",
        response.status
      );

      console.error(
        "Response:",
        result
      );

      let errorMessage =
        "Monime rejected the checkout request.";

      if (
        typeof result?.error ===
        "string"
      ) {
        errorMessage =
          result.error;
      } else if (
        result?.error?.message
      ) {
        errorMessage =
          result.error.message;
      } else if (
        result?.error?.reason
      ) {
        errorMessage =
          result.error.reason;
      } else if (
        result?.message
      ) {
        errorMessage =
          result.message;
      } else if (
        result?.reason
      ) {
        errorMessage =
          result.reason;
      } else if (
        Array.isArray(
          result?.messages
        )
      ) {
        errorMessage =
          result.messages
            .map(
              (item: any) => {
                if (
                  typeof item ===
                  "string"
                ) {
                  return item;
                }

                return (
                  item?.message ||
                  item?.reason ||
                  item?.code ||
                  JSON.stringify(
                    item
                  )
                );
              }
            )
            .join(", ");
      } else if (
        result?.raw
      ) {
        errorMessage =
          result.raw;
      }

      return NextResponse.json(
        {
          success: false,

          error:
            errorMessage,

          monime:
            result,

          status:
            response.status,
        },
        {
          status:
            response.status,
        }
      );
    }

    // ==================================================
    // GET CHECKOUT URL
    // ==================================================

    const checkoutUrl =
      result?.result
        ?.redirectUrl ||
      result?.redirectUrl ||
      result?.checkoutUrl;

    const checkoutSessionId =
      result?.result?.id ||
      result?.id;

    if (!checkoutUrl) {
      console.error(
        "Monime returned no checkout URL:",
        result
      );

      return NextResponse.json(
        {
          success: false,

          error:
            "Monime created the checkout but did not return a checkout URL.",

          monime:
            result,
        },
        {
          status: 500,
        }
      );
    }

    // ==================================================
    // SUCCESS
    // ==================================================

    console.log(
      "========== CHECKOUT CREATED =========="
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

      reference,
    });
  } catch (error) {
    console.error(
      "========== CHECKOUT SERVER ERROR =========="
    );

    console.error(
      error
    );

    return NextResponse.json(
      {
        success: false,

        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while creating the payment.",
      },
      {
        status: 500,
      }
    );
  }
}