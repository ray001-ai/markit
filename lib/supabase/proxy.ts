import { createServerClient } from "@supabase/ssr";
import {
  NextResponse,
  type NextRequest,
} from "next/server";

export async function updateSession(
  request: NextRequest
) {
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(
            ({ name, value }) => {
              request.cookies.set(name, value);
            }
          );

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(
            ({
              name,
              value,
              options,
            }) => {
              response.cookies.set(
                name,
                value,
                options
              );
            }
          );
        },
      },
    }
  );

  /*
   * Verify authentication.
   */
  const {
    data: claims,
  } = await supabase.auth.getClaims();

  const pathname =
    request.nextUrl.pathname;

  const isBuyerRoute =
    pathname === "/buyer" ||
    pathname.startsWith("/buyer/");

  const isSellerRoute =
    pathname === "/seller" ||
    pathname.startsWith("/seller/");

  const isSellerVerificationRoute =
    pathname === "/seller/verification";

  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");

  const isProtectedRoute =
    isBuyerRoute ||
    isSellerRoute ||
    isAdminRoute;

  /*
   * Not authenticated.
   */
  if (
    isProtectedRoute &&
    !claims
  ) {
    const url =
      request.nextUrl.clone();

    url.pathname = "/login";

    url.searchParams.set(
      "redirect",
      pathname
    );

    return NextResponse.redirect(
      url
    );
  }

  /*
   * Public page.
   */
  if (
    !isProtectedRoute ||
    !claims
  ) {
    return response;
  }

  const userId =
    claims.claims.sub;

  if (!userId) {
    const url =
      request.nextUrl.clone();

    url.pathname = "/login";

    return NextResponse.redirect(
      url
    );
  }

  /*
   * Load MARKIT role.
   */
  const {
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (
    profileError ||
    !profile
  ) {
    const url =
      request.nextUrl.clone();

    url.pathname = "/login";

    return NextResponse.redirect(
      url
    );
  }

  const role = profile.role;

  /*
   * BUYER
   */
  if (
    isBuyerRoute &&
    role !== "buyer"
  ) {
    return redirectByRole(
      request,
      role
    );
  }

  /*
   * ADMIN
   */
  if (
    isAdminRoute &&
    role !== "admin"
  ) {
    return redirectByRole(
      request,
      role
    );
  }

  /*
   * SELLER
   */
  if (
    isSellerRoute &&
    role !== "seller"
  ) {
    return redirectByRole(
      request,
      role
    );
  }

  /*
   * Seller verification page
   *
   * A seller is allowed to access this page even
   * before approval.
   */
  if (
    isSellerVerificationRoute &&
    role === "seller"
  ) {
    return response;
  }

  /*
   * Seller dashboard and other private seller pages
   * require APPROVED verification.
   */
  if (
    isSellerRoute &&
    role === "seller" &&
    !isSellerVerificationRoute
  ) {
    const {
      data: verification,
      error: verificationError,
    } = await supabase
      .from("seller_verifications")
      .select("status")
      .eq(
        "seller_id",
        userId
      )
      .maybeSingle();

    if (
      verificationError ||
      !verification
    ) {
      return NextResponse.redirect(
        new URL(
          "/seller/verification",
          request.url
        )
      );
    }

    if (
      verification.status !==
      "approved"
    ) {
      return NextResponse.redirect(
        new URL(
          "/seller/verification",
          request.url
        )
      );
    }
  }

  return response;
}

function redirectByRole(
  request: NextRequest,
  role: string
) {
  const url =
    request.nextUrl.clone();

  if (role === "seller") {
    url.pathname =
      "/seller/verification";
  } else if (
    role === "admin"
  ) {
    url.pathname = "/admin";
  } else {
    url.pathname = "/buyer";
  }

  return NextResponse.redirect(
    url
  );
}