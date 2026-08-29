"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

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
  business_phone: string | null;
  business_logo_url: string | null;
  business_location: string | null;
  is_verified: boolean;
  seller_status: string;
};

type Category = {
  id: string;
  name: string;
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
  seller: Seller | null;
  category: Category | null;
  image_url: string | null;
};

const categoryIcons: Record<
  string,
  string
> = {
  phones: "▯",
  electronics: "⌁",
  fashion: "◇",
  shoes: "◈",
  furniture: "▤",
  vehicles: "▰",
  property: "⌂",
  food: "◉",
  beauty: "✦",
  services: "◌",
};

function getCategoryIcon(
  name: string
) {
  const key = name
    .toLowerCase()
    .trim();

  for (const [
    category,
    icon,
  ] of Object.entries(
    categoryIcons
  )) {
    if (
      key.includes(category)
    ) {
      return icon;
    }
  }

  return "•";
}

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

function formatDate(
  date: string
) {
  const parsed =
    new Date(date);

  if (
    Number.isNaN(
      parsed.getTime()
    )
  ) {
    return "";
  }

  return parsed.toLocaleDateString(
    "en-SL",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

export default function BuyerHomePage() {
  const supabase =
    createClient();

  const [products, setProducts] =
    useState<Product[]>([]);

  const [categories, setCategories] =
    useState<Category[]>([]);

  const [search, setSearch] =
    useState("");

  const [selectedCategory, setSelectedCategory] =
    useState("All");

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [avatarUrl, setAvatarUrl] =
    useState<string | null>(null);

  const [profileName, setProfileName] =
    useState("");

  useEffect(() => {
    loadBuyerHome();
  }, []);

  async function loadBuyerHome() {
    try {
      setLoading(true);
      setError("");

      /*
       * =====================================================
       * CHECK AUTH
       * =====================================================
       */

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      setLoggedIn(
        Boolean(user)
      );

      if (user) {
        const {
          data: profileData,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select("full_name, avatar_url")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) {
          console.error(
            "Buyer profile loading error:",
            profileError
          );
        } else if (profileData) {
          setAvatarUrl(
            profileData.avatar_url || null
          );
          setProfileName(
            profileData.full_name || ""
          );
        }
      }

      /*
       * =====================================================
       * LOAD ACTIVE PRODUCTS
       * =====================================================
       *
       * Only products with status = active are visible
       * on the buyer marketplace.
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
          .eq(
            "status",
            "active"
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          )
          .limit(60);

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      const rawProducts =
        productRows ?? [];

      /*
       * =====================================================
       * SELLERS
       * =====================================================
       */

      const sellerIds =
        Array.from(
          new Set(
            rawProducts
              .map(
                (product) =>
                  product.seller_id
              )
              .filter(Boolean)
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
                business_phone,
                business_logo_url,
                business_location,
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
       * =====================================================
       * CATEGORIES
       * =====================================================
       */

      const categoryIds =
        Array.from(
          new Set(
            rawProducts
              .map(
                (product) =>
                  product.category_id
              )
              .filter(
                (
                  value
                ): value is string =>
                  Boolean(value)
              )
          )
        );

      let categoryRows:
        Category[] = [];

      if (
        categoryIds.length > 0
      ) {
        const {
          data,
          error:
            categoryError,
        } =
          await supabase
            .from("categories")
            .select(
              "id, name"
            )
            .in(
              "id",
              categoryIds
            );

        if (categoryError) {
          throw new Error(
            `Category loading error: ${categoryError.message}`
          );
        }

        categoryRows =
          (data as Category[]) ||
          [];
      }

      /*
       * =====================================================
       * PRODUCT IMAGES
       * =====================================================
       */

      const productIds =
        rawProducts.map(
          (product) =>
            product.id
        );

      let imageRows:
        ProductImage[] = [];

      if (
        productIds.length > 0
      ) {
        const {
          data,
          error:
            imageError,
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
            "Product image loading error:",
            imageError
          );
        } else {
          imageRows =
            (data as ProductImage[]) ||
            [];
        }
      }

      /*
       * =====================================================
       * LOOKUP MAPS
       * =====================================================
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

      const categoryMap =
        new Map(
          categoryRows.map(
            (category) => [
              category.id,
              category,
            ]
          )
        );

      /*
       * =====================================================
       * COVER IMAGE MAP
       * =====================================================
       */

      const imageMap =
        new Map<
          string,
          string
        >();

      for (const image of imageRows) {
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
       * =====================================================
       * MAP PRODUCTS
       * =====================================================
       */

      const mappedProducts: Product[] =
        rawProducts.map(
          (product) => ({
            id: product.id,

            seller_id:
              product.seller_id,

            category_id:
              product.category_id,

            name:
              product.name,

            slug:
              product.slug,

            description:
              product.description,

            price:
              Number(
                product.price
              ),

            currency:
              product.currency ||
              "SLE",

            price_type:
              product.price_type,

            condition:
              product.condition,

            location:
              product.location,

            delivery_available:
              Boolean(
                product.delivery_available
              ),

            contact_phone:
              product.contact_phone,

            status:
              product.status,

            views_count:
              Number(
                product.views_count
              ) || 0,

            saves_count:
              Number(
                product.saves_count
              ) || 0,

            created_at:
              product.created_at,

            seller:
              sellerMap.get(
                product.seller_id
              ) ?? null,

            category:
              product.category_id
                ? categoryMap.get(
                    product.category_id
                  ) ?? null
                : null,

            image_url:
              imageMap.get(
                product.id
              ) ?? null,
          })
        );

      /*
       * =====================================================
       * ONLY SHOW ACTIVE SELLERS
       * =====================================================
       */

      const visibleProducts =
        mappedProducts.filter(
          (product) =>
            product.seller &&
            String(
              product.seller
                .seller_status
            )
              .toLowerCase()
              .trim() ===
              "active"
        );

      setProducts(
        visibleProducts
      );

      setCategories(
        categoryRows
      );
    } catch (err) {
      console.error(
        "Buyer marketplace loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load the marketplace."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * =====================================================
   * FILTER PRODUCTS
   * =====================================================
   */

  const filteredProducts =
    useMemo(() => {
      const query =
        search
          .toLowerCase()
          .trim();

      return products.filter(
        (product) => {
          const matchesSearch =
            !query ||
            product.name
              .toLowerCase()
              .includes(
                query
              ) ||
            (
              product.description ||
              ""
            )
              .toLowerCase()
              .includes(
                query
              ) ||
            (
              product.location ||
              ""
            )
              .toLowerCase()
              .includes(
                query
              );

          const matchesCategory =
            selectedCategory ===
              "All" ||
            product.category
              ?.id ===
              selectedCategory;

          return (
            matchesSearch &&
            matchesCategory
          );
        }
      );
    }, [
      products,
      search,
      selectedCategory,
    ]);

  /*
   * =====================================================
   * FEATURED
   * =====================================================
   */

  const featuredProducts =
    products
      .filter(
        (product) =>
          product.views_count > 0
      )
      .slice(0, 8);

  /*
   * =====================================================
   * FALLBACK FEATURED
   * =====================================================
   */

  const displayedFeatured =
    featuredProducts.length >
    0
      ? featuredProducts
      : products.slice(0, 8);

  /*
   * =====================================================
   * NEW PRODUCTS
   * =====================================================
   */

  const newProducts =
    products.slice(0, 8);

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* =================================================
       * NAVBAR
       * ================================================= */}

      <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">

        <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-4 px-5 sm:px-8 lg:px-10">

          {/* LOGO */}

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

          {/* SEARCH */}

          <div className="relative flex-1">

            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#999999]">
              ⌕
            </span>

            <input
              type="text"
              value={search}
              onChange={(
                event
              ) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search products..."
              className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-10 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:bg-white"
            />

          </div>

          {/* NAV ACTIONS */}

          <div className="flex shrink-0 items-center gap-2">

            <Link
              href="/buyer/saved"
              className="hidden h-10 items-center justify-center rounded-xl border border-black/5 bg-[#f7f7f5] px-3 text-xs font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a] sm:flex"
            >
              Saved
            </Link>

            {loggedIn ? (
              <Link
                href="/buyer/account"
                className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]"
                aria-label="Account"
                title={profileName || "Account"}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={profileName || "Buyer"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {(profileName || "B")
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden rounded-xl bg-[#111111] px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a] sm:block"
              >
                Log in
              </Link>
            )}

          </div>

        </div>

      </header>

      {/* =================================================
       * HERO
       * ================================================= */}

      <section className="relative overflow-hidden border-b border-black/5 bg-white">

        <div className="pointer-events-none absolute -right-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#ff5a2a]/10 blur-3xl" />

        <div className="pointer-events-none absolute -bottom-40 -left-40 h-[420px] w-[420px] rounded-full bg-[#ebe4dc] blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-10">

          <div className="max-w-3xl">

            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
              MARKIT MARKETPLACE
            </p>

            <h1 className="mt-4 text-4xl font-black tracking-[-0.055em] sm:text-5xl lg:text-6xl">
              Find something
              <br />
              <span className="text-[#ff5a2a]">
                worth buying.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-7 text-[#777777] sm:text-base">
              Discover products from active sellers on MARKIT.
              Browse, compare and contact sellers directly on
              WhatsApp about the product you're interested in.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">

              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById(
                      "products"
                    )
                    ?.scrollIntoView({
                      behavior:
                        "smooth",
                    })
                }
                className="rounded-xl bg-[#ff5a2a] px-6 py-3.5 text-xs font-black text-white transition hover:bg-[#ef4d20]"
              >
                Browse Products →
              </button>

              <Link
                href="/buyer/products"
                className="rounded-xl border border-black/10 bg-white px-6 py-3.5 text-xs font-black text-[#111111] transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
              >
                View All Products
              </Link>

            </div>

          </div>

        </div>

      </section>

      {/* =================================================
       * CATEGORIES
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">

        <div className="flex items-end justify-between gap-4">

          <div>

            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Explore
            </p>

            <h2 className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">
              Shop by category
            </h2>

          </div>

          {categories.length >
            0 && (
            <button
              type="button"
              onClick={() =>
                setSelectedCategory(
                  "All"
                )
              }
              className="text-[10px] font-black text-[#777777] hover:text-[#ff5a2a]"
            >
              View All
            </button>
          )}

        </div>

        {loading ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">

            {Array.from(
              {
                length: 6,
              }
            ).map(
              (_, index) => (
                <div
                  key={
                    index
                  }
                  className="h-28 animate-pulse rounded-2xl bg-white"
                />
              )
            )}

          </div>
        ) : categories.length >
          0 ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">

            <CategoryCard
              name="All"
              icon="✦"
              active={
                selectedCategory ===
                "All"
              }
              onClick={() =>
                setSelectedCategory(
                  "All"
                )
              }
            />

            {categories
              .slice(0, 11)
              .map(
                (category) => (
                  <CategoryCard
                    key={
                      category.id
                    }
                    name={
                      category.name
                    }
                    icon={getCategoryIcon(
                      category.name
                    )}
                    active={
                      selectedCategory ===
                      category.id
                    }
                    onClick={() =>
                      setSelectedCategory(
                        category.id
                      )
                    }
                  />
                )
              )}

          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-black/5 bg-white p-6 text-center">

            <p className="text-sm font-black">
              Categories will appear here
            </p>

            <p className="mt-1 text-xs text-[#999999]">
              Browse products while categories are being prepared.
            </p>

          </div>
        )}

      </section>

      {/* =================================================
       * FEATURED PRODUCTS
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 pb-10 sm:px-8 lg:px-10">

        <div className="flex items-end justify-between gap-4">

          <div>

            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Featured
            </p>

            <h2 className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">
              Popular on MARKIT
            </h2>

          </div>

          <Link
            href="/buyer/products"
            className="text-[10px] font-black text-[#777777] hover:text-[#ff5a2a]"
          >
            Browse all →
          </Link>

        </div>

        {loading ? (
          <ProductSkeletons />
        ) : displayedFeatured.length >
          0 ? (
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

            {displayedFeatured.map(
              (product) => (
                <ProductCard
                  key={
                    product.id
                  }
                  product={
                    product
                  }
                />
              )
            )}

          </div>
        ) : (
          <EmptyProducts
            title="No products yet"
            description="Active seller products will appear here."
          />
        )}

      </section>

      {/* =================================================
       * NEW LISTINGS
       * ================================================= */}

      <section
        id="products"
        className="border-y border-black/5 bg-white"
      >

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

            <div>

              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Latest Listings
              </p>

              <h2 className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">
                New products
              </h2>

              <p className="mt-2 text-xs text-[#999999]">
                The latest active products from MARKIT sellers.
              </p>

            </div>

            <Link
              href="/buyer/products"
              className="w-fit rounded-xl bg-[#111111] px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
            >
              View All Products
            </Link>

          </div>

          {/* ACTIVE FILTER */}

          {(search ||
            selectedCategory !==
              "All") && (
            <div className="mt-5 flex flex-wrap items-center gap-2">

              <span className="rounded-full bg-[#fff0eb] px-3 py-1.5 text-[9px] font-black text-[#ff5a2a]">
                {search
                  ? `Search: ${search}`
                  : "Filtered"}
              </span>

              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedCategory(
                    "All"
                  );
                }}
                className="text-[9px] font-bold text-[#777777] hover:text-[#111111]"
              >
                Clear filters
              </button>

            </div>
          )}

          {loading ? (
            <ProductSkeletons />
          ) : filteredProducts.length >
            0 ? (
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

              {filteredProducts
                .slice(0, 12)
                .map(
                  (product) => (
                    <ProductCard
                      key={
                        product.id
                      }
                      product={
                        product
                      }
                    />
                  )
                )}

            </div>
          ) : (
            <EmptyProducts
              title={
                search ||
                selectedCategory !==
                  "All"
                  ? "No matching products"
                  : "No products available"
              }
              description={
                search ||
                selectedCategory !==
                  "All"
                  ? "Try another search or category."
                  : "Active seller products will appear here."
              }
            />
          )}

        </div>

      </section>

      {/* =================================================
       * WHATSAPP INFO
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">

        <div className="overflow-hidden rounded-[28px] bg-[#111111] p-7 text-white sm:p-9">

          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">

            <div>

              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                BUY DIRECTLY
              </p>

              <h2 className="mt-2 max-w-xl text-2xl font-black tracking-[-0.04em] sm:text-3xl">
                Found something you like?
              </h2>

              <p className="mt-3 max-w-xl text-xs leading-6 text-white/55">
                Open the product and contact the seller directly
                on WhatsApp. Every conversation stays private
                between you and the seller.
              </p>

            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">

              <InfoPoint
                number="01"
                text="Choose a product"
              />

              <InfoPoint
                number="02"
                text="View seller details"
              />

              <InfoPoint
                number="03"
                text="Message privately on WhatsApp"
              />

            </div>

          </div>

        </div>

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

          <div className="flex flex-wrap gap-4">

            <Link
              href="/buyer/account"
              className="text-[9px] font-bold text-[#777777] hover:text-[#ff5a2a]"
            >
              Account
            </Link>

            <Link
              href="/buyer/saved"
              className="text-[9px] font-bold text-[#777777] hover:text-[#ff5a2a]"
            >
              Saved
            </Link>

          </div>

        </div>

      </footer>

      {/* =================================================
       * ERROR
       * ================================================= */}

      {error && (
        <div className="fixed bottom-5 left-5 right-5 z-[100] mx-auto max-w-lg rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-4 shadow-xl">

          <div className="flex items-start gap-3">

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ff5a2a] text-xs font-black text-white">
              !
            </div>

            <div className="min-w-0">

              <p className="text-xs font-black text-[#d94318]">
                Marketplace error
              </p>

              <p className="mt-1 break-words text-[10px] leading-5 text-[#8f321a]">
                {error}
              </p>

              <button
                type="button"
                onClick={
                  loadBuyerHome
                }
                className="mt-2 text-[9px] font-black text-[#111111] underline"
              >
                Try again
              </button>

            </div>

          </div>

        </div>
      )}

    </main>
  );
}

/* ========================================================
 * PRODUCT CARD
 * ======================================================== */

function ProductCard({
  product,
}: {
  product: Product;
}) {
  const productPath =
    `/buyer/product/${
      product.slug ||
      product.id
    }`;

  return (
    <Link
      href={productPath}
      className="group overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
    >

      {/* IMAGE */}

      <div className="relative aspect-square overflow-hidden bg-[#f0efed]">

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

              <div className="text-3xl">
                ◇
              </div>

              <p className="mt-2 text-[9px] font-bold text-[#aaaaaa]">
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

      </div>

      {/* CONTENT */}

      <div className="p-4">

        <p className="line-clamp-2 min-h-[32px] text-xs font-black leading-4">
          {product.name}
        </p>

        <p className="mt-2 text-sm font-black tracking-[-0.02em]">
          {formatMoney(
            product.price,
            product.currency
          )}
        </p>

        {product.price_type ===
          "negotiable" && (
          <span className="mt-1 inline-block text-[8px] font-bold text-[#ff5a2a]">
            Negotiable
          </span>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">

          <span className="truncate text-[9px] text-[#999999]">
            {product.location ||
              "Location unavailable"}
          </span>

          {product.seller
            ?.is_verified && (
            <span
              title="Verified seller"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#eaf8f1] text-[8px] font-black text-[#16734a]"
            >
              ✓
            </span>
          )}

        </div>

        <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-3">

          <span className="text-[8px] text-[#aaaaaa]">
            {formatDate(
              product.created_at
            )}
          </span>

          <span className="text-[9px] font-black text-[#ff5a2a] transition group-hover:translate-x-0.5">
            View →
          </span>

        </div>

      </div>

    </Link>
  );
}

/* ========================================================
 * CATEGORY CARD
 * ======================================================== */

function CategoryCard({
  name,
  icon,
  active,
  onClick,
}: {
  name: string;
  icon: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${
        active
          ? "border-[#ff5a2a] bg-[#fff0eb]"
          : "border-black/5 bg-white hover:border-[#ff5a2a]/30"
      }`}
    >

      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black ${
          active
            ? "bg-[#ff5a2a] text-white"
            : "bg-[#f7f7f5] text-[#555555]"
        }`}
      >
        {icon}
      </div>

      <p
        className={`mt-4 truncate text-[10px] font-black ${
          active
            ? "text-[#ff5a2a]"
            : "text-[#111111]"
        }`}
      >
        {name}
      </p>

    </button>
  );
}

/* ========================================================
 * PRODUCT SKELETONS
 * ======================================================== */

function ProductSkeletons() {
  return (
    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">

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
            className="overflow-hidden rounded-2xl border border-black/5 bg-white"
          >

            <div className="aspect-square animate-pulse bg-[#eeeeec]" />

            <div className="space-y-2 p-4">

              <div className="h-3 animate-pulse rounded bg-[#eeeeec]" />

              <div className="h-3 w-2/3 animate-pulse rounded bg-[#eeeeec]" />

              <div className="h-4 w-1/2 animate-pulse rounded bg-[#eeeeec]" />

            </div>

          </div>
        )
      )}

    </div>
  );
}

/* ========================================================
 * EMPTY PRODUCTS
 * ======================================================== */

function EmptyProducts({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mt-5 rounded-[24px] border border-black/5 bg-white px-6 py-16 text-center">

      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7f7f5] text-xl font-black">
        ◇
      </div>

      <h3 className="mt-5 text-sm font-black">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-[#999999]">
        {description}
      </p>

    </div>
  );
}

/* ========================================================
 * INFO POINT
 * ======================================================== */

function InfoPoint({
  number,
  text,
}: {
  number: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3">

      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ff5a2a] text-[8px] font-black text-white">
        {number}
      </span>

      <span className="text-[10px] font-bold text-white/65">
        {text}
      </span>

    </div>
  );
}