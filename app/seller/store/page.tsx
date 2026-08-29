"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  delivery_available: boolean;
  seller_status: string;
  is_verified: boolean;
  verified_at: string | null;
  created_at: string;
};

type Product = {
  id: string;
  name: string;
  price: number;
  currency: string;
  price_type: string;
  condition: string | null;
  location: string | null;
  status: string;
  views_count: number;
  saves_count: number;
  created_at: string;
  imageUrl: string | null;
};

export default function SellerStorePage() {
  const supabase = createClient();

  const [seller, setSeller] =
    useState<Seller | null>(null);

  const [products, setProducts] =
    useState<Product[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    loadStore();
  }, []);

  async function loadStore() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError(
          "You must be logged in to view your store."
        );
        setLoading(false);
        return;
      }

      /* =========================
         LOAD SELLER PROFILE
      ========================== */

      const {
        data: sellerData,
        error: sellerError,
      } = await supabase
        .from("sellers")
        .select(`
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
          created_at
        `)
        .eq("id", user.id)
        .maybeSingle();

      if (sellerError) {
        console.error(
          "Seller loading error:",
          sellerError
        );

        setError(
          "Unable to load your store."
        );

        setLoading(false);
        return;
      }

      if (!sellerData) {
        setError(
          "Your seller profile could not be found."
        );

        setLoading(false);
        return;
      }

      setSeller(sellerData);

      /* =========================
         LOAD SELLER PRODUCTS
      ========================== */

      const {
        data: productData,
        error: productError,
      } = await supabase
        .from("products")
        .select(`
          id,
          name,
          price,
          currency,
          price_type,
          condition,
          location,
          status,
          views_count,
          saves_count,
          created_at
        `)
        .eq("seller_id", user.id)
        .neq("status", "removed")
        .order("created_at", {
          ascending: false,
        });

      if (productError) {
        console.error(
          "Store products error:",
          productError
        );

        setProducts([]);
      } else {
        const safeProducts =
          productData ?? [];

        /* =========================
           LOAD PRODUCT IMAGES
        ========================== */

        const productIds =
          safeProducts.map(
            (product) => product.id
          );

        let imageData: {
          product_id: string;
          storage_path: string;
          is_cover: boolean;
          sort_order: number;
        }[] = [];

        if (productIds.length > 0) {
          const {
            data,
            error: imageError,
          } = await supabase
            .from("product_images")
            .select(`
              product_id,
              storage_path,
              is_cover,
              sort_order
            `)
            .in(
              "product_id",
              productIds
            )
            .order("is_cover", {
              ascending: false,
            })
            .order("sort_order", {
              ascending: true,
            });

          if (imageError) {
            console.error(
              "Store image error:",
              imageError
            );
          } else {
            imageData = data ?? [];
          }
        }

        /* =========================
           IMAGE LOOKUP
        ========================== */

        const imageMap =
          new Map<string, string>();

        for (const image of imageData) {
          if (
            !imageMap.has(
              image.product_id
            )
          ) {
            const {
              data: publicUrlData,
            } = supabase.storage
              .from("product-images")
              .getPublicUrl(
                image.storage_path
              );

            imageMap.set(
              image.product_id,
              publicUrlData.publicUrl
            );
          }
        }

        const formattedProducts =
          safeProducts.map(
            (product) => ({
              ...product,
              imageUrl:
                imageMap.get(
                  product.id
                ) ?? null,
            })
          );

        setProducts(
          formattedProducts
        );
      }
    } catch (err) {
      console.error(
        "Store page error:",
        err
      );

      setError(
        "Something went wrong while loading your store."
      );
    }

    setLoading(false);
  }

  /* =========================
     LOADING
  ========================== */

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl pb-12">
        <StoreSkeleton />
      </div>
    );
  }

  /* =========================
     ERROR
  ========================== */

  if (error || !seller) {
    return (
      <div className="mx-auto max-w-7xl pb-12">
        <div className="rounded-3xl border border-red-100 bg-red-50 px-6 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl">
            !
          </div>

          <h1 className="mt-5 text-xl font-black">
            Store unavailable
          </h1>

          <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-red-500">
            {error ||
              "We could not load your seller profile."}
          </p>

          <button
            type="button"
            onClick={loadStore}
            className="mt-6 rounded-xl bg-[#111111] px-5 py-3 text-xs font-black text-white"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const activeProducts =
    products.filter(
      (product) =>
        product.status === "active"
    );

  return (
    <div className="mx-auto max-w-7xl pb-12">
      {/* =========================
          PAGE HEADER
      ========================== */}

      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
            Your Store
          </p>

          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
            Store Profile
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#777777]">
            Manage how your store appears to
            buyers on Markit.
          </p>
        </div>

        <Link
          href="/seller/store/edit"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#111111] px-5 text-xs font-black text-white transition hover:bg-[#ff5a2a]"
        >
          Edit Store
        </Link>
      </section>

      {/* =========================
          STORE HERO
      ========================== */}

      <section className="mt-8 overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">
        <div className="h-32 bg-[#111111] sm:h-44" />

        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-5 sm:-mt-14 sm:flex-row sm:items-end">
            {/* LOGO */}

            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-[#f1f1ef] shadow-md sm:h-28 sm:w-28">
              {seller.business_logo_url ? (
                <img
                  src={
                    seller.business_logo_url
                  }
                  alt={
                    seller.business_name ||
                    "Store logo"
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-3xl font-black text-[#ccccca]">
                  {getInitials(
                    seller.business_name
                  )}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-black tracking-[-0.04em]">
                  {seller.business_name ||
                    "My Store"}
                </h2>

                {seller.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eef8f1] px-3 py-1 text-[9px] font-black text-[#23824a]">
                    ✓ Verified
                  </span>
                )}
              </div>

              {seller.business_category && (
                <p className="mt-1 text-xs font-medium text-[#888888]">
                  {seller.business_category}
                </p>
              )}
            </div>
          </div>

          {/* DESCRIPTION */}

          {seller.business_description && (
            <p className="mt-6 max-w-3xl text-sm leading-6 text-[#666666]">
              {seller.business_description}
            </p>
          )}

          {/* STORE INFO */}

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {seller.business_location && (
              <InfoItem
                icon="⌖"
                label="Location"
                value={
                  seller.business_location
                }
              />
            )}

            {seller.business_phone && (
              <InfoItem
                icon="☎"
                label="Phone"
                value={
                  seller.business_phone
                }
              />
            )}

            {seller.business_email && (
              <InfoItem
                icon="✉"
                label="Email"
                value={
                  seller.business_email
                }
              />
            )}

            {seller.delivery_available && (
              <InfoItem
                icon="▣"
                label="Delivery"
                value="Available"
              />
            )}
          </div>

          {/* WEBSITE */}

          {seller.website_url && (
            <div className="mt-4">
              <a
                href={
                  normalizeWebsiteUrl(
                    seller.website_url
                  )
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-black text-[#ff5a2a] hover:underline"
              >
                Visit website →
              </a>
            </div>
          )}
        </div>
      </section>

      {/* =========================
          STORE STATS
      ========================== */}

      <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active Listings"
          value={activeProducts.length}
        />

        <StatCard
          label="Total Listings"
          value={products.length}
        />

        <StatCard
          label="Total Views"
          value={products.reduce(
            (total, product) =>
              total +
              Number(
                product.views_count || 0
              ),
            0
          )}
        />

        <StatCard
          label="Total Saves"
          value={products.reduce(
            (total, product) =>
              total +
              Number(
                product.saves_count || 0
              ),
            0
          )}
        />
      </section>

      {/* =========================
          BUSINESS DETAILS
      ========================== */}

      <section className="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
                Store Information
              </p>

              <h2 className="mt-1 text-lg font-black">
                Business Details
              </h2>
            </div>

            <Link
              href="/seller/store/edit"
              className="text-[10px] font-black text-[#ff5a2a]"
            >
              Edit
            </Link>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Detail
              label="Business Name"
              value={
                seller.business_name
              }
            />

            <Detail
              label="Category"
              value={
                seller.business_category
              }
            />

            <Detail
              label="Phone"
              value={
                seller.business_phone
              }
            />

            <Detail
              label="Email"
              value={
                seller.business_email
              }
            />

            <Detail
              label="Location"
              value={
                seller.business_location
              }
            />

            <Detail
              label="Business Hours"
              value={
                seller.business_hours
              }
            />

            <Detail
              label="Delivery"
              value={
                seller.delivery_available
                  ? "Available"
                  : "Not available"
              }
            />

            <Detail
              label="Seller Status"
              value={formatStatus(
                seller.seller_status
              )}
            />
          </div>
        </div>

        {/* VERIFICATION */}

        <div className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
            Account Status
          </p>

          <h2 className="mt-1 text-lg font-black">
            Verification
          </h2>

          <div className="mt-6 rounded-2xl bg-[#f7f7f5] p-5">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  seller.is_verified
                    ? "bg-[#eaf7ef] text-[#23824a]"
                    : "bg-[#fff4e9] text-[#d76b18]"
                }`}
              >
                {seller.is_verified
                  ? "✓"
                  : "!"}
              </div>

              <div>
                <p className="text-xs font-black">
                  {seller.is_verified
                    ? "Verified Seller"
                    : "Verification Pending"}
                </p>

                <p className="mt-1 text-[9px] text-[#999999]">
                  {seller.is_verified
                    ? "Your identity has been verified."
                    : "Complete identity verification to continue."}
                </p>
              </div>
            </div>

            {seller.verified_at && (
              <p className="mt-4 text-[9px] text-[#999999]">
                Verified{" "}
                {formatDate(
                  seller.verified_at
                )}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* =========================
          PRODUCTS
      ========================== */}

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
              Store Inventory
            </p>

            <h2 className="mt-1 text-xl font-black">
              Your Listings
            </h2>
          </div>

          <Link
            href="/seller/products"
            className="text-[10px] font-black text-[#ff5a2a]"
          >
            View all →
          </Link>
        </div>

        {activeProducts.length === 0 ? (
          <div className="mt-5 rounded-3xl border border-dashed border-black/10 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f5f5f3] text-2xl text-[#cccccc]">
              +
            </div>

            <h3 className="mt-5 text-base font-black">
              No active listings
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#999999]">
              Add products to start building
              your store inventory.
            </p>

            <Link
              href="/seller/add-product"
              className="mt-6 inline-flex rounded-xl bg-[#ff5a2a] px-5 py-3 text-xs font-black text-white"
            >
              Add Product
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {activeProducts
              .slice(0, 8)
              .map((product) => (
                <StoreProductCard
                  key={product.id}
                  product={product}
                />
              ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* =================================
   STORE PRODUCT CARD
================================= */

function StoreProductCard({
  product,
}: {
  product: Product;
}) {
  return (
    <article className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-[#f1f1ef]">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl text-[#ccccca]">
            ◇
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="truncate text-xs font-black">
          {product.name}
        </h3>

        <p className="mt-2 text-sm font-black">
          {formatPrice(
            product.price,
            product.currency
          )}
        </p>

        <div className="mt-3 flex items-center justify-between text-[9px] text-[#999999]">
          <span>
            {product.condition ||
              "Good condition"}
          </span>

          <span>
            {product.views_count || 0} views
          </span>
        </div>
      </div>
    </article>
  );
}

/* =================================
   INFO ITEM
================================= */

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-[#f7f7f5] p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-sm">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[8px] font-black uppercase tracking-wider text-[#aaaaaa]">
          {label}
        </p>

        <p className="mt-1 truncate text-[10px] font-bold text-[#555555]">
          {value}
        </p>
      </div>
    </div>
  );
}

/* =================================
   DETAIL
================================= */

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <p className="text-[8px] font-black uppercase tracking-wider text-[#aaaaaa]">
        {label}
      </p>

      <p className="mt-1 text-xs font-bold text-[#444444]">
        {value || "Not provided"}
      </p>
    </div>
  );
}

/* =================================
   STAT CARD
================================= */

function StatCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
        {label}
      </p>

      <p className="mt-2 text-2xl font-black tracking-[-0.04em]">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

/* =================================
   SKELETON
================================= */

function StoreSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-10 w-40 rounded bg-[#eeeeec]" />

      <div className="mt-8 overflow-hidden rounded-3xl bg-white">
        <div className="h-40 bg-[#eeeeec]" />

        <div className="p-8">
          <div className="-mt-20 h-28 w-28 rounded-3xl bg-[#ddddda]" />

          <div className="mt-5 h-6 w-52 rounded bg-[#eeeeec]" />

          <div className="mt-3 h-4 w-80 rounded bg-[#eeeeec]" />

          <div className="mt-8 grid gap-3 sm:grid-cols-4">
            <div className="h-16 rounded-2xl bg-[#eeeeec]" />
            <div className="h-16 rounded-2xl bg-[#eeeeec]" />
            <div className="h-16 rounded-2xl bg-[#eeeeec]" />
            <div className="h-16 rounded-2xl bg-[#eeeeec]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* =================================
   HELPERS
================================= */

function getInitials(
  name: string | null
) {
  if (!name) return "M";

  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 1) {
    return words[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return (
    words[0][0] +
    words[1][0]
  ).toUpperCase();
}

function formatPrice(
  price: number,
  currency: string
) {
  const symbols: Record<
    string,
    string
  > = {
    SLE: "Le",
    USD: "$",
  };

  const symbol =
    symbols[currency] ?? currency;

  return `${symbol} ${Number(
    price
  ).toLocaleString()}`;
}

function formatStatus(
  status: string
) {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
}

function formatDate(
  value: string
) {
  try {
    return new Intl.DateTimeFormat(
      "en",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    ).format(new Date(value));
  } catch {
    return "Recently";
  }
}

function normalizeWebsiteUrl(
  value: string
) {
  if (
    value.startsWith("http://") ||
    value.startsWith("https://")
  ) {
    return value;
  }

  return `https://${value}`;
}