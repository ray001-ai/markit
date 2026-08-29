"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type DashboardStats = {
  sellers: number;
  buyers: number;
  listings: number;
  revenue: number;
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    sellers: 0,
    buyers: 0,
    listings: 0,
    revenue: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const supabase = createClient();

      /*
       * TOTAL SELLERS
       */
      const {
        count: sellerCount,
        error: sellerError,
      } = await supabase
        .from("sellers")
        .select("*", {
          count: "exact",
          head: true,
        });

      if (sellerError) {
        throw sellerError;
      }

      /*
       * TOTAL BUYERS
       *
       * Buyers are stored in profiles.
       * We count profiles whose role is "buyer".
       */
      const {
        count: buyerCount,
        error: buyerError,
      } = await supabase
        .from("profiles")
        .select("*", {
          count: "exact",
          head: true,
        })
        .eq("role", "buyer");

      if (buyerError) {
        throw buyerError;
      }

      /*
       * TOTAL LISTINGS
       *
       * Count all products except removed products.
       */
      const {
        count: listingCount,
        error: listingError,
      } = await supabase
        .from("products")
        .select("*", {
          count: "exact",
          head: true,
        })
        .neq("status", "removed");

      if (listingError) {
        throw listingError;
      }

      /*
       * TOTAL REVENUE
       *
       * Get approved/paid seller payments.
       *
       * Because the exact payment columns/status values have
       * not yet been confirmed, we first retrieve the payment
       * records and calculate the amount from the available data.
       */
      const {
        data: payments,
        error: paymentError,
      } = await supabase
        .from("payments")
        .select("*");

      if (paymentError) {
        throw paymentError;
      }

      let totalRevenue = 0;

      if (payments) {
        for (const payment of payments) {
          /*
           * Try common amount field names.
           */
          const amount =
            Number(payment.amount) ||
            Number(payment.total_amount) ||
            Number(payment.price) ||
            0;

          /*
           * Only count payments that appear to be approved,
           * successful or completed.
           *
           * If your payments table uses a different status
           * structure, we'll adjust this when we work on
           * the admin payments page.
           */
          const status = String(
            payment.status ?? ""
          ).toLowerCase();

          if (
            status === "approved" ||
            status === "successful" ||
            status === "success" ||
            status === "completed" ||
            status === "paid"
          ) {
            totalRevenue += amount;
          }
        }
      }

      setStats({
        sellers: sellerCount ?? 0,
        buyers: buyerCount ?? 0,
        listings: listingCount ?? 0,
        revenue: totalRevenue,
      });
    } catch (err) {
      console.error(
        "Admin dashboard loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }

  const statsCards = [
    {
      title: "Total Sellers",
      value: loading
        ? "..."
        : stats.sellers.toLocaleString(),
      description: "Registered sellers",
      icon: "♟",
      href: "/admin/sellers",
    },
    {
      title: "Total Buyers",
      value: loading
        ? "..."
        : stats.buyers.toLocaleString(),
      description: "Registered buyers",
      icon: "♙",
      href: "/admin/buyers",
    },
    {
      title: "Total Listings",
      value: loading
        ? "..."
        : stats.listings.toLocaleString(),
      description: "Marketplace listings",
      icon: "▣",
      href: "/admin/listings",
    },
    {
      title: "Total Revenue",
      value: loading
        ? "..."
        : `SLE ${stats.revenue.toLocaleString(
            "en-SL",
            {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }
          )}`,
      description: "Approved seller payments",
      icon: "◆",
      href: "/admin/revenue",
    },
  ];

  return (
    <div className="space-y-8">
      {/* PAGE INTRO */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
          Overview
        </p>

        <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
          Dashboard
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
          Monitor MARKIT activity, sellers, buyers,
          listings, payments, and revenue from one
          place.
        </p>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-xs font-black text-red-700">
            Unable to load dashboard data
          </p>

          <p className="mt-1 text-xs leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={loadDashboard}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-[10px] font-black text-white transition hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {/* STAT CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statsCards.map((stat) => (
          <Link
            key={stat.href}
            href={stat.href}
            className="group rounded-2xl border border-black/5 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fff0eb] text-lg font-black text-[#ff5a2a]">
                {stat.icon}
              </div>

              <span className="text-xs text-[#aaaaaa] transition group-hover:translate-x-1">
                →
              </span>
            </div>

            <p className="mt-5 text-xs font-bold text-[#777777]">
              {stat.title}
            </p>

            <p className="mt-1 text-2xl font-black tracking-[-0.03em]">
              {stat.value}
            </p>

            <p className="mt-1 text-[10px] text-[#999999]">
              {stat.description}
            </p>
          </Link>
        ))}
      </div>

      {/* LOWER SECTION */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* QUICK ACTIONS */}
        <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-xs font-black uppercase tracking-wider">
              Quick Actions
            </p>

            <p className="mt-1 text-xs text-[#999999]">
              Jump directly to important admin tasks.
            </p>
          </div>

          <div className="space-y-2">
            <AdminAction
              title="Verification Requests"
              description="Review sellers waiting for verification."
              href="/admin/verification"
              icon="✓"
            />

            <AdminAction
              title="Payment Reviews"
              description="Review seller activation payments and receipts."
              href="/admin/payments"
              icon="₦"
            />

            <AdminAction
              title="Activation Settings"
              description="Manage the activation fee and payment details."
              href="/admin/activation-settings"
              icon="⚙"
            />

            <AdminAction
              title="Reports"
              description="View marketplace and platform reports."
              href="/admin/reports"
              icon="▥"
            />
          </div>
        </div>

        {/* PLATFORM STATUS */}
        <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-xs font-black uppercase tracking-wider">
              Platform Status
            </p>

            <p className="mt-1 text-xs text-[#999999]">
              Current MARKIT system status.
            </p>
          </div>

          <div className="space-y-3">
            <StatusRow
              label="Marketplace"
              status="Operational"
            />

            <StatusRow
              label="Seller Activation"
              status="Operational"
            />

            <StatusRow
              label="Payments"
              status="Manual Verification"
            />

            <StatusRow
              label="Admin System"
              status="Operational"
            />
          </div>

          <div className="mt-5 rounded-xl bg-[#f7f7f5] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#999999]">
              Revenue model
            </p>

            <p className="mt-2 text-sm font-black">
              One-time seller activation payment
            </p>

            <p className="mt-1 text-[10px] leading-5 text-[#888888]">
              Seller payments are manually reviewed by
              an administrator before being counted as
              revenue.
            </p>
          </div>
        </div>
      </div>

      {/* FOOTER NOTE */}
      <div className="rounded-2xl border border-dashed border-black/10 bg-white/60 p-5">
        <p className="text-xs font-black">
          MARKIT Admin
        </p>

        <p className="mt-1 text-[10px] leading-5 text-[#999999]">
          Dashboard statistics are connected to live
          Supabase data.
        </p>
      </div>
    </div>
  );
}

function AdminAction({
  title,
  description,
  href,
  icon,
}: {
  title: string;
  description: string;
  href: string;
  icon: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-xl border border-black/5 p-3 transition hover:bg-[#f7f7f5]"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f7f7f5] text-sm font-black text-[#555555] transition group-hover:bg-[#fff0eb] group-hover:text-[#ff5a2a]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-black">
          {title}
        </p>

        <p className="mt-1 truncate text-[10px] text-[#999999]">
          {description}
        </p>
      </div>

      <span className="text-xs text-[#aaaaaa] transition group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

function StatusRow({
  label,
  status,
}: {
  label: string;
  status: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-black/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="h-2 w-2 rounded-full bg-[#22a06b]" />

        <span className="text-xs font-bold">
          {label}
        </span>
      </div>

      <span className="text-[9px] font-bold text-[#777777]">
        {status}
      </span>
    </div>
  );
}