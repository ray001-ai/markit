"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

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
};

type ProductImage = {
  id: string;
  product_id: string;
  storage_path: string;
  sort_order: number;
  is_cover: boolean;
};

type Category = {
  id: string;
  name: string;
};

export default function ProductDetailsPage() {
  const supabase = createClient();
  const router = useRouter();
  const params = useParams();

  const productId = params.id as string;

  const [product, setProduct] = useState<Product | null>(
    null
  );

  const [images, setImages] = useState<
    ProductImage[]
  >([]);

  const [category, setCategory] =
    useState<Category | null>(null);

  const [selectedImage, setSelectedImage] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(
    null
  );

  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (productId) {
      loadProduct();
    }
  }, [productId]);

  async function loadProduct() {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "You must be logged in to view this product."
        );
      }

      /*
       * Get product belonging to the
       * currently logged-in seller.
       */
      const {
        data: productData,
        error: productError,
      } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .eq("seller_id", user.id)
        .maybeSingle();

      if (productError) {
        throw productError;
      }

      if (!productData) {
        throw new Error(
          "Product not found or you do not have permission to view it."
        );
      }

      setProduct(productData as Product);

      /*
       * Load product images.
       */
      const {
        data: imageData,
        error: imageError,
      } = await supabase
        .from("product_images")
        .select("*")
        .eq("product_id", productId)
        .order("sort_order", {
          ascending: true,
        });

      if (imageError) {
        throw imageError;
      }

      const loadedImages =
        (imageData as ProductImage[]) ?? [];

      setImages(loadedImages);

      /*
       * Select cover image first.
       */
      if (loadedImages.length > 0) {
        const cover =
          loadedImages.find(
            (image) => image.is_cover
          ) ?? loadedImages[0];

        setSelectedImage(
          getImageUrl(cover.storage_path)
        );
      }

      /*
       * Load category if product has one.
       */
      if (productData.category_id) {
        const {
          data: categoryData,
          error: categoryError,
        } = await supabase
          .from("categories")
          .select("id, name")
          .eq(
            "id",
            productData.category_id
          )
          .maybeSingle();

        if (!categoryError && categoryData) {
          setCategory(
            categoryData as Category
          );
        }
      }
    } catch (err) {
      console.error(
        "Error loading product:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load product."
      );
    } finally {
      setLoading(false);
    }
  }

  function getImageUrl(
    storagePath: string
  ) {
    const {
      data,
    } = supabase.storage
      .from("product-images")
      .getPublicUrl(storagePath);

    return data.publicUrl;
  }

  function formatPrice() {
    if (!product) {
      return "";
    }

    return `${product.currency} ${Number(
      product.price
    ).toLocaleString()}`;
  }

  function formatDate(
    date: string
  ) {
    return new Date(date).toLocaleDateString(
      undefined,
      {
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  }

  async function handleRemove() {
    if (!product) {
      return;
    }

    const confirmed = window.confirm(
      `Remove "${product.name}" from your products?`
    );

    if (!confirmed) {
      return;
    }

    setRemoving(true);

    try {
      const {
        error: removeError,
      } = await supabase
        .from("products")
        .update({
          status: "removed",
          updated_at:
            new Date().toISOString(),
        })
        .eq("id", product.id);

      if (removeError) {
        throw removeError;
      }

      router.push("/seller/products");
      router.refresh();
    } catch (err) {
      console.error(
        "Remove product error:",
        err
      );

      alert(
        err instanceof Error
          ? err.message
          : "Unable to remove product."
      );
    } finally {
      setRemoving(false);
    }
  }

  async function handlePauseResume() {
    if (!product) {
      return;
    }

    const newStatus =
      product.status === "paused"
        ? "active"
        : "paused";

    const {
      error: updateError,
    } = await supabase
      .from("products")
      .update({
        status: newStatus,
        updated_at:
          new Date().toISOString(),
      })
      .eq("id", product.id);

    if (updateError) {
      console.error(
        "Status update error:",
        updateError
      );

      alert(
        "Unable to update product status."
      );

      return;
    }

    setProduct({
      ...product,
      status: newStatus,
    });
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-32 animate-pulse rounded bg-[#eeeeec]" />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="aspect-[4/3] animate-pulse rounded-3xl bg-[#eeeeec]" />

          <div className="space-y-5">
            <div className="h-8 w-3/4 animate-pulse rounded bg-[#eeeeec]" />
            <div className="h-7 w-1/3 animate-pulse rounded bg-[#eeeeec]" />
            <div className="h-32 animate-pulse rounded-2xl bg-[#eeeeec]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="w-full max-w-md rounded-3xl border border-black/5 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-xl">
            !
          </div>

          <h2 className="mt-5 text-lg font-black">
            Unable to load product
          </h2>

          <p className="mt-2 text-xs leading-5 text-[#999999]">
            {error ??
              "This product could not be found."}
          </p>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/seller/products"
              )
            }
            className="mt-6 rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
          >
            Back to Products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() =>
            router.push("/seller/products")
          }
          className="flex items-center gap-2 text-xs font-black text-[#777777] transition hover:text-[#111111]"
        >
          <span className="text-lg">
            ←
          </span>

          Back to Products
        </button>

        {/* ACTIONS */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              router.push(
                `/seller/products/${product.id}/edit`
              )
            }
            className="rounded-xl border border-black/5 bg-white px-4 py-2.5 text-[10px] font-black text-[#111111] transition hover:bg-[#eeeeec]"
          >
            Edit Product
          </button>

          <button
            type="button"
            onClick={handlePauseResume}
            className="rounded-xl bg-[#111111] px-4 py-2.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
          >
            {product.status === "paused"
              ? "Resume"
              : "Pause"}
          </button>
        </div>
      </div>

      {/* PRODUCT */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        {/* LEFT */}
        <div className="space-y-4">
          {/* MAIN IMAGE */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#eeeeec]">
            {selectedImage ? (
              <img
                src={selectedImage}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-bold text-[#999999]">
                No product image
              </div>
            )}

            {/* STATUS */}
            <div className="absolute left-4 top-4">
              <span
                className={`rounded-full px-3 py-1.5 text-[9px] font-black uppercase tracking-wide ${
                  product.status === "active"
                    ? "bg-white text-[#111111]"
                    : product.status === "paused"
                    ? "bg-[#111111] text-white"
                    : product.status === "sold"
                    ? "bg-[#ff5a2a] text-white"
                    : "bg-white text-[#777777]"
                }`}
              >
                {product.status}
              </span>
            </div>
          </div>

          {/* THUMBNAILS */}
          {images.length > 0 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((image) => {
                const imageUrl =
                  getImageUrl(
                    image.storage_path
                  );

                const active =
                  selectedImage === imageUrl;

                return (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() =>
                      setSelectedImage(
                        imageUrl
                      )
                    }
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      active
                        ? "border-[#ff5a2a]"
                        : "border-transparent"
                    }`}
                  >
                    <img
                      src={imageUrl}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT */}
        <div className="space-y-6">
          {/* PRODUCT HEADER */}
          <div>
            {category && (
              <p className="text-[9px] font-black uppercase tracking-[0.16em] text-[#ff5a2a]">
                {category.name}
              </p>
            )}

            <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] text-[#111111] sm:text-4xl">
              {product.name}
            </h1>

            <p className="mt-4 text-2xl font-black text-[#111111]">
              {formatPrice()}
            </p>

            {product.price_type && (
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-[#999999]">
                {product.price_type}
              </p>
            )}
          </div>

          {/* QUICK INFO */}
          <div className="grid grid-cols-2 gap-3">
            <InfoBox
              label="Condition"
              value={
                product.condition ??
                "Not specified"
              }
            />

            <InfoBox
              label="Location"
              value={
                product.location ??
                "Not specified"
              }
            />

            <InfoBox
              label="Delivery"
              value={
                product.delivery_available
                  ? "Available"
                  : "Not available"
              }
            />

            <InfoBox
              label="Contact"
              value={
                product.contact_phone ??
                "Not provided"
              }
            />
          </div>

          {/* DESCRIPTION */}
          <section className="rounded-2xl border border-black/5 bg-white p-5">
            <h2 className="text-xs font-black uppercase tracking-[0.12em]">
              Description
            </h2>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#666666]">
              {product.description ||
                "No description provided."}
            </p>
          </section>

          {/* STATS */}
          <div className="grid grid-cols-2 gap-3">
            <StatBox
              value={
                product.views_count ?? 0
              }
              label="Views"
            />

            <StatBox
              value={
                product.saves_count ?? 0
              }
              label="Saves"
            />
          </div>
        </div>
      </div>

      {/* PRODUCT INFORMATION */}
      <section>
        <div className="mb-4">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#ff5a2a]">
            INFORMATION
          </p>

          <h2 className="mt-1 text-xl font-black tracking-[-0.03em]">
            Product Details
          </h2>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-black/5 bg-white sm:grid-cols-2">
          <DetailRow
            label="Product ID"
            value={product.id}
          />

          <DetailRow
            label="Status"
            value={product.status}
          />

          <DetailRow
            label="Category"
            value={
              category?.name ??
              "Not specified"
            }
          />

          <DetailRow
            label="Condition"
            value={
              product.condition ??
              "Not specified"
            }
          />

          <DetailRow
            label="Price Type"
            value={
              product.price_type ||
              "Not specified"
            }
          />

          <DetailRow
            label="Currency"
            value={product.currency}
          />

          <DetailRow
            label="Location"
            value={
              product.location ??
              "Not specified"
            }
          />

          <DetailRow
            label="Delivery"
            value={
              product.delivery_available
                ? "Available"
                : "Not available"
            }
          />

          <DetailRow
            label="Contact Phone"
            value={
              product.contact_phone ??
              "Not provided"
            }
          />

          <DetailRow
            label="Date Listed"
            value={formatDate(
              product.created_at
            )}
          />

          <DetailRow
            label="Last Updated"
            value={formatDate(
              product.updated_at
            )}
          />

          <DetailRow
            label="Product Views"
            value={String(
              product.views_count ?? 0
            )}
          />

          <DetailRow
            label="Product Saves"
            value={String(
              product.saves_count ?? 0
            )}
          />
        </div>
      </section>

      {/* DANGER ZONE */}
      <section className="rounded-2xl border border-red-100 bg-white p-5">
        <div>
          <p className="text-xs font-black text-[#111111]">
            Remove Product
          </p>

          <p className="mt-1 text-[10px] leading-5 text-[#999999]">
            Removing this product will take it
            off your active listings.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          className="mt-4 rounded-xl border border-red-100 px-4 py-2.5 text-[10px] font-black text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {removing
            ? "Removing..."
            : "Remove Product"}
        </button>
      </section>
    </div>
  );
}

/* INFO BOX */
function InfoBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4">
      <p className="text-[9px] font-bold uppercase tracking-wide text-[#999999]">
        {label}
      </p>

      <p className="mt-2 truncate text-xs font-black text-[#111111]">
        {value}
      </p>
    </div>
  );
}

/* STAT BOX */
function StatBox({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-2xl bg-[#111111] p-5">
      <p className="text-2xl font-black text-white">
        {value.toLocaleString()}
      </p>

      <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#999999]">
        {label}
      </p>
    </div>
  );
}

/* DETAIL ROW */
function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-h-[68px] flex-col justify-center border-b border-black/5 p-5 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
      <p className="text-[9px] font-bold uppercase tracking-wide text-[#999999]">
        {label}
      </p>

      <p className="mt-1 break-words text-xs font-black text-[#111111]">
        {value}
      </p>
    </div>
  );
}