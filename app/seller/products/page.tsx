"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

type ProductWithImage = Product & {
  coverImage: string | null;
};

function ProductCard({
  product,
  onPauseResume,
  onRemove,
}: {
  product: ProductWithImage;
  onPauseResume: (product: ProductWithImage) => void;
  onRemove: (product: ProductWithImage) => void;
}) {
  const router = useRouter();

  function handleCardClick() {
    router.push(`/seller/products/${product.id}`);
  }

  function handlePauseResume(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.stopPropagation();
    onPauseResume(product);
  }

  function handleRemove(
    event: React.MouseEvent<HTMLButtonElement>
  ) {
    event.stopPropagation();
    onRemove(product);
  }

  return (
    <article
      onClick={handleCardClick}
      className="group cursor-pointer overflow-hidden rounded-2xl border border-black/5 bg-white transition hover:-translate-y-0.5 hover:border-black/10 hover:shadow-lg"
    >
      {/* PRODUCT IMAGE */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#f1f1ef]">
        {product.coverImage ? (
          <img
            src={product.coverImage}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#999999]">
            No image
          </div>
        )}

        {/* STATUS */}
        <div className="absolute left-3 top-3">
          <span
            className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wide ${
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

      {/* CONTENT */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-black text-[#111111]">
              {product.name}
            </h3>

            {product.location && (
              <p className="mt-1 truncate text-[10px] text-[#999999]">
                {product.location}
              </p>
            )}
          </div>

          <p className="shrink-0 text-sm font-black text-[#111111]">
            {product.currency}{" "}
            {Number(product.price).toLocaleString()}
          </p>
        </div>

        {/* STATS */}
        <div className="mt-4 flex items-center gap-4 text-[10px] font-bold text-[#999999]">
          <span>
            {product.views_count ?? 0} views
          </span>

          <span>
            {product.saves_count ?? 0} saves
          </span>
        </div>

        {/* ACTIONS */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePauseResume}
            className="flex-1 rounded-xl border border-black/5 bg-[#f7f7f5] px-3 py-2.5 text-[10px] font-black text-[#111111] transition hover:bg-[#eeeeec]"
          >
            {product.status === "paused"
              ? "Resume"
              : "Pause"}
          </button>

          <button
            type="button"
            onClick={handleRemove}
            className="rounded-xl px-3 py-2.5 text-[10px] font-black text-[#999999] transition hover:bg-red-50 hover:text-red-600"
          >
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

export default function SellerProductsPage() {
  const supabase = createClient();

  const [products, setProducts] = useState<
    ProductWithImage[]
  >([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(
    null
  );

  useEffect(() => {
    loadProducts();
  }, []);

  async function loadProducts() {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "You must be logged in to view your products."
        );
      }

      const {
        data: productsData,
        error: productsError,
      } = await supabase
        .from("products")
        .select("*")
        .eq("seller_id", user.id)
        .order("created_at", {
          ascending: false,
        });

      if (productsError) {
        throw productsError;
      }

      const productList =
        (productsData as Product[]) ?? [];

      if (productList.length === 0) {
        setProducts([]);
        return;
      }

      const productIds = productList.map(
        (product) => product.id
      );

      const {
        data: imagesData,
        error: imagesError,
      } = await supabase
        .from("product_images")
        .select("*")
        .in("product_id", productIds)
        .order("sort_order", {
          ascending: true,
        });

      if (imagesError) {
        throw imagesError;
      }

      const images =
        (imagesData as ProductImage[]) ?? [];

      const productsWithImages =
        productList.map((product) => {
          const productImages = images
            .filter(
              (image) =>
                image.product_id === product.id
            )
            .sort((a, b) => {
              if (
                a.is_cover &&
                !b.is_cover
              ) {
                return -1;
              }

              if (
                !a.is_cover &&
                b.is_cover
              ) {
                return 1;
              }

              return (
                a.sort_order -
                b.sort_order
              );
            });

          const coverImage =
            productImages.length > 0
              ? getImageUrl(
                  productImages[0]
                    .storage_path
                )
              : null;

          return {
            ...product,
            coverImage,
          };
        });

      setProducts(productsWithImages);
    } catch (err) {
      console.error(
        "Error loading products:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load products."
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

  async function handlePauseResume(
    product: ProductWithImage
  ) {
    const newStatus =
      product.status === "paused"
        ? "active"
        : "paused";

    const { error } = await supabase
      .from("products")
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", product.id);

    if (error) {
      console.error(
        "Status update error:",
        error
      );

      alert(
        "Unable to update the product."
      );

      return;
    }

    setProducts((current) =>
      current.map((item) =>
        item.id === product.id
          ? {
              ...item,
              status: newStatus,
            }
          : item
      )
    );
  }

  /*
   * PERMANENTLY DELETE ENTIRE PRODUCT
   */
  async function handleRemove(
    product: ProductWithImage
  ) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${product.name}"?\n\nThis will delete the product, all product images, favorites, saved records, and views. This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      /*
       * Make sure the logged-in user owns
       * this product before deleting it.
       */
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error(
          "You must be logged in to delete this product."
        );
      }

      /*
       * Verify ownership.
       */
      const {
        data: existingProduct,
        error: productCheckError,
      } = await supabase
        .from("products")
        .select("id, seller_id")
        .eq("id", product.id)
        .eq("seller_id", user.id)
        .maybeSingle();

      if (productCheckError) {
        throw productCheckError;
      }

      if (!existingProduct) {
        throw new Error(
          "Product not found or you do not have permission to delete it."
        );
      }

      /*
       * 1. Find all product images.
       */
      const {
        data: productImages,
        error: imagesError,
      } = await supabase
        .from("product_images")
        .select("id, storage_path")
        .eq("product_id", product.id);

      if (imagesError) {
        throw imagesError;
      }

      /*
       * 2. Delete actual image files
       *    from Supabase Storage.
       */
      if (
        productImages &&
        productImages.length > 0
      ) {
        const storagePaths =
          productImages.map(
            (image) =>
              image.storage_path
          );

        const {
          error: storageError,
        } = await supabase.storage
          .from("product-images")
          .remove(storagePaths);

        if (storageError) {
          throw storageError;
        }
      }

      /*
       * 3. Delete product image records.
       */
      const {
        error: imageRecordsError,
      } = await supabase
        .from("product_images")
        .delete()
        .eq("product_id", product.id);

      if (imageRecordsError) {
        throw imageRecordsError;
      }

      /*
       * 4. Delete favorites.
       */
      const {
        error: favoritesError,
      } = await supabase
        .from("favorites")
        .delete()
        .eq("product_id", product.id);

      if (favoritesError) {
        console.warn(
          "Could not delete favorites:",
          favoritesError
        );
      }

      /*
       * 5. Delete saved products.
       */
      const {
        error: savedError,
      } = await supabase
        .from("saved_products")
        .delete()
        .eq("product_id", product.id);

      if (savedError) {
        console.warn(
          "Could not delete saved products:",
          savedError
        );
      }

      /*
       * 6. Delete product views.
       */
      const {
        error: viewsError,
      } = await supabase
        .from("product_views")
        .delete()
        .eq("product_id", product.id);

      if (viewsError) {
        console.warn(
          "Could not delete product views:",
          viewsError
        );
      }

      /*
       * 7. Finally delete the actual product.
       */
      const {
        error: productDeleteError,
      } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id)
        .eq("seller_id", user.id);

      if (productDeleteError) {
        throw productDeleteError;
      }

      /*
       * 8. Remove product from UI.
       */
      setProducts((current) =>
        current.filter(
          (item) =>
            item.id !== product.id
        )
      );

      alert(
        "Product permanently deleted."
      );
    } catch (err) {
      console.error(
        "Delete product error:",
        err
      );

      alert(
        err instanceof Error
          ? err.message
          : "Unable to permanently delete the product."
      );
    }
  }

  return (
    <div className="space-y-8">
      {/* PAGE HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#ff5a2a]">
            SELLER
          </p>

          <h2 className="mt-1 text-2xl font-black tracking-[-0.04em] sm:text-3xl">
            Products
          </h2>

          <p className="mt-2 text-xs text-[#888888]">
            Manage the products you have listed
            on Markit.
          </p>
        </div>

        <a
          href="/seller/add-product"
          className="inline-flex w-fit items-center justify-center rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
        >
          + Add Product
        </a>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      {/* LOADING */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="overflow-hidden rounded-2xl border border-black/5 bg-white"
            >
              <div className="aspect-[4/3] animate-pulse bg-[#eeeeec]" />

              <div className="space-y-3 p-4">
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#eeeeec]" />

                <div className="h-3 w-1/2 animate-pulse rounded bg-[#eeeeec]" />

                <div className="h-8 w-full animate-pulse rounded-xl bg-[#eeeeec]" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        /* EMPTY STATE */
        <div className="rounded-3xl border border-dashed border-black/10 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
            +
          </div>

          <h3 className="mt-5 text-lg font-black">
            No products yet
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#999999]">
            Add your first product and it will
            appear here.
          </p>

          <a
            href="/seller/add-product"
            className="mt-6 inline-flex rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
          >
            Add Your First Product
          </a>
        </div>
      ) : (
        /* PRODUCTS */
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onPauseResume={
                handlePauseResume
              }
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}