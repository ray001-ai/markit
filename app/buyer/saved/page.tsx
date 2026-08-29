"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

type BuyerProfile = {
  full_name: string | null;
  avatar_url: string | null;
};

type SavedRow = {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
};

type Product = {
  id: string;
  seller_id: string;
  category_id: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  price: number;
  currency: string;
  price_type: string;
  condition: string | null;
  location: string | null;
  delivery_available: boolean;
  contact_phone: string | null;
  status: string;
  views_count: number;
  saves_count: number;
  created_at: string;
};

type ProductImage = {
  id: string;
  product_id: string;
  storage_path: string;
  sort_order: number;
  is_cover: boolean;
};

type Seller = {
  id: string;
  business_name: string | null;
  is_verified: boolean;
  seller_status: string;
};

type SavedProduct = Product & {
  image_url: string | null;
  seller: Seller | null;
};

function formatMoney(
  amount: number,
  currency = "SLE"
) {
  return `${currency} ${amount.toLocaleString(
    "en-SL",
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }
  )}`;
}

function getBuyerInitials(
  name: string | null | undefined
) {
  const parts =
    (name || "")
      .trim()
      .split(/\\s+/)
      .filter(Boolean);

  if (parts.length === 0) {
    return "B";
  }

  if (parts.length === 1) {
    return parts[0]
      .charAt(0)
      .toUpperCase();
  }

  return (
    parts[0].charAt(0) +
    parts[1].charAt(0)
  ).toUpperCase();
}

