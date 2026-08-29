"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "next/navigation";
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

type ProductImage = {
  id: string;
  storage_path: string;
  is_cover: boolean;
  sort_order: number;
};

type Product = {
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
  product_images: ProductImage[];
};

type Category = {
  id: string;
  name: string;
};

export default function SellerStorefrontPage() {
  const params = useParams();

  const rawSlug = params?.slug;

  const slug =
    typeof rawSlug === "string"
      ? rawSlug
      : Array.isArray(rawSlug)
        ? rawSlug[0]
        : undefined;

  const [seller, setSeller] =
    useState<Seller | null>(null);

  const [products, setProducts] =
    useState<Product[]>([]);

  const [categories, setCategories] =
    useState<Category[]>([]);

  const [imageUrls, setImageUrls] =
    useState<Record<string, string>>({});

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [activeCategory, setActiveCategory] =
    useState("All");

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [savedProducts, setSavedProducts] =
    useState<string[]>([]);

  const [savingProductId, setSavingProductId] =
    useState<string | null>(null);

  const supabase =
    createClient();

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!slug) {
      setError(
        "Seller URL is missing."
      );
      setLoading(false);
      return;
    }

    loadStorefront(slug);
  }, [slug]);

  async function checkAuth() {
    try {
      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      setLoggedIn(
        Boolean(user)
      );
    } catch (err) {
      console.error(
        "Storefront auth check error:",
        err
      );

      setLoggedIn(false);
    }
  }

  async function loadStorefront(
    sellerSlug: string
  ) {
    setLoading(true);
    setError("");

    try {
      /*
       * ======================================================
       * LOAD ALL SELLERS
       * ======================================================
       *
       * We intentionally do not query:
       *
       * .eq("id", sellerSlug).maybeSingle()
       *
       * because that lookup is what was producing the
       * "Seller ID lookup error: {}" problem.
       *
       * Instead we load the seller records and match locally
       * by either:
       *
       * 1. exact seller UUID
       * 2. generated business-name slug
       */

      const {
        data: sellerRows,
        error: sellerError,
      } =
        await supabase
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
          `);

      if (sellerError) {
        throw new Error(
          `Seller loading error: ${sellerError.message}`
        );
      }

      const sellers =
        (sellerRows ??
          []) as Seller[];

      /*
       * Try exact seller UUID first.
       */

      let matchedSeller =
        sellers.find(
          (
            sellerItem
          ) =>
            sellerItem.id ===
            sellerSlug
        ) ?? null;

      /*
       * If UUID wasn't used, try business-name slug.
       */

      if (
        !matchedSeller
      ) {
        matchedSeller =
          sellers.find(
            (
              sellerItem
            ) =>
              createSellerSlug(
                sellerItem.business_name
              ) ===
              sellerSlug
          ) ?? null;
      }

      if (
        !matchedSeller
      ) {
        throw new Error(
          `Seller storefront not found for "${sellerSlug}".`
        );
      }

      setSeller(
        matchedSeller
      );

      /*
       * ======================================================
       * LOAD SELLER PRODUCTS
       * ======================================================
       */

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
              id,
              storage_path,
              is_cover,
              sort_order
            )
          `)
          .eq(
            "seller_id",
            matchedSeller.id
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

      const loadedProducts =
        (productRows ??
          []) as Product[];

      setProducts(
        loadedProducts
      );

      /*
       * ======================================================
       * LOAD CATEGORIES
       * ======================================================
       */

      const categoryIds =
        Array.from(
          new Set(
            loadedProducts
              .map(
                (
                  product
                ) =>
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

      if (
        categoryIds.length >
        0
      ) {
        const {
          data: categoryRows,
          error: categoryError,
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
            );

        if (categoryError) {
          console.error(
            "Storefront category loading error:",
            categoryError
          );
        } else {
          setCategories(
            (categoryRows ??
              []) as Category[]
          );
        }
      } else {
        setCategories([]);
      }

      /*
       * ======================================================
       * LOAD PRODUCT IMAGES
       * ======================================================
       */

      loadProductImages(
        loadedProducts
      );

      /*
       * ======================================================
       * LOAD SAVED PRODUCTS
       * ======================================================
       */

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (user) {
        setLoggedIn(true);

        await loadSavedProducts(
          user.id
        );
      }
    } catch (err) {
      console.error(
        "Storefront loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this storefront."
      );
    } finally {
      setLoading(false);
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

      setSavedProducts(
        (
          data ??
          []
        ).map(
          (
            item: {
              product_id: string;
            }
          ) =>
            item.product_id
        )
      );
    } catch (err) {
      console.error(
        "Saved products loading error:",
        err
      );
    }
  }

  function loadProductImages(
    productList: Product[]
  ) {
    const urls: Record<
      string,
      string
    > = {};

    for (
      const product of productList
    ) {
      const image =
        getCoverImage(
          product
        );

      if (
        !image?.storage_path
      ) {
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
            image.storage_path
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

  async function toggleSaved(
    productId: string
  ) {
    if (
      savingProductId ===
      productId
    ) {
      return;
    }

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

      const isSaved =
        savedProducts.includes(
          productId
        );

      if (
        isSaved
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
          (
            current
          ) =>
            current.filter(
              (
                id
              ) =>
                id !==
                productId
            )
        );

        const currentProduct =
          products.find(
            (
              product
            ) =>
              product.id ===
              productId
          );

        if (currentProduct) {
          const newCount =
            Math.max(
              0,
              Number(
                currentProduct.saves_count ||
                  0
              ) - 1
            );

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

          setProducts(
            (
              current
            ) =>
              current.map(
                (
                  product
                ) =>
                  product.id ===
                  productId
                    ? {
                        ...product,
                        saves_count:
                          newCount,
                      }
                    : product
              )
          );
        }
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

        if (
          insertError &&
          insertError.code !==
            "23505"
        ) {
          throw new Error(
            `Unable to save product: ${insertError.message}`
          );
        }

        setSavedProducts(
          (
            current
          ) =>
            current.includes(
              productId
            )
              ? current
              : [
                  ...current,
                  productId,
                ]
        );

        const currentProduct =
          products.find(
            (
              product
            ) =>
              product.id ===
              productId
          );

        if (currentProduct) {
          const newCount =
            Number(
              currentProduct.saves_count ||
                0
            ) + 1;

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

          setProducts(
            (
              current
            ) =>
              current.map(
                (
                  product
                ) =>
                  product.id ===
                  productId
                    ? {
                        ...product,
                        saves_count:
                          newCount,
                      }
                    : product
              )
          );
        }
      }
    } catch (err) {
      console.error(
        "Storefront save error:",
        err
      );
    } finally {
      setSavingProductId(
        null
      );
    }
  }

  const categoryNames =
    useMemo(() => {
      return [
        "All",
        ...categories.map(
          (
            category
          ) =>
            category.name
        ),
      ];
    }, [
      categories,
    ]);

  const visibleProducts =
    useMemo(() => {
      const normalizedSearch =
        search
          .trim()
          .toLowerCase();

      return products.filter(
        (
          product
        ) => {
          const categoryName =
            categories.find(
              (
                category
              ) =>
                category.id ===
                product.category_id
            )?.name ||
            "";

          const matchesCategory =
            activeCategory ===
              "All" ||
            categoryName ===
              activeCategory;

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

          return (
            matchesCategory &&
            matchesSearch
          );
        }
      );
    }, [
      products,
      categories,
      activeCategory,
      search,
    ]);

  const totalViews =
    products.reduce(
      (
        total,
        product
      ) =>
        total +
        Number(
          product.views_count ||
            0
        ),
      0
    );

  const totalSaves =
    products.reduce(
      (
        total,
        product
      ) =>
        total +
        Number(
          product.saves_count ||
            0
        ),
      0
    );

  function contactWhatsApp() {
    if (
      !seller?.business_phone
    ) {
      return;
    }

    const cleaned =
      seller.business_phone.replace(
        /[^0-9+]/g,
        ""
      );

    const whatsappNumber =
      cleaned.startsWith(
        "+"
      )
        ? cleaned.slice(
            1
          )
        : cleaned;

    window.open(
      `https://wa.me/${whatsappNumber}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function callSeller() {
    if (
      !seller?.business_phone
    ) {
      return;
    }

    window.location.href =
      `tel:${seller.business_phone}`;
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-20 max-w-7xl items-center px-5 sm:px-8 lg:px-12">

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

          </div>

        </header>

        <div className="flex min-h-[calc(100vh-80px)] items-center justify-center">

          <div className="text-center">

            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />

            <p className="mt-4 text-sm font-semibold">
              Loading storefront...
            </p>

          </div>

        </div>

      </main>
    );
  }

  if (
    error ||
    !seller
  ) {
    return (
      <main className="min-h-screen bg-[#f7f7f5]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-20 max-w-7xl items-center px-5 sm:px-8 lg:px-12">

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

          </div>

        </header>

        <section className="flex min-h-[calc(100vh-80px)] items-center justify-center px-5">

          <div className="w-full max-w-lg rounded-[28px] border border-black/5 bg-white p-8 text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-2xl text-red-500">
              !
            </div>

            <h1 className="mt-5 text-2xl font-black">
              Storefront unavailable
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#777777]">
              {error ||
                "This seller storefront could not be found."}
            </p>

            <a
              href="/browse"
              className="mt-6 inline-block rounded-xl bg-[#ff5a2a] px-6 py-3.5 text-sm font-bold text-white"
            >
              Browse Marketplace
            </a>

          </div>

        </section>

      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] pb-24 text-[#111111]">

      <header className="sticky top-0 z-50 border-b border-black/5 bg-white/95 backdrop-blur">

        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">

          <div className="flex h-20 items-center justify-between">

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

            <div className="flex items-center gap-3">

              <a
                href="/browse"
                className="hidden rounded-full border border-black/10 px-5 py-2.5 text-xs font-bold sm:block"
              >
                Browse
              </a>

              {loggedIn ? (

                <a
                  href="/buyer/account"
                  className="rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white"
                >
                  My Account
                </a>

              ) : (

                <a
                  href="/login"
                  className="rounded-full bg-[#ff5a2a] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Log in
                </a>

              )}

            </div>

          </div>

        </div>

      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12">

        <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-[#777777]">

          <a
            href="/browse"
            className="font-semibold hover:text-[#ff5a2a]"
          >
            Marketplace
          </a>

          <span>/</span>

          <span className="font-semibold text-[#111111]">
            {seller.business_name ||
              "Seller"}
          </span>

        </div>

        <section className="overflow-hidden rounded-[30px] bg-[#111111] text-white">

          <div className="relative px-6 py-8 sm:px-8 sm:py-10 lg:px-10">

            <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-[#ff5a2a]/25 blur-3xl" />

            <div className="relative flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">

              <div className="flex items-start gap-5">

                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[24px] bg-[#ff5a2a] text-3xl font-black text-white shadow-xl">

                  {seller.business_logo_url ? (

                    <img
                      src={
                        seller.business_logo_url
                      }
                      alt={
                        seller.business_name ||
                        "Business logo"
                      }
                      className="h-full w-full object-cover"
                    />

                  ) : (

                    getInitial(
                      seller.business_name
                    )

                  )}

                </div>

                <div>

                  <div className="flex flex-wrap items-center gap-2">

                    <h1 className="text-3xl font-black tracking-[-0.04em] sm:text-4xl">
                      {seller.business_name ||
                        "MARKIT Seller"}
                    </h1>

                    {seller.is_verified && (

                      <span className="rounded-full bg-[#ff5a2a] px-3 py-1.5 text-[9px] font-black text-white">
                        ✓ VERIFIED
                      </span>

                    )}

                  </div>

                  {seller.business_category && (

                    <p className="mt-2 text-sm font-semibold text-[#ff7a55]">
                      {
                        seller.business_category
                      }
                    </p>

                  )}

                  {seller.business_location && (

                    <p className="mt-2 text-xs text-white/60">
                      📍{" "}
                      {
                        seller.business_location
                      }
                    </p>

                  )}

                  <p className="mt-4 max-w-2xl text-sm leading-6 text-white/65">
                    {seller.business_description ||
                      "Welcome to this MARKIT seller storefront."}
                  </p>

                </div>

              </div>

              <div className="flex flex-wrap gap-3">

                <button
                  type="button"
                  onClick={
                    contactWhatsApp
                  }
                  disabled={
                    !seller.business_phone
                  }
                  className="rounded-xl bg-[#ff5a2a] px-5 py-3.5 text-xs font-bold text-white transition hover:bg-[#ef4d20] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  WhatsApp
                </button>

                <button
                  type="button"
                  onClick={
                    callSeller
                  }
                  disabled={
                    !seller.business_phone
                  }
                  className="rounded-xl border border-white/15 bg-white/5 px-5 py-3.5 text-xs font-bold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Call Seller
                </button>

              </div>

            </div>

            <div className="relative mt-8 grid gap-3 sm:grid-cols-3">

              <StoreStat
                label="Listings"
                value={formatNumber(
                  products.length
                )}
              />

              <StoreStat
                label="Total Views"
                value={formatNumber(
                  totalViews
                )}
              />

              <StoreStat
                label="Total Saves"
                value={formatNumber(
                  totalSaves
                )}
              />

            </div>

          </div>

        </section>

        <section className="mt-8">

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

            <div className="relative w-full lg:max-w-xl">

              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[#999999]">
                🔍
              </span>

              <input
                type="search"
                value={
                  search
                }
                onChange={(
                  event
                ) =>
                  setSearch(
                    event.target.value
                  )
                }
                placeholder={`Search ${seller.business_name || "this store"}...`}
                className="h-14 w-full rounded-2xl border border-black/5 bg-white pl-12 pr-4 text-sm outline-none transition focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
              />

            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">

              {categoryNames.map(
                (
                  category
                ) => (

                  <button
                    key={
                      category
                    }
                    type="button"
                    onClick={() =>
                      setActiveCategory(
                        category
                      )
                    }
                    className={`shrink-0 rounded-full px-4 py-2.5 text-[10px] font-bold transition ${
                      activeCategory ===
                      category
                        ? "bg-[#111111] text-white"
                        : "border border-black/5 bg-white text-[#777777] hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
                    }`}
                  >
                    {
                      category
                    }
                  </button>

                )
              )}

            </div>

          </div>

        </section>

        <section className="mt-10">

          <div className="mb-5">

            <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
              Store products
            </p>

            <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
              {seller.business_name ||
                "Seller"} products
            </h2>

            <p className="mt-2 text-xs text-[#777777]">
              {visibleProducts.length}{" "}
              {visibleProducts.length ===
              1
                ? "listing"
                : "listings"}{" "}
              available
            </p>

          </div>

          {visibleProducts.length ===
          0 ? (

            <div className="rounded-[28px] border border-black/5 bg-white p-12 text-center">

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
                🛍️
              </div>

              <h3 className="mt-5 text-lg font-black">
                No products found
              </h3>

              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#777777]">
                {search
                  ? "Try a different search term."
                  : "This seller does not have any active listings yet."}
              </p>

            </div>

          ) : (

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

              {visibleProducts.map(
                (
                  product
                ) => (

                  <StoreProductCard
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

        <section className="mt-10 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">

          <div className="rounded-[28px] border border-black/5 bg-white p-6 sm:p-8">

            <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
              About the business
            </p>

            <h2 className="mt-2 text-2xl font-black">
              {seller.business_name ||
                "This seller"}
            </h2>

            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-[#666666]">
              {seller.business_description ||
                "This seller has not added a business description yet."}
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">

              {seller.business_location && (

                <InfoBox
                  label="Location"
                  value={
                    seller.business_location
                  }
                  icon="📍"
                />

              )}

              {seller.business_hours && (

                <InfoBox
                  label="Business Hours"
                  value={
                    seller.business_hours
                  }
                  icon="🕒"
                />

              )}

              <InfoBox
                label="Delivery"
                value={
                  seller.delivery_available
                    ? "Available"
                    : "Not available"
                }
                icon="🚚"
              />

              <InfoBox
                label="Seller Status"
                value={
                  seller.is_verified
                    ? "Verified Seller"
                    : "Seller"
                }
                icon={
                  seller.is_verified
                    ? "✓"
                    : "○"
                }
              />

            </div>

          </div>

          <div className="rounded-[28px] bg-[#111111] p-6 text-white sm:p-8">

            <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
              Contact
            </p>

            <h2 className="mt-2 text-2xl font-black">
              Get in touch
            </h2>

            <div className="mt-6 space-y-4">

              {seller.business_phone && (

                <ContactRow
                  label="Phone"
                  value={
                    seller.business_phone
                  }
                />

              )}

              {seller.business_email && (

                <ContactRow
                  label="Email"
                  value={
                    seller.business_email
                  }
                />

              )}

              {seller.website_url && (

                <ContactRow
                  label="Website"
                  value={
                    seller.website_url
                  }
                />

              )}

            </div>

            <div className="mt-7 space-y-3">

              <button
                type="button"
                onClick={
                  contactWhatsApp
                }
                disabled={
                  !seller.business_phone
                }
                className="w-full rounded-xl bg-[#ff5a2a] px-5 py-3.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Contact on WhatsApp
              </button>

              <button
                type="button"
                onClick={
                  callSeller
                }
                disabled={
                  !seller.business_phone
                }
                className="w-full rounded-xl border border-white/10 bg-white/5 px-5 py-3.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Call Seller
              </button>

            </div>

          </div>

        </section>

        <section className="mt-10 rounded-[28px] bg-[#ff5a2a] p-7 text-white sm:p-9">

          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">

            <div>

              <p className="text-xs font-bold uppercase tracking-wider text-white/70">
                KEEP EXPLORING
              </p>

              <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                Discover more on MARKIT.
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
                Find more products and sellers across Sierra Leone.
              </p>

            </div>

            <a
              href="/browse"
              className="shrink-0 rounded-xl bg-[#111111] px-6 py-4 text-center text-sm font-bold text-white transition hover:bg-white hover:text-[#111111]"
            >
              Browse Marketplace
            </a>

          </div>

        </section>

      </div>

      <footer className="mt-16 border-t border-black/5 bg-white">

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">

          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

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
                href="/browse"
                className="hover:text-[#ff5a2a]"
              >
                Browse
              </a>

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

            </div>

          </div>

        </div>

      </footer>

    </main>
  );
}

function StoreProductCard({
  product,
  imageUrl,
  saved,
  saving,
  onSave,
}: {
  product: Product;
  imageUrl?: string;
  saved: boolean;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <article className="group overflow-hidden rounded-[22px] border border-black/5 bg-white transition duration-200 hover:-translate-y-1 hover:shadow-xl">

      <div className="relative flex h-52 items-center justify-center overflow-hidden bg-[#eee9e3]">

        {imageUrl ? (

          <img
            src={imageUrl}
            alt={
              product.name
            }
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />

        ) : (

          <span className="text-7xl">
            🛍️
          </span>

        )}

        <button
          type="button"
          onClick={
            onSave
          }
          disabled={
            saving
          }
          className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-lg shadow-sm transition ${
            saved
              ? "text-[#ff5a2a]"
              : "text-[#777777]"
          } ${
            saving
              ? "cursor-not-allowed opacity-60"
              : "hover:bg-[#ff5a2a] hover:text-white"
          }`}
        >
          {saving
            ? "..."
            : saved
              ? "♥"
              : "♡"}
        </button>

        <span className="absolute left-3 top-3 rounded-full bg-[#111111] px-3 py-1.5 text-[9px] font-bold text-white">
          ACTIVE
        </span>

      </div>

      <div className="p-4">

        <a
          href={`/product/${product.slug}`}
          className="block truncate font-bold transition hover:text-[#ff5a2a]"
        >
          {
            product.name
          }
        </a>

        <p className="mt-2 text-lg font-black text-[#ff5a2a]">
          {formatProductPrice(
            product
          )}
        </p>

        <p className="mt-2 text-xs text-[#777777]">
          📍{" "}
          {
            product.location
          }
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-black/5 pt-3">

          <div>

            <p className="text-[9px] uppercase tracking-wider text-[#999999]">
              Engagement
            </p>

            <p className="mt-1 text-[10px] font-semibold">
              {formatNumber(
                product.views_count
              )}{" "}
              views •{" "}
              {formatNumber(
                product.saves_count
              )}{" "}
              saves
            </p>

          </div>

          <a
            href={`/product/${product.slug}`}
            className="text-xs font-bold text-[#ff5a2a]"
          >
            View
          </a>

        </div>

      </div>

    </article>
  );
}

function StoreStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4">

      <p className="text-xl font-black">
        {value}
      </p>

      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-white/45">
        {label}
      </p>

    </div>
  );
}

function InfoBox({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: string;
}) {
  return (
    <div className="rounded-2xl bg-[#f7f7f5] p-4">

      <div className="flex items-center gap-2">

        <span className="text-sm text-[#ff5a2a]">
          {icon}
        </span>

        <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
          {label}
        </p>

      </div>

      <p className="mt-2 text-xs font-bold">
        {value}
      </p>

    </div>
  );
}

function ContactRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="border-b border-white/10 pb-3 last:border-b-0">

      <p className="text-[9px] font-bold uppercase tracking-wider text-white/40">
        {label}
      </p>

      <p className="mt-1 break-all text-xs font-semibold text-white">
        {value}
      </p>

    </div>
  );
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

function getCoverImage(
  product: Product
) {
  if (
    !product.product_images ||
    product.product_images.length === 0
  ) {
    return undefined;
  }

  return [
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

function formatProductPrice(
  product: Product
) {
  return `${
    product.currency ||
    "SLE"
  } ${new Intl.NumberFormat(
    "en-US",
    {
      minimumFractionDigits:
        0,
      maximumFractionDigits:
        2,
    }
  ).format(
    Number(
      product.price ||
        0
    )
  )}`;
}

function getInitial(
  value:
    | string
    | null
    | undefined
) {
  if (!value) {
    return "M";
  }

  return value
    .trim()
    .charAt(0)
    .toUpperCase();
}