"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

type ProductImage = {
  storage_path: string;
  is_cover: boolean;
  sort_order: number;
};

type MarketplaceProduct = {
  id: string;
  seller_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  currency: string;
  price_type: "fixed" | "negotiable";
  condition: string;
  location: string;
  delivery_available: boolean;
  contact_phone: string;
  status: string;
  views_count: number;
  saves_count: number;
  created_at: string;
  product_images?: ProductImage[];
  seller?: {
    business_name: string | null;
    is_verified: boolean;
  } | null;
  category?: {
    name: string;
  } | null;
};

type Category = {
  id: string;
  name: string;
};

const locations = [
  "All Locations",
  "Freetown",
  "Bo",
  "Kenema",
  "Makeni",
  "Koidu",
  "Port Loko",
  "Waterloo",
  "Other",
];

const conditions = [
  "All Conditions",
  "Brand New",
  "Like New",
  "Used - Good",
  "Used - Fair",
];

export default function BrowsePage() {
  const [products, setProducts] =
    useState<MarketplaceProduct[]>([]);

  const [categories, setCategories] =
    useState<Category[]>([]);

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

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [imageUrls, setImageUrls] =
    useState<Record<string, string>>({});

  const [savedProducts, setSavedProducts] =
    useState<string[]>([]);

  const [savingProductId, setSavingProductId] =
    useState<string | null>(null);

  const [mobileFiltersOpen, setMobileFiltersOpen] =
    useState(false);

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [userEmail, setUserEmail] =
    useState("");

  const supabase =
    createClient();

  useEffect(() => {
    loadMarketplace();
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const {
        data: { user },
      } =
        await supabase.auth.getUser();

      if (user) {
        setLoggedIn(true);
        setUserEmail(
          user.email ?? ""
        );

        await loadSavedProducts(
          user.id
        );
      } else {
        setLoggedIn(false);
        setUserEmail("");
        setSavedProducts([]);
      }
    } catch (err) {
      console.error(
        "Auth check error:",
        err
      );

      setLoggedIn(false);
      setUserEmail("");
      setSavedProducts([]);
    }
  }

  async function loadSavedProducts(
    userId: string
  ) {
    try {
      const {
        data,
        error:
          savedError,
      } =
        await supabase
          .from(
            "saved_products"
          )
          .select(
            "product_id"
          )
          .eq(
            "user_id",
            userId
          );

      if (savedError) {
        console.error(
          "Saved products loading error:",
          savedError
        );
        return;
      }

      const rows =
        (data ??
          []) as {
          product_id: string;
        }[];

      setSavedProducts(
        rows.map(
          (row) =>
            row.product_id
        )
      );
    } catch (err) {
      console.error(
        "Saved products loading error:",
        err
      );
    }
  }

  async function loadMarketplace() {
    setLoading(true);
    setError("");

    try {
      const {
        data: productRows,
        error: productError,
      } =
        await supabase
          .from("products")
          .select(`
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
            created_at,
            product_images (
              storage_path,
              is_cover,
              sort_order
            )
          `)
          .eq(
            "status",
            "active"
          )
          .order(
            "created_at",
            {
              ascending:
                false,
            }
          );

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      const rawProducts =
        (productRows ??
          []) as MarketplaceProduct[];

      const sellerIds =
        Array.from(
          new Set(
            rawProducts.map(
              (product) =>
                product.seller_id
            )
          )
        );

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

      let sellerRows: {
        id: string;
        business_name: string | null;
        is_verified: boolean;
      }[] = [];

      if (
        sellerIds.length >
        0
      ) {
        const {
          data,
          error:
            sellerError,
        } =
          await supabase
            .from("sellers")
            .select(
              "id, business_name, is_verified"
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
          data ?? [];
      }

      let categoryRows: Category[] =
        [];

      if (
        categoryIds.length >
        0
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
          data ?? [];
      }

      setCategories(
        categoryRows
      );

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

      const mappedProducts =
        rawProducts.map(
          (product) => ({
            ...product,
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
          })
        );

      setProducts(
        mappedProducts
      );

      loadProductImages(
        mappedProducts
      );
    } catch (err) {
      console.error(
        "Marketplace loading error:",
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

  function loadProductImages(
    productList: MarketplaceProduct[]
  ) {
    const urls: Record<
      string,
      string
    > = {};

    for (
      const product of productList
    ) {
      const image =
        getProductImage(
          product
        );

      if (!image) {
        continue;
      }

      const {
        data,
      } =
        supabase.storage
          .from(
            "product-images"
          )
          .getPublicUrl(
            image
          );

      if (
        data?.publicUrl
      ) {
        urls[
          product.id
        ] =
          data.publicUrl;
      }
    }

    setImageUrls(
      urls
    );
  }

  /*
   * ==========================================================
   * REAL SAVE / UNSAVE
   * ==========================================================
   */

  async function toggleSaved(
    productId: string
  ) {
    if (
      savingProductId ===
      productId
    ) {
      return;
    }

    setError("");
    setSavingProductId(
      productId
    );

    try {
      const {
        data: {
          user,
        },
        error: userError,
      } =
        await supabase.auth.getUser();

      if (userError) {
        throw userError;
      }

      if (!user) {
        window.location.href =
          "/login";
        return;
      }

      const isCurrentlySaved =
        savedProducts.includes(
          productId
        );

      /*
       * ========================================================
       * UNSAVE
       * ========================================================
       */

      if (
        isCurrentlySaved
      ) {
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
          throw new Error(
            `Unable to remove saved product: ${deleteError.message}`
          );
        }

        setSavedProducts(
          (current) =>
            current.filter(
              (id) =>
                id !==
                productId
            )
        );

        /*
         * Decrease the product save count.
         */
        const product =
          products.find(
            (item) =>
              item.id ===
              productId
          );

        if (product) {
          const newCount =
            Math.max(
              0,
              Number(
                product.saves_count ||
                  0
              ) - 1
            );

          const {
            error:
              countError,
          } =
            await supabase
              .from(
                "products"
              )
              .update({
                saves_count:
                  newCount,
              })
              .eq(
                "id",
                productId
              );

          if (
            countError
          ) {
            console.error(
              "Save count update error:",
              countError
            );
          }

          setProducts(
            (current) =>
              current.map(
                (item) =>
                  item.id ===
                  productId
                    ? {
                        ...item,
                        saves_count:
                          newCount,
                      }
                    : item
              )
          );
        }

        return;
      }

      /*
       * ========================================================
       * SAVE
       * ========================================================
       */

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

      if (
        insertError
      ) {
        /*
         * 23505 = duplicate unique key.
         * The product is already saved, so just
         * make the UI reflect that.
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

          return;
        }

        throw new Error(
          `Unable to save product: ${insertError.message}`
        );
      }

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

      /*
       * Increase product save count.
       */
      const product =
        products.find(
          (item) =>
            item.id ===
            productId
        );

      if (product) {
        const newCount =
          Number(
            product.saves_count ||
              0
          ) + 1;

        const {
          error:
            countError,
        } =
          await supabase
            .from(
              "products"
            )
            .update({
              saves_count:
                newCount,
            })
            .eq(
              "id",
              productId
            );

        if (
          countError
        ) {
          console.error(
            "Save count update error:",
            countError
          );
        }

        setProducts(
          (current) =>
            current.map(
              (item) =>
                item.id ===
                productId
                  ? {
                      ...item,
                      saves_count:
                        newCount,
                    }
                  : item
            )
        );
      }
    } catch (err) {
      console.error(
        "Toggle saved product error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update saved product."
      );
    } finally {
      setSavingProductId(
        null
      );
    }
  }

  const filteredProducts =
    useMemo(() => {
      const normalizedSearch =
        search
          .trim()
          .toLowerCase();

      const parsedMin =
        minPrice.trim()
          ? Number(
              minPrice
            )
          : null;

      const parsedMax =
        maxPrice.trim()
          ? Number(
              maxPrice
            )
          : null;

      let results =
        products.filter(
          (product) => {
            const matchesSearch =
              !normalizedSearch ||
              product.name
                .toLowerCase()
                .includes(
                  normalizedSearch
                ) ||
              (
                product.description ??
                ""
              )
                .toLowerCase()
                .includes(
                  normalizedSearch
                ) ||
              product.location
                .toLowerCase()
                .includes(
                  normalizedSearch
                );

            const categoryName =
              product.category?.name ??
              "";

            const matchesCategory =
              selectedCategory ===
                "All Categories" ||
              categoryName ===
                selectedCategory;

            const matchesLocation =
              selectedLocation ===
                "All Locations" ||
              product.location ===
                selectedLocation;

            const matchesCondition =
              selectedCondition ===
                "All Conditions" ||
              product.condition ===
                selectedCondition;

            const matchesMin =
              parsedMin === null ||
              product.price >=
                parsedMin;

            const matchesMax =
              parsedMax === null ||
              product.price <=
                parsedMax;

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

      results = [
        ...results,
      ];

      switch (sortBy) {
        case "Price: Low to High":
          results.sort(
            (a, b) =>
              a.price -
              b.price
          );
          break;

        case "Price: High to Low":
          results.sort(
            (a, b) =>
              b.price -
              a.price
          );
          break;

        case "Most Viewed":
          results.sort(
            (a, b) =>
              b.views_count -
              a.views_count
          );
          break;

        case "Most Saved":
          results.sort(
            (a, b) =>
              b.saves_count -
              a.saves_count
          );
          break;

        default:
          results.sort(
            (a, b) =>
              new Date(
                b.created_at
              ).getTime() -
              new Date(
                a.created_at
              ).getTime()
          );
      }

      return results;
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

  const categoryOptions = [
    "All Categories",
    ...categories.map(
      (category) =>
        category.name
    ),
  ];

  const filterProps = {
    categories:
      categoryOptions,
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
    locations,
    conditions,
  };

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

      {/* HEADER */}

      <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">

        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">

          <div className="flex h-20 items-center justify-between">

            {/* LOGO */}

            <a
              href={
                loggedIn
                  ? "/buyer"
                  : "/"
              }
              className="flex items-center gap-2"
            >

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff5a2a] text-2xl font-black text-white">
                M
              </div>

              <span className="text-2xl font-black tracking-[-0.04em]">
                MARK
                <span className="text-[#ff5a2a]">
                  IT
                </span>
              </span>

            </a>

            {/* NAVIGATION */}

            <nav className="hidden items-center gap-7 md:flex">

              {loggedIn ? (

                <a
                  href="/buyer"
                  className="text-sm font-bold text-[#ff5a2a]"
                >
                  Home
                </a>

              ) : (

                <a
                  href="/"
                  className="text-sm font-semibold text-[#777777] hover:text-[#ff5a2a]"
                >
                  Home
                </a>

              )}

              <a
                href="/browse"
                className="text-sm font-bold text-[#ff5a2a]"
              >
                Browse
              </a>

              <a
                href="/signup/seller"
                className="text-sm font-semibold text-[#777777] hover:text-[#ff5a2a]"
              >
                Sell
              </a>

            </nav>

            {/* AUTH */}

            <div className="flex items-center gap-3">

              {loggedIn ? (

                <>
                  <a
                    href="/buyer/account"
                    className="hidden max-w-[180px] truncate rounded-full border border-black/10 px-5 py-2.5 text-xs font-bold sm:block"
                    title={
                      userEmail
                    }
                  >
                    {userEmail ||
                      "My Account"}
                  </a>

                  <a
                    href="/buyer"
                    className="rounded-full bg-[#ff5a2a] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#ef4d20]"
                  >
                    My Home
                  </a>
                </>

              ) : (

                <>
                  <a
                    href="/login"
                    className="hidden rounded-full border border-black/10 px-5 py-2.5 text-xs font-bold sm:block"
                  >
                    Log in
                  </a>

                  <a
                    href="/signup/buyer"
                    className="rounded-full bg-[#ff5a2a] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#ef4d20]"
                  >
                    Join MARKIT
                  </a>
                </>

              )}

            </div>

          </div>

        </div>

      </header>

      {/* HERO */}

      <section className="border-b border-black/5 bg-white">

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">

          <div className="mx-auto max-w-3xl text-center">

            <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
              MARKIT MARKETPLACE
            </p>

            <h1 className="mt-3 text-4xl font-black tracking-[-0.05em] sm:text-5xl">
              Find what you're looking for.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-[#777777]">
              Discover products from verified sellers across Sierra Leone.
            </p>

          </div>

          <div className="mx-auto mt-8 max-w-4xl">

            <div className="flex flex-col gap-3 rounded-[22px] border border-black/5 bg-[#f7f7f5] p-3 sm:flex-row">

              <div className="relative flex-1">

                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[#999999]">
                  🔍
                </span>

                <input
                  type="text"
                  value={
                    search
                  }
                  onChange={(
                    event
                  ) =>
                    setSearch(
                      event.target
                        .value
                    )
                  }
                  placeholder="Search products, brands, or locations..."
                  className="h-12 w-full rounded-xl bg-white pl-11 pr-4 text-sm outline-none focus:ring-4 focus:ring-[#ff5a2a]/10"
                />

              </div>

              <button
                type="button"
                onClick={() =>
                  setMobileFiltersOpen(
                    true
                  )
                }
                className="h-12 rounded-xl bg-[#111111] px-5 text-sm font-bold text-white md:hidden"
              >
                Filters
              </button>

            </div>

          </div>

        </div>

      </section>

      {/* MAIN */}

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12">

        {error && (
          <div className="mb-6 whitespace-pre-line rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[250px_1fr]">

          {/* FILTERS */}

          <aside className="hidden lg:block">

            <div className="sticky top-28 rounded-[24px] border border-black/5 bg-white p-5">

              <div className="flex items-center justify-between">

                <h2 className="font-black">
                  Filters
                </h2>

                <button
                  type="button"
                  onClick={
                    clearFilters
                  }
                  className="text-[10px] font-bold text-[#ff5a2a]"
                >
                  Clear
                </button>

              </div>

              <FilterContent
                {...filterProps}
              />

            </div>

          </aside>

          {/* PRODUCTS */}

          <section>

            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

              <p className="text-xs text-[#777777]">
                Showing{" "}
                <span className="font-bold text-[#111111]">
                  {
                    filteredProducts.length
                  }
                </span>{" "}
                products
              </p>

              <div className="flex items-center gap-3">

                <button
                  type="button"
                  onClick={() =>
                    setMobileFiltersOpen(
                      true
                    )
                  }
                  className="rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold lg:hidden"
                >
                  Filters
                </button>

                <select
                  value={
                    sortBy
                  }
                  onChange={(
                    event
                  ) =>
                    setSortBy(
                      event.target
                        .value
                    )
                  }
                  className="rounded-xl border border-black/10 bg-white px-4 py-2.5 text-xs font-bold outline-none"
                >

                  <option>
                    Newest
                  </option>

                  <option>
                    Price: Low to High
                  </option>

                  <option>
                    Price: High to Low
                  </option>

                  <option>
                    Most Viewed
                  </option>

                  <option>
                    Most Saved
                  </option>

                </select>

              </div>

            </div>

            {loading ? (

              <div className="rounded-[24px] border border-black/5 bg-white p-12 text-center">

                <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />

                <p className="mt-4 text-sm font-semibold">
                  Loading marketplace...
                </p>

              </div>

            ) : filteredProducts.length ===
              0 ? (

              <div className="rounded-[24px] border border-black/5 bg-white p-12 text-center">

                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
                  🔍
                </div>

                <h2 className="mt-5 text-xl font-black">
                  No products found
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#777777]">
                  Try changing your search or filters.
                </p>

                <button
                  type="button"
                  onClick={
                    clearFilters
                  }
                  className="mt-6 rounded-xl bg-[#ff5a2a] px-5 py-3 text-xs font-bold text-white"
                >
                  Clear Filters
                </button>

              </div>

            ) : (

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

                {filteredProducts.map(
                  (
                    product
                  ) => (

                    <ProductCard
                      key={
                        product.id
                      }
                      product={
                        product
                      }
                      imageUrl={
                        imageUrls[
                          product.id
                        ]
                      }
                      saved={savedProducts.includes(
                        product.id
                      )}
                      saving={
                        savingProductId ===
                        product.id
                      }
                      onSave={() =>
                        toggleSaved(
                          product.id
                        )
                      }
                    />

                  )
                )}

              </div>

            )}

          </section>

        </div>

      </div>

      {/* MOBILE FILTERS */}

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 lg:hidden">

          <div className="absolute bottom-0 left-0 right-0 max-h-[90vh] overflow-y-auto rounded-t-[28px] bg-white">

            <div className="sticky top-0 flex items-center justify-between border-b border-black/5 bg-white px-5 py-5">

              <h2 className="text-xl font-black">
                Filters
              </h2>

              <button
                type="button"
                onClick={() =>
                  setMobileFiltersOpen(
                    false
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f7f7f5]"
              >
                ×
              </button>

            </div>

            <div className="p-5">

              <FilterContent
                {...filterProps}
              />

              <button
                type="button"
                onClick={() =>
                  setMobileFiltersOpen(
                    false
                  )
                }
                className="mt-6 w-full rounded-xl bg-[#ff5a2a] py-4 text-sm font-bold text-white"
              >
                Show Results
              </button>

              <button
                type="button"
                onClick={() => {
                  clearFilters();
                  setMobileFiltersOpen(
                    false
                  );
                }}
                className="mt-3 w-full rounded-xl border border-black/10 py-3.5 text-xs font-bold"
              >
                Clear Filters
              </button>

            </div>

          </div>

        </div>
      )}

      {/* FOOTER */}

      <footer className="mt-16 border-t border-black/5 bg-white">

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">

          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">

            <div>

              <a
                href={
                  loggedIn
                    ? "/buyer"
                    : "/"
                }
                className="flex items-center gap-2"
              >

                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff5a2a] text-lg font-black text-white">
                  M
                </div>

                <span className="text-xl font-black">
                  MARK
                  <span className="text-[#ff5a2a]">
                    IT
                  </span>
                </span>

              </a>

              <p className="mt-2 text-xs text-[#999999]">
                Sierra Leone&apos;s marketplace.
              </p>

            </div>

            <div className="flex gap-5 text-xs font-semibold text-[#777777]">

              <a
                href="/terms"
                className="hover:text-[#ff5a2a]"
              >
                Terms
              </a>

              <a
                href="/privacy"
                className="hover:text-[#ff5a2a]"
              >
                Privacy
              </a>

              <a
                href="/signup/seller"
                className="hover:text-[#ff5a2a]"
              >
                Sell on MARKIT
              </a>

            </div>

          </div>

        </div>

      </footer>

    </main>
  );
}

/* ============================================================
   FILTERS
============================================================ */

function FilterContent({
  categories,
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
  locations,
  conditions,
}: {
  categories: string[];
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
  locations: string[];
  conditions: string[];
}) {
  return (
    <div className="mt-5 space-y-6">

      <FilterSelect
        label="Category"
        value={
          selectedCategory
        }
        onChange={
          setSelectedCategory
        }
        options={
          categories
        }
      />

      <FilterSelect
        label="Location"
        value={
          selectedLocation
        }
        onChange={
          setSelectedLocation
        }
        options={
          locations
        }
      />

      <FilterSelect
        label="Condition"
        value={
          selectedCondition
        }
        onChange={
          setSelectedCondition
        }
        options={
          conditions
        }
      />

      <div>

        <p className="text-xs font-bold">
          Price Range
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">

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
                event.target
                  .value
              )
            }
            placeholder="Min"
            className="h-11 rounded-xl border border-black/10 px-3 text-xs outline-none focus:border-[#ff5a2a]"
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
                event.target
                  .value
              )
            }
            placeholder="Max"
            className="h-11 rounded-xl border border-black/10 px-3 text-xs outline-none focus:border-[#ff5a2a]"
          />

        </div>

        <p className="mt-2 text-[9px] text-[#999999]">
          Prices are in SLE.
        </p>

      </div>

    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (
    value: string
  ) => void;
  options: string[];
}) {
  return (
    <div>

      <label className="text-xs font-bold">
        {label}
      </label>

      <select
        value={
          value
        }
        onChange={(
          event
        ) =>
          onChange(
            event.target
              .value
          )
        }
        className="mt-3 h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-xs font-semibold outline-none focus:border-[#ff5a2a]"
      >

        {options.map(
          (
            option
          ) => (

            <option
              key={
                option
              }
              value={
                option
              }
            >
              {
                option
              }
            </option>

          )
        )}

      </select>

    </div>
  );
}

/* ============================================================
   PRODUCT CARD
============================================================ */

function ProductCard({
  product,
  imageUrl,
  saved,
  saving,
  onSave,
}: {
  product: MarketplaceProduct;
  imageUrl?: string;
  saved: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <article className="group overflow-hidden rounded-[24px] border border-black/5 bg-white transition hover:-translate-y-1 hover:shadow-xl">

      <div className="relative h-64 overflow-hidden bg-[#eee9e3]">

        {imageUrl ? (

          <img
            src={
              imageUrl
            }
            alt={
              product.name
            }
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />

        ) : (

          <div className="flex h-full items-center justify-center text-5xl">
            🛍️
          </div>

        )}

        <button
          type="button"
          onClick={
            onSave
          }
          disabled={
            saving
          }
          aria-label={
            saved
              ? "Remove from saved"
              : "Save product"
          }
          className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur transition ${
            saved
              ? "bg-[#ff5a2a] text-white"
              : "bg-white/90 text-[#555555]"
          } ${
            saving
              ? "cursor-not-allowed opacity-60"
              : "hover:scale-105"
          }`}
        >
          {saving
            ? "..."
            : saved
              ? "♥"
              : "♡"}
        </button>

        {product.seller
          ?.is_verified && (

          <span className="absolute left-3 top-3 rounded-full bg-[#111111] px-3 py-1.5 text-[9px] font-bold text-white">
            ✓ VERIFIED SELLER
          </span>

        )}

        <div className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[9px] font-bold text-[#555555]">
          {
            product.condition
          }
        </div>

      </div>

      <div className="p-5">

        <div className="flex items-start justify-between gap-3">

          <div className="min-w-0">

            <a
              href={`/product/${product.slug}`}
              className="block truncate text-base font-black hover:text-[#ff5a2a]"
            >
              {
                product.name
              }
            </a>

            <p className="mt-1 text-xs text-[#999999]">
              {
                product.category
                  ?.name ||
                "Marketplace"
              }
            </p>

          </div>

          <span className="shrink-0 text-base font-black text-[#ff5a2a]">
            {
              formatProductPrice(
                product
              )
            }
          </span>

        </div>

        <p className="mt-4 line-clamp-2 text-xs leading-5 text-[#777777]">
          {
            product.description ||
            "No description provided."
          }
        </p>

        <div className="mt-5 flex items-center justify-between border-t border-black/5 pt-4">

          <div className="min-w-0">

            <a
              href={getSellerStorefrontUrl(
                product.seller_id,
                product.seller?.business_name
              )}
              className="block truncate text-xs font-bold transition hover:text-[#ff5a2a]"
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              {
                product.seller
                  ?.business_name ||
                "MARKIT Seller"
              }
            </a>

            <p className="mt-1 text-[10px] text-[#999999]">
              📍{" "}
              {
                product.location
              }
            </p>

          </div>

          <div className="text-right">

            <p className="text-[10px] text-[#999999]">
              {
                formatNumber(
                  product.views_count
                )
              }{" "}
              views
            </p>

            <p className="mt-1 text-[10px] text-[#999999]">
              {
                formatNumber(
                  product.saves_count
                )
              }{" "}
              saves
            </p>

          </div>

        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">

          <a
            href={`/product/${product.slug}`}
            className="rounded-xl border border-black/10 py-3 text-center text-xs font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
          >
            View
          </a>

          <a
            href={`/product/${product.slug}`}
            className="rounded-xl bg-[#111111] py-3 text-center text-xs font-bold text-white transition hover:bg-[#ff5a2a]"
          >
            Contact Seller
          </a>

        </div>

      </div>

    </article>
  );
}

/* ============================================================
   HELPERS
============================================================ */

function getProductImage(
  product: MarketplaceProduct
): string | undefined {
  if (
    !product.product_images ||
    product.product_images.length ===
      0
  ) {
    return undefined;
  }

  const image =
    [
      ...product.product_images,
    ].sort(
      (a, b) =>
        Number(
          b.is_cover
        ) -
          Number(
            a.is_cover
          ) ||
        a.sort_order -
          b.sort_order
    )[0];

  return image?.storage_path;
}

function getSellerStorefrontUrl(
  sellerId: string,
  businessName:
    | string
    | null
    | undefined
) {
  const slug =
    createSellerSlug(
      businessName
    );

  return slug
    ? `/shops/${slug}`
    : `/shops/${sellerId}`;
}

function createSellerSlug(
  businessName:
    | string
    | null
    | undefined
) {
  if (!businessName) {
    return "";
  }

  return businessName
    .toLowerCase()
    .trim()
    .replace(
      /[^a-z0-9\s-]/g,
      ""
    )
    .replace(
      /\s+/g,
      "-"
    )
    .replace(
      /-+/g,
      "-"
    );
}

function formatProductPrice(
  product: MarketplaceProduct
) {
  return `${product.currency || "SLE"} ${new Intl.NumberFormat(
    "en-US",
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }
  ).format(
    Number(
      product.price || 0
    )
  )}`;
}

function formatNumber(
  value: number
) {
  return new Intl.NumberFormat(
    "en-US"
  ).format(
    Number(
      value || 0
    )
  );
}