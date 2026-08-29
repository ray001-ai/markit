"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase";

export default function SellerSignupPage() {
  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [fullName, setFullName] =
    useState("");

  const [businessName, setBusinessName] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [category, setCategory] =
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

    if (!fullName.trim()) {
      setError(
        "Full name is required."
      );
      return;
    }

    if (!businessName.trim()) {
      setError(
        "Business name is required."
      );
      return;
    }

    if (!email.trim()) {
      setError(
        "Email address is required."
      );
      return;
    }

    if (!phone.trim()) {
      setError(
        "Phone number is required."
      );
      return;
    }

    if (password.length < 8) {
      setError(
        "Password must be at least 8 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "Passwords do not match."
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
      const supabase = createClient();

      /*
       * Normalize Sierra Leone phone number.
       *
       * Example:
       * 76 123456
       * becomes
       * +23276123456
       */
      const normalizedPhone =
        phone.trim()
          ? `+232${phone
              .replace(/\D/g, "")
              .replace(/^232/, "")}`
          : null;

      /*
       * CREATE SUPABASE AUTH USER
       *
       * The database trigger:
       * handle_new_user()
       *
       * automatically creates:
       *
       * 1. profiles
       * 2. sellers
       * 3. seller_verifications
       *
       * So we do NOT insert those tables
       * manually here.
       */
      const {
        data,
        error: authError,
      } = await supabase.auth.signUp({
        email:
          email
            .trim()
            .toLowerCase(),

        password,

        options: {
          data: {
            full_name:
              fullName.trim(),

            phone:
              normalizedPhone,

            role:
              "seller",

            business_name:
              businessName.trim(),

            category:
              category.trim() ||
              null,

            location:
              location.trim() ||
              null,
          },
        },
      });

      if (authError) {
        throw authError;
      }

      if (!data.user) {
        throw new Error(
          "We could not create your seller account."
        );
      }

      /*
       * EMAIL CONFIRMATION IS NOT PART
       * OF THE MARKIT SELLER FLOW.
       *
       * Confirm Email should be disabled
       * in Supabase Authentication settings.
       *
       * We intentionally do not show any
       * "check your email" message here.
       */
      setSuccess(
        "Seller account created successfully. Redirecting to verification..."
      );

      /*
       * Give the success message a moment
       * to appear before redirecting.
       */
      setTimeout(() => {
        window.location.href =
          "/seller/verification";
      }, 900);
    } catch (err) {
      console.error(
        "Seller signup error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your seller account."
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
            className="rounded-full border border-black/10 bg-white px-5 py-2 text-xs font-black transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
          >
            Sign In
          </a>
        </div>
      </header>

      {/* PAGE */}
      <section className="px-5 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto w-full max-w-3xl">
          {/* INTRO */}
          <div className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Become a Seller
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
              Create Your Seller Account
            </h1>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#777777]">
              Create your MARKIT seller account.
              After signup, you'll verify your
              identity, complete activation, and
              then access your Seller Center.
            </p>
          </div>

          {/* FLOW */}
          <div className="mt-8 rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-center gap-2">
              <FlowStep
                number="1"
                label="Sign Up"
                active
              />

              <div className="h-px flex-1 bg-black/10" />

              <FlowStep
                number="2"
                label="Verification"
              />

              <div className="h-px flex-1 bg-black/10" />

              <FlowStep
                number="3"
                label="Activation"
              />

              <div className="h-px flex-1 bg-black/10" />

              <FlowStep
                number="4"
                label="Seller Home"
              />
            </div>
          </div>

          {/* FORM */}
          <form
            onSubmit={handleSubmit}
            className="mt-6 overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm"
          >
            {/* ACCOUNT INFORMATION */}
            <div className="border-b border-black/5 p-6 sm:p-8">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Account Information
              </p>

              <h2 className="mt-2 text-xl font-black">
                Your Details
              </h2>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Full Name"
                  value={fullName}
                  onChange={setFullName}
                  placeholder="Enter your full name"
                  required
                />

                <FormField
                  label="Phone Number"
                  value={phone}
                  onChange={setPhone}
                  placeholder="76 123456"
                  required
                />

                <div className="sm:col-span-2">
                  <FormField
                    label="Email Address"
                    type="email"
                    value={email}
                    onChange={setEmail}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>
            </div>

            {/* BUSINESS INFORMATION */}
            <div className="border-b border-black/5 p-6 sm:p-8">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Business Information
              </p>

              <h2 className="mt-2 text-xl font-black">
                Your Store
              </h2>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Business Name"
                  value={businessName}
                  onChange={setBusinessName}
                  placeholder="Enter your business name"
                  required
                />

                <FormField
                  label="Business Category"
                  value={category}
                  onChange={setCategory}
                  placeholder="e.g. Fashion, Electronics"
                />

                <div className="sm:col-span-2">
                  <FormField
                    label="Business Location"
                    value={location}
                    onChange={setLocation}
                    placeholder="Enter your business location"
                  />
                </div>
              </div>
            </div>

            {/* SECURITY */}
            <div className="border-b border-black/5 p-6 sm:p-8">
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Security
              </p>

              <h2 className="mt-2 text-xl font-black">
                Create Password
              </h2>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <PasswordField
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  show={showPassword}
                  onToggle={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                  placeholder="Minimum 8 characters"
                />

                <PasswordField
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={
                    setConfirmPassword
                  }
                  show={
                    showConfirmPassword
                  }
                  onToggle={() =>
                    setShowConfirmPassword(
                      !showConfirmPassword
                    )
                  }
                  placeholder="Re-enter your password"
                />
              </div>
            </div>

            {/* TERMS */}
            <div className="p-6 sm:p-8">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(event) =>
                    setAgreed(
                      event.target.checked
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-[#ff5a2a]"
                />

                <span className="text-xs leading-5 text-[#777777]">
                  I agree to the MARKIT{" "}
                  <a
                    href="/terms"
                    className="font-black text-[#111111] hover:text-[#ff5a2a]"
                  >
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a
                    href="/privacy"
                    className="font-black text-[#111111] hover:text-[#ff5a2a]"
                  >
                    Privacy Policy
                  </a>
                  .
                </span>
              </label>

              {/* ERROR */}
              {error && (
                <div className="mt-5 rounded-xl border border-[#ffd9d0] bg-[#fff7f4] px-4 py-3">
                  <p className="text-xs font-black text-[#d94318]">
                    × {error}
                  </p>
                </div>
              )}

              {/* SUCCESS */}
              {success && (
                <div className="mt-5 rounded-xl border border-[#d8eee2] bg-[#f4fbf7] px-4 py-3">
                  <p className="text-xs font-black text-[#16734a]">
                    ✓ {success}
                  </p>
                </div>
              )}

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="mt-6 w-full rounded-xl bg-[#111111] py-4 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading
                  ? "Creating Account..."
                  : "Create Seller Account"}
              </button>
            </div>
          </form>

          {/* FOOTER */}
          <p className="mt-6 text-center text-[10px] text-[#999999]">
            Already have an account?{" "}
            <a
              href="/login"
              className="font-black text-[#111111] hover:text-[#ff5a2a]"
            >
              Sign in
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}

function FlowStep({
  number,
  label,
  active = false,
}: {
  number: string;
  label: string;
  active?: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full text-[9px] font-black ${
          active
            ? "bg-[#ff5a2a] text-white"
            : "bg-[#eeeeec] text-[#999999]"
        }`}
      >
        {number}
      </div>

      <span
        className={`text-[8px] font-black uppercase tracking-wider ${
          active
            ? "text-[#111111]"
            : "text-[#aaaaaa]"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
        {label}
      </label>

      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 text-xs font-bold outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
      />
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggle,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  placeholder: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]">
        {label}
      </label>

      <div className="relative">
        <input
          type={
            show
              ? "text"
              : "password"
          }
          value={value}
          required
          onChange={(event) =>
            onChange(
              event.target.value
            )
          }
          placeholder={placeholder}
          className="h-12 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 pr-12 text-xs font-bold outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
        />

        <button
          type="button"
          onClick={onToggle}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-xs text-[#777777] hover:bg-white"
          aria-label={
            show
              ? "Hide password"
              : "Show password"
          }
        >
          {show ? "◉" : "○"}
        </button>
      </div>
    </div>
  );
}