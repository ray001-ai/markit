"use client";

import {
  useEffect,
  useState,
} from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase";

type ProductImage = {
  id: string;
  storage_path: string;
  is_cover: boolean;
  sort_order: number;
};

type Seller = {
  id: string;
  business_name: string | null;
  business_email: string | null;
  business_phone: string | null;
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
  updated_at: string;
  seller: Seller | null;
  category: Category | null;
  product_images: ProductImage[];
};

type ProductRow = Omit<Product, "seller" | "category">;

export default function ProductDetailsPage() {
  const params = useParams();

  const rawSlug = params?.slug;

  const slug =
    typeof rawSlug === "string"
      ? rawSlug
      : Array.isArray(rawSlug)
        ? rawSlug[0]
        : undefined;

  const [product, setProduct] =
    useState<Product | null>(null);

  const [imageUrls, setImageUrls] =
    useState<Record<string, string>>({});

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

  const [message, setMessage] =
    useState("");

  const [loggedIn, setLoggedIn] =
    useState(false);

  const [userEmail, setUserEmail] =
    useState("");

  const [startingConversation, setStartingConversation] =
    useState(false);

  const supabase =
    createClient();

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

  async function checkAuth() {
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
        setLoggedIn(false);
        setUserEmail("");
        return;
      }

      setLoggedIn(true);

      setUserEmail(
        user.email ?? ""
      );

      if (product?.id) {
        await loadSavedState(
          user.id,
          product.id
        );
      }
    } catch (err) {
      console.error(
        "Product auth check error:",
        err
      );

      setLoggedIn(false);
    }
  }

  async function loadSavedState(
    userId: string,
    productId: string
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
            "id"
          )
          .eq(
            "user_id",
            userId
          )
          .eq(
            "product_id",
            productId
          )
          .maybeSingle();

      if (savedError) {
        console.error(
          "Saved state loading error:",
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

  async function loadProduct(
    productSlug: string
  ) {
    setLoading(true);
    setError("");

    try {
      const {
        data: productRows,
        error:
          productError,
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
            updated_at,
            product_images (
              id,
              storage_path,
              is_cover,
              sort_order
            )
          `)
          .eq(
            "slug",
            productSlug
          )
          .eq(
            "status",
            "active"
          )
          .order(
            "created_at",
            { ascending: false }
          )
          .limit(1);

      if (productError) {
        throw new Error(
          `Product loading error: ${productError.message}`
        );
      }

      const productRecord =
        ((productRows ?? [])[0] as
          | ProductRow
          | undefined);

      if (!productRecord) {
        throw new Error(
          "This product could not be found."
        );
      }

      const {
        data: sellerRow,
        error:
          sellerError,
      } =
        await supabase
          .from("sellers")
          .select(`
            id,
            business_name,
            business_email,
            business_phone,
            business_location,
            is_verified,
            seller_status
          `)
          .eq(
            "id",
            productRecord.seller_id
          )
          .single();

      if (sellerError) {
        throw new Error(
          `Seller loading error: ${sellerError.message}`
        );
      }

      let categoryRow:
        | Category
        | null = null;

      if (
        productRecord.category_id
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
            .eq(
              "id",
              productRecord.category_id
            )
            .single();

        if (categoryError) {
          throw new Error(
            `Category loading error: ${categoryError.message}`
          );
        }

        categoryRow =
          data;
      }

      const sortedImages =
        (
          productRecord.product_images ??
          []
        ).sort(
          (a, b) =>
            Number(
              b.is_cover
            ) -
              Number(
                a.is_cover
              ) ||
            a.sort_order -
              b.sort_order
        );

      const loadedProduct: Product =
        {
          ...productRecord,
          seller:
            sellerRow,
          category:
            categoryRow,
          product_images:
            sortedImages,
        };

      setProduct(
        loadedProduct
      );

      loadProductImages(
        sortedImages
      );

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (user) {
        setLoggedIn(true);

        setUserEmail(
          user.email ?? ""
        );

        await loadSavedState(
          user.id,
          loadedProduct.id
        );
      }

      /*
       * ======================================================
       * PRODUCT VIEW TRACKING
       * ======================================================
       *
       * A product gets at most one recorded view per
       * browser session.
       *
       * We write to product_views first, then update
       * products.views_count.
       */

      const viewKey =
        `markit:viewed:${loadedProduct.id}`;

      const alreadyViewed =
        sessionStorage.getItem(
          viewKey
        );

      if (!alreadyViewed) {
        let viewerId:
          | string
          | null =
          user?.id ?? null;

        /*
         * Record the view.
         */
        const {
          error:
            viewInsertError,
        } =
          await supabase
            .from(
              "product_views"
            )
            .insert({
              product_id:
                loadedProduct.id,
              viewer_id:
                viewerId,
            });

        /*
         * If the insert failed because of an RLS
         * or database issue, don't break the product page.
         */
        if (viewInsertError) {
          console.error(
            "Product view tracking error:",
            viewInsertError
          );
        } else {
          /*
           * Increment the product's running counter.
           */
          const newViewCount =
            Number(
              loadedProduct.views_count ||
                0
            ) + 1;

          const {
            error:
              viewCountError,
          } =
            await supabase
              .from(
                "products"
              )
              .update({
                views_count:
                  newViewCount,
              })
              .eq(
                "id",
                loadedProduct.id
              );

          if (viewCountError) {
            console.error(
              "Product view count update error:",
              viewCountError
            );
          } else {
            setProduct(
              (current) =>
                current
                  ? {
                      ...current,
                      views_count:
                        newViewCount,
                    }
                  : current
            );
          }

          /*
           * Mark this product as viewed for this
           * browser session only after successful
           * insertion.
           */
          sessionStorage.setItem(
            viewKey,
            "1"
          );
        }
      }
    } catch (err) {
      console.error(
        "Product details error:",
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

  function loadProductImages(
    images: ProductImage[]
  ) {
    const urls: Record<
      string,
      string
    > = {};

    for (
      const image of images
    ) {
      if (
        !image.storage_path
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
          image.id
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
   * START MARKIT CONVERSATION
   * ==========================================================
   */

  async function messageSeller() {
    if (
      !product ||
      startingConversation
    ) {
      return;
    }

    setError("");
    setMessage("");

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

      if (
        user.id ===
        product.seller_id
      ) {
        setMessage(
          "You cannot message yourself about your own product."
        );
        return;
      }

      setStartingConversation(
        true
      );

      const {
        data:
          existingConversation,
        error:
          existingError,
      } =
        await supabase
          .from(
            "conversations"
          )
          .select(
            "id"
          )
          .eq(
            "buyer_id",
            user.id
          )
          .eq(
            "seller_id",
            product.seller_id
          )
          .eq(
            "product_id",
            product.id
          )
          .maybeSingle();

      if (existingError) {
        throw new Error(
          `Conversation lookup error: ${existingError.message}`
        );
      }

      let conversationId =
        existingConversation?.id ??
        null;

      if (
        !conversationId
      ) {
        const {
          data:
            newConversation,
          error:
            createError,
        } =
          await supabase
            .from(
              "conversations"
            )
            .insert({
              buyer_id:
                user.id,
              seller_id:
                product.seller_id,
              product_id:
                product.id,
            })
            .select(
              "id"
            )
            .single();

        if (createError) {
          if (
            createError.code ===
            "23505"
          ) {
            const {
              data:
                duplicateConversation,
              error:
                duplicateError,
            } =
              await supabase
                .from(
                  "conversations"
                )
                .select(
                  "id"
                )
                .eq(
                  "buyer_id",
                  user.id
                )
                .eq(
                  "seller_id",
                  product.seller_id
                )
                .eq(
                  "product_id",
                  product.id
                )
                .single();

            if (
              duplicateError
            ) {
              throw new Error(
                `Conversation lookup error: ${duplicateError.message}`
              );
            }

            conversationId =
              duplicateConversation.id;
          } else {
            throw new Error(
              `Conversation creation error: ${createError.message}`
            );
          }
        } else {
          conversationId =
            newConversation.id;
        }
      }

      if (
        !conversationId
      ) {
        throw new Error(
          "Unable to create or find the conversation."
        );
      }

      window.location.href =
        `/buyer/messages?conversation=${encodeURIComponent(
          conversationId
        )}`;
    } catch (err) {
      console.error(
        "Message seller error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to start the conversation."
      );
    } finally {
      setStartingConversation(
        false
      );
    }
  }

  /*
   * ==========================================================
   * SAVE / UNSAVE
   * ==========================================================
   */

  async function toggleSaved() {
    if (
      !product ||
      saving
    ) {
      return;
    }

    setMessage("");
    setSaving(
      true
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

      if (saved) {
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
              product.id
            );

        if (deleteError) {
          throw new Error(
            `Unable to remove saved product: ${deleteError.message}`
          );
        }

        setSaved(
          false
        );

        const newSaveCount =
          Math.max(
            0,
            Number(
              product.saves_count ||
                0
            ) - 1
          );

        await supabase
          .from("products")
          .update({
            saves_count:
              newSaveCount,
          })
          .eq(
            "id",
            product.id
          );

        setProduct(
          (current) =>
            current
              ? {
                  ...current,
                  saves_count:
                    newSaveCount,
                }
              : current
        );

        setMessage(
          "Product removed from saved items."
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
                product.id,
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

        setSaved(
          true
        );

        /*
         * The product-save notification trigger
         * handles the seller notification automatically.
         */

        const newSaveCount =
          Number(
            product.saves_count ||
              0
          ) + 1;

        await supabase
          .from("products")
          .update({
            saves_count:
              newSaveCount,
          })
          .eq(
            "id",
            product.id
          );

        setProduct(
          (current) =>
            current
              ? {
                  ...current,
                  saves_count:
                    newSaveCount,
                }
              : current
        );

        setMessage(
          insertError?.code ===
            "23505"
            ? "Product is already saved."
            : "Product saved."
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
      setSaving(
        false
      );

      window.setTimeout(
        () => {
          setMessage("");
        },
        2500
      );
    }
  }

  function contactSellerWhatsApp() {
    if (!product) {
      return;
    }

    const phone =
      product.contact_phone ||
      product.seller
        ?.business_phone ||
      "";

    if (!phone) {
      setMessage(
        "No seller phone number is available."
      );

      window.setTimeout(
        () => {
          setMessage("");
        },
        3000
      );

      return;
    }

    const cleanedPhone =
      phone.replace(
        /[^0-9+]/g,
        ""
      );

    const whatsappNumber =
      cleanedPhone.startsWith(
        "+"
      )
        ? cleanedPhone.slice(
            1
          )
        : cleanedPhone;

    window.open(
      `https://wa.me/${whatsappNumber}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function callSeller() {
    if (!product) {
      return;
    }

    const phone =
      product.contact_phone ||
      product.seller
        ?.business_phone ||
      "";

    if (!phone) {
      setMessage(
        "No seller phone number is available."
      );

      window.setTimeout(
        () => {
          setMessage("");
        },
        3000
      );

      return;
    }

    window.location.href =
      `tel:${phone}`;
  }

  function formatPrice() {
    if (!product) {
      return "";
    }

    return `${
      product.currency ||
      "SLE"
    } ${new Intl.NumberFormat(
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

  function formatDate(
    value: string
  ) {
    return new Date(
      value
    ).toLocaleDateString(
      "en-SL",
      {
        dateStyle:
          "medium",
      }
    );
  }

  /*
   * ==========================================================
   * LOADING
   * ==========================================================
   */

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-20 max-w-7xl items-center px-5 sm:px-8 lg:px-12">

            <a
              href="/"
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
              Loading product...
            </p>

          </div>

        </div>

      </main>
    );
  }

  /*
   * ==========================================================
   * ERROR
   * ==========================================================
   */

  if (
    error ||
    !product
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
              Product unavailable
            </h1>

            <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#777777]">
              {error ||
                "This product could not be found."}
            </p>

            <a
              href="/browse"
              className="mt-6 inline-block rounded-xl bg-[#ff5a2a] px-6 py-3.5 text-sm font-bold text-white"
            >
              Back to Marketplace
            </a>

          </div>

        </section>

      </main>
    );
  }

  const currentImage =
    product.product_images[
      selectedImageIndex
    ];

  const currentImageUrl =
    currentImage
      ? imageUrls[
          currentImage.id
        ]
      : undefined;

  return (
    <main className="min-h-screen bg-[#f7f7f5] pb-24 text-[#111111]">

      {/* HEADER */}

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
                className="text-sm font-semibold text-[#777777] hover:text-[#ff5a2a]"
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

      {/* CONTENT */}

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12">

        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#777777]">

          <a
            href="/browse"
            className="font-semibold hover:text-[#ff5a2a]"
          >
            Marketplace
          </a>

          <span>
            /
          </span>

          <span>
            {product.category
              ?.name ||
              "Product"}
          </span>

          <span>
            /
          </span>

          <span className="font-semibold text-[#111111]">
            {product.name}
          </span>

        </div>

        {message && (

          <div className="mb-6 rounded-xl border border-[#ff5a2a]/20 bg-[#ff5a2a]/5 px-4 py-3 text-sm font-semibold text-[#c9451d]">
            {message}
          </div>

        )}

        {error && (

          <div className="mb-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {error}
          </div>

        )}

        <section className="grid gap-8 lg:grid-cols-[1.1fr_.9fr]">

          {/* GALLERY */}

          <div>

            <div className="overflow-hidden rounded-[28px] border border-black/5 bg-white">

              <div className="relative flex min-h-[420px] items-center justify-center overflow-hidden bg-[#eee9e3] sm:min-h-[540px]">

                {currentImageUrl ? (

                  <img
                    src={
                      currentImageUrl
                    }
                    alt={
                      product.name
                    }
                    className="h-full max-h-[540px] w-full object-contain"
                  />

                ) : (

                  <div className="text-center">

                    <div className="text-6xl">
                      ▣
                    </div>

                    <p className="mt-3 text-sm text-[#999999]">
                      Product image unavailable
                    </p>

                  </div>

                )}

                {product.seller
                  ?.is_verified && (

                  <span className="absolute left-4 top-4 rounded-full bg-[#111111] px-3 py-2 text-[9px] font-bold text-white">
                    ✓ VERIFIED SELLER
                  </span>

                )}

                <button
                  type="button"
                  onClick={
                    toggleSaved
                  }
                  disabled={
                    saving
                  }
                  className={`absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full shadow-lg transition ${
                    saved
                      ? "bg-[#ff5a2a] text-white"
                      : "bg-white text-[#555555]"
                  } ${
                    saving
                      ? "cursor-not-allowed opacity-60"
                      : "hover:scale-105"
                  }`}
                  aria-label={
                    saved
                      ? "Remove from saved"
                      : "Save product"
                  }
                >
                  {saving
                    ? "..."
                    : saved
                      ? "♥"
                      : "♡"}
                </button>

              </div>

              {product.product_images.length >
                0 && (

                <div className="grid grid-cols-5 gap-3 border-t border-black/5 p-4">

                  {product.product_images
                    .slice(
                      0,
                      5
                    )
                    .map(
                      (
                        image,
                        index
                      ) => (

                        <button
                          type="button"
                          key={
                            image.id
                          }
                          onClick={() =>
                            setSelectedImageIndex(
                              index
                            )
                          }
                          className={`relative aspect-square overflow-hidden rounded-xl border-2 ${
                            selectedImageIndex ===
                            index
                              ? "border-[#ff5a2a]"
                              : "border-transparent"
                          } bg-[#f7f7f5]`}
                        >

                          {imageUrls[
                            image.id
                          ] ? (

                            <img
                              src={
                                imageUrls[
                                  image.id
                                ]
                              }
                              alt={`${product.name} ${
                                index +
                                1
                              }`}
                              className="h-full w-full object-cover"
                            />

                          ) : (

                            <div className="flex h-full items-center justify-center text-lg">
                              ▣
                            </div>

                          )}

                        </button>

                      )
                    )}

                </div>

              )}

            </div>

          </div>

          {/* DETAILS */}

          <div>

            <div className="rounded-[28px] border border-black/5 bg-white p-6 sm:p-8">

              <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
                {product.category
                  ?.name ||
                  "MARKETPLACE"}
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
                {product.name}
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-3">

                <span className="text-3xl font-black text-[#ff5a2a]">
                  {formatPrice()}
                </span>

                <span className="rounded-full bg-[#f7f7f5] px-3 py-1.5 text-[10px] font-bold">
                  {product.price_type ===
                  "negotiable"
                    ? "Negotiable"
                    : "Fixed Price"}
                </span>

              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">

                <ProductMeta
                  label="Condition"
                  value={
                    product.condition
                  }
                />

                <ProductMeta
                  label="Location"
                  value={
                    product.location
                  }
                />

                <ProductMeta
                  label="Delivery"
                  value={
                    product.delivery_available
                      ? "Available"
                      : "Not Available"
                  }
                />

                <ProductMeta
                  label="Listed"
                  value={formatDate(
                    product.created_at
                  )}
                />

              </div>

              <div className="mt-7 border-t border-black/5 pt-6">

                <h2 className="text-sm font-black">
                  Description
                </h2>

                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#666666]">
                  {product.description ||
                    "The seller has not provided a description for this product."}
                </p>

              </div>

              {/* SELLER */}

              <div className="mt-7 border-t border-black/5 pt-6">

                <div className="flex items-start justify-between gap-4">

                  <div className="flex items-center gap-3">

                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-lg font-black text-[#ff5a2a]">
                      {getInitial(
                        product
                          .seller
                          ?.business_name
                      )}
                    </div>

                    <div>

                      <a
                        href={
                          product.seller?.business_name
                            ? `/shops/${createSellerSlug(
                                product.seller.business_name
                              )}`
                            : `/shops/${product.seller?.id || product.seller_id}`
                        }
                        className="text-sm font-black transition hover:text-[#ff5a2a]"
                      >
                        {product
                          .seller
                          ?.business_name ||
                          "MARKIT Seller"}
                      </a>

                      {product.seller
                        ?.is_verified ? (

                        <p className="mt-1 text-[10px] font-bold text-[#ff5a2a]">
                          ✓ MARKIT Verified Seller
                        </p>

                      ) : (

                        <p className="mt-1 text-[10px] text-[#777777]">
                          MARKIT Seller
                        </p>

                      )}

                    </div>

                  </div>

                  <div className="text-right">

                    <p className="text-[10px] text-[#999999]">
                      Views
                    </p>

                    <p className="mt-1 text-sm font-black">
                      {Number(
                        product.views_count ||
                          0
                      ).toLocaleString()}
                    </p>

                  </div>

                </div>

              </div>

              {/* ACTIONS */}

              <div className="mt-7 space-y-3">

                <button
                  type="button"
                  onClick={
                    messageSeller
                  }
                  disabled={
                    startingConversation
                  }
                  className="w-full rounded-xl bg-[#ff5a2a] px-5 py-4 text-sm font-bold text-white shadow-lg shadow-[#ff5a2a]/20 transition hover:bg-[#ef4d20] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {startingConversation
                    ? "Opening chat..."
                    : "Message Seller"}
                </button>

                <button
                  type="button"
                  onClick={
                    contactSellerWhatsApp
                  }
                  className="w-full rounded-xl border border-black/10 px-5 py-4 text-sm font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
                >
                  Contact on WhatsApp
                </button>

                <button
                  type="button"
                  onClick={
                    callSeller
                  }
                  className="w-full rounded-xl border border-black/10 px-5 py-4 text-sm font-bold transition hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
                >
                  Call Seller
                </button>

                <button
                  type="button"
                  onClick={
                    toggleSaved
                  }
                  disabled={
                    saving
                  }
                  className={`w-full rounded-xl px-5 py-4 text-sm font-bold transition ${
                    saved
                      ? "bg-[#111111] text-white"
                      : "border border-black/10 bg-white hover:border-[#ff5a2a] hover:text-[#ff5a2a]"
                  } ${
                    saving
                      ? "cursor-not-allowed opacity-60"
                      : ""
                  }`}
                >
                  {saving
                    ? "Saving..."
                    : saved
                      ? "♥ Saved Product"
                      : "♡ Save Product"}
                </button>

              </div>

              <p className="mt-5 text-center text-[10px] leading-5 text-[#999999]">
                Always verify the product and seller before making a payment.
              </p>

            </div>

            {/* SELLER INFORMATION */}

            <div className="mt-5 rounded-[28px] bg-[#111111] p-6 text-white">

              <p className="text-xs font-bold uppercase tracking-wider text-[#ff5a2a]">
                Seller Information
              </p>

              <div className="mt-5 space-y-4">

                <SellerRow
                  label="Business"
                  value={
                    product
                      .seller
                      ?.business_name ||
                    "MARKIT Seller"
                  }
                />

                <SellerRow
                  label="Location"
                  value={
                    product
                      .seller
                      ?.business_location ||
                    product.location
                  }
                />

                <SellerRow
                  label="Seller status"
                  value={
                    product
                      .seller
                      ?.is_verified
                      ? "Verified"
                      : "Unverified"
                  }
                />

              </div>

            </div>

            {/* STATS */}

            <div className="mt-5 grid grid-cols-3 gap-3">

              <StatBox
                label="Views"
                value={Number(
                  product.views_count ||
                    0
                ).toLocaleString()}
              />

              <StatBox
                label="Saves"
                value={Number(
                  product.saves_count ||
                    0
                ).toLocaleString()}
              />

              <StatBox
                label="Status"
                value="Active"
              />

            </div>

          </div>

        </section>

        {/* MORE */}

        <section className="mt-10 rounded-[28px] bg-[#ff5a2a] p-7 text-white sm:p-9">

          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">

            <div>

              <p className="text-xs font-bold uppercase tracking-wider text-white/70">
                MORE TO EXPLORE
              </p>

              <h2 className="mt-2 text-2xl font-black sm:text-3xl">
                Find more products on MARKIT.
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
                Browse more listings from sellers across Sierra Leone.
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

function ProductMeta({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-[#f7f7f5] p-4">

      <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
        {label}
      </p>

      <p className="mt-2 text-xs font-bold">
        {value}
      </p>

    </div>
  );
}

function SellerRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3 last:border-b-0 last:pb-0">

      <span className="text-xs text-white/50">
        {label}
      </span>

      <span className="text-right text-xs font-bold">
        {value}
      </span>

    </div>
  );
}

function StatBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4 text-center">

      <p className="text-xl font-black">
        {value}
      </p>

      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#999999]">
        {label}
      </p>

    </div>
  );
}

function createSellerSlug(
  businessName: string | null | undefined
) {
  if (!businessName) {
    return "";
  }

  return businessName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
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