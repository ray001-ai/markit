"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase";

type FormData = {
  business_name: string;
  business_category: string;
  business_description: string;
  business_logo_url: string;
  business_phone: string;
  business_email: string;
  website_url: string;
  business_location: string;
  business_hours: string;
  delivery_available: boolean;
};

const initialForm: FormData = {
  business_name: "",
  business_category: "",
  business_description: "",
  business_logo_url: "",
  business_phone: "",
  business_email: "",
  website_url: "",
  business_location: "",
  business_hours: "",
  delivery_available: false,
};

export default function EditStorePage() {
  const supabase = createClient();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormData>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadSeller();
  }, []);

  async function loadSeller() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("You must be logged in.");
        setLoading(false);
        return;
      }

      const { data, error: sellerError } = await supabase
        .from("sellers")
        .select(`
          business_name,
          business_category,
          business_description,
          business_logo_url,
          business_phone,
          business_email,
          website_url,
          business_location,
          business_hours,
          delivery_available
        `)
        .eq("id", user.id)
        .maybeSingle();

      if (sellerError) {
        console.error("Load seller error:", sellerError);
        setError("Unable to load your store information.");
        setLoading(false);
        return;
      }

      if (!data) {
        setError("Your seller profile could not be found.");
        setLoading(false);
        return;
      }

      setForm({
        business_name: data.business_name ?? "",
        business_category: data.business_category ?? "",
        business_description: data.business_description ?? "",
        business_logo_url: data.business_logo_url ?? "",
        business_phone: data.business_phone ?? "",
        business_email: data.business_email ?? "",
        website_url: data.website_url ?? "",
        business_location: data.business_location ?? "",
        business_hours: data.business_hours ?? "",
        delivery_available: Boolean(data.delivery_available),
      });
    } catch (err) {
      console.error("Edit store load error:", err);
      setError("Something went wrong while loading your store.");
    }

    setLoading(false);
  }

  function updateField<K extends keyof FormData>(
    field: K,
    value: FormData[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setError("");
    setSuccess("");
  }

  async function handleLogoUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/jpg",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError(
        "Please select a JPG, PNG, or WebP image."
      );

      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError(
        "Logo image must be smaller than 5MB."
      );

      event.target.value = "";
      return;
    }

    setUploadingLogo(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("You must be logged in.");
        setUploadingLogo(false);
        return;
      }

      const extension =
        file.name.split(".").pop()?.toLowerCase() ||
        "jpg";

      const filePath =
        `profiles/${user.id}/store-logo-${Date.now()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("product-images")
          .upload(filePath, file, {
            cacheControl: "3600",
            upsert: true,
            contentType: file.type,
          });

      if (uploadError) {
        console.error(
          "Logo upload error:",
          uploadError
        );

        setError(
          uploadError.message ||
            "Unable to upload your logo."
        );

        setUploadingLogo(false);
        return;
      }

      const {
        data: publicUrlData,
      } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      const publicUrl =
        publicUrlData.publicUrl;

      updateField(
        "business_logo_url",
        publicUrl
      );

      setSuccess(
        "Logo uploaded. Click Save Changes to apply it."
      );
    } catch (err) {
      console.error(
        "Logo upload exception:",
        err
      );

      setError(
        "Something went wrong while uploading your logo."
      );
    }

    setUploadingLogo(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function removeLogo() {
    if (!form.business_logo_url) return;

    setError("");
    setSuccess("");

    const confirmed = window.confirm(
      "Remove your current store logo?"
    );

    if (!confirmed) return;

    updateField(
      "business_logo_url",
      ""
    );

    setSuccess(
      "Logo removed. Click Save Changes to apply it."
    );
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError(
          "Your session has expired. Please log in again."
        );
        setSaving(false);
        return;
      }

      if (!form.business_name.trim()) {
        setError(
          "Please enter your business name."
        );
        setSaving(false);
        return;
      }

      const { error: updateError } =
        await supabase
          .from("sellers")
          .update({
            business_name:
              form.business_name.trim(),

            business_category:
              form.business_category.trim() ||
              null,

            business_description:
              form.business_description.trim() ||
              null,

            business_logo_url:
              form.business_logo_url.trim() ||
              null,

            business_phone:
              form.business_phone.trim() ||
              null,

            business_email:
              form.business_email.trim() ||
              null,

            website_url:
              form.website_url.trim() ||
              null,

            business_location:
              form.business_location.trim() ||
              null,

            business_hours:
              form.business_hours.trim() ||
              null,

            delivery_available:
              form.delivery_available,

            updated_at:
              new Date().toISOString(),
          })
          .eq("id", user.id);

      if (updateError) {
        console.error(
          "Store update error:",
          updateError
        );

        setError(
          updateError.message ||
            "Unable to save your store."
        );

        setSaving(false);
        return;
      }

      setSuccess(
        "Your store has been updated successfully."
      );

      setTimeout(() => {
        router.push("/seller/store");
        router.refresh();
      }, 800);
    } catch (err) {
      console.error(
        "Save store error:",
        err
      );

      setError(
        "Something went wrong while saving your store."
      );
    }

    setSaving(false);
  }

  if (loading) {
    return <EditStoreSkeleton />;
  }

  return (
    <main className="mx-auto max-w-4xl pb-12">
      {/* HEADER */}

      <div className="flex items-start gap-4">
        <Link
          href="/seller/store"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-white text-lg font-bold shadow-sm transition hover:bg-[#f5f5f3]"
        >
          ←
        </Link>

        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
            Your Store
          </p>

          <h1 className="mt-1 text-3xl font-black tracking-[-0.05em]">
            Edit Store
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#777777]">
            Update the information buyers see on
            your store profile.
          </p>
        </div>
      </div>

      {/* ALERTS */}

      {error && (
        <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 px-4 py-4 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-6 rounded-2xl border border-green-100 bg-green-50 px-4 py-4 text-xs font-bold text-green-700">
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-6"
      >
        {/* STORE INFORMATION */}

        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <SectionHeading
            title="Store Information"
            description="Tell buyers what your business is about."
          />

          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <Field
              label="Business Name"
              required
              value={form.business_name}
              onChange={(value) =>
                updateField(
                  "business_name",
                  value
                )
              }
              placeholder="e.g. Ray's Electronics"
            />

            <Field
              label="Business Category"
              value={form.business_category}
              onChange={(value) =>
                updateField(
                  "business_category",
                  value
                )
              }
              placeholder="e.g. Electronics"
            />
          </div>

          <div className="mt-5">
            <label className="text-[10px] font-black uppercase tracking-wider text-[#777777]">
              Business Description
            </label>

            <textarea
              value={form.business_description}
              onChange={(event) =>
                updateField(
                  "business_description",
                  event.target.value
                )
              }
              placeholder="Tell buyers about your business..."
              rows={5}
              maxLength={1000}
              className="mt-2 w-full resize-none rounded-2xl border border-black/10 bg-[#fafaf8] px-4 py-3 text-sm font-medium outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:bg-white"
            />

            <div className="mt-1 flex justify-end">
              <span className="text-[9px] text-[#aaaaaa]">
                {form.business_description.length}
                /1000
              </span>
            </div>
          </div>
        </section>

        {/* STORE LOGO */}

        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <SectionHeading
            title="Store Logo"
            description="Upload an image that represents your store."
          />

          <div className="mt-7 flex flex-col gap-6 sm:flex-row sm:items-center">
            {/* LOGO PREVIEW */}

            <div className="relative shrink-0">
              <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-3xl bg-[#f1f1ef] ring-1 ring-black/5">
                {form.business_logo_url ? (
                  <img
                    src={
                      form.business_logo_url
                    }
                    alt="Store logo"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-black text-[#ccccca]">
                    {getInitials(
                      form.business_name
                    )}
                  </span>
                )}
              </div>

              {form.business_logo_url && (
                <button
                  type="button"
                  onClick={removeLogo}
                  disabled={uploadingLogo}
                  className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#111111] text-sm font-black text-white shadow-md transition hover:bg-red-500 disabled:opacity-50"
                  title="Remove logo"
                >
                  ×
                </button>
              )}
            </div>

            {/* UPLOAD */}

            <div className="flex-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />

              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() =>
                  fileInputRef.current?.click()
                }
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#111111] px-5 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingLogo ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <span className="text-base">
                      ↑
                    </span>
                    {form.business_logo_url
                      ? "Edit Logo"
                      : "Upload Logo"}
                  </>
                )}
              </button>

              <p className="mt-3 text-[10px] leading-5 text-[#999999]">
                JPG, PNG or WebP. Maximum file size
                is 5MB.
              </p>

              <p className="mt-1 text-[10px] leading-5 text-[#999999]">
                Your logo will appear on your store
                profile and to buyers.
              </p>
            </div>
          </div>
        </section>

        {/* CONTACT INFORMATION */}

        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <SectionHeading
            title="Contact Information"
            description="Give buyers ways to reach your business."
          />

          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <Field
              label="Business Phone"
              type="tel"
              value={form.business_phone}
              onChange={(value) =>
                updateField(
                  "business_phone",
                  value
                )
              }
              placeholder="+232 XX XXX XXX"
            />

            <Field
              label="Business Email"
              type="email"
              value={form.business_email}
              onChange={(value) =>
                updateField(
                  "business_email",
                  value
                )
              }
              placeholder="business@example.com"
            />

            <Field
              label="Website"
              type="url"
              value={form.website_url}
              onChange={(value) =>
                updateField(
                  "website_url",
                  value
                )
              }
              placeholder="https://example.com"
            />

            <Field
              label="Business Location"
              value={form.business_location}
              onChange={(value) =>
                updateField(
                  "business_location",
                  value
                )
              }
              placeholder="e.g. Freetown, Sierra Leone"
            />
          </div>
        </section>

        {/* BUSINESS OPERATIONS */}

        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <SectionHeading
            title="Business Operations"
            description="Let buyers know when and how you operate."
          />

          <div className="mt-7">
            <Field
              label="Business Hours"
              value={form.business_hours}
              onChange={(value) =>
                updateField(
                  "business_hours",
                  value
                )
              }
              placeholder="e.g. Mon - Sat, 8:00 AM - 6:00 PM"
            />
          </div>

          <div className="mt-6 rounded-2xl bg-[#f7f7f5] p-4">
            <label className="flex cursor-pointer items-start gap-4">
              <input
                type="checkbox"
                checked={
                  form.delivery_available
                }
                onChange={(event) =>
                  updateField(
                    "delivery_available",
                    event.target.checked
                  )
                }
                className="mt-1 h-5 w-5 accent-[#ff5a2a]"
              />

              <span>
                <span className="block text-xs font-black">
                  Delivery available
                </span>

                <span className="mt-1 block text-[10px] leading-5 text-[#888888]">
                  Buyers will see that your store
                  offers delivery.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* ACTIONS */}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            href="/seller/store"
            className="flex h-12 items-center justify-center rounded-xl border border-black/10 bg-white px-7 text-xs font-black text-[#555555] transition hover:bg-[#f5f5f3]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={
              saving ||
              uploadingLogo
            }
            className="flex h-12 items-center justify-center rounded-xl bg-[#111111] px-8 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving
              ? "Saving..."
              : "Save Changes"}
          </button>
        </div>
      </form>
    </main>
  );
}

/* =================================
   SECTION HEADING
================================= */

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h2 className="text-lg font-black">
        {title}
      </h2>

      <p className="mt-1 text-xs leading-5 text-[#999999]">
        {description}
      </p>
    </div>
  );
}

/* =================================
   FIELD
================================= */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-[10px] font-black uppercase tracking-wider text-[#777777]">
        {label}

        {required && (
          <span className="ml-1 text-[#ff5a2a]">
            *
          </span>
        )}
      </label>

      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className="mt-2 h-12 w-full rounded-xl border border-black/10 bg-[#fafaf8] px-4 text-sm font-medium outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:bg-white"
      />
    </div>
  );
}

/* =================================
   SKELETON
================================= */

function EditStoreSkeleton() {
  return (
    <main className="mx-auto max-w-4xl pb-12 animate-pulse">
      <div className="h-10 w-48 rounded-xl bg-[#eeeeec]" />

      <div className="mt-8 space-y-6">
        <SkeletonSection />
        <SkeletonSection />
        <SkeletonSection />
        <SkeletonSection />
      </div>
    </main>
  );
}

function SkeletonSection() {
  return (
    <div className="rounded-3xl bg-white p-8">
      <div className="h-6 w-48 rounded bg-[#eeeeec]" />
      <div className="mt-2 h-4 w-72 rounded bg-[#eeeeec]" />

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        <div className="h-12 rounded-xl bg-[#eeeeec]" />
        <div className="h-12 rounded-xl bg-[#eeeeec]" />
      </div>
    </div>
  );
}

/* =================================
   HELPERS
================================= */

function getInitials(name: string) {
  if (!name.trim()) return "M";

  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 1) {
    return words[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return (
    words[0][0] +
    words[1][0]
  ).toUpperCase();
}