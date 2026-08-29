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

type BuyerProfile = {
  full_name: string | null;
  avatar_url: string | null;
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

const DEFAULT_LOCATIONS = [
  "All Locations",
  "Freetown",
  "Bo",
  "Kenema",
  "Makeni",
  "Koidu",
  "Port Loko",
  "Waterloo",
];

const CONDITIONS = [
  "All Conditions",
  "Brand New",
  "Like New",
  "Used - Good",
  "Used - Fair",
];

const SORT_OPTIONS = [
  "Newest",
  "Oldest",
  "Price: Low to High",
  "Price: High to Low",
  "Most Viewed",
];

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

function getCategoryIcon(
  name: string
) {
  const value =
    name.toLowerCase();

  if (value.includes("phone")) {
    return "▯";
  }

  if (
    value.includes(
      "electronic"
    )
  ) {
    return "⌁";
  }

  if (
    value.includes("fashion") ||
    value.includes("clothing")
  ) {
    return "◇";
  }

  if (value.includes("shoe")) {
    return "◈";
  }

  if (
    value.includes("furniture")
  ) {
    return "▤";
  }

  if (
    value.includes("vehicle") ||
    value.includes("car") ||
    value.includes("motor")
  ) {
    return "▰";
  }

  if (
    value.includes("property") ||
    value.includes("house") ||
    value.includes("land")
  ) {
    return "⌂";
  }

  if (value.includes("food")) {
    return "◉";
  }

  if (
    value.includes("beauty")
  ) {
    return "✦";
  }

  return "•";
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

export default function BuyerProductsPage() {
  const supabase =
    createClient();

  const [products, setProducts] =
    useState<Product[]>([]);

  const [categories, setCategories] =
    useState<Category[]>([]);

  const [locations, setLocations] =
    useState<string[]>(
      DEFAULT_LOCATIONS
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [selectedCategory, setSelectedCategory] =
    useState("All Categories");

  const [selectedLocation, setSelectedLocation] =
    useState("All Locations");

  const [selectedCondition, setSelectedCondition] =
    useState("All Conditions");

  const [minPrice, setMinPrice] =
    useState("");

  const [maxPrice, setMaxPrice] =
    useState("");

  const [sortBy, setSortBy] =
    useState("Newest");

  const [savedProducts, setSavedProducts] =
    useState<string[]>([]);

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [profile, setProfile] =
    useState<BuyerProfile | null>(null);

  const [savingProductId, setSavingProductId] =
    useState<string | null>(null);

  const [mobileFiltersOpen, setMobileFiltersOpen] =
    useState(false);

  const [showCategories, setShowCategories] =
    useState(false);

  useEffect(() => {
    loadMarketplace();
  }, []);

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const {
        data: { user },
      } =
        await supabase.auth.getUser();

      if (!user) {
        setLoggedIn(false);
        setProfile(null);
        return;
      }

      setLoggedIn(true);

      const {
        data: profileData,
        error: profileError,
      } =
        await supabase
          .from("profiles")
          .select(
            "full_name, avatar_url"
          )
          .eq("id", user.id)
          .maybeSingle();

      if (profileError) {
        console.error(
          "Buyer profile loading error:",
          profileError
        );
        setProfile(null);
        return;
      }

      setProfile(
        (profileData as BuyerProfile | null) ||
          null
      );

      /*
       * Load buyer's saved products.
       */

      const {
        data: savedRows,
        error: savedError,
      } =
        await supabase
          .from("saved_products")
          .select(
            "product_id"
          )
          .eq(
            "user_id",
            user.id
          );

      if (savedError) {
        console.error(
          "Saved products loading error:",
          savedError
        );
        return;
      }

      setSavedProducts(
        (savedRows || []).map(
          (row) =>
            row.product_id
        )
      );
    } catch (err) {
      console.error(
        "Buyer auth error:",
        err
      );

      setLoggedIn(false);
      setProfile(null);
    }
  }

  async function loadMarketplace() {
    try {
      setLoading(true);
      setError("");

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
          .eq(
            "status",
            "active"
          )
          .order(
            "created_at",
            {
              ascending: false,
            }
          );

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      const rawProducts =
        productRows || [];

      /*
       * ==========================================
       * SELLERS
       * ==========================================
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
       * ==========================================
       * CATEGORIES
       * ==========================================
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
            .from(
              "categories"
            )
            .select(
              "id, name"
            )
            .in(
              "id",
              categoryIds
            )
            .order(
              "name",
              {
                ascending: true,
              }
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
       * ==========================================
       * PRODUCT IMAGES
       * ==========================================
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
            "Product images loading error:",
            imageError
          );
        } else {
          imageRows =
            (data as ProductImage[]) ||
            [];
        }
      }

      /*
       * ==========================================
       * LOOKUP MAPS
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

      const categoryMap =
        new Map(
          categoryRows.map(
            (category) => [
              category.id,
              category,
            ]
          )
        );

      const imageMap =
        new Map<
          string,
          string
        >();

      /*
       * ==========================================
       * CREATE PUBLIC IMAGE URLS
       * ==========================================
       */

      for (
        const image of imageRows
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
       * BUILD PRODUCTS
       * ==========================================
       */

      const mappedProducts: Product[] =
        rawProducts
          .map(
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
                ) ??
                null,

              category:
                product.category_id
                  ? categoryMap.get(
                      product.category_id
                    ) ??
                    null
                  : null,

              image_url:
                imageMap.get(
                  product.id
                ) ??
                null,
            })
          )
          .filter(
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
        mappedProducts
      );

      setCategories(
        categoryRows
      );

      /*
       * Build actual location options
       * from available active listings.
       */

      const actualLocations =
        Array.from(
          new Set(
            mappedProducts
              .map(
                (product) =>
                  product.location
              )
              .filter(
                (
                  value
                ): value is string =>
                  Boolean(
                    value?.trim()
                  )
              )
              .map(
                (value) =>
                  value.trim()
              )
          )
        ).sort();

      setLocations(
        Array.from(
          new Set([
            "All Locations",
            ...DEFAULT_LOCATIONS.slice(
              1
            ),
            ...actualLocations,
          ])
        )
      );
    } catch (err) {
      console.error(
        "Marketplace loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load marketplace products."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * ==========================================
   * SAVED PRODUCTS
   * ==========================================
   */

  async function toggleSaved(
    productId: string
  ) {
    if (!loggedIn) {
      window.location.href =
        `/login?next=${encodeURIComponent(
          window.location.pathname
        )}`;

      return;
    }

    try {
      setSavingProductId(
        productId
      );

      const isSaved =
        savedProducts.includes(
          productId
        );

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        throw new Error(
          "Please log in again."
        );
      }

      if (isSaved) {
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

        setSavedProducts(
          (current) =>
            current.filter(
              (id) =>
                id !==
                productId
            )
        );
      } else {
        const {
          error:
            insertError,
        } =
          await supabase
            .from(
              "saved_products"
            )
            .insert({
              user_id:
                user.id,
              product_id:
                productId,
            });

        if (insertError) {
          /*
           * If a duplicate already exists,
           * simply refresh the saved state.
           */
          if (
            insertError.code ===
            "23505"
          ) {
            setSavedProducts(
              (current) =>
                current.includes(
                  productId
                )
                  ? current
                  : [
                      ...current,
                      productId,
                    ]
            );
          } else {
            throw insertError;
          }
        } else {
          setSavedProducts(
            (current) =>
              current.includes(
                productId
              )
                ? current
                : [
                    ...current,
                    productId,
                  ]
          );
        }
      }
    } catch (err) {
      console.error(
        "Save product error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save this product."
      );
    } finally {
      setSavingProductId(
        null
      );
    }
  }

  /*
   * ==========================================
   * FILTERED PRODUCTS
   * ==========================================
   */

  const filteredProducts =
    useMemo(() => {
      const query =
        search
          .toLowerCase()
          .trim();

      const min =
        minPrice.trim()
          ? Number(
              minPrice
            )
          : null;

      const max =
        maxPrice.trim()
          ? Number(
              maxPrice
            )
          : null;

      const filtered =
        products.filter(
          (product) => {
            const searchableText =
              [
                product.name,
                product.description ||
                  "",
                product.location ||
                  "",
                product.category
                  ?.name ||
                  "",
                product.seller
                  ?.business_name ||
                  "",
              ]
                .join(" ")
                .toLowerCase();

            const matchesSearch =
              !query ||
              searchableText.includes(
                query
              );

            const matchesCategory =
              selectedCategory ===
                "All Categories" ||
              product.category
                ?.id ===
                selectedCategory;

            const matchesLocation =
              selectedLocation ===
                "All Locations" ||
              (
                product.location ||
                ""
              )
                .toLowerCase()
                .trim() ===
                selectedLocation
                  .toLowerCase()
                  .trim();

            const matchesCondition =
              selectedCondition ===
                "All Conditions" ||
              (
                product.condition ||
                ""
              )
                .toLowerCase()
                .trim() ===
                selectedCondition
                  .toLowerCase()
                  .trim();

            const matchesMin =
              min === null ||
              Number.isNaN(min) ||
              product.price >=
                min;

            const matchesMax =
              max === null ||
              Number.isNaN(max) ||
              product.price <=
                max;

            return (
              matchesSearch &&
              matchesCategory &&
              matchesLocation &&
              matchesCondition &&
              matchesMin &&
              matchesMax
            );
          }
        );

      return [...filtered].sort(
        (a, b) => {
          switch (sortBy) {
            case "Oldest":
              return (
                new Date(
                  a.created_at
                ).getTime() -
                new Date(
                  b.created_at
                ).getTime()
              );

            case "Price: Low to High":
              return (
                a.price -
                b.price
              );

            case "Price: High to Low":
              return (
                b.price -
                a.price
              );

            case "Most Viewed":
              return (
                b.views_count -
                a.views_count
              );

            case "Newest":
            default:
              return (
                new Date(
                  b.created_at
                ).getTime() -
                new Date(
                  a.created_at
                ).getTime()
              );
          }
        }
      );
    }, [
      products,
      search,
      selectedCategory,
      selectedLocation,
      selectedCondition,
      minPrice,
      maxPrice,
      sortBy,
    ]);

  /*
   * ==========================================
   * CLEAR FILTERS
   * ==========================================
   */

  function clearFilters() {
    setSearch("");
    setSelectedCategory(
      "All Categories"
    );
    setSelectedLocation(
      "All Locations"
    );
    setSelectedCondition(
      "All Conditions"
    );
    setMinPrice("");
    setMaxPrice("");
    setSortBy("Newest");
  }

  const activeFilterCount =
    [
      search.trim(),
      selectedCategory !==
        "All Categories",
      selectedLocation !==
        "All Locations",
      selectedCondition !==
        "All Conditions",
      minPrice.trim(),
      maxPrice.trim(),
    ].filter(
      (value) =>
        Boolean(value)
    ).length;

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
              placeholder="Search products, sellers..."
              className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-10 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:bg-white"
            />

          </div>

          {/* ACTIONS */}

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
       * PAGE HEADER
       * ================================================= */}

      <section className="border-b border-black/5 bg-white">

        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">

          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">

            <div>

              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Marketplace
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
                Browse Products
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
                Discover active products from verified MARKIT sellers and contact them directly on WhatsApp.
              </p>

            </div>

            <button
              type="button"
              onClick={() =>
                setMobileFiltersOpen(
                  true
                )
              }
              className="flex w-fit items-center gap-2 rounded-xl border border-black/10 bg-[#f7f7f5] px-4 py-3 text-xs font-black lg:hidden"
            >
              Filters

              {activeFilterCount >
                0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#ff5a2a] px-1 text-[8px] text-white">
                  {
                    activeFilterCount
                  }
                </span>
              )}

            </button>

          </div>

        </div>

      </section>

      {/* =================================================
       * MAIN CONTENT
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-7 sm:px-8 lg:px-10">

        <div className="grid gap-7 lg:grid-cols-[250px_1fr]">

          {/* =================================================
           * DESKTOP FILTERS
           * ================================================= */}

          <aside className="hidden lg:block">

            <div className="sticky top-[100px] rounded-2xl border border-black/5 bg-white p-5">

              <div className="flex items-center justify-between">

                <div>

                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                    Refine
                  </p>

                  <h2 className="mt-1 text-sm font-black">
                    Filters
                  </h2>

                </div>

                {activeFilterCount >
                  0 && (
                  <button
                    type="button"
                    onClick={
                      clearFilters
                    }
                    className="text-[9px] font-black text-[#ff5a2a] hover:underline"
                  >
                    Clear
                  </button>
                )}

              </div>

              <FilterContent
                categories={
                  categories
                }
                locations={
                  locations
                }
                selectedCategory={
                  selectedCategory
                }
                setSelectedCategory={
                  setSelectedCategory
                }
                selectedLocation={
                  selectedLocation
                }
                setSelectedLocation={
                  setSelectedLocation
                }
                selectedCondition={
                  selectedCondition
                }
                setSelectedCondition={
                  setSelectedCondition
                }
                minPrice={
                  minPrice
                }
                setMinPrice={
                  setMinPrice
                }
                maxPrice={
                  maxPrice
                }
                setMaxPrice={
                  setMaxPrice
                }
              />

            </div>

          </aside>

          {/* =================================================
           * PRODUCTS AREA
           * ================================================= */}

          <div>

            {/* TOP BAR */}

            <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-black/5 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">

              <div>

                <p className="text-xs font-black">
                  {loading
                    ? "Loading products..."
                    : `${filteredProducts.length} product${
                        filteredProducts.length !==
                        1
                          ? "s"
                          : ""
                      } found`}
                </p>

                {activeFilterCount >
                  0 && (
                  <p className="mt-1 text-[9px] text-[#999999]">
                    Filters are currently active.
                  </p>
                )}

              </div>

              <div className="flex items-center gap-2">

                <label className="text-[9px] font-bold uppercase tracking-wider text-[#aaaaaa]">
                  Sort
                </label>

                <select
                  value={sortBy}
                  onChange={(event) =>
                    setSortBy(
                      event.target.value
                    )
                  }
                  className="h-9 rounded-lg border border-black/10 bg-[#f7f7f5] px-3 text-[10px] font-bold outline-none focus:border-[#ff5a2a]"
                >

                  {SORT_OPTIONS.map(
                    (option) => (
                      <option
                        key={
                          option
                        }
                        value={
                          option
                        }
                      >
                        {option}
                      </option>
                    )
                  )}

                </select>

              </div>

            </div>

            {/* ERROR */}

            {error && (
              <div className="mb-5 rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

                <p className="text-xs font-black text-[#d94318]">
                  Marketplace error
                </p>

                <p className="mt-1 text-[10px] leading-5 text-[#8f321a]">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={
                    loadMarketplace
                  }
                  className="mt-3 rounded-lg bg-[#111111] px-4 py-2 text-[9px] font-black text-white hover:bg-[#ff5a2a]"
                >
                  Try Again
                </button>

              </div>
            )}

            {/* LOADING */}

            {loading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">

                {Array.from(
                  {
                    length: 12,
                  }
                ).map(
                  (_, index) => (
                    <ProductSkeleton
                      key={
                        index
                      }
                    />
                  )
                )}

              </div>
            ) : filteredProducts.length >
              0 ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">

                {filteredProducts.map(
                  (product) => (
                    <BuyerProductCard
                      key={
                        product.id
                      }
                      product={
                        product
                      }
                      saved={savedProducts.includes(
                        product.id
                      )}
                      saving={
                        savingProductId ===
                        product.id
                      }
                      onToggleSaved={() =>
                        toggleSaved(
                          product.id
                        )
                      }
                    />
                  )
                )}

              </div>
            ) : (
              <EmptyState
                onClear={
                  activeFilterCount >
                  0
                    ? clearFilters
                    : undefined
                }
              />
            )}

          </div>

        </div>

      </section>

      {/* =================================================
       * MOBILE FILTER DRAWER
       * ================================================= */}

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">

          <button
            type="button"
            aria-label="Close filters"
            onClick={() =>
              setMobileFiltersOpen(
                false
              )
            }
            className="absolute inset-0 bg-black/50"
          />

          <div className="absolute bottom-0 left-0 right-0 max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white">

            <div className="flex items-center justify-between border-b border-black/5 p-5">

              <div>

                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                  Refine
                </p>

                <h2 className="mt-1 text-lg font-black">
                  Filter Products
                </h2>

              </div>

              <button
                type="button"
                onClick={() =>
                  setMobileFiltersOpen(
                    false
                  )
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f7f7f5] text-lg text-[#777777]"
              >
                ×
              </button>

            </div>

            <div className="p-5">

              <FilterContent
                categories={
                  categories
                }
                locations={
                  locations
                }
                selectedCategory={
                  selectedCategory
                }
                setSelectedCategory={
                  setSelectedCategory
                }
                selectedLocation={
                  selectedLocation
                }
                setSelectedLocation={
                  setSelectedLocation
                }
                selectedCondition={
                  selectedCondition
                }
                setSelectedCondition={
                  setSelectedCondition
                }
                minPrice={
                  minPrice
                }
                setMinPrice={
                  setMinPrice
                }
                maxPrice={
                  maxPrice
                }
                setMaxPrice={
                  setMaxPrice
                }
              />

              <div className="mt-6 grid grid-cols-2 gap-3">

                <button
                  type="button"
                  onClick={
                    clearFilters
                  }
                  className="rounded-xl border border-black/10 bg-white py-3 text-xs font-black"
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setMobileFiltersOpen(
                      false
                    )
                  }
                  className="rounded-xl bg-[#ff5a2a] py-3 text-xs font-black text-white"
                >
                  Show Products
                </button>

              </div>

            </div>

          </div>

        </div>
      )}

    </main>
  );
}

