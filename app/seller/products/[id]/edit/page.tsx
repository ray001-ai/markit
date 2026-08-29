"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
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

type NewImage = {
  file: File;
  preview: string;
  isCover: boolean;
};

const inputClass =
  "w-full rounded-xl border border-black/10 bg-[#f7f7f5] px-4 py-3 text-xs font-bold text-[#111111] outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:bg-white";

export default function EditProductPage() {
  const supabase = createClient();
  const router = useRouter();
  const params = useParams();

  const productId = params.id as string;

  const [product, setProduct] = useState<Product | null>(null);

  // IMPORTANT:
  // originalImages never changes after loading.
  // images represents the images the seller wants to keep.
  const [originalImages, setOriginalImages] = useState<ProductImage[]>([]);
  const [images, setImages] = useState<ProductImage[]>([]);

  const [categories, setCategories] = useState<Category[]>([]);
  const [newImages, setNewImages] = useState<NewImage[]>([]);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState("SLE");
  const [priceType, setPriceType] = useState("fixed");
  const [condition, setCondition] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [location, setLocation] = useState("");
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [status, setStatus] = useState("active");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (productId) {
      loadData();
    }

    return () => {
      newImages.forEach((image) => {
        URL.revokeObjectURL(image.preview);
      });
    };
  }, [productId]);

  async function loadData() {
    setLoading(true);
    setError(null);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("You must be logged in.");
      }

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
          "Product not found or you do not have permission to edit it."
        );
      }

      const loadedProduct = productData as Product;

      setProduct(loadedProduct);

      setName(loadedProduct.name || "");
      setDescription(loadedProduct.description || "");
      setPrice(String(loadedProduct.price ?? ""));
      setCurrency(loadedProduct.currency || "SLE");
      setPriceType(loadedProduct.price_type || "fixed");
      setCondition(loadedProduct.condition || "");
      setCategoryId(loadedProduct.category_id || "");
      setLocation(loadedProduct.location || "");
      setDeliveryAvailable(loadedProduct.delivery_available ?? false);
      setContactPhone(loadedProduct.contact_phone || "");
      setStatus(loadedProduct.status || "active");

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

      const loadedImages = (imageData as ProductImage[]) || [];

      setOriginalImages(loadedImages);
      setImages(loadedImages);

      const {
        data: categoryData,
        error: categoryError,
      } = await supabase
        .from("categories")
        .select("id, name")
        .eq("is_active", true)
        .order("sort_order", {
          ascending: true,
        });

      if (categoryError) {
        throw categoryError;
      }

      setCategories((categoryData as Category[]) || []);
    } catch (err) {
      console.error("Edit product loading error:", err);

      setError(
        err instanceof Error ? err.message : "Failed to load product."
      );
    } finally {
      setLoading(false);
    }
  }

  function getImageUrl(storagePath: string) {
    const { data } = supabase.storage
      .from("product-images")
      .getPublicUrl(storagePath);

    return data.publicUrl;
  }

  function handleImageSelect(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files || []);

    if (files.length === 0) {
      return;
    }

    const availableSlots = Math.max(
      0,
      10 - images.length - newImages.length
    );

    const selectedFiles = files.slice(0, availableSlots);

    const preparedImages = selectedFiles.map((file, index) => ({
      file,
      preview: URL.createObjectURL(file),
      isCover:
        images.length === 0 &&
        newImages.length === 0 &&
        index === 0,
    }));

    setNewImages((current) => [...current, ...preparedImages]);

    event.target.value = "";
  }

  function removeExistingImage(imageId: string) {
    setImages((current) =>
      current.filter((image) => image.id !== imageId)
    );
  }

  function removeNewImage(index: number) {
    setNewImages((current) => {
      const image = current[index];

      if (image) {
        URL.revokeObjectURL(image.preview);
      }

      const updated = current.filter((_, i) => i !== index);

      /*
       * If the removed image was the cover,
       * make another image the cover.
       */
      if (image?.isCover && updated.length > 0) {
        updated[0] = {
          ...updated[0],
          isCover: true,
        };
      }

      return updated;
    });
  }

  function setExistingCover(imageId: string) {
    setImages((current) =>
      current.map((image) => ({
        ...image,
        is_cover: image.id === imageId,
      }))
    );

    setNewImages((current) =>
      current.map((image) => ({
        ...image,
        isCover: false,
      }))
    );
  }

  function setNewCover(index: number) {
    setImages((current) =>
      current.map((image) => ({
        ...image,
        is_cover: false,
      }))
    );

    setNewImages((current) =>
      current.map((image, i) => ({
        ...image,
        isCover: i === index,
      }))
    );
  }

  async function deleteRemovedImages() {
    const currentIds = new Set(
      images.map((image) => image.id)
    );

    const removedImages = originalImages.filter(
      (image) => !currentIds.has(image.id)
    );

    if (removedImages.length === 0) {
      return;
    }

    /*
     * Delete files from Supabase Storage.
     */
    const storagePaths = removedImages.map(
      (image) => image.storage_path
    );

    const {
      error: storageError,
    } = await supabase.storage
      .from("product-images")
      .remove(storagePaths);

    if (storageError) {
      console.warn(
        "Storage image deletion warning:",
        storageError
      );
    }

    /*
     * Delete database records.
     */
    const removedIds = removedImages.map(
      (image) => image.id
    );

    const {
      error: databaseError,
    } = await supabase
      .from("product_images")
      .delete()
      .in("id", removedIds);

    if (databaseError) {
      throw databaseError;
    }
  }

  async function uploadNewImages(sellerId: string) {
    const uploadedImages: {
      storage_path: string;
      is_cover: boolean;
      sort_order: number;
    }[] = [];

    for (let index = 0; index < newImages.length; index++) {
      const image = newImages[index];

      const extension =
        image.file.name.split(".").pop()?.toLowerCase() || "jpg";

      const fileName = `${crypto.randomUUID()}.${extension}`;

      const storagePath = `${sellerId}/${productId}/${fileName}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("product-images")
        .upload(storagePath, image.file, {
          cacheControl: "3600",
          upsert: false,
          contentType: image.file.type,
        });

      if (uploadError) {
        throw uploadError;
      }

      uploadedImages.push({
        storage_path: storagePath,
        is_cover: image.isCover,
        sort_order: images.length + index,
      });
    }

    return uploadedImages;
  }

  async function normalizeCoverImage() {
    const {
      data,
      error,
    } = await supabase
      .from("product_images")
      .select("*")
      .eq("product_id", productId)
      .order("sort_order", {
        ascending: true,
      });

    if (error) {
      throw error;
    }

    const currentImages = (data as ProductImage[]) || [];

    if (currentImages.length === 0) {
      return;
    }

    /*
     * Find the cover selected by the seller.
     * If none exists, first image becomes cover.
     */
    const cover =
      currentImages.find((image) => image.is_cover) ||
      currentImages[0];

    /*
     * Reset all covers.
     */
    const {
      error: resetError,
    } = await supabase
      .from("product_images")
      .update({
        is_cover: false,
      })
      .eq("product_id", productId);

    if (resetError) {
      throw resetError;
    }

    /*
     * Set exactly one cover.
     */
    const {
      error: coverError,
    } = await supabase
      .from("product_images")
      .update({
        is_cover: true,
      })
      .eq("id", cover.id);

    if (coverError) {
      throw coverError;
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError(null);
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("You must be logged in.");
      }

      if (!name.trim()) {
        throw new Error("Please enter a product name.");
      }

      if (!price || Number(price) < 0) {
        throw new Error("Please enter a valid price.");
      }

      /*
       * Verify ownership.
       */
      const {
        data: ownedProduct,
        error: ownershipError,
      } = await supabase
        .from("products")
        .select("id")
        .eq("id", productId)
        .eq("seller_id", user.id)
        .maybeSingle();

      if (ownershipError) {
        throw ownershipError;
      }

      if (!ownedProduct) {
        throw new Error(
          "You do not have permission to edit this product."
        );
      }

      /*
       * Update product.
       */
      const {
        error: updateError,
      } = await supabase
        .from("products")
        .update({
          name: name.trim(),
          description: description.trim() || null,
          price: Number(price),
          currency,
          price_type: priceType,
          condition: condition || null,
          category_id: categoryId || null,
          location: location.trim() || null,
          delivery_available: deliveryAvailable,
          contact_phone: contactPhone.trim() || null,
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId)
        .eq("seller_id", user.id);

      if (updateError) {
        throw updateError;
      }

      /*
       * IMPORTANT:
       * Delete only images that existed BEFORE editing
       * and were removed from the current list.
       */
      await deleteRemovedImages();

      /*
       * Upload newly selected images.
       */
      if (newImages.length > 0) {
        const uploadedImages =
          await uploadNewImages(user.id);

        if (uploadedImages.length > 0) {
          const {
            error: imageInsertError,
          } = await supabase
            .from("product_images")
            .insert(
              uploadedImages.map((image) => ({
                product_id: productId,
                storage_path: image.storage_path,
                sort_order: image.sort_order,
                is_cover: image.is_cover,
              }))
            );

          if (imageInsertError) {
            throw imageInsertError;
          }
        }
      }

      /*
       * Ensure exactly one cover image.
       */
      await normalizeCoverImage();

      /*
       * Clean up browser previews.
       */
      newImages.forEach((image) => {
        URL.revokeObjectURL(image.preview);
      });

      setNewImages([]);

      /*
       * Reload the product.
       */
      await loadData();

      setSuccess("Product updated successfully.");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      console.error("Product update error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to update product."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-5 w-32 animate-pulse rounded bg-[#eeeeec]" />

        <div className="rounded-3xl bg-white p-6">
          <div className="h-8 w-1/2 animate-pulse rounded bg-[#eeeeec]" />

          <div className="mt-8 grid gap-5">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-12 animate-pulse rounded-xl bg-[#eeeeec]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <div className="rounded-3xl border border-black/5 bg-white p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-xl font-black text-red-500">
            !
          </div>

          <h2 className="mt-5 text-lg font-black">
            Unable to edit product
          </h2>

          <p className="mt-2 text-xs leading-5 text-[#999999]">
            {error}
          </p>

          <button
            type="button"
            onClick={() =>
              router.push(`/seller/products/${productId}`)
            }
            className="mt-6 rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white"
          >
            Back to Product
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <button
            type="button"
            onClick={() =>
              router.push(`/seller/products/${productId}`)
            }
            className="mb-4 text-xs font-black text-[#777777] transition hover:text-[#111111]"
          >
            ← Back to Product
          </button>

          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#ff5a2a]">
            SELLER
          </p>

          <h1 className="mt-1 text-3xl font-black tracking-[-0.04em]">
            Edit Product
          </h1>

          <p className="mt-2 text-xs text-[#999999]">
            Update your product information and images.
          </p>
        </div>
      </div>

      {/* SUCCESS */}
      {success && (
        <div className="rounded-2xl border border-green-100 bg-green-50 p-4 text-xs font-bold text-green-700">
          {success}
        </div>
      )}

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        {/* BASIC INFORMATION */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 sm:p-7">
          <div className="mb-6">
            <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#ff5a2a]">
              BASIC INFORMATION
            </p>

            <h2 className="mt-1 text-lg font-black">
              Product Information
            </h2>
          </div>

          <div className="space-y-5">
            <Field
              label="Product Name"
              required
            >
              <input
                type="text"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                placeholder="e.g. iPhone 15 Pro Max"
                className={inputClass}
                required
              />
            </Field>

            <Field label="Description">
              <textarea
                value={description}
                onChange={(event) =>
                  setDescription(event.target.value)
                }
                placeholder="Describe your product..."
                rows={6}
                className={`${inputClass} resize-none`}
              />
            </Field>

            <Field label="Category">
              <select
                value={categoryId}
                onChange={(event) =>
                  setCategoryId(event.target.value)
                }
                className={inputClass}
              >
                <option value="">
                  Select category
                </option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        {/* PRICING */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 sm:p-7">
          <div className="mb-6">
            <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#ff5a2a]">
              PRICING
            </p>

            <h2 className="mt-1 text-lg font-black">
              Price Information
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="Price"
              required
            >
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(event) =>
                  setPrice(event.target.value)
                }
                placeholder="0"
                className={inputClass}
                required
              />
            </Field>

            <Field label="Currency">
              <select
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value)
                }
                className={inputClass}
              >
                <option value="SLE">
                  SLE — Sierra Leonean Leone
                </option>

                <option value="USD">
                  USD — US Dollar
                </option>

                <option value="EUR">
                  EUR — Euro
                </option>

                <option value="GBP">
                  GBP — British Pound
                </option>
              </select>
            </Field>

            <Field label="Price Type">
              <select
                value={priceType}
                onChange={(event) =>
                  setPriceType(event.target.value)
                }
                className={inputClass}
              >
                <option value="fixed">
                  Fixed Price
                </option>

                <option value="negotiable">
                  Negotiable
                </option>

                <option value="starting_from">
                  Starting From
                </option>
              </select>
            </Field>
          </div>
        </section>

        {/* DETAILS */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 sm:p-7">
          <div className="mb-6">
            <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#ff5a2a]">
              DETAILS
            </p>

            <h2 className="mt-1 text-lg font-black">
              Product Details
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Condition">
              <select
                value={condition}
                onChange={(event) =>
                  setCondition(event.target.value)
                }
                className={inputClass}
              >
                <option value="">
                  Select condition
                </option>

                <option value="new">
                  New
                </option>

                <option value="like_new">
                  Like New
                </option>

                <option value="used">
                  Used
                </option>

                <option value="refurbished">
                  Refurbished
                </option>
              </select>
            </Field>

            <Field label="Location">
              <input
                type="text"
                value={location}
                onChange={(event) =>
                  setLocation(event.target.value)
                }
                placeholder="e.g. Freetown"
                className={inputClass}
              />
            </Field>

            <Field label="Contact Phone">
              <input
                type="tel"
                value={contactPhone}
                onChange={(event) =>
                  setContactPhone(event.target.value)
                }
                placeholder="e.g. +232..."
                className={inputClass}
              />
            </Field>

            <Field label="Status">
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value)
                }
                className={inputClass}
              >
                <option value="active">
                  Active
                </option>

                <option value="paused">
                  Paused
                </option>

                <option value="sold">
                  Sold
                </option>

                <option value="draft">
                  Draft
                </option>
              </select>
            </Field>
          </div>

          <label className="mt-6 flex cursor-pointer items-center gap-3 rounded-2xl bg-[#f7f7f5] p-4">
            <input
              type="checkbox"
              checked={deliveryAvailable}
              onChange={(event) =>
                setDeliveryAvailable(event.target.checked)
              }
              className="h-4 w-4 accent-[#ff5a2a]"
            />

            <span>
              <span className="block text-xs font-black">
                Delivery available
              </span>

              <span className="mt-1 block text-[10px] text-[#999999]">
                Let buyers know that you offer delivery.
              </span>
            </span>
          </label>
        </section>

        {/* IMAGES */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 sm:p-7">
          <div className="mb-6">
            <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#ff5a2a]">
              MEDIA
            </p>

            <h2 className="mt-1 text-lg font-black">
              Product Images
            </h2>

            <p className="mt-1 text-[10px] text-[#999999]">
              Select an image to make it the cover image.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {/* EXISTING IMAGES */}
            {images.map((image) => {
              const imageUrl = getImageUrl(
                image.storage_path
              );

              return (
                <div
                  key={image.id}
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-[#eeeeec]"
                >
                  <img
                    src={imageUrl}
                    alt="Product"
                    className="h-full w-full object-cover"
                  />

                  {image.is_cover && (
                    <span className="absolute left-2 top-2 rounded-full bg-[#ff5a2a] px-2 py-1 text-[8px] font-black uppercase text-white">
                      Cover
                    </span>
                  )}

                  <div className="absolute inset-x-2 bottom-2 flex gap-1.5">
                    {!image.is_cover && (
                      <button
                        type="button"
                        onClick={() =>
                          setExistingCover(image.id)
                        }
                        className="flex-1 rounded-lg bg-white/95 px-2 py-2 text-[8px] font-black text-[#111111]"
                      >
                        Make Cover
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        removeExistingImage(image.id)
                      }
                      className="rounded-lg bg-white/95 px-2 py-2 text-[8px] font-black text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}

            {/* NEW IMAGES */}
            {newImages.map((image, index) => (
              <div
                key={image.preview}
                className="group relative aspect-square overflow-hidden rounded-2xl bg-[#eeeeec]"
              >
                <img
                  src={image.preview}
                  alt="New product"
                  className="h-full w-full object-cover"
                />

                {image.isCover && (
                  <span className="absolute left-2 top-2 rounded-full bg-[#ff5a2a] px-2 py-1 text-[8px] font-black uppercase text-white">
                    Cover
                  </span>
                )}

                <div className="absolute inset-x-2 bottom-2 flex gap-1.5">
                  {!image.isCover && (
                    <button
                      type="button"
                      onClick={() =>
                        setNewCover(index)
                      }
                      className="flex-1 rounded-lg bg-white/95 px-2 py-2 text-[8px] font-black text-[#111111]"
                    >
                      Make Cover
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      removeNewImage(index)
                    }
                    className="rounded-lg bg-white/95 px-2 py-2 text-[8px] font-black text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}

            {/* ADD IMAGE */}
            {images.length + newImages.length < 10 && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-black/10 bg-[#f7f7f5] transition hover:border-[#ff5a2a] hover:bg-[#fff8f5]">
                <span className="text-2xl font-light text-[#777777]">
                  +
                </span>

                <span className="mt-2 text-[9px] font-black text-[#777777]">
                  Add Image
                </span>

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {images.length === 0 &&
            newImages.length === 0 && (
              <p className="mt-4 text-[10px] font-bold text-[#999999]">
                Your product currently has no images.
              </p>
            )}
        </section>

        {/* ACTIONS */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() =>
              router.push(`/seller/products/${productId}`)
            }
            className="rounded-xl border border-black/5 bg-white px-6 py-3.5 text-[10px] font-black text-[#111111] transition hover:bg-[#eeeeec]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#111111] px-7 py-3.5 text-[10px] font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-[9px] font-black uppercase tracking-wide text-[#777777]">
        {label}

        {required && (
          <span className="ml-1 text-[#ff5a2a]">
            *
          </span>
        )}
      </label>

      {children}
    </div>
  );
}