export default function SavedProductsPage() {
  const supabase =
    createClient();

  const [products, setProducts] =
    useState<SavedProduct[]>([]);

  const [profile, setProfile] =
    useState<BuyerProfile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [removingId, setRemovingId] =
    useState<string | null>(null);

  useEffect(() => {
    loadSavedProducts();
  }, []);

  async function loadSavedProducts() {
    try {
      setLoading(true);
      setError("");

      /*
       * ==========================================
       * AUTHENTICATED BUYER
       * ==========================================
       */

      const {
        data: {
          user,
        },
        error: authError,
      } =
        await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        window.location.href =
          "/login?next=/buyer/saved";
        return;
      }

      const {
        data: profileData,
        error: profileError,
      } =
        await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", user.id)
          .maybeSingle();

      if (profileError) {
        throw new Error(
          `Profile loading error: ${profileError.message}`
        );
      }

      setProfile(
        (profileData as BuyerProfile | null) ||
          null
      );

      /*
       * ==========================================
       * SAVED PRODUCTS
       * ==========================================
       */

      const {
        data: savedRows,
        error: savedError,
      } =
        await supabase
          .from(
            "saved_products"
          )
          .select(
            `
              id,
              user_id,
              product_id,
              created_at
            `
          )
          .eq(
            "user_id",
            user.id
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          );

      if (savedError) {
        throw new Error(
          `Saved products loading error: ${savedError.message}`
        );
      }

      const rows =
        (savedRows as SavedRow[]) ||
        [];

      if (rows.length === 0) {
        setProducts([]);
        return;
      }

      /*
       * ==========================================
       * PRODUCT IDS
       * ==========================================
       */

      const productIds =
        Array.from(
          new Set(
            rows.map(
              (row) =>
                row.product_id
            )
          )
        );

      /*
       * ==========================================
       * PRODUCTS
       * ==========================================
       */

      const {
        data: productRows,
        error: productError,
      } =
        await supabase
          .from("products")
          .select(
            `
              id,
              seller_id,
              category_id,
              name,
              slug,
              description,
              price,
              currency,
              price_type,
              condition,
              location,
              delivery_available,
              contact_phone,
              status,
              views_count,
              saves_count,
              created_at
            `
          )
          .in(
            "id",
            productIds
          );

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      const rawProducts =
        (productRows as Product[]) ||
        [];

      /*
       * ==========================================
       * SELLERS
       * ==========================================
       */

      const sellerIds =
        Array.from(
          new Set(
            rawProducts.map(
              (product) =>
                product.seller_id
            )
          )
        );

      let sellerRows:
        Seller[] = [];

      if (
        sellerIds.length > 0
      ) {
        const {
          data,
          error:
            sellerError,
        } =
          await supabase
            .from("sellers")
            .select(
              `
                id,
                business_name,
                is_verified,
                seller_status
              `
            )
            .in(
              "id",
              sellerIds
            );

        if (sellerError) {
          throw new Error(
            `Seller loading error: ${sellerError.message}`
          );
        }

        sellerRows =
          (data as Seller[]) ||
          [];
      }

      /*
       * ==========================================
       * IMAGES
       * ==========================================
       */

      const {
        data: imageRows,
        error: imageError,
      } =
        await supabase
          .from(
            "product_images"
          )
          .select(
            `
              id,
              product_id,
              storage_path,
              sort_order,
              is_cover
            `
          )
          .in(
            "product_id",
            productIds
          )
          .order(
            "is_cover",
            {
              ascending: false,
            }
          )
          .order(
            "sort_order",
            {
              ascending: true,
            }
          );

      if (imageError) {
        console.error(
          "Saved product image loading error:",
          imageError
        );
      }

      const images =
        (imageRows as ProductImage[]) ||
        [];

      /*
       * ==========================================
       * MAPS
       * ==========================================
       */

      const sellerMap =
        new Map(
          sellerRows.map(
            (seller) => [
              seller.id,
              seller,
            ]
          )
        );

      const imageMap =
        new Map<
          string,
          string
        >();

      for (
        const image of images
      ) {
        if (
          imageMap.has(
            image.product_id
          )
        ) {
          continue;
        }

        if (
          !image.storage_path
        ) {
          continue;
        }

        const {
          data:
            publicUrlData,
        } =
          supabase.storage
            .from(
              "product-images"
            )
            .getPublicUrl(
              image.storage_path
            );

        if (
          publicUrlData
            ?.publicUrl
        ) {
          imageMap.set(
            image.product_id,
            publicUrlData.publicUrl
          );
        }
      }

      /*
       * ==========================================
       * BUILD SAVED PRODUCTS
       * ==========================================
       */

      const productMap =
        new Map(
          rawProducts.map(
            (product) => [
              product.id,
              product,
            ]
          )
        );

      /*
       * Preserve saved order.
       */

      const mappedProducts:
        SavedProduct[] = [];

      for (
        const saved of rows
      ) {
        const product =
          productMap.get(
            saved.product_id
          );

        if (!product) {
          continue;
        }

        const seller =
          sellerMap.get(
            product.seller_id
          ) || null;

        /*
         * Don't show products from removed/inactive
         * sellers or removed products.
         */

        if (
          product.status !==
          "active"
        ) {
          continue;
        }

        if (
          seller &&
          seller.seller_status !==
            "active"
        ) {
          continue;
        }

        mappedProducts.push({
          ...product,
          image_url:
            imageMap.get(
              product.id
            ) || null,
          seller,
        });
      }

      setProducts(
        mappedProducts
      );
    } catch (err) {
      console.error(
        "Saved products error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load saved products."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * ==========================================
   * REMOVE SAVED PRODUCT
   * ==========================================
   */

  async function removeSaved(
    productId: string
  ) {
    try {
      setRemovingId(
        productId
      );
      setError("");

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        window.location.href =
          "/login?next=/buyer/saved";
        return;
      }

      const {
        error:
          deleteError,
      } =
        await supabase
          .from(
            "saved_products"
          )
          .delete()
          .eq(
            "user_id",
            user.id
          )
          .eq(
            "product_id",
            productId
          );

      if (deleteError) {
        throw deleteError;
      }

      setProducts(
        (current) =>
          current.filter(
            (product) =>
              product.id !==
              productId
          )
      );
    } catch (err) {
      console.error(
        "Remove saved product error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove this saved product."
      );
    } finally {
      setRemovingId(
        null
      );
    }
  }

  /*
   * ==========================================
   * LOADING
   * ==========================================
   */

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">

            <Link
              href="/buyer"
              className="flex items-center gap-2"
            >

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff5a2a] text-lg font-black text-white">
                M
              </div>

              <span className="text-xl font-black tracking-[-0.05em]">
                MARK
                <span className="text-[#ff5a2a]">
                  IT
                </span>
              </span>

            </Link>

          </div>

        </header>

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">

          <div className="h-8 w-48 animate-pulse rounded bg-[#e8e7e5]" />

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

            {Array.from(
              {
                length: 8,
              }
            ).map(
              (_, index) => (
                <div
                  key={
                    index
                  }
                  className="overflow-hidden rounded-2xl bg-white"
                >

                  <div className="aspect-square animate-pulse bg-[#e8e7e5]" />

                  <div className="space-y-2 p-4">

                    <div className="h-3 animate-pulse rounded bg-[#e8e7e5]" />

                    <div className="h-3 w-2/3 animate-pulse rounded bg-[#e8e7e5]" />

                    <div className="h-4 w-1/2 animate-pulse rounded bg-[#e8e7e5]" />

                  </div>

                </div>
              )
            )}

          </div>

        </div>

      </main>
    );
  }

  /*
   * ==========================================
   * PAGE
   * ==========================================
   */

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* =================================================
       * NAVBAR
       * ================================================= */}

      <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">

        <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-4 px-5 sm:px-8 lg:px-10">

          <Link
            href="/buyer"
            className="flex shrink-0 items-center gap-2"
          >

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff5a2a] text-lg font-black text-white">
              M
            </div>

            <div className="hidden sm:block">

              <div className="text-xl font-black tracking-[-0.05em]">
                MARK
                <span className="text-[#ff5a2a]">
                  IT
                </span>
              </div>

              <p className="text-[7px] font-black uppercase tracking-[0.18em] text-[#999999]">
                Marketplace
              </p>

            </div>

          </Link>

          <div className="flex-1" />

          <Link
            href="/buyer/products"
            className="hidden text-[10px] font-black text-[#777777] hover:text-[#ff5a2a] sm:block"
          >
            Browse
          </Link>