/* ========================================================
 * FILTER CONTENT
 * ======================================================== */

function FilterContent({
  categories,
  locations,
  selectedCategory,
  setSelectedCategory,
  selectedLocation,
  setSelectedLocation,
  selectedCondition,
  setSelectedCondition,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
}: {
  categories: Category[];
  locations: string[];
  selectedCategory: string;
  setSelectedCategory: (
    value: string
  ) => void;
  selectedLocation: string;
  setSelectedLocation: (
    value: string
  ) => void;
  selectedCondition: string;
  setSelectedCondition: (
    value: string
  ) => void;
  minPrice: string;
  setMinPrice: (
    value: string
  ) => void;
  maxPrice: string;
  setMaxPrice: (
    value: string
  ) => void;
}) {
  return (
    <div className="mt-6 space-y-6">

      {/* CATEGORY */}

      <div>

        <label className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#999999]">
          Category
        </label>

        <select
          value={
            selectedCategory
          }
          onChange={(event) =>
            setSelectedCategory(
              event.target.value
            )
          }
          className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
        >

          <option value="All Categories">
            All Categories
          </option>

          {categories.map(
            (category) => (
              <option
                key={
                  category.id
                }
                value={
                  category.id
                }
              >
                {category.name}
              </option>
            )
          )}

        </select>

      </div>

      {/* LOCATION */}

      <div>

        <label className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#999999]">
          Location
        </label>

        <select
          value={
            selectedLocation
          }
          onChange={(event) =>
            setSelectedLocation(
              event.target.value
            )
          }
          className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
        >

          {locations.map(
            (location) => (
              <option
                key={
                  location
                }
                value={
                  location
                }
              >
                {location}
              </option>
            )
          )}

        </select>

      </div>

      {/* CONDITION */}

      <div>

        <label className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#999999]">
          Condition
        </label>

        <select
          value={
            selectedCondition
          }
          onChange={(event) =>
            setSelectedCondition(
              event.target.value
            )
          }
          className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
        >

          {CONDITIONS.map(
            (condition) => (
              <option
                key={
                  condition
                }
                value={
                  condition
                }
              >
                {condition}
              </option>
            )
          )}

        </select>

      </div>

      {/* PRICE */}

      <div>

        <label className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#999999]">
          Price Range
        </label>

        <div className="grid grid-cols-2 gap-2">

          <input
            type="number"
            min="0"
            value={
              minPrice
            }
            onChange={(
              event
            ) =>
              setMinPrice(
                event.target.value
              )
            }
            placeholder="Min"
            className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs outline-none placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
          />

          <input
            type="number"
            min="0"
            value={
              maxPrice
            }
            onChange={(
              event
            ) =>
              setMaxPrice(
                event.target.value
              )
            }
            placeholder="Max"
            className="h-11 w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs outline-none placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
          />

        </div>

        <p className="mt-2 text-[8px] text-[#aaaaaa]">
          Enter amounts in SLE.
        </p>

      </div>

      {/* QUICK CATEGORIES */}

      <div>

        <p className="mb-2 text-[9px] font-black uppercase tracking-wider text-[#999999]">
          Quick Categories
        </p>

        <div className="flex flex-wrap gap-2">

          {categories
            .slice(0, 8)
            .map(
              (category) => (
                <button
                  key={
                    category.id
                  }
                  type="button"
                  onClick={() =>
                    setSelectedCategory(
                      category.id
                    )
                  }
                  className={`rounded-full px-3 py-2 text-[8px] font-black transition ${
                    selectedCategory ===
                    category.id
                      ? "bg-[#ff5a2a] text-white"
                      : "bg-[#f7f7f5] text-[#777777] hover:bg-[#fff0eb] hover:text-[#ff5a2a]"
                  }`}
                >
                  {category.name}
                </button>
              )
            )}

        </div>

      </div>

    </div>
  );
}

