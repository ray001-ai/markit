"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Seller = {
  id: string;
  business_name: string | null;
  business_category: string | null;
  business_description: string | null;
  business_logo_url: string | null;
  business_phone: string | null;
  business_email: string | null;
  website_url: string | null;
  business_location: string | null;
  business_hours: string | null;
  delivery_available: boolean | null;
  seller_status: string | null;
  is_verified: boolean | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export default function AdminSellersPage() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSellers();
  }, []);

  async function loadSellers() {
    try {
      setLoading(true);
      setError("");

      const supabase = createClient();

      const { data, error } = await supabase
        .from("sellers")
        .select(
          `
            id,
            business_name,
            business_category,
            business_description,
            business_logo_url,
            business_phone,
            business_email,
            website_url,
            business_location,
            business_hours,
            delivery_available,
            seller_status,
            is_verified,
            verified_at,
            created_at,
            updated_at
          `
        )
        .order("created_at", {
          ascending: false,
        });

      if (error) {
        throw error;
      }

      setSellers(data ?? []);
    } catch (err) {
      console.error(
        "Admin sellers loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load sellers."
      );
    } finally {
      setLoading(false);
    }
  }

  function formatDate(date: string) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString(
      "en-SL",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  }

  function getSellerName(seller: Seller) {
    return (
      seller.business_name?.trim() ||
      "Unnamed Store"
    );
  }

  function getInitial(seller: Seller) {
    return getSellerName(seller)
      .charAt(0)
      .toUpperCase();
  }

  function getStatus(seller: Seller) {
    return (
      seller.seller_status
        ?.replace(/_/g, " ")
        .replace(/\b\w/g, (char) =>
          char.toUpperCase()
        ) || "Unknown"
    );
  }

  return (
    <div className="space-y-8">
      {/* HEADER */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Administration
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Sellers
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
            Manage registered MARKIT sellers and
            review their store information.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSellers}
          disabled={loading}
          className="w-fit rounded-xl bg-[#111111] px-4 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-xs font-black text-red-700">
            Unable to load sellers
          </p>

          <p className="mt-1 text-xs leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={loadSellers}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-[10px] font-black text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Sellers"
          value={
            loading
              ? "..."
              : sellers.length.toLocaleString()
          }
          description="Registered seller accounts"
        />

        <SummaryCard
          title="Verified"
          value={
            loading
              ? "..."
              : sellers
                  .filter(
                    (seller) =>
                      seller.is_verified === true
                  )
                  .length.toLocaleString()
          }
          description="Verified sellers"
        />

        <SummaryCard
          title="Active"
          value={
            loading
              ? "..."
              : sellers
                  .filter(
                    (seller) =>
                      seller.seller_status ===
                      "active"
                  )
                  .length.toLocaleString()
          }
          description="Currently active sellers"
        />
      </div>

      {/* SELLERS */}
      <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {/* TABLE HEADER */}
        <div className="border-b border-black/5 px-5 py-4">
          <p className="text-xs font-black uppercase tracking-wider">
            Registered Sellers
          </p>

          <p className="mt-1 text-[10px] text-[#999999]">
            Live seller information from Supabase.
          </p>
        </div>

        {/* LOADING */}
        {loading && (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-xl bg-[#f7f7f5]"
              />
            ))}
          </div>
        )}

        {/* EMPTY */}
        {!loading && !error && sellers.length === 0 && (
          <div className="px-5 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#f7f7f5] text-lg">
              ♟
            </div>

            <p className="mt-4 text-sm font-black">
              No sellers found
            </p>

            <p className="mt-1 text-xs text-[#999999]">
              Registered sellers will appear here.
            </p>
          </div>
        )}

        {/* DESKTOP TABLE */}
        {!loading && sellers.length > 0 && (
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full">
              <thead>
                <tr className="border-b border-black/5 bg-[#fafaf9] text-left">
                  <th className="px-5 py-3 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Seller
                  </th>

                  <th className="px-5 py-3 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Category
                  </th>

                  <th className="px-5 py-3 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Contact
                  </th>

                  <th className="px-5 py-3 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Status
                  </th>

                  <th className="px-5 py-3 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Joined
                  </th>

                  <th className="px-5 py-3 text-right text-[9px] font-black uppercase tracking-wider text-[#999999]">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {sellers.map((seller) => (
                  <tr
                    key={seller.id}
                    className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                  >
                    {/* SELLER */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <SellerLogo
                          seller={seller}
                          initial={getInitial(
                            seller
                          )}
                        />

                        <div className="min-w-0">
                          <p className="truncate text-xs font-black">
                            {getSellerName(
                              seller
                            )}
                          </p>

                          <p className="mt-1 truncate text-[10px] text-[#999999]">
                            ID:{" "}
                            {seller.id.slice(
                              0,
                              8
                            )}
                            ...
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* CATEGORY */}
                    <td className="px-5 py-4">
                      <span className="text-xs font-bold text-[#555555]">
                        {seller.business_category ||
                          "Not specified"}
                      </span>
                    </td>

                    {/* CONTACT */}
                    <td className="px-5 py-4">
                      <div>
                        <p className="max-w-[180px] truncate text-xs font-bold">
                          {seller.business_email ||
                            "No email"}
                        </p>

                        <p className="mt-1 text-[10px] text-[#999999]">
                          {seller.business_phone ||
                            "No phone"}
                        </p>
                      </div>
                    </td>

                    {/* STATUS */}
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge
                          status={getStatus(
                            seller
                          )}
                        />

                        {seller.is_verified && (
                          <span className="text-[9px] font-bold text-[#22a06b]">
                            ✓ Verified
                          </span>
                        )}
                      </div>
                    </td>

                    {/* DATE */}
                    <td className="px-5 py-4">
                      <span className="text-xs font-bold text-[#555555]">
                        {formatDate(
                          seller.created_at
                        )}
                      </span>
                    </td>

                    {/* ACTION */}
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/admin/sellers/${seller.id}`}
                        className="inline-flex rounded-lg border border-black/10 px-3 py-2 text-[10px] font-black transition hover:border-[#ff5a2a] hover:bg-[#fff0eb] hover:text-[#ff5a2a]"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* MOBILE CARDS */}
        {!loading && sellers.length > 0 && (
          <div className="divide-y divide-black/5 lg:hidden">
            {sellers.map((seller) => (
              <div
                key={seller.id}
                className="p-5"
              >
                <div className="flex items-start gap-4">
                  <SellerLogo
                    seller={seller}
                    initial={getInitial(
                      seller
                    )}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black">
                          {getSellerName(
                            seller
                          )}
                        </p>

                        <p className="mt-1 truncate text-[10px] text-[#999999]">
                          {seller.business_category ||
                            "Category not specified"}
                        </p>
                      </div>

                      <StatusBadge
                        status={getStatus(
                          seller
                        )}
                      />
                    </div>

                    <div className="mt-4 space-y-2">
                      <InfoRow
                        label="Email"
                        value={
                          seller.business_email ||
                          "Not provided"
                        }
                      />

                      <InfoRow
                        label="Phone"
                        value={
                          seller.business_phone ||
                          "Not provided"
                        }
                      />

                      <InfoRow
                        label="Location"
                        value={
                          seller.business_location ||
                          "Not provided"
                        }
                      />

                      <InfoRow
                        label="Joined"
                        value={formatDate(
                          seller.created_at
                        )}
                      />
                    </div>

                    {seller.is_verified && (
                      <div className="mt-4 rounded-lg bg-[#ecfdf5] px-3 py-2">
                        <p className="text-[10px] font-black text-[#16805c]">
                          ✓ Seller verified
                        </p>

                        {seller.verified_at && (
                          <p className="mt-0.5 text-[9px] text-[#4b9b7e]">
                            Verified{" "}
                            {formatDate(
                              seller.verified_at
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    <Link
                      href={`/admin/sellers/${seller.id}`}
                      className="mt-4 flex w-full items-center justify-center rounded-xl bg-[#111111] px-4 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
                    >
                      View Seller
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/*
 * SELLER LOGO
 */
function SellerLogo({
  seller,
  initial,
}: {
  seller: Seller;
  initial: string;
}) {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#111111]">
      {seller.business_logo_url ? (
        <img
          src={seller.business_logo_url}
          alt={`${seller.business_name || "Seller"} logo`}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-sm font-black text-[#ff5a2a]">
          {initial}
        </span>
      )}
    </div>
  );
}

/*
 * SUMMARY CARD
 */
function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#999999]">
        {title}
      </p>

      <p className="mt-2 text-2xl font-black tracking-[-0.03em]">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-[#999999]">
        {description}
      </p>
    </div>
  );
}

/*
 * STATUS BADGE
 */
function StatusBadge({
  status,
}: {
  status: string;
}) {
  const normalized = status.toLowerCase();

  const isActive =
    normalized === "active";

  const isPending =
    normalized.includes("pending");

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black ${
        isActive
          ? "bg-[#ecfdf5] text-[#16805c]"
          : isPending
          ? "bg-[#fff7ed] text-[#c2410c]"
          : "bg-[#f3f4f6] text-[#666666]"
      }`}
    >
      {status}
    </span>
  );
}

/*
 * MOBILE INFO ROW
 */
function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-[10px] font-bold text-[#999999]">
        {label}
      </span>

      <span className="max-w-[65%] truncate text-right text-[10px] font-bold text-[#555555]">
        {value}
      </span>
    </div>
  );
}