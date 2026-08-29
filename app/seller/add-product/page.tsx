"use client";

import {
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

type Category = {
  id: string;
  name: string;
};

export default function AddProductPage() {
  const supabase = createClient();

  const formRef = useRef<HTMLFormElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] =
    useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const [priceType, setPriceType] = useState<
    "fixed" | "negotiable"
  >("fixed");

  const [deliveryAvailable, setDeliveryAvailable] =
    useState(false);

  useEffect(() => {
    loadCategories();

    return () => {
      previews.forEach((preview) =>
        URL.revokeObjectURL(preview)
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadCategories() {
    setLoadingCategories(true);

    const { data, error } = await supabase
      .from("categories")
      .select("id, name")
      .eq("is_active", true)
      .order("sort_order", {
        ascending: true,
      });

    if (error) {
      console.error(
        "Category loading error:",
        error
      );

      setError(
        "Unable to load product categories."
      );
    } else {
      setCategories(data ?? []);
    }

    setLoadingCategories(false);
  }

  function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(
      event.target.files ?? []
    );

    if (!files.length) return;

    const remainingSlots = 6 - images.length;

    const selectedFiles = files.slice(
      0,
      remainingSlots
    );

    const newPreviews = selectedFiles.map((file) =>
      URL.createObjectURL(file)
    );

    setImages((current) => [
      ...current,
      ...selectedFiles,
    ]);

    setPreviews((current) => [
      ...current,
      ...newPreviews,
    ]);

    event.target.value = "";
  }

  function removeImage(index: number) {
    if (previews[index]) {
      URL.revokeObjectURL(previews[index]);
    }

    setImages((current) =>
      current.filter((_, i) => i !== index)
    );

    setPreviews((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  function createSlug(name: string) {
    const cleanName = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    return `${cleanName}-${Date.now()}`;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setMessage("");
    setError("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    const name = String(
      formData.get("name") ?? ""
    ).trim();

    const description = String(
      formData.get("description") ?? ""
    ).trim();

    const categoryId = String(
      formData.get("category_id") ?? ""
    );

    const priceValue = String(
      formData.get("price") ?? ""
    ).trim();

    const price = Number(priceValue);

    const currency = String(
      formData.get("currency") ?? "SLE"
    );

    const condition = String(
      formData.get("condition") ?? ""
    );

    const location = String(
      formData.get("location") ?? ""
    ).trim();

    const contactPhone = String(
      formData.get("contact_phone") ?? ""
    ).trim();

    /* -----------------------------
       VALIDATION
    ----------------------------- */

    if (!name) {
      setError(
        "Please enter a product name."
      );
      setSubmitting(false);
      return;
    }

    if (!categoryId) {
      setError(
        "Please select a category."
      );
      setSubmitting(false);
      return;
    }

    if (
      !priceValue ||
      Number.isNaN(price) ||
      price < 0
    ) {
      setError(
        "Please enter a valid price."
      );
      setSubmitting(false);
      return;
    }

    if (!condition) {
      setError(
        "Please select the product condition."
      );
      setSubmitting(false);
      return;
    }

    if (!location) {
      setError(
        "Please enter the product location."
      );
      setSubmitting(false);
      return;
    }

    if (!contactPhone) {
      setError(
        "Please enter a contact phone number."
      );
      setSubmitting(false);
      return;
    }

    if (images.length === 0) {
      setError(
        "Please add at least one product photo."
      );
      setSubmitting(false);
      return;
    }

    /* -----------------------------
       AUTHENTICATION
    ----------------------------- */

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError(
        "You must be logged in to publish a product."
      );
      setSubmitting(false);
      return;
    }

    /* -----------------------------
       SELLER CHECK
    ----------------------------- */

    const {
      data: seller,
      error: sellerError,
    } = await supabase
      .from("sellers")
      .select(
        "id, seller_status, is_verified"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (sellerError) {
      console.error(
        "Seller lookup error:",
        sellerError
      );

      setError(
        "Unable to verify your seller account."
      );

      setSubmitting(false);
      return;
    }

    if (!seller) {
      setError(
        "Seller account not found. Please complete seller registration first."
      );

      setSubmitting(false);
      return;
    }

    /* -----------------------------
       ACTIVE SELLER CHECK
    ----------------------------- */

    if (
      String(seller.seller_status).toLowerCase() !==
      "active"
    ) {
      setError(
        "Your seller account is not active yet."
      );

      setSubmitting(false);
      return;
    }

    /* -----------------------------
       CREATE PRODUCT
    ----------------------------- */

    const slug = createSlug(name);

    const {
      data: product,
      error: productError,
    } = await supabase
      .from("products")
      .insert({
        seller_id: seller.id,
        category_id: categoryId,
        name,
        slug,
        description: description || null,
        price,
        currency,
        price_type: priceType,
        condition,
        location,
        delivery_available:
          deliveryAvailable,
        contact_phone: contactPhone,

        // Listings are instantly active.
        status: "active",
      })
      .select("id")
      .single();

    if (productError || !product) {
      console.error(
        "Product creation error:",
        productError
      );

      setError(
        productError?.message ||
          "Unable to publish your product."
      );

      setSubmitting(false);
      return;
    }

    /* -----------------------------
       UPLOAD PRODUCT IMAGES
    ----------------------------- */

    const imageRows: {
      product_id: string;
      storage_path: string;
      sort_order: number;
      is_cover: boolean;
    }[] = [];

    for (
      let index = 0;
      index < images.length;
      index++
    ) {
      const file = images[index];

      const extension =
        file.name.split(".").pop() ||
        "jpg";

      const filePath =
        `${user.id}/${product.id}/${crypto.randomUUID()}.${extension}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("product-images")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        console.error(
          "Image upload error:",
          uploadError
        );

        /*
         * Remove the product if image upload
         * fails so we don't leave an incomplete
         * listing in the database.
         */
        await supabase
          .from("products")
          .delete()
          .eq("id", product.id);

        setError(
          "Product was not published because an image could not be uploaded."
        );

        setSubmitting(false);
        return;
      }

      imageRows.push({
        product_id: product.id,
        storage_path: filePath,
        sort_order: index,
        is_cover: index === 0,
      });
    }

    /* -----------------------------
       SAVE IMAGE RECORDS
    ----------------------------- */

    const {
      error: imageRowError,
    } = await supabase
      .from("product_images")
      .insert(imageRows);

    if (imageRowError) {
      console.error(
        "Product image database error:",
        imageRowError
      );

      /*
       * Remove the product if the image
       * records cannot be saved.
       */
      await supabase
        .from("products")
        .delete()
        .eq("id", product.id);

      setError(
        "Product could not be completed because the image information could not be saved."
      );

      setSubmitting(false);
      return;
    }

    /* -----------------------------
       SUCCESS
    ----------------------------- */

    setMessage(
      "Product published successfully. It is now live on Markit."
    );

    /*
     * IMPORTANT:
     *
     * We do NOT use:
     *
     * event.currentTarget.reset()
     *
     * here.
     *
     * The form has its own ref, which avoids
     * the null currentTarget error after the
     * async Supabase operations.
     */
    formRef.current?.reset();

    setImages([]);
    setPreviews([]);
    setPriceType("fixed");
    setDeliveryAvailable(false);

    setSubmitting(false);
  }

  return (
    <div className="mx-auto max-w-5xl pb-12">
      {/* HEADER */}

      <section>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
          Add Product
        </p>

        <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
          List a Product
        </h1>

        <p className="mt-2 max-w-xl text-sm leading-6 text-[#777777]">
          Add your product details and publish it
          on Markit. Once published, your listing
          goes live immediately.
        </p>
      </section>

      {/* SUCCESS MESSAGE */}

      {message && (
        <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 px-5 py-4 text-xs font-bold text-green-700">
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="mt-8 space-y-6"
      >
        {/* =========================
            PHOTOS
        ========================== */}

        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            number="01"
            title="Product Photos"
            description="Add clear photos of the product you're selling."
          />

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {previews.map(
              (preview, index) => (
                <div
                  key={preview}
                  className="group relative aspect-square overflow-hidden rounded-2xl bg-[#eeeeec]"
                >
                  <img
                    src={preview}
                    alt={`Product preview ${
                      index + 1
                    }`}
                    className="h-full w-full object-cover"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      removeImage(index)
                    }
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm font-bold text-white transition hover:bg-red-500"
                  >
                    ×
                  </button>

                  {index === 0 && (
                    <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-1 text-[8px] font-black">
                      Cover
                    </span>
                  )}
                </div>
              )
            )}

            {images.length < 6 && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-black/10 bg-[#fafaf8] transition hover:border-[#ff5a2a] hover:bg-[#fff7f3]">
                <span className="text-2xl text-[#999999]">
                  +
                </span>

                <span className="mt-2 text-[9px] font-black text-[#777777]">
                  Add Photos
                </span>

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={
                    handleImageChange
                  }
                  className="hidden"
                />
              </label>
            )}
          </div>

          <p className="mt-3 text-[10px] text-[#999999]">
            Up to 6 photos. The first photo
            becomes the cover image.
          </p>
        </section>

        {/* =========================
            PRODUCT INFORMATION
        ========================== */}

        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            number="02"
            title="Product Information"
            description="Give buyers the information they need."
          />

          <div className="mt-6 space-y-5">
            <Field
              label="Product Name"
              name="name"
              placeholder="e.g. iPhone 15 Pro Max"
              required
            />

            <div className="grid gap-5 sm:grid-cols-2">
              {/* CATEGORY */}

              <div>
                <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#555555]">
                  Category

                  <span className="ml-1 text-[#ff5a2a]">
                    *
                  </span>
                </label>

                <select
                  name="category_id"
                  required
                  disabled={
                    loadingCategories
                  }
                  className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition focus:border-[#ff5a2a] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
                >
                  <option value="">
                    {loadingCategories
                      ? "Loading categories..."
                      : "Select category"}
                  </option>

                  {categories.map(
                    (category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    )
                  )}
                </select>
              </div>

              {/* CONDITION */}

              <div>
                <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#555555]">
                  Condition

                  <span className="ml-1 text-[#ff5a2a]">
                    *
                  </span>
                </label>

                <select
                  name="condition"
                  required
                  className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition focus:border-[#ff5a2a]"
                >
                  <option value="">
                    Select condition
                  </option>

                  <option value="new">
                    Brand New
                  </option>

                  <option value="used">
                    Used
                  </option>

                  <option value="refurbished">
                    Refurbished
                  </option>
                </select>
              </div>
            </div>

            {/* DESCRIPTION */}

            <div>
              <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#555555]">
                Description

                <span className="ml-1 text-[#ff5a2a]">
                  *
                </span>
              </label>

              <textarea
                name="description"
                rows={6}
                required
                placeholder="Describe your product, its features, condition and anything buyers should know..."
                className="w-full resize-none rounded-xl border border-black/10 bg-white px-4 py-3 text-xs leading-5 outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
              />
            </div>
          </div>
        </section>

        {/* =========================
            PRICE
        ========================== */}

        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            number="03"
            title="Price"
            description="Choose how you want to price your product."
          />

          <div className="mt-6">
            <div className="flex rounded-xl bg-[#f7f7f5] p-1">
              <PriceButton
                active={
                  priceType === "fixed"
                }
                onClick={() =>
                  setPriceType("fixed")
                }
              >
                Fixed Price
              </PriceButton>

              <PriceButton
                active={
                  priceType ===
                  "negotiable"
                }
                onClick={() =>
                  setPriceType(
                    "negotiable"
                  )
                }
              >
                Negotiable
              </PriceButton>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Field
                label="Price"
                name="price"
                type="number"
                placeholder="0"
                required
              />

              <div>
                <label className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#555555]">
                  Currency
                </label>

                <select
                  name="currency"
                  defaultValue="SLE"
                  className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition focus:border-[#ff5a2a]"
                >
                  <option value="SLE">
                    Sierra Leone Leone
                    (SLE)
                  </option>

                  <option value="USD">
                    US Dollar (USD)
                  </option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* =========================
            LOCATION & DELIVERY
        ========================== */}

        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            number="04"
            title="Location & Delivery"
            description="Help buyers know where the product is located."
          />

          <div className="mt-6 space-y-5">
            <Field
              label="Location"
              name="location"
              placeholder="e.g. Lumley, Freetown"
              required
            />

            <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#f7f7f5] p-4">
              <div>
                <p className="text-xs font-black">
                  Delivery Available
                </p>

                <p className="mt-1 text-[10px] text-[#999999]">
                  Let buyers know if you can
                  deliver.
                </p>
              </div>

              <div
                className={`relative h-7 w-12 rounded-full transition ${
                  deliveryAvailable
                    ? "bg-[#ff5a2a]"
                    : "bg-[#d7d7d5]"
                }`}
              >
                <div
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                    deliveryAvailable
                      ? "left-6"
                      : "left-1"
                  }`}
                />

                <input
                  type="checkbox"
                  name="delivery_available"
                  checked={
                    deliveryAvailable
                  }
                  onChange={(event) =>
                    setDeliveryAvailable(
                      event.target.checked
                    )
                  }
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </div>
            </label>
          </div>
        </section>

        {/* =========================
            CONTACT
        ========================== */}

        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-7">
          <SectionHeading
            number="05"
            title="Contact"
            description="Give interested buyers a way to contact you."
          />

          <div className="mt-6">
            <Field
              label="Contact Phone"
              name="contact_phone"
              type="tel"
              placeholder="+232 XX XXX XXX"
              required
            />
          </div>
        </section>

        {/* =========================
            PUBLISH
        ========================== */}

        <section className="rounded-3xl bg-[#111111] p-6 text-white sm:p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
                Ready to sell?
              </p>

              <h2 className="mt-2 text-lg font-black">
                Publish your product
              </h2>

              <p className="mt-1 max-w-lg text-xs leading-5 text-white/50">
                Your product will be published
                as active immediately. There
                is no admin approval step for
                normal listings.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="shrink-0 rounded-xl bg-[#ff5a2a] px-7 py-3.5 text-xs font-black text-white transition hover:bg-white hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Publishing..."
                : "Publish Product →"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

/* =================================
   SECTION HEADING
================================= */

function SectionHeading({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[9px] font-black text-white">
        {number}
      </div>

      <div>
        <h2 className="text-base font-black">
          {title}
        </h2>

        <p className="mt-1 text-xs text-[#999999]">
          {description}
        </p>
      </div>
    </div>
  );
}

/* =================================
   FIELD
================================= */

function Field({
  label,
  name,
  type = "text",
  placeholder,
  required = false,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#555555]"
      >
        {label}

        {required && (
          <span className="ml-1 text-[#ff5a2a]">
            *
          </span>
        )}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        min={
          type === "number"
            ? "0"
            : undefined
        }
        step={
          type === "number"
            ? "0.01"
            : undefined
        }
        className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
      />
    </div>
  );
}

/* =================================
   PRICE BUTTON
================================= */

function PriceButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded-lg px-4 py-3 text-[10px] font-black transition ${
        active
          ? "bg-white text-[#111111] shadow-sm"
          : "text-[#999999] hover:text-[#111111]"
      }`}
    >
      {children}
    </button>
  );
}