"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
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

export default function AdminSellerDetailPage() {
  const params = useParams();
  const sellerId = params?.id as string;

  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (sellerId) {
      loadSeller();
    }
  }, [sellerId]);

  async function loadSeller() {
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
        .eq("id", sellerId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        setError("Seller not found.");
        setSeller(null);
        return;
      }

      setSeller(data);
    } catch (err) {
      console.error(
        "Seller detail loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load seller."
      );
    } finally {
      setLoading(false);
    }
  }

  function formatDate(date: string | null) {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString(
      "en-SL",
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  }

  function formatDateTime(date: string | null) {
    if (!date) return "Not available";

    return new Date(date).toLocaleString(
      "en-SL",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }
    );
  }

  function sellerName() {
    return (
      seller?.business_name?.trim() ||
      "Unnamed Store"
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-32 animate-pulse rounded bg-black/5" />

        <div className="h-32 animate-pulse rounded-2xl bg-white" />

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl bg-white" />
          <div className="h-80 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (error || !seller) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/sellers"
          className="inline-flex items-center gap-2 text-xs font-black text-[#777777] hover:text-[#ff5a2a]"
        >
          ← Back to Sellers
        </Link>

        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <p className="text-sm font-black text-red-700">
            {error || "Seller not found."}
          </p>

          <button
            type="button"
            onClick={loadSeller}
            className="mt-4 rounded-xl bg-[#111111] px-4 py-3 text-[10px] font-black text-white hover:bg-[#ff5a2a]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const status =
    seller.seller_status
      ?.replace(/_/g, " ")
      .replace(/\b\w/g, (char) =>
        char.toUpperCase()
      ) || "Unknown";

  return (
    <div className="space-y-8">
      {/* BACK */}
      <Link
        href="/admin/sellers"
        className="inline-flex items-center gap-2 text-xs font-black text-[#777777] transition hover:text-[#ff5a2a]"
      >
        ← Back to Sellers
      </Link>

      {/* SELLER HEADER */}
      <div className="rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5">
            {/* LOGO */}
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#111111]">
              {seller.business_logo_url ? (
                <img
                  src={seller.business_logo_url}
                  alt={`${sellerName()} logo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-2xl font-black text-[#ff5a2a]">
                  {sellerName()
                    .charAt(0)
                    .toUpperCase()}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Seller Profile
              </p>

              <h2 className="mt-2 text-2xl font-black tracking-[-0.04em] sm:text-3xl">
                {sellerName()}
              </h2>

              <p className="mt-1 text-xs text-[#999999]">
                Seller ID: {seller.id}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />

            {seller.is_verified && (
              <span className="rounded-full bg-[#ecfdf5] px-3 py-1.5 text-[9px] font-black text-[#16805c]">
                ✓ Verified
              </span>
            )}
          </div>
        </div>
      </div>

      {/* BUSINESS INFORMATION */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Business Information"
          description="Store information provided by the seller."
        >
          <div className="space-y-4">
            <DetailRow
              label="Business Name"
              value={seller.business_name}
            />

            <DetailRow
              label="Category"
              value={seller.business_category}
            />

            <DetailRow
              label="Description"
              value={seller.business_description}
              multiline
            />

            <DetailRow
              label="Location"
              value={seller.business_location}
            />

            <DetailRow
              label="Business Hours"
              value={seller.business_hours}
            />

            <DetailRow
              label="Delivery"
              value={
                seller.delivery_available
                  ? "Available"
                  : "Not available"
              }
            />
          </div>
        </SectionCard>

        {/* CONTACT */}
        <SectionCard
          title="Contact Information"
          description="Business contact and online information."
        >
          <div className="space-y-4">
            <DetailRow
              label="Email"
              value={seller.business_email}
            />

            <DetailRow
              label="Phone"
              value={seller.business_phone}
            />

            <DetailRow
              label="Website"
              value={seller.website_url}
            />

            <DetailRow
              label="Seller Status"
              value={status}
            />

            <DetailRow
              label="Registered"
              value={formatDate(
                seller.created_at
              )}
            />

            <DetailRow
              label="Last Updated"
              value={formatDateTime(
                seller.updated_at
              )}
            />
          </div>
        </SectionCard>
      </div>

      {/* VERIFICATION */}
      <SectionCard
        title="Verification"
        description="Seller verification information."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <VerificationCard
            label="Verification Status"
            value={
              seller.is_verified
                ? "Verified"
                : "Not Verified"
            }
            verified={Boolean(
              seller.is_verified
            )}
          />

          <VerificationCard
            label="Verified At"
            value={
              seller.verified_at
                ? formatDateTime(
                    seller.verified_at
                  )
                : "Not verified"
            }
            verified={Boolean(
              seller.verified_at
            )}
          />

          <VerificationCard
            label="Seller Status"
            value={status}
            verified={
              seller.seller_status === "active"
            }
          />
        </div>
      </SectionCard>

      {/* ACCOUNT DETAILS */}
      <SectionCard
        title="Account Details"
        description="Internal seller account information."
      >
        <div className="rounded-xl bg-[#f7f7f5] p-4">
          <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
            Seller ID
          </p>

          <p className="mt-2 break-all font-mono text-xs font-bold text-[#444444]">
            {seller.id}
          </p>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-black/5 p-4">
            <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
              Account Created
            </p>

            <p className="mt-2 text-xs font-black">
              {formatDateTime(
                seller.created_at
              )}
            </p>
          </div>

          <div className="rounded-xl border border-black/5 p-4">
            <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
              Last Updated
            </p>

            <p className="mt-2 text-xs font-black">
              {formatDateTime(
                seller.updated_at
              )}
            </p>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

/* SECTION CARD */

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6">
        <p className="text-xs font-black uppercase tracking-wider">
          {title}
        </p>

        <p className="mt-1 text-[10px] leading-5 text-[#999999]">
          {description}
        </p>
      </div>

      {children}
    </div>
  );
}

/* DETAIL ROW */

function DetailRow({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string | null;
  multiline?: boolean;
}) {
  return (
    <div className="border-b border-black/5 pb-4 last:border-0 last:pb-0">
      <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
        {label}
      </p>

      <p
        className={`mt-1 text-xs font-bold leading-5 text-[#333333] ${
          multiline
            ? "whitespace-pre-wrap"
            : "break-words"
        }`}
      >
        {value?.trim() || "Not provided"}
      </p>
    </div>
  );
}

/* VERIFICATION CARD */

function VerificationCard({
  label,
  value,
  verified,
}: {
  label: string;
  value: string;
  verified: boolean;
}) {
  return (
    <div className="rounded-xl border border-black/5 p-4">
      <div className="flex items-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${
            verified
              ? "bg-[#22a06b]"
              : "bg-[#aaaaaa]"
          }`}
        />

        <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
          {label}
        </p>
      </div>

      <p className="mt-3 text-xs font-black">
        {value}
      </p>
    </div>
  );
}

/* STATUS BADGE */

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
      className={`rounded-full px-3 py-1.5 text-[9px] font-black ${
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