<Link
            href="/buyer/account"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]"
            aria-label="Account"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={
                  profile.full_name ||
                  "Buyer"
                }
                className="h-full w-full object-cover"
              />
            ) : (
              getBuyerInitials(
                profile?.full_name
              )
            )}
          </Link>

        </div>

      </header>

      {/* =================================================
       * PAGE HEADER
       * ================================================= */}

      <section className="border-b border-black/5 bg-white">

        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-10">

          <div>

            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Your Collection
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
              Saved Products
            </h1>

            <p className="mt-2 text-sm text-[#777777]">
              Products you've saved for later.
            </p>

          </div>

          <Link
            href="/buyer/products"
            className="w-fit rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
          >
            Browse Products
          </Link>

        </div>

      </section>

      {/* =================================================
       * ERROR
       * ================================================= */}

      {error && (
        <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">

          <div className="rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

            <p className="text-xs font-black text-[#d94318]">
              Saved products error
            </p>

            <p className="mt-1 break-words text-[10px] leading-5 text-[#8f321a]">
              {error}
            </p>

            <button
              type="button"
              onClick={
                loadSavedProducts
              }
              className="mt-3 rounded-lg bg-[#111111] px-4 py-2 text-[9px] font-black text-white hover:bg-[#ff5a2a]"
            >
              Try Again
            </button>

          </div>

        </div>
      )}

      {/* =================================================
       * PRODUCTS
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">

        {products.length >
        0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

            {products.map(
              (product) => (
                <SavedProductCard
                  key={
                    product.id
                  }
                  product={
                    product
                  }
                  removing={
                    removingId ===
                    product.id
                  }
                  onRemove={() =>
                    removeSaved(
                      product.id
                    )
                  }
                />
              )
            )}

          </div>
        ) : (
          <div className="rounded-[28px] border border-black/5 bg-white px-6 py-20 text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
              ♡
            </div>

            <h2 className="mt-5 text-xl font-black">
              Nothing saved yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#999999]">
              When you find a product you like, save it here so
              you can come back to it later.
            </p>

            <Link
              href="/buyer/products"
              className="mt-6 inline-flex rounded-xl bg-[#ff5a2a] px-6 py-3.5 text-xs font-black text-white transition hover:bg-[#ef4d20]"
            >
              Start Browsing
            </Link>

          </div>
        )}

      </section>

      {/* =================================================
       * FOOTER
       * ================================================= */}

      <footer className="border-t border-black/5 bg-white">

        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-7 sm:px-8 sm:flex-row sm:items-center sm:justify-between lg:px-10">

          <div>

            <div className="text-lg font-black tracking-[-0.05em]">
              MARK
              <span className="text-[#ff5a2a]">
                IT
              </span>
            </div>

            <p className="mt-1 text-[9px] text-[#999999]">
              Discover. Connect. Buy.
            </p>

          </div>

          <div className="flex gap-4">

            <Link
              href="/buyer"
              className="text-[9px] font-bold text-[#777777] hover:text-[#ff5a2a]"
            >
              Marketplace
            </Link>

            <Link
              href="/buyer/account"
              className="text-[9px] font-bold text-[#777777] hover:text-[#ff5a2a]"
            >
              Account
            </Link>
</div>

        </div>

      </footer>

    </main>
  );
}

/* ========================================================
 * SAVED PRODUCT CARD
 * ======================================================== */

function SavedProductCard({
  product,
  removing,
  onRemove,
}: {
  product: SavedProduct;
  removing: boolean;
  onRemove: () => void;
}) {
  const productPath =
    `/buyer/product/${
      product.slug ||
      product.id
    }`;

  return (
    <div className="group overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">

      <Link
        href={productPath}
      >

        {/* IMAGE */}

        <div className="relative aspect-square overflow-hidden bg-[#efeeec]">

          {product.image_url ? (
            <img
              src={
                product.image_url
              }
              alt={
                product.name
              }
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">

              <div className="text-center">

                <div className="text-4xl text-[#aaaaaa]">
                  ◇
                </div>

                <p className="mt-2 text-[8px] font-bold text-[#999999]">
                  No image
                </p>

              </div>

            </div>
          )}

          {product.condition && (
            <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[8px] font-black uppercase tracking-wider text-[#555555]">
              {product.condition}
            </span>
          )}

          {product.seller
            ?.is_verified && (
            <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#eaf8f1] text-[9px] font-black text-[#16734a]">
              ✓
            </span>
          )}

        </div>

        {/* CONTENT */}

        <div className="p-4">

          <p className="line-clamp-2 min-h-[34px] text-xs font-black leading-4">
            {product.name}
          </p>

          <p className="mt-2 text-sm font-black">
            {formatMoney(
              product.price,
              product.currency
            )}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2">

            <span className="truncate text-[9px] text-[#999999]">
              {product.location ||
                "Location unavailable"}
            </span>

            {product.delivery_available && (
              <span className="shrink-0 rounded-full bg-[#f1f6f3] px-2 py-1 text-[7px] font-black text-[#16734a]">
                Delivery
              </span>
            )}

          </div>

          <div className="mt-3 border-t border-black/5 pt-3">

            <p className="truncate text-[8px] font-bold text-[#999999]">
              {product.seller
                ?.business_name ||
                "MARKIT Seller"}
            </p>

          </div>

        </div>

      </Link>

      {/* REMOVE */}

      <div className="border-t border-black/5 px-4 py-3">

        <button
          type="button"
          onClick={
            onRemove
          }
          disabled={
            removing
          }
          className="w-full rounded-lg border border-black/10 py-2.5 text-[9px] font-black text-[#777777] transition hover:border-[#d94318] hover:bg-[#fff7f4] hover:text-[#d94318] disabled:opacity-50"
        >
          {removing
            ? "Removing..."
            : "Remove from Saved"}
        </button>

      </div>

    </div>
  );
}