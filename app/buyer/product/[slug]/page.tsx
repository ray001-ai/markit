"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "next/navigation";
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
  business_category: string | null;
  business_description: string | null;
  is_verified: boolean;
  seller_status: string;
};

type Category = {
  id: string;
  name: string;
};

type BuyerProfile = {
  full_name: string | null;
  avatar_url: string | null;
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
  updated_at: string;
  seller: Seller | null;
  category: Category | null;
  product_images: ProductImage[];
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

function formatDate(
  date: string
) {
  const value =
    new Date(date);

  if (
    Number.isNaN(
      value.getTime()
    )
  ) {
    return "Unknown date";
  }

  return value.toLocaleDateString(
    "en-SL",
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  );
}

function normalizeWhatsAppNumber(
  phone: string
) {
  let value = phone
    .trim()
    .replace(
      /[^\d+]/g,
      ""
    );

  /*
   * Sierra Leone:
   *
   * 076123456
   *     ↓
   * 23276123456
   *
   * +23276123456
   *     ↓
   * 23276123456
   */

  if (
    value.startsWith("+")
  ) {
    value =
      value.slice(1);
  }

  if (
    value.startsWith("00")
  ) {
    value =
      value.slice(2);
  }

  if (
    value.startsWith("0")
  ) {
    value =
      `232${value.slice(1)}`;
  }

  /*
   * If the number already uses the Sierra Leone
   * country code, leave it unchanged.
   */
  if (
    value.startsWith("232")
  ) {
    return value;
  }

  /*
   * For numbers already stored internationally,
   * return them as entered.
   */
  return value;
}

function buildWhatsAppLink(
  phone: string,
  product: Product
) {
  const number =
    normalizeWhatsAppNumber(
      phone
    );

  const message =
    `Hello, I'm interested in "${product.name}" on MARKIT. Is it still available?`;

  return `https://wa.me/${number}?text=${encodeURIComponent(
    message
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

export default function BuyerProductPage() {
  const params =
    useParams();

  const rawSlug =
    params?.slug;

  const slug =
    typeof rawSlug ===
    "string"
      ? rawSlug
      : Array.isArray(
          rawSlug
        )
        ? rawSlug[0]
        : undefined;

  const supabase =
    createClient();

  const [product, setProduct] =
    useState<Product | null>(
      null
    );

  const [imageUrls, setImageUrls] =
    useState<
      Record<
        string,
        string
      >
    >({});

  const [selectedImageIndex, setSelectedImageIndex] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [saved, setSaved] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [userId, setUserId] =
    useState<string | null>(
      null
    );

  const [profile, setProfile] =
    useState<BuyerProfile | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!slug) {
      setError(
        "Product slug is missing."
      );
      setLoading(false);
      return;
    }

    loadProduct(slug);
  }, [slug]);

  useEffect(() => {
    if (
      userId &&
      product?.id
    ) {
      loadSavedState(
        userId,
        product.id
      );
    }
  }, [
    userId,
    product?.id,
  ]);

  /*
   * =====================================================
   * AUTH
   * =====================================================
   */

  async function checkAuth() {
    try {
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
        setLoggedIn(false);
        setUserId(null);
        setProfile(null);
        return;
      }

      setLoggedIn(true);
      setUserId(user.id);

      const {
        data: profileData,
        error: profileError,
      } =
        await supabase
          .from("profiles")
          .select(
            "full_name, avatar_url"
          )
          .eq(
            "id",
            user.id
          )
          .maybeSingle();

      if (profileError) {
        console.error(
          "Buyer profile loading error:",
          profileError
        );
        setProfile(null);
      } else {
        setProfile(
          (profileData as BuyerProfile | null) ||
            null
        );
      }
    } catch (err) {
      console.error(
        "Buyer auth check error:",
        err
      );

      setLoggedIn(false);
      setUserId(null);
      setProfile(null);
    }
  }

  /*
   * =====================================================
   * LOAD SAVED STATE
   * =====================================================
   */

  async function loadSavedState(
    currentUserId: string,
    productId: string
  ) {
    try {
      const {
        data,
        error: savedError,
      } =
        await supabase
          .from(
            "saved_products"
          )
          .select("id")
          .eq(
            "user_id",
            currentUserId
          )
          .eq(
            "product_id",
            productId
          )
          .maybeSingle();

      if (savedError) {
        console.error(
          "Saved state error:",
          savedError
        );
        return;
      }

      setSaved(
        Boolean(data)
      );
    } catch (err) {
      console.error(
        "Saved state loading error:",
        err
      );
    }
  }

  /*
   * =====================================================
   * LOAD PRODUCT
   * =====================================================
   */

  async function loadProduct(
    productSlug: string
  ) {
    try {
      setLoading(true);
      setError("");

      /*
       * PRODUCT
       */

      const {
        data: productRow,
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
              created_at,
              updated_at,
              product_images (
                id,
                product_id,
                storage_path,
                sort_order,
                is_cover
              )
            `
          )
          .eq(
            "slug",
            productSlug
          )
          .eq(
            "status",
            "active"
          )
          .maybeSingle();

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      if (!productRow) {
        throw new Error(
          "This product is no longer available."
        );
      }

      /*
       * SELLER
       */

      const {
        data: sellerRow,
        error: sellerError,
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
              business_category,
              business_description,
              is_verified,
              seller_status
            `
          )
          .eq(
            "id",
            productRow.seller_id
          )
          .eq(
            "seller_status",
            "active"
          )
          .maybeSingle();

      if (sellerError) {
        throw new Error(
          `Seller loading error: ${sellerError.message}`
        );
      }

      if (!sellerRow) {
        throw new Error(
          "The seller for this product is no longer active."
        );
      }

      /*
       * CATEGORY
       */

      let categoryRow:
        | Category
        | null = null;

      if (
        productRow.category_id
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
            .eq(
              "id",
              productRow.category_id
            )
            .maybeSingle();

        if (categoryError) {
          console.error(
            "Category loading error:",
            categoryError
          );
        } else {
          categoryRow =
            data as Category | null;
        }
      }

      /*
       * SORT IMAGES
       */

      const sortedImages =
        (
          productRow.product_images ??
          []
        ).sort(
          (
            a: ProductImage,
            b: ProductImage
          ) =>
            Number(
              b.is_cover
            ) -
              Number(
                a.is_cover
              ) ||
            a.sort_order -
              b.sort_order
        );

      /*
       * BUILD PRODUCT
       */

      const loadedProduct: Product =
        {
          ...productRow,

          price:
            Number(
              productRow.price
            ),

          views_count:
            Number(
              productRow.views_count
            ) || 0,

          saves_count:
            Number(
              productRow.saves_count
            ) || 0,

          seller:
            sellerRow as Seller,

          category:
            categoryRow,

          product_images:
            sortedImages,
        };

      setProduct(
        loadedProduct
      );

      /*
       * LOAD IMAGE URLS
       */

      const urls: Record<
        string,
        string
      > = {};

      for (
        const image of sortedImages
      ) {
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
          urls[
            image.id
          ] =
            publicUrlData.publicUrl;
        }
      }

      setImageUrls(
        urls
      );

      /*
       * =====================================================
       * PRODUCT VIEW TRACKING
       * =====================================================
       *
       * Record the view in product_views. The database trigger
       * attached to product_views increments products.views_count.
       *
       * A sessionStorage marker prevents repeated refreshes of
       * the same product in one browser session from creating
       * multiple views.
       */

      const viewKey =
        `markit:viewed:${productRow.id}`;

      const alreadyViewed =
        sessionStorage.getItem(viewKey);

      if (!alreadyViewed) {
        const {
          data: {
            user: currentUser,
          },
        } = await supabase.auth.getUser();

        const {
          error: viewInsertError,
        } = await supabase
          .from("product_views")
          .insert({
            product_id:
              productRow.id,
            viewer_id:
              currentUser?.id ?? null,
          });

        if (viewInsertError) {
          console.error(
            "Product view tracking error:",
            viewInsertError
          );
        } else {
          sessionStorage.setItem(
            viewKey,
            "1"
          );
        }
      }

    } catch (err) {
      console.error(
        "Product page loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load this product."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * =====================================================
   * SAVE / UNSAVE
   * =====================================================
   */

  async function toggleSaved() {
    if (!product) {
      return;
    }

    if (!loggedIn) {
      window.location.href =
        `/login?next=${encodeURIComponent(
          window.location.pathname
        )}`;

      return;
    }

    if (!userId) {
      return;
    }

    try {
      setSaving(true);
      setError("");

      if (saved) {
        const {
          error: deleteError,
        } =
          await supabase
            .from(
              "saved_products"
            )
            .delete()
            .eq(
              "user_id",
              userId
            )
            .eq(
              "product_id",
              product.id
            );

        if (deleteError) {
          throw deleteError;
        }

        setSaved(false);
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
                userId,
              product_id:
                product.id,
            });

        if (insertError) {
          throw insertError;
        }

        setSaved(true);
      }
    } catch (err) {
      console.error(
        "Save product error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update saved products."
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * =====================================================
   * IMAGE DATA
   * =====================================================
   */

  const images =
    useMemo(() => {
      if (!product) {
        return [];
      }

      return product.product_images
        .filter(
          (image) =>
            Boolean(
              imageUrls[
                image.id
              ]
            )
        )
        .map(
          (image) => ({
            id: image.id,
            url:
              imageUrls[
                image.id
              ],
          })
        );
    }, [
      product,
      imageUrls,
    ]);

  const selectedImage =
    images[
      selectedImageIndex
    ] ?? images[0];

  /*
   * =====================================================
   * CONTACT NUMBER
   * =====================================================
   */

  const sellerPhone =
    product?.contact_phone ||
    product?.seller
      ?.business_phone ||
    "";

  const whatsappLink =
    product &&
    sellerPhone
      ? buildWhatsAppLink(
          sellerPhone,
          product
        )
      : null;

  /*
   * =====================================================
   * LOADING
   * =====================================================
   */

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-[76px] max-w-7xl items-center px-5 sm:px-8 lg:px-10">

            <Link
              href="/buyer"
              className="text-xl font-black tracking-[-0.05em]"
            >
              MARK
              <span className="text-[#ff5a2a]">
                IT
              </span>
            </Link>

          </div>

        </header>

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">

          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">

            <div className="aspect-square animate-pulse rounded-3xl bg-[#e9e8e6]" />

            <div className="space-y-5">

              <div className="h-4 w-24 animate-pulse rounded bg-[#e9e8e6]" />

              <div className="h-10 w-4/5 animate-pulse rounded bg-[#e9e8e6]" />

              <div className="h-8 w-1/3 animate-pulse rounded bg-[#e9e8e6]" />

              <div className="h-32 animate-pulse rounded-2xl bg-[#e9e8e6]" />

              <div className="h-14 animate-pulse rounded-xl bg-[#e9e8e6]" />

            </div>

          </div>

        </div>

      </main>
    );
  }

  /*
   * =====================================================
   * ERROR / NOT FOUND
   * =====================================================
   */

  if (
    error ||
    !product
  ) {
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

        <div className="flex min-h-[70vh] items-center justify-center px-5">

          <div className="max-w-md text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-2xl font-black shadow-sm">
              ?
            </div>

            <h1 className="mt-6 text-2xl font-black">
              Product unavailable
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#777777]">
              {error ||
                "This product could not be found or is no longer available."}
            </p>

            <Link
              href="/buyer"
              className="mt-6 inline-flex rounded-xl bg-[#ff5a2a] px-6 py-3 text-xs font-black text-white transition hover:bg-[#ef4d20]"
            >
              Back to Marketplace
            </Link>

          </div>

        </div>

      </main>
    );
  }

  /*
   * =====================================================
   * PAGE
   * =====================================================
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
            href="/buyer/saved"
            className="hidden h-10 items-center justify-center rounded-xl border border-black/5 bg-[#f7f7f5] px-4 text-xs font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a] sm:flex"
          >
            Saved
          </Link>
{loggedIn ? (
            <Link
              href="/buyer/account"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]"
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
              className="rounded-xl bg-[#111111] px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
            >
              Log in
            </Link>
          )}

        </div>

      </header>

      {/* =================================================
       * BREADCRUMB
       * ================================================= */}

      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8 lg:px-10">

        <div className="flex flex-wrap items-center gap-2 text-[9px] font-bold text-[#999999]">

          <Link
            href="/buyer"
            className="hover:text-[#ff5a2a]"
          >
            Marketplace
          </Link>

          <span>
            /
          </span>

          {product.category && (
            <>
              <span>
                {product.category.name}
              </span>

              <span>
                /
              </span>
            </>
          )}

          <span className="max-w-[220px] truncate text-[#555555]">
            {product.name}
          </span>

        </div>

      </div>

      {/* =================================================
       * PRODUCT
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-7 sm:px-8 lg:px-10">

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">

          {/* =================================================
           * GALLERY
           * ================================================= */}

          <div>

            <div className="relative overflow-hidden rounded-3xl bg-white">

              <div className="aspect-square">

                {selectedImage ? (
                  <img
                    src={
                      selectedImage.url
                    }
                    alt={
                      product.name
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#ecebea]">

                    <div className="text-center">

                      <div className="text-5xl font-black text-[#aaaaaa]">
                        ◇
                      </div>

                      <p className="mt-2 text-[10px] font-bold text-[#999999]">
                        No product image
                      </p>

                    </div>

                  </div>
                )}

              </div>

              {product.condition && (
                <div className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider">
                  {product.condition}
                </div>
              )}

            </div>

            {/* THUMBNAILS */}

            {images.length >
              1 && (
              <div className="mt-4 grid grid-cols-5 gap-3">

                {images
                  .slice(0, 5)
                  .map(
                    (
                      image,
                      index
                    ) => (
                      <button
                        key={
                          image.id
                        }
                        type="button"
                        onClick={() =>
                          setSelectedImageIndex(
                            index
                          )
                        }
                        className={`overflow-hidden rounded-xl border-2 bg-white transition ${
                          selectedImageIndex ===
                          index
                            ? "border-[#ff5a2a]"
                            : "border-transparent"
                        }`}
                      >

                        <div className="aspect-square">

                          <img
                            src={
                              image.url
                            }
                            alt=""
                            className="h-full w-full object-cover"
                          />

                        </div>

                      </button>
                    )
                  )}

              </div>
            )}

          </div>

          {/* =================================================
           * DETAILS
           * ================================================= */}

          <div>

            <div className="flex items-start justify-between gap-4">

              <div className="min-w-0">

                {product.category && (
                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                    {
                      product.category.name
                    }
                  </p>
                )}

                <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
                  {product.name}
                </h1>

              </div>

              <button
                type="button"
                onClick={
                  toggleSaved
                }
                disabled={
                  saving
                }
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition ${
                  saved
                    ? "border-[#ff5a2a] bg-[#fff0eb] text-[#ff5a2a]"
                    : "border-black/10 bg-white text-[#555555] hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
                }`}
                aria-label={
                  saved
                    ? "Remove from saved"
                    : "Save product"
                }
              >
                {saved
                  ? "♥"
                  : "♡"}
              </button>

            </div>

            {/* PRICE */}

            <div className="mt-6">

              <p className="text-3xl font-black tracking-[-0.04em]">
                {formatMoney(
                  product.price,
                  product.currency
                )}
              </p>

              {product.price_type ===
                "negotiable" && (
                <p className="mt-1 text-[10px] font-black text-[#ff5a2a]">
                  Price is negotiable
                </p>
              )}

            </div>

            {/* QUICK INFORMATION */}

            <div className="mt-6 grid grid-cols-2 gap-3">

              <DetailCard
                label="Condition"
                value={
                  product.condition ||
                  "Not specified"
                }
              />

              <DetailCard
                label="Location"
                value={
                  product.location ||
                  "Not specified"
                }
              />

              <DetailCard
                label="Delivery"
                value={
                  product.delivery_available
                    ? "Available"
                    : "Not available"
                }
              />

              <DetailCard
                label="Listed"
                value={formatDate(
                  product.created_at
                )}
              />

            </div>

            {/* DESCRIPTION */}

            <div className="mt-6 rounded-2xl border border-black/5 bg-white p-5">

              <h2 className="text-xs font-black uppercase tracking-wider text-[#999999]">
                Description
              </h2>

              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#555555]">
                {product.description?.trim() ||
                  "The seller has not provided a description for this product."}
              </p>

            </div>

            {/* CONTACT */}

            <div className="mt-5 rounded-2xl border border-[#dcefe4] bg-[#f5fbf7] p-5">

              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#16734a]">
                Contact Seller
              </p>

              <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

                <div>

                  <p className="text-sm font-black">
                    Message privately on WhatsApp
                  </p>

                  <p className="mt-1 text-[10px] leading-5 text-[#777777]">
                    Contact the seller directly about this specific product.
                  </p>

                  {sellerPhone && (
                    <p className="mt-2 text-xs font-bold text-[#555555]">
                      {sellerPhone}
                    </p>
                  )}

                </div>

                {whatsappLink ? (
                  <a
                    href={
                      whatsappLink
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#16734a] px-5 py-3.5 text-xs font-black text-white transition hover:bg-[#125d3c]"
                  >
                    Message on WhatsApp
                  </a>
                ) : (
                  <span className="rounded-xl bg-[#e9ecea] px-5 py-3.5 text-xs font-black text-[#777777]">
                    No contact number
                  </span>
                )}

              </div>

            </div>

            {/* SELLER CARD */}

            <div className="mt-5 rounded-2xl border border-black/5 bg-white p-5">

              <div className="flex items-center gap-4">

                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#111111]">

                  {product.seller
                    ?.business_logo_url ? (
                    <img
                      src={
                        product
                          .seller
                          .business_logo_url
                      }
                      alt={
                        product
                          .seller
                          .business_name ||
                        "Seller"
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-black text-[#ff5a2a]">
                      {(
                        product.seller
                          ?.business_name ||
                        "S"
                      )
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  )}

                </div>

                <div className="min-w-0 flex-1">

                  <div className="flex items-center gap-2">

                    <p className="truncate text-sm font-black">
                      {
                        product.seller
                          ?.business_name ||
                        "MARKIT Seller"
                      }
                    </p>

                    {product.seller
                      ?.is_verified && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#eaf8f1] text-[8px] font-black text-[#16734a]">
                        ✓
                      </span>
                    )}

                  </div>

                  <p className="mt-1 text-[10px] text-[#999999]">
                    {product.seller
                      ?.business_location ||
                      "Location unavailable"}
                  </p>

                </div>

              </div>

              {product.seller
                ?.business_description && (
                <p className="mt-4 border-t border-black/5 pt-4 text-[10px] leading-5 text-[#777777]">
                  {
                    product.seller
                      .business_description
                  }
                </p>
              )}

            </div>

            {/* NOTICE */}

            <div className="mt-5 rounded-xl bg-[#111111] px-4 py-4">

              <p className="text-[9px] font-black uppercase tracking-wider text-white/40">
                MARKIT Safety
              </p>

              <p className="mt-1 text-[10px] leading-5 text-white/60">
                Never share passwords, PINs, or sensitive banking information with a seller.
                Meet safely and verify the product before making payment.
              </p>

            </div>

          </div>

        </div>

      </section>

      {/* =================================================
       * BACK TO MARKETPLACE
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 pb-12 sm:px-8 lg:px-10">

        <Link
          href="/buyer"
          className="inline-flex items-center gap-2 text-xs font-black text-[#777777] hover:text-[#ff5a2a]"
        >
          ← Back to Marketplace
        </Link>

      </section>

      {/* =================================================
       * MOBILE WHATSAPP ACTION
       * ================================================= */}

      {whatsappLink && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-black/5 bg-white/95 p-3 backdrop-blur lg:hidden">

          <a
            href={
              whatsappLink
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center rounded-xl bg-[#16734a] py-3.5 text-xs font-black text-white"
          >
            Message Seller on WhatsApp
          </a>

        </div>
      )}

    </main>
  );
}

/* ========================================================
 * DETAIL CARD
 * ======================================================== */

function DetailCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-white p-4">

      <p className="text-[9px] font-bold uppercase tracking-wider text-[#aaaaaa]">
        {label}
      </p>

      <p className="mt-1 text-xs font-black text-[#333333]">
        {value}
      </p>

    </div>
  );
}