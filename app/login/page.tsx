"use client";

import {
  FormEvent,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

export default function LoginPage() {
  const [showPassword, setShowPassword] =
    useState(false);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [rememberMe, setRememberMe] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError(
        "Please enter your email address."
      );
      return;
    }

    if (!password) {
      setError(
        "Please enter your password."
      );
      return;
    }

    setLoading(true);

    try {
      const supabase =
        createClient();

      /*
       * =========================================
       * SIGN IN
       * =========================================
       */

      const {
        data: authData,
        error: authError,
      } =
        await supabase.auth.signInWithPassword(
          {
            email: email
              .trim()
              .toLowerCase(),
            password,
          }
        );

      if (authError) {
        throw authError;
      }

      if (!authData.user) {
        throw new Error(
          "We could not identify your account."
        );
      }

      /*
       * =========================================
       * LOAD USER PROFILE
       * =========================================
       */

      const {
        data: profile,
        error: profileError,
      } =
        await supabase
          .from("profiles")
          .select("role")
          .eq(
            "id",
            authData.user.id
          )
          .single();

      if (
        profileError ||
        !profile
      ) {
        await supabase.auth.signOut();

        throw new Error(
          "Your MARKIT profile could not be loaded."
        );
      }

      /*
       * =========================================
       * ROLE-BASED REDIRECT
       * =========================================
       *
       * Seller:
       * /seller
       *
       * The seller entry point is responsible for
       * deciding whether the seller belongs at:
       * /seller/verification
       * /seller/activation
       * /seller
       *
       * Buyer:
       * /buyer
       *
       * Admin:
       * /admin
       */

      let redirectPath = "";
      let successMessage =
        "Login successful. Redirecting...";

      if (
        profile.role ===
        "seller"
      ) {
        redirectPath =
          "/seller";

        successMessage =
          "Login successful. Checking your seller account...";
      } else if (
        profile.role ===
        "buyer"
      ) {
        redirectPath =
          "/buyer";
      } else if (
        profile.role ===
        "admin"
      ) {
        redirectPath =
          "/admin";
      } else {
        await supabase.auth.signOut();

        throw new Error(
          "Your account role could not be recognized."
        );
      }

      setSuccess(
        successMessage
      );

      setTimeout(() => {
        window.location.replace(
          redirectPath
        );
      }, 400);

      return;

    } catch (err) {
      console.error(
        "Login error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to log in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* =========================================
       * HEADER
       * ========================================= */}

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
            href="/"
            className="rounded-full border border-black/10 px-5 py-2.5 text-sm font-semibold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
          >
            Back to MARKIT
          </a>

        </div>

      </header>

      {/* =========================================
       * MAIN
       * ========================================= */}

      <section className="relative flex min-h-[calc(100vh-80px)] items-center justify-center overflow-hidden px-5 py-12 sm:px-8">

        <div className="pointer-events-none absolute -right-40 top-10 h-96 w-96 rounded-full bg-[#ff5a2a]/10 blur-3xl" />

        <div className="pointer-events-none absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-[#e8ded3]/70 blur-3xl" />

        <div className="relative w-full max-w-md">

          <div className="rounded-[30px] border border-black/5 bg-white p-7 shadow-[0_25px_80px_rgba(0,0,0,0.08)] sm:p-9">

            {/* =====================================
             * LOGO / TITLE
             * ===================================== */}

            <div className="mb-8 text-center">

              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#111111] text-3xl font-black text-[#ff5a2a]">
                M
              </div>

              <h1 className="text-3xl font-black tracking-[-0.04em]">
                Welcome back
              </h1>

              <p className="mt-2 text-sm text-[#777777]">
                Log in to your MARKIT account
              </p>

            </div>

            {/* =====================================
             * ERROR
             * ===================================== */}

            {error && (
              <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium leading-5 text-red-600">
                {error}
              </div>
            )}

            {/* =====================================
             * SUCCESS
             * ===================================== */}

            {success && (
              <div className="mb-5 rounded-xl border border-[#3d9b5f]/20 bg-[#3d9b5f]/10 px-4 py-3 text-sm font-medium leading-5 text-[#287543]">
                {success}
              </div>
            )}

            {/* =====================================
             * FORM
             * ===================================== */}

            <form
              onSubmit={
                handleSubmit
              }
              className="space-y-5"
            >

              {/* EMAIL */}

              <div>

                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold"
                >
                  Email address
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) =>
                    setEmail(
                      event.target.value
                    )
                  }
                  placeholder="Enter your email"
                  required
                  autoComplete="email"
                  disabled={loading}
                  className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10 disabled:bg-[#f7f7f5] disabled:opacity-70"
                />

              </div>

              {/* PASSWORD */}

              <div>

                <div className="mb-2 flex items-center justify-between">

                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold"
                  >
                    Password
                  </label>

                  <a
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#ff5a2a] hover:underline"
                  >
                    Forgot password?
                  </a>

                </div>

                <div className="relative">

                  <input
                    id="password"
                    name="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(event) =>
                      setPassword(
                        event.target.value
                      )
                    }
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    disabled={loading}
                    className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 pr-20 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10 disabled:bg-[#f7f7f5] disabled:opacity-70"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (current) =>
                          !current
                      )
                    }
                    disabled={loading}
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-xs font-bold text-[#777777] hover:text-[#ff5a2a] disabled:opacity-50"
                  >
                    {showPassword
                      ? "Hide"
                      : "Show"}
                  </button>

                </div>

              </div>

              {/* REMEMBER ME */}

              <label className="flex cursor-pointer items-center gap-3">

                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) =>
                    setRememberMe(
                      event.target.checked
                    )
                  }
                  disabled={loading}
                  className="h-4 w-4 accent-[#ff5a2a]"
                />

                <span className="text-sm text-[#777777]">
                  Remember me
                </span>

              </label>

              {/* LOGIN */}

              <button
                type="submit"
                disabled={
                  loading
                }
                className="h-13 w-full rounded-xl bg-[#ff5a2a] px-6 text-sm font-bold text-white shadow-lg shadow-[#ff5a2a]/20 transition hover:-translate-y-0.5 hover:bg-[#ef4d20] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Logging in..."
                  : "Log in"}
              </button>

            </form>

            {/* =====================================
             * DIVIDER
             * ===================================== */}

            <div className="my-7 flex items-center gap-4">

              <div className="h-px flex-1 bg-black/10" />

              <span className="text-xs font-medium text-[#999999]">
                NEW TO MARKIT?
              </span>

              <div className="h-px flex-1 bg-black/10" />

            </div>

            {/* =====================================
             * SIGNUP OPTIONS
             * ===================================== */}

            <div className="grid gap-3 sm:grid-cols-2">

              <a
                href="/signup/buyer"
                className="rounded-xl border border-black/10 px-4 py-3.5 text-center text-sm font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
              >
                Sign up as Buyer
              </a>

              <a
                href="/signup/seller"
                className="rounded-xl bg-[#111111] px-4 py-3.5 text-center text-sm font-bold text-white transition hover:bg-[#ff5a2a]"
              >
                Sign up as Seller
              </a>

            </div>

            {/* =====================================
             * NOTICE
             * ===================================== */}

            <div className="mt-6 rounded-xl bg-[#f7f7f5] px-4 py-3 text-center">

              <p className="text-[10px] leading-5 text-[#999999]">
                Sellers are automatically routed to the
                correct verification, activation, or Seller
                Center stage after login.
              </p>

            </div>

            {/* =====================================
             * TERMS
             * ===================================== */}

            <p className="mt-5 text-center text-xs leading-5 text-[#999999]">
              By logging in, you agree to MARKIT&apos;s
              Terms of Service and Privacy Policy.
            </p>

          </div>

        </div>

      </section>

    </main>
  );
}