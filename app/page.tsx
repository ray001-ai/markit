"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

const BuyerIcon = () => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M6 8.5V7a6 6 0 0 1 12 0v1.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M4 8.5h16l-1 10.5H5L4 8.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M9 12v.5M15 12v.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const SellerIcon = () => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M4 10.5h16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M5 10.5V20h14v-9.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="m3 10.5 1.4-6h15.2l1.4 6"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M8 20v-5h8v5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

export default function Home() {
  const [checkingAuth, setCheckingAuth] =
    useState(true);

  useEffect(() => {
    checkCurrentUser();
  }, []);

  async function checkCurrentUser() {
    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setCheckingAuth(false);
        return;
      }

      /*
       * Find the user's role.
       */
      const {
        data: profile,
        error,
      } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error(
          "Home role lookup error:",
          error
        );

        setCheckingAuth(false);
        return;
      }

      if (profile?.role === "buyer") {
        window.location.replace(
          "/buyer"
        );
        return;
      }

      if (profile?.role === "seller") {
        window.location.replace(
          "/seller/dashboard"
        );
        return;
      }

      if (profile?.role === "admin") {
        window.location.replace(
          "/admin"
        );
        return;
      }

      setCheckingAuth(false);
    } catch (error) {
      console.error(
        "Home authentication check error:",
        error
      );

      setCheckingAuth(false);
    }
  }

  /*
   * While we check the existing session,
   * don't briefly show the signup page
   * to an already authenticated user.
   */
  if (checkingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5]">

        <div className="text-center">

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#111111] text-3xl font-black text-[#ff5a2a]">
            M
          </div>

          <div className="mx-auto mt-5 h-8 w-8 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />

          <p className="mt-4 text-sm font-semibold text-[#555555]">
            Loading MARKIT...
          </p>

        </div>

      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* TOP NAVIGATION */}

      <header className="border-b border-black/5 bg-white">

        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">

          <a
            href="/"
            className="flex items-center gap-2"
          >

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff5a2a] text-2xl font-black text-white shadow-sm">
              M
            </div>

            <span className="text-2xl font-black tracking-[-0.04em]">
              MARK
              <span className="text-[#ff5a2a]">
                IT
              </span>
            </span>

          </a>

          <a
            href="/login"
            className="rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-semibold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
          >
            Log in
          </a>

        </div>

      </header>

      {/* MAIN */}

      <section className="relative overflow-hidden">

        <div className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-[#ff5a2a]/10 blur-3xl" />

        <div className="pointer-events-none absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-[#e8ded3]/60 blur-3xl" />

        <div className="relative mx-auto flex min-h-[calc(100vh-80px)] max-w-7xl items-center px-5 py-14 sm:px-8 lg:px-12">

          <div className="grid w-full items-center gap-14 lg:grid-cols-[1.05fr_.95fr]">

            {/* LEFT */}

            <div className="max-w-2xl">

              <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#ff5a2a]/20 bg-[#ff5a2a]/5 px-4 py-2 text-sm font-semibold text-[#ff5a2a]">

                <span className="h-2 w-2 rounded-full bg-[#ff5a2a]" />

                Sierra Leone&apos;s marketplace

              </div>

              <h1 className="text-5xl font-black leading-[0.98] tracking-[-0.055em] sm:text-6xl lg:text-7xl">

                Find it.
                <br />
                Buy it.
                <br />

                <span className="text-[#ff5a2a]">
                  Grow with it.
                </span>

              </h1>

              <p className="mt-7 max-w-xl text-lg leading-8 text-[#777777] sm:text-xl">
                MARKIT connects buyers with trusted sellers and gives
                businesses the tools they need to reach more customers.
              </p>

              <div className="mt-10 flex flex-wrap gap-3 text-sm font-medium text-[#555555]">

                <span className="rounded-full bg-white px-4 py-2 shadow-sm">
                  ✓ Verified sellers
                </span>

                <span className="rounded-full bg-white px-4 py-2 shadow-sm">
                  ✓ Free for buyers
                </span>

                <span className="rounded-full bg-white px-4 py-2 shadow-sm">
                  ✓ Unlimited listings
                </span>

              </div>

            </div>

            {/* RIGHT */}

            <div className="w-full max-w-xl lg:ml-auto">

              <div className="rounded-[32px] border border-black/5 bg-white p-6 shadow-[0_25px_80px_rgba(0,0,0,0.08)] sm:p-8">

                <div className="mb-8 text-center">

                  <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#111111] text-3xl font-black text-[#ff5a2a]">
                    M
                  </div>

                  <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
                    Welcome to MARKIT
                  </h2>

                  <p className="mt-2 text-sm text-[#777777]">
                    How would you like to use MARKIT?
                  </p>

                </div>

                <div className="space-y-4">

                  {/* BUYER */}

                  <a
                    href="/signup/buyer"
                    className="group flex items-center gap-4 rounded-2xl border border-black/10 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#ff5a2a] hover:shadow-lg"
                  >

                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#ff5a2a]/10 text-[#ff5a2a] transition group-hover:bg-[#ff5a2a] group-hover:text-white">
                      <BuyerIcon />
                    </div>

                    <div className="flex-1">

                      <h3 className="font-bold">
                        Sign up as a Buyer
                      </h3>

                      <p className="mt-1 text-sm leading-5 text-[#777777]">
                        Discover products and connect with sellers for free.
                      </p>

                    </div>

                    <span className="text-xl text-[#777777] transition group-hover:translate-x-1 group-hover:text-[#ff5a2a]">
                      →
                    </span>

                  </a>

                  {/* SELLER */}

                  <a
                    href="/signup/seller"
                    className="group flex items-center gap-4 rounded-2xl border border-black/10 bg-[#111111] p-5 text-white transition duration-200 hover:-translate-y-0.5 hover:shadow-xl"
                  >

                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#ff5a2a] text-white">
                      <SellerIcon />
                    </div>

                    <div className="flex-1">

                      <h3 className="font-bold">
                        Sign up as a Seller
                      </h3>

                      <p className="mt-1 text-sm leading-5 text-white/60">
                        Reach customers, grow your business and sell on
                        MARKIT.
                      </p>

                    </div>

                    <span className="text-xl text-white/60 transition group-hover:translate-x-1 group-hover:text-[#ff5a2a]">
                      →
                    </span>

                  </a>

                </div>

                <div className="my-7 flex items-center gap-4">

                  <div className="h-px flex-1 bg-black/10" />

                  <span className="text-xs font-medium text-[#999999]">
                    OR
                  </span>

                  <div className="h-px flex-1 bg-black/10" />

                </div>

                <a
                  href="/login"
                  className="block w-full rounded-xl border border-black/10 py-3.5 text-center text-sm font-bold transition hover:bg-[#f7f7f5]"
                >
                  I already have an account
                </a>

                <p className="mt-6 text-center text-xs leading-5 text-[#999999]">
                  By continuing, you agree to MARKIT&apos;s Terms of Service
                  and Privacy Policy.
                </p>

              </div>

            </div>

          </div>

        </div>

      </section>

      {/* FOOTER */}

      <footer className="border-t border-black/5 bg-white">

        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 py-6 text-xs text-[#888888] sm:flex-row sm:px-8 lg:px-12">

          <p>
            © 2026 MARKIT. All rights reserved.
          </p>

          <p className="font-semibold tracking-[0.18em] text-[#111111]">
            BUY. SELL. GROW.
          </p>

        </div>

      </footer>

    </main>
  );
}