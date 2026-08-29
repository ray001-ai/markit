"use client";

import type { ReactNode } from "react";
import {
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

const nav = [
  ["Home", "/seller", "⌂"],
  ["Products", "/seller/products", "▣"],
  ["Add Product", "/seller/add-product", "+"],
  ["Store", "/seller/store", "◇"],
];

type AccessState =
  | "loading"
  | "verification"
  | "activation"
  | "active";

export default function SellerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [logoUrl, setLogoUrl] =
    useState<string | null>(null);

  const [accessState, setAccessState] =
    useState<AccessState>("loading");

  const [checkingAccess, setCheckingAccess] =
    useState(true);

  useEffect(() => {
    checkSellerAccess();
  }, [pathname]);

  async function checkSellerAccess() {
    try {
      setCheckingAccess(true);

      const supabase = createClient();

      /*
       * =====================================================
       * 1. GET CURRENT USER
       * =====================================================
       */

      const {
        data: { user },
        error: authError,
      } =
        await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      /*
       * =====================================================
       * 2. LOAD SELLER LOGO
       * =====================================================
       */

      const {
        data: seller,
        error: sellerError,
      } =
        await supabase
          .from("sellers")
          .select(
            `
              business_logo_url
            `
          )
          .eq(
            "id",
            user.id
          )
          .maybeSingle();

      if (sellerError) {
        console.error(
          "Seller data loading error:",
          sellerError
        );
      }

      if (
        seller?.business_logo_url
      ) {
        setLogoUrl(
          seller.business_logo_url
        );
      }

      /*
       * =====================================================
       * 3. CHECK SELLER VERIFICATION
       * =====================================================
       */

      const {
        data: verification,
        error: verificationError,
      } =
        await supabase
          .from(
            "seller_verifications"
          )
          .select(
            `
              status,
              created_at
            `
          )
          .eq(
            "seller_id",
            user.id
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(1)
          .maybeSingle();

      if (verificationError) {
        throw verificationError;
      }

      const verificationStatus =
        String(
          verification?.status ||
            ""
        )
          .toLowerCase()
          .trim();

      const verificationApproved =
        verificationStatus ===
          "approved" ||
        verificationStatus ===
          "verified";

      /*
       * =====================================================
       * 4. CHECK ACTIVATION PAYMENT
       * =====================================================
       *
       * We use the real payment record because the seller
       * must not gain access simply because seller_status
       * happens to say "active".
       */

      const {
        data: activationPayment,
        error: paymentError,
      } =
        await supabase
          .from(
            "seller_activation_payments"
          )
          .select(
            `
              status,
              created_at,
              verified_at
            `
          )
          .eq(
            "seller_id",
            user.id
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(1)
          .maybeSingle();

      if (paymentError) {
        throw paymentError;
      }

      const paymentStatus =
        String(
          activationPayment?.status ||
            ""
        )
          .toLowerCase()
          .trim();

      const activationApproved =
        paymentStatus ===
          "approved" ||
        paymentStatus ===
          "paid" ||
        paymentStatus ===
          "completed";

      /*
       * =====================================================
       * 5. DETERMINE SELLER ACCESS
       * =====================================================
       */

      let nextState: AccessState;

      if (
        !verificationApproved
      ) {
        nextState =
          "verification";
      } else if (
        !activationApproved
      ) {
        nextState =
          "activation";
      } else {
        nextState =
          "active";
      }

      setAccessState(
        nextState
      );

      /*
       * =====================================================
       * 6. REDIRECT TO THE CORRECT STAGE
       * =====================================================
       */

      /*
       * VERIFICATION STAGE
       *
       * Only verification pages are allowed.
       */
      if (
        nextState ===
        "verification"
      ) {
        if (
          pathname !==
          "/seller/verification"
        ) {
          router.replace(
            "/seller/verification"
          );
        }

        return;
      }

      /*
       * ACTIVATION STAGE
       *
       * Verification is approved, but activation isn't.
       *
       * The seller can access activation, but NOT:
       * /seller
       * /seller/products
       * /seller/add-product
       * /seller/store
       * /seller/notifications
       */
      if (
        nextState ===
        "activation"
      ) {
        if (
          pathname !==
          "/seller/activation"
        ) {
          router.replace(
            "/seller/activation"
          );
        }

        return;
      }

      /*
       * FULLY ACTIVE
       *
       * Seller can access everything.
       */
      if (
        nextState ===
        "active"
      ) {
        return;
      }
    } catch (error) {
      console.error(
        "Seller access check error:",
        error
      );

      /*
       * Fail safely.
       *
       * Don't expose the Seller Center if we cannot
       * verify the seller's actual access state.
       */
      setAccessState(
        "verification"
      );

      if (
        pathname !==
        "/seller/verification"
      ) {
        router.replace(
          "/seller/verification"
        );
      }
    } finally {
      setCheckingAccess(false);
    }
  }

  /*
   * =====================================================
   * LOGOUT
   * =====================================================
   */

  async function handleLogout() {
    try {
      const supabase =
        createClient();

      await supabase.auth.signOut();

      router.replace(
        "/login"
      );
    } catch (error) {
      console.error(
        "Seller logout error:",
        error
      );
    }
  }

  /*
   * =====================================================
   * LOADING / ACCESS CHECK
   * =====================================================
   */

  if (
    checkingAccess ||
    accessState === "loading"
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

        <div className="flex min-h-screen items-center justify-center px-5">

          <div className="text-center">

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111111] text-xl font-black text-[#ff5a2a]">
              M
            </div>

            <div className="mx-auto mt-6 h-8 w-8 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />

            <p className="mt-5 text-sm font-black">
              Checking seller access...
            </p>

            <p className="mt-1 text-[10px] text-[#999999]">
              Please wait.
            </p>

          </div>

        </div>

      </main>
    );
  }

  /*
   * =====================================================
   * LOCKED STATES
   * =====================================================
   *
   * Do not render the normal seller navigation while
   * verification or activation is incomplete.
   *
   * The actual verification/activation pages still render
   * because they are allowed routes.
   */

  const isVerificationPage =
    pathname ===
    "/seller/verification";

  const isActivationPage =
    pathname ===
    "/seller/activation";

  /*
   * =====================================================
   * VERIFICATION PAGE
   * =====================================================
   *
   * Don't put the normal Seller Center navigation around
   * the verification page.
   */

  if (
    accessState ===
      "verification" &&
    isVerificationPage
  ) {
    return (
      <>
        {children}
      </>
    );
  }

  /*
   * =====================================================
   * ACTIVATION PAGE
   * =====================================================
   */

  if (
    accessState ===
      "activation" &&
    isActivationPage
  ) {
    return (
      <>
        {children}
      </>
    );
  }

  /*
   * =====================================================
   * FULL SELLER CENTER
   * =====================================================
   */

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* =================================================
       * MOBILE MENU BUTTON
       * ================================================= */}

      <button
        type="button"
        onClick={() =>
          setMobileOpen(true)
        }
        className="fixed left-4 top-4 z-[60] flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-white shadow-lg lg:hidden"
        aria-label="Open seller navigation"
      >
        ☰
      </button>

      {/* =================================================
       * MOBILE OVERLAY
       * ================================================= */}

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() =>
            setMobileOpen(false)
          }
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* =================================================
       * SIDEBAR
       * ================================================= */}

      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-black/5 bg-white transition-transform duration-300 ${
          mobileOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >

        {/* LOGO */}

        <div className="flex h-20 items-center justify-between border-b border-black/5 px-5">

          <a
            href="/seller"
            onClick={() =>
              setMobileOpen(false)
            }
            className="flex items-center gap-3"
          >

            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f7f7f5]">

              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Seller logo"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#111111] text-sm font-black text-[#ff5a2a]">
                  S
                </div>
              )}

            </div>

            <div>

              <span className="text-xl font-black tracking-[-0.04em]">
                MARK
                <span className="text-[#ff5a2a]">
                  IT
                </span>
              </span>

              <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
                Seller
              </p>

            </div>

          </a>

          <button
            type="button"
            onClick={() =>
              setMobileOpen(false)
            }
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#777777] hover:bg-[#f7f7f5] lg:hidden"
            aria-label="Close seller navigation"
          >
            ×
          </button>

        </div>

        {/* =================================================
         * NAVIGATION
         * ================================================= */}

        <nav className="flex-1 px-3 py-6">

          <p className="mb-3 px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#999999]">
            Seller Center
          </p>

          <div className="space-y-1">

            {nav.map(
              ([
                label,
                href,
                icon,
              ]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() =>
                    setMobileOpen(false)
                  }
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-xs font-bold transition ${
                    pathname ===
                    href
                      ? "bg-[#fff0eb] text-[#ff5a2a]"
                      : "text-[#777777] hover:bg-[#f7f7f5] hover:text-[#111111]"
                  }`}
                >

                  <span className="flex h-6 w-6 shrink-0 items-center justify-center text-base">
                    {icon}
                  </span>

                  <span>
                    {label}
                  </span>

                </a>
              )
            )}

          </div>

          {/* EXTRA NAV */}

          <p className="mb-3 mt-8 px-3 text-[9px] font-bold uppercase tracking-[0.15em] text-[#999999]">
            Account
          </p>

          <a
            href="/seller/notifications"
            onClick={() =>
              setMobileOpen(false)
            }
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-xs font-bold transition ${
              pathname ===
                "/seller/notifications"
                ? "bg-[#fff0eb] text-[#ff5a2a]"
                : "text-[#777777] hover:bg-[#f7f7f5] hover:text-[#111111]"
            }`}
          >

            <span className="flex h-6 w-6 items-center justify-center text-base">
              ♢
            </span>

            <span>
              Notifications
            </span>

          </a>

        </nav>

        {/* =================================================
         * SELLER STORE CARD
         * ================================================= */}

        <div className="border-t border-black/5 p-4">

          <a
            href="/seller/store"
            onClick={() =>
              setMobileOpen(false)
            }
            className="block rounded-2xl bg-[#f7f7f5] p-4 transition hover:bg-[#eeeeec]"
          >

            <div className="flex items-center gap-3">

              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#111111]">

                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Seller logo"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-black text-[#ff5a2a]">
                    S
                  </span>
                )}

              </div>

              <div className="min-w-0">

                <p className="text-xs font-black">
                  Your Store
                </p>

                <p className="mt-0.5 truncate text-[10px] text-[#999999]">
                  Manage your store
                </p>

              </div>

            </div>

          </a>

          {/* LOGOUT */}

          <button
            type="button"
            onClick={
              handleLogout
            }
            className="mt-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-xs font-bold text-[#777777] transition hover:bg-[#fff0eb] hover:text-[#d94318]"
          >

            <span className="flex h-6 w-6 items-center justify-center text-base">
              ↪
            </span>

            <span>
              Logout
            </span>

          </button>

        </div>

      </aside>

      {/* =================================================
       * MAIN CONTENT
       * ================================================= */}

      <div className="min-h-screen lg:pl-64">

        {/* HEADER */}

        <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">

          <div className="flex h-20 items-center justify-between px-5 pl-16 sm:px-8 sm:pl-20 lg:px-10 lg:pl-10">

            {/* PAGE TITLE */}

            <div>

              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#ff5a2a]">
                MARKIT SELLER
              </p>

              <h1 className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">
                Seller Center
              </h1>

            </div>

            {/* HEADER ACTIONS */}

            <div className="flex items-center gap-3">

              {/* NOTIFICATIONS */}

              <a
                href="/seller/notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-black/5 bg-[#f7f7f5] transition hover:bg-[#eeeeec]"
                aria-label="Notifications"
              >

                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >

                  <path
                    d="M18 8C18 4.686 15.314 2 12 2C8.686 2 6 4.686 6 8C6 12.5 4 14.5 4 16H20C20 14.5 18 12.5 18 8Z"
                    fill="#111111"
                  />

                  <path
                    d="M9 19C9.4 20.2 10.5 21 12 21C13.5 21 14.6 20.2 15 19H9Z"
                    fill="#111111"
                  />

                </svg>

                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#ff5a2a]" />

              </a>

              {/* VIEW STORE */}

              <a
                href="/seller/store"
                className="hidden rounded-xl bg-[#111111] px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a] sm:block"
              >
                View Store
              </a>

              {/* LOGOUT */}

              <button
                type="button"
                onClick={
                  handleLogout
                }
                className="hidden rounded-xl border border-black/10 bg-white px-4 py-2.5 text-[10px] font-black text-[#555555] transition hover:border-[#ff5a2a] hover:text-[#ff5a2a] sm:block"
              >
                Logout
              </button>

              {/* SELLER LOGO */}

              <a
                href="/seller/store"
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#111111]"
                aria-label="Open store"
              >

                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Seller logo"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-black text-[#ff5a2a]">
                    S
                  </span>
                )}

              </a>

            </div>

          </div>

        </header>

        {/* PAGE */}

        <div className="px-5 py-8 sm:px-8 lg:px-10">
          {children}
        </div>

      </div>

    </main>
  );
}