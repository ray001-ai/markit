import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";

export async function POST(
  request: Request
) {
  try {
    const supabase = createClient();

    const {
      data: {
        user,
      },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) {
      return NextResponse.json(
        {
          success: false,
          error:
            authError.message,
        },
        { status: 401 }
      );
    }

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Authentication required.",
        },
        { status: 401 }
      );
    }

    const body =
      await request.json();

    const paymentId =
      body?.paymentId;

    if (
      typeof paymentId !==
        "string" ||
      !paymentId.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Payment ID is required.",
        },
        { status: 400 }
      );
    }

    const {
      data,
      error,
    } = await supabase.rpc(
      "approve_seller_activation_payment",
      {
        p_payment_id:
          paymentId,
      }
    );

    if (error) {
      console.error(
        "Approve activation RPC error:",
        {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        }
      );

      return NextResponse.json(
        {
          success: false,
          error:
            error.message ||
            "Unable to approve seller activation payment.",
          details:
            error.details || null,
          hint:
            error.hint || null,
          code:
            error.code || null,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      result: data,
    });
  } catch (error) {
    console.error(
      "Approve seller activation API error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred.",
      },
      { status: 500 }
    );
  }
}