/* ========================================================
 * PRODUCT CARD
 * ======================================================== */

function BuyerProductCard({
  product,
  saved,
  saving,
  onToggleSaved,
}: {
  product: Product;
  saved: boolean;
  saving: boolean;
  onToggleSaved: () => void;
}) {
  const productPath =
    `/buyer/product/${
      product.slug ||
      product.id
    }`;

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg">

      <Link
        href={productPath}
      >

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
            <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-[#eaf8f1] text-[9px] font-black text-[#16734a] shadow-sm">
              ✓
            </span>
          )}

        </div>

        <div className="p-4">

          <p className="line-clamp-2 min-h-[34px] text-xs font-black leading-4">
            {
              product.name
            }
          </p>

          <p className="mt-2 text-sm font-black">
            {formatMoney(
              product.price,
              product.currency
            )}
          </p>

          {product.price_type ===
            "negotiable" && (
            <p className="mt-1 text-[8px] font-black text-[#ff5a2a]">
              Negotiable
            </p>
          )}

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

      {/* SAVE */}

      <button
        type="button"
        aria-label={
          saved
            ? "Remove from saved"
            : "Save product"
        }
        title={
          saved
            ? "Remove from saved"
            : "Save product"
        }
        disabled={
          saving
        }
        onClick={
          onToggleSaved
        }
        className={`absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-sm backdrop-blur transition ${
          saved
            ? "border-[#ff5a2a] bg-[#fff0eb] text-[#ff5a2a]"
            : "border-white/70 bg-white/90 text-[#555555] hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
        }`}
      >
        {saving
          ? "..."
          : saved
          ? "♥"
          : "♡"}
      </button>

    </div>
  );
}

/* ========================================================
 * PRODUCT SKELETON
 * ======================================================== */

function ProductSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-black/5 bg-white">

      <div className="aspect-square animate-pulse bg-[#eae9e7]" />

      <div className="space-y-2 p-4">

        <div className="h-3 animate-pulse rounded bg-[#eae9e7]" />

        <div className="h-3 w-2/3 animate-pulse rounded bg-[#eae9e7]" />

        <div className="h-4 w-1/2 animate-pulse rounded bg-[#eae9e7]" />

        <div className="h-3 w-4/5 animate-pulse rounded bg-[#eae9e7]" />

      </div>

    </div>
  );
}

/* ========================================================
 * EMPTY STATE
 * ======================================================== */

function EmptyState({
  onClear,
}: {
  onClear?: () => void;
}) {
  return (
    <div className="rounded-3xl border border-black/5 bg-white px-6 py-20 text-center">

      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
        ⌕
      </div>

      <h3 className="mt-5 text-lg font-black">
        No products found
      </h3>

      <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-[#999999]">
        There are no active products matching your current search and filters.
      </p>

      {onClear && (
        <button
          type="button"
          onClick={
            onClear
          }
          className="mt-6 rounded-xl bg-[#ff5a2a] px-5 py-3 text-xs font-black text-white transition hover:bg-[#ef4d20]"
        >
          Clear Filters
        </button>
      )}

    </div>
  );
}