"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_url?: string | null;
  created_at: string;
};

export default function SellerHome() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSellerHome();
  }, []);

  async function loadSellerHome() {
    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        console.error("Seller authentication error:", authError);
        setLoading(false);
        return;
      }

      // ==========================================
      // LOAD SELLER PRODUCTS
      // ==========================================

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
          created_at
        `)
        .eq("seller_id", user.id)
        .neq("status", "removed")
        .order("created_at", {
          ascending: false,
        })
        .limit(8);

      if (productError) {
        console.error(
          "Seller products loading error:",
          productError
        );

        setProducts([]);
        setLoading(false);
        return;
      }

      // ==========================================
      // LOAD PRODUCT IMAGES
      // ==========================================

      if (!productData || productData.length === 0) {
        setProducts([]);
        setLoading(false);
        return;
      }

      const productIds = productData.map(
        (product) => product.id
      );

      const {
        data: imageData,
        error: imageError,
      } = await supabase
        .from("product_images")
        .select(`
          id,
          product_id,
          storage_path,
          sort_order,
          is_cover
        `)
        .in("product_id", productIds)
        .order("is_cover", {
          ascending: false,
        })
        .order("sort_order", {
          ascending: true,
        });

      if (imageError) {
        console.error(
          "Product images loading error:",
          imageError
        );
      }

      // ==========================================
      // CREATE PRODUCT DATA
      // ==========================================

      const formattedProducts: Product[] =
        productData.map((product) => {
          const productImages =
            imageData?.filter(
              (image) =>
                image.product_id === product.id
            ) ?? [];

          const coverImage =
            productImages[0];

          let imageUrl: string | null = null;

          if (coverImage?.storage_path) {
            const {
              data: publicUrlData,
            } = supabase.storage
              .from("product-images")
              .getPublicUrl(
                coverImage.storage_path
              );

            imageUrl =
              publicUrlData.publicUrl;
          }

          return {
            id: product.id,
            name: product.name,
            price: Number(product.price),
            currency: product.currency,
            created_at: product.created_at,
            image_url: imageUrl,
          };
        });

      setProducts(formattedProducts);
    } catch (error) {
      console.error(
        "Seller home loading error:",
        error
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl">
      {/* ==========================================
          HEADER
      ========================================== */}

      <section>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
              Home
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
              Welcome back
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#777777]">
              Manage your products and keep
              your store active on Markit.
            </p>
          </div>

          {/* ======================================
              HEADER ACTIONS
          ====================================== */}

          <div className="flex items-center gap-3">
            {/* NOTIFICATIONS */}

            <Link
              href="/seller/notifications"
              aria-label="Notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-black/5 bg-[#f7f7f5] transition hover:border-[#ff5a2a] hover:bg-[#ff5a2a]/10"
            >
              {/* BLACK BELL ICON */}

              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M18 8C18 4.686 15.314 2 12 2C8.686 2 6 4.686 6 8C6 12.5 4 14 4 16H20C20 14 18 12.5 18 8Z"
                  fill="#111111"
                />

                <path
                  d="M9.5 19C9.9 20.17 10.8 21 12 21C13.2 21 14.1 20.17 14.5 19H9.5Z"
                  fill="#111111"
                />
              </svg>
            </Link>

            {/* ADD PRODUCT */}

            <Link
              href="/seller/add-product"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff5a2a] px-5 py-3 text-xs font-black text-white transition hover:bg-[#111111]"
            >
              <span className="text-base">
                +
              </span>

              Add Product
            </Link>
          </div>
        </div>
      </section>

      {/* ==========================================
          QUICK STATS
      ========================================== */}

      <section className="mt-8 grid grid-cols-3 gap-3">
        <StatCard
          label="Products"
          value={products.length}
          loading={loading}
        />

        <StatCard
          label="Views"
          value={0}
          loading={loading}
        />

        <StatCard
          label="Saves"
          value={0}
          loading={loading}
        />
      </section>

      {/* ==========================================
          YOUR PRODUCTS
      ========================================== */}

      <section className="mt-10">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#999999]">
              Your Store
            </p>

            <h2 className="mt-1 text-xl font-black">
              Your Products
            </h2>
          </div>

          <Link
            href="/seller/products"
            className="text-[10px] font-black text-[#ff5a2a]"
          >
            View all →
          </Link>
        </div>

        {loading ? (
          <ProductSkeletons />
        ) : products.length === 0 ? (
          <EmptyProducts />
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        )}
      </section>

      {/* ==========================================
          STORE MANAGEMENT
      ========================================== */}

      <section className="mt-10">
        <div className="overflow-hidden rounded-3xl bg-[#111111] p-6 text-white sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
                Your Store
              </p>

              <h2 className="mt-2 text-xl font-black">
                Manage your store
              </h2>

              <p className="mt-2 max-w-lg text-xs leading-5 text-white/50">
                Update your store information,
                logo, description and other
                details buyers see.
              </p>
            </div>

            <Link
              href="/seller/store"
              className="shrink-0 rounded-xl bg-white px-5 py-3 text-center text-xs font-black text-[#111111] transition hover:bg-[#ff5a2a] hover:text-white"
            >
              Manage Store
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ==========================================
   STAT CARD
========================================== */

function StatCard({
  label,
  value,
  loading,
}: {
  label: string;
  value: number;
  loading: boolean;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
        {label}
      </p>

      {loading ? (
        <div className="mt-2 h-7 w-16 animate-pulse rounded bg-[#eeeeec]" />
      ) : (
        <p className="mt-2 text-2xl font-black tracking-[-0.04em]">
          {value.toLocaleString()}
        </p>
      )}
    </div>
  );
}

/* ==========================================
   PRODUCT CARD
========================================== */

function ProductCard({
  product,
}: {
  product: Product;
}) {
  return (
    <Link
      href={`/seller/products/${product.id}`}
      className="group overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
    >
      <div className="aspect-square overflow-hidden bg-[#eeeeec]">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl text-[#ccccca]">
            ▣
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="truncate text-xs font-black">
          {product.name}
        </h3>

        <p className="mt-2 text-sm font-black text-[#ff5a2a]">
          {product.currency}{" "}
          {product.price.toLocaleString()}
        </p>

        <p className="mt-2 text-[9px] text-[#999999]">
          Published
        </p>
      </div>
    </Link>
  );
}

/* ==========================================
   EMPTY PRODUCTS
========================================== */

function EmptyProducts() {
  return (
    <div className="mt-4 rounded-3xl border border-dashed border-black/10 bg-white px-6 py-12 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7f7f5] text-xl">
        ▣
      </div>

      <h3 className="mt-5 text-sm font-black">
        You haven&apos;t added any products yet
      </h3>

      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#999999]">
        Add your first product and make it
        available to buyers on Markit.
      </p>

      <Link
        href="/seller/add-product"
        className="mt-5 inline-flex rounded-xl bg-[#111111] px-5 py-3 text-xs font-black text-white transition hover:bg-[#ff5a2a]"
      >
        Add Your First Product
      </Link>
    </div>
  );
}

/* ==========================================
   LOADING
========================================== */

function ProductSkeletons() {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="overflow-hidden rounded-2xl bg-white"
        >
          <div className="aspect-square animate-pulse bg-[#eeeeec]" />

          <div className="space-y-2 p-4">
            <div className="h-3 w-3/4 animate-pulse rounded bg-[#eeeeec]" />

            <div className="h-4 w-1/2 animate-pulse rounded bg-[#eeeeec]" />

            <div className="h-3 w-1/3 animate-pulse rounded bg-[#eeeeec]" />
          </div>
        </div>
      ))}
    </div>
  );
}