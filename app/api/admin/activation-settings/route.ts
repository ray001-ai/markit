import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase";

async function getAdminClient() {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      user: null,
      response: NextResponse.json(
        {
          success: false,
          error: "You must be logged in.",
        },
        { status: 401 }
      ),
    };
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

  if (profileError || !profile) {
    console.error("Admin profile lookup error:", profileError);

    return {
      supabase,
      user,
      response: NextResponse.json(
        {
          success: false,
          error: "Unable to verify your account role.",
        },
        { status: 500 }
      ),
    };
  }

  if (profile.role !== "admin") {
    return {
      supabase,
      user,
      response: NextResponse.json(
        {
          success: false,
          error: "Admin access required.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    supabase,
    user,
    response: null,
  };
}

/*
|--------------------------------------------------------------------------
| GET
|--------------------------------------------------------------------------
| Returns the current seller activation settings.
| Only admins can access this endpoint.
*/
export async function GET() {
  try {
    const {
      supabase,
      response,
    } = await getAdminClient();

    if (response) {
      return response;
    }

    const { data, error } = await supabase
      .from("seller_activation_settings")
      .select("*")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error(
        "Activation settings GET error:",
        error
      );

      return NextResponse.json(
        {
          success: false,
          error: "Unable to load activation settings.",
        },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          success: false,
          error: "Activation settings not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      settings: data,
    });
  } catch (error) {
    console.error(
      "Activation settings GET error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred.",
      },
      { status: 500 }
    );
  }
}

/*
|--------------------------------------------------------------------------
| PATCH
|--------------------------------------------------------------------------
| Updates seller activation settings.
| Only admins can perform this action.
*/
export async function PATCH(request: Request) {
  try {
    const {
      supabase,
      response,
    } = await getAdminClient();

    if (response) {
      return response;
    }

    const body = await request.json();

    const {
      activation_fee,
      orange_money_code,
      orange_money_name,
      afrimoney_code,
      afrimoney_name,
      is_active,
    } = body;

    /*
     * Validate activation fee
     */
    const fee = Number(activation_fee);

    if (
      !Number.isFinite(fee) ||
      fee <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Activation fee must be greater than zero.",
        },
        { status: 400 }
      );
    }

    /*
     * Validate payment fields
     */
    if (
      typeof orange_money_code !== "string" ||
      typeof orange_money_name !== "string" ||
      typeof afrimoney_code !== "string" ||
      typeof afrimoney_name !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Invalid payment method settings.",
        },
        { status: 400 }
      );
    }

    /*
     * Make sure payment codes are not empty.
     */
    if (!orange_money_code.trim()) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Orange Money payment code is required.",
        },
        { status: 400 }
      );
    }

    if (!afrimoney_code.trim()) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Afrimoney payment code is required.",
        },
        { status: 400 }
      );
    }

    /*
     * Find existing settings.
     */
    const { data: current, error: currentError } =
      await supabase
        .from("seller_activation_settings")
        .select("id")
        .limit(1)
        .maybeSingle();

    if (currentError) {
      console.error(
        "Current activation settings error:",
        currentError
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to find activation settings.",
        },
        { status: 500 }
      );
    }

    if (!current) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Activation settings do not exist.",
        },
        { status: 404 }
      );
    }

    /*
     * Update settings.
     */
    const { data, error } = await supabase
      .from("seller_activation_settings")
      .update({
        activation_fee: fee,

        orange_money_code:
          orange_money_code.trim(),

        orange_money_name:
          orange_money_name.trim(),

        afrimoney_code:
          afrimoney_code.trim(),

        afrimoney_name:
          afrimoney_name.trim(),

        is_active:
          typeof is_active === "boolean"
            ? is_active
            : true,

        updated_at:
          new Date().toISOString(),
      })
      .eq("id", current.id)
      .select("*")
      .single();

    if (error) {
      console.error(
        "Activation settings update error:",
        error
      );

      return NextResponse.json(
        {
          success: false,
          error:
            "Unable to update activation settings.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      settings: data,
      message:
        "Seller activation settings updated successfully.",
    });
  } catch (error) {
    console.error(
      "Activation settings PATCH error:",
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