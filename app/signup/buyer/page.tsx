"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase";

export default function BuyerSignupPage() {
  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [fullName, setFullName] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [location, setLocation] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [agreed, setAgreed] =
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

    const cleanName =
      fullName.trim();

    const cleanEmail =
      email.trim().toLowerCase();

    const cleanLocation =
      location.trim();

    if (!cleanName) {
      setError(
        "Please enter your full name."
      );
      return;
    }

    if (
      cleanName.length <
      2
    ) {
      setError(
        "Please enter your full name."
      );
      return;
    }

    if (
      password !==
      confirmPassword
    ) {
      setError(
        "Passwords do not match."
      );
      return;
    }

    if (
      password.length <
      8
    ) {
      setError(
        "Password must be at least 8 characters."
      );
      return;
    }

    if (!agreed) {
      setError(
        "Please accept the Terms of Service and Privacy Policy."
      );
      return;
    }

    setLoading(true);

    try {
      const supabase =
        createClient();

      const normalizedPhone =
        phone.trim()
          ? `+232${phone
              .replace(/\D/g, "")
              .replace(/^232/, "")}`
          : null;

      /*
       * ======================================================
       * CREATE AUTH ACCOUNT
       * ======================================================
       */

      const {
        data,
        error: authError,
      } =
        await supabase.auth.signUp({
          email:
            cleanEmail,
          password,
          options: {
            data: {
              full_name:
                cleanName,
              phone:
                normalizedPhone,
              location:
                cleanLocation,
              role: "buyer",
            },
          },
        });

      if (authError) {
        throw authError;
      }

      if (!data.user) {
        throw new Error(
          "Unable to create the account."
        );
      }

      /*
       * ======================================================
       * SAVE BUYER PROFILE
       * ======================================================
       *
       * The seller messaging page reads the buyer's name
       * from public.profiles.full_name.
       *
       * Upsert is used so this also works if a database
       * trigger has already created the profile row.
       */

      const profileData = {
        id: data.user.id,
        role: "buyer",
        full_name:
          cleanName,
        phone:
          normalizedPhone,
        email:
          cleanEmail,
        location:
          cleanLocation,
      };

      /*
       * If a session exists immediately after signup,
       * save the profile directly.
       */
      if (data.session) {
        const {
          error:
            profileError,
        } =
          await supabase
            .from(
              "profiles"
            )
            .upsert(
              profileData,
              {
                onConflict:
                  "id",
              }
            );

        if (
          profileError
        ) {
          console.error(
            "Buyer profile save error:",
            profileError
          );

          throw new Error(
            `Account created, but your profile could not be saved: ${profileError.message}`
          );
        }
      }

      /*
       * ======================================================
       * SUCCESS
       * ======================================================
       */

      if (!data.session) {
        setSuccess(
          "Your account was created. Please check your email to confirm your account before logging in."
        );
      } else {
        setSuccess(
          "Your buyer account has been created successfully. Redirecting..."
        );

        setTimeout(() => {
          window.location.href =
            "/buyer";
        }, 1200);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your account.";

      setError(
        message
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* HEADER */}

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

      <section className="relative overflow-hidden px-5 py-12 sm:px-8 lg:px-12">

        <div className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-[#ff5a2a]/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">

          {/* LEFT */}

          <div className="hidden lg:block">

            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#ff5a2a]/20 bg-[#ff5a2a]/5 px-4 py-2 text-sm font-semibold text-[#ff5a2a]">

              <span className="h-2 w-2 rounded-full bg-[#ff5a2a]" />

              Free buyer account

            </div>

            <h1 className="text-5xl font-black leading-[1.02] tracking-[-0.05em]">

              Discover.
              <br />

              Connect.
              <br />

              <span className="text-[#ff5a2a]">
                Buy.
              </span>

            </h1>

            <p className="mt-6 max-w-md text-lg leading-8 text-[#777777]">
              Create your free MARKIT buyer account and discover products,
              services and trusted sellers across Sierra Leone.
            </p>

            <div className="mt-8 space-y-4">

              {[
                "Completely free for buyers",
                "Discover verified sellers",
                "Save and contact products you love",
              ].map(
                (item) => (

                  <div
                    key={item}
                    className="flex items-center gap-3"
                  >

                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ff5a2a]/10 font-bold text-[#ff5a2a]">
                      ✓
                    </div>

                    <span className="text-sm font-medium">
                      {item}
                    </span>

                  </div>

                )
              )}

            </div>

          </div>

          {/* FORM */}

          <div className="mx-auto w-full max-w-2xl">

            <div className="rounded-[30px] border border-black/5 bg-white p-6 shadow-[0_25px_80px_rgba(0,0,0,0.08)] sm:p-9">

              <div className="mb-8">

                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ff5a2a]/10 text-2xl font-black text-[#ff5a2a]">
                  B
                </div>

                <p className="mb-2 text-sm font-semibold text-[#ff5a2a]">
                  BUYER ACCOUNT
                </p>

                <h2 className="text-3xl font-black tracking-[-0.04em] sm:text-4xl">
                  Create your account
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#777777]">
                  Join MARKIT for free and start discovering products and
                  sellers.
                </p>

              </div>

              {/* ERROR */}

              {error && (
                <div className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
                  {error}
                </div>
              )}

              {/* SUCCESS */}

              {success && (
                <div className="mb-5 rounded-xl border border-[#3d9b5f]/20 bg-[#3d9b5f]/10 px-4 py-3 text-sm font-medium text-[#287543]">
                  {success}
                </div>
              )}

              <form
                onSubmit={
                  handleSubmit
                }
                className="space-y-5"
              >

                {/* FULL NAME */}

                <div>

                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Full name
                  </label>

                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    value={
                      fullName
                    }
                    onChange={(
                      event
                    ) =>
                      setFullName(
                        event.target
                          .value
                      )
                    }
                    placeholder="Enter your full name"
                    required
                    autoComplete="name"
                    className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                  />

                </div>

                {/* PHONE */}

                <div>

                  <label
                    htmlFor="phone"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Phone number
                  </label>

                  <div className="flex">

                    <div className="flex h-13 items-center rounded-l-xl border border-r-0 border-black/10 bg-[#f7f7f5] px-4 text-sm font-semibold">
                      +232
                    </div>

                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      value={
                        phone
                      }
                      onChange={(
                        event
                      ) =>
                        setPhone(
                          event.target
                            .value
                        )
                      }
                      placeholder="76 000 000"
                      required
                      autoComplete="tel"
                      className="h-13 min-w-0 flex-1 rounded-r-xl border border-black/10 bg-white px-4 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                  </div>

                </div>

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
                    value={
                      email
                    }
                    onChange={(
                      event
                    ) =>
                      setEmail(
                        event.target
                          .value
                      )
                    }
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                  />

                </div>

                {/* LOCATION */}

                <div>

                  <label
                    htmlFor="location"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Location
                  </label>

                  <select
                    id="location"
                    name="location"
                    value={
                      location
                    }
                    onChange={(
                      event
                    ) =>
                      setLocation(
                        event.target
                          .value
                      )
                    }
                    required
                    className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 text-sm text-[#555555] outline-none transition focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                  >

                    <option
                      value=""
                      disabled
                    >
                      Select your location
                    </option>

                    <option value="Western Area">
                      Western Area
                    </option>

                    <option value="Northern Province">
                      Northern Province
                    </option>

                    <option value="North-Western Province">
                      North-Western Province
                    </option>

                    <option value="Southern Province">
                      Southern Province
                    </option>

                    <option value="Eastern Province">
                      Eastern Province
                    </option>

                  </select>

                </div>

                {/* PASSWORD */}

                <div>

                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Password
                  </label>

                  <div className="relative">

                    <input
                      id="password"
                      name="password"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={
                        password
                      }
                      onChange={(
                        event
                      ) =>
                        setPassword(
                          event.target
                            .value
                        )
                      }
                      placeholder="Create a password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 pr-20 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword(
                          (current) =>
                            !current
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-xs font-bold text-[#777777] hover:text-[#ff5a2a]"
                    >
                      {showPassword
                        ? "Hide"
                        : "Show"}
                    </button>

                  </div>

                  <p className="mt-2 text-xs text-[#999999]">
                    Use at least 8 characters.
                  </p>

                </div>

                {/* CONFIRM PASSWORD */}

                <div>

                  <label
                    htmlFor="confirmPassword"
                    className="mb-2 block text-sm font-semibold"
                  >
                    Confirm password
                  </label>

                  <div className="relative">

                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      value={
                        confirmPassword
                      }
                      onChange={(
                        event
                      ) =>
                        setConfirmPassword(
                          event.target
                            .value
                        )
                      }
                      placeholder="Confirm your password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      className="h-13 w-full rounded-xl border border-black/10 bg-white px-4 pr-20 text-sm outline-none transition placeholder:text-[#999999] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(
                          (current) =>
                            !current
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-xs font-bold text-[#777777] hover:text-[#ff5a2a]"
                    >
                      {showConfirmPassword
                        ? "Hide"
                        : "Show"}
                    </button>

                  </div>

                </div>

                {/* TERMS */}

                <label className="flex cursor-pointer items-start gap-3 pt-1">

                  <input
                    type="checkbox"
                    checked={
                      agreed
                    }
                    onChange={(
                      event
                    ) =>
                      setAgreed(
                        event.target
                          .checked
                      )
                    }
                    className="mt-1 h-4 w-4 accent-[#ff5a2a]"
                  />

                  <span className="text-xs leading-5 text-[#777777]">

                    I agree to
                    {" "}
                    MARKIT&apos;s{" "}

                    <a
                      href="/terms"
                      className="font-semibold text-[#111111] hover:text-[#ff5a2a]"
                    >
                      Terms of Service
                    </a>

                    {" "}
                    and{" "}

                    <a
                      href="/privacy"
                      className="font-semibold text-[#111111] hover:text-[#ff5a2a]"
                    >
                      Privacy Policy
                    </a>

                    .

                  </span>

                </label>

                {/* SUBMIT */}

                <button
                  type="submit"
                  disabled={
                    loading
                  }
                  className="h-13 w-full rounded-xl bg-[#ff5a2a] px-6 text-sm font-bold text-white shadow-lg shadow-[#ff5a2a]/20 transition hover:-translate-y-0.5 hover:bg-[#ef4d20] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? "Creating Account..."
                    : "Create Buyer Account"}
                </button>

              </form>

              {/* LOGIN */}

              <div className="mt-7 border-t border-black/5 pt-6 text-center">

                <p className="text-sm text-[#777777]">

                  Already have a MARKIT account?{" "}

                  <a
                    href="/login"
                    className="font-bold text-[#111111] hover:text-[#ff5a2a]"
                  >
                    Log in
                  </a>

                </p>

              </div>

              {/* SELLER */}

              <div className="mt-5 rounded-2xl bg-[#f7f7f5] p-4 text-center">

                <p className="text-xs text-[#777777]">

                  Want to sell on MARKIT?{" "}

                  <a
                    href="/signup/seller"
                    className="font-bold text-[#ff5a2a]"
                  >
                    Create a seller account →
                  </a>

                </p>

              </div>

            </div>

          </div>

        </div>

      </section>

    </main>
  );
}