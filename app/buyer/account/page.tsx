"use client";

import Link from "next/link";
import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type Profile = {
  id: string;
  role: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
};

export default function BuyerAccountPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef =
    useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [fullName, setFullName] =
    useState("");

  const [phone, setPhone] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [location, setLocation] =
    useState("");

  const [avatarUrl, setAvatarUrl] =
    useState<string | null>(null);

  const [selectedFile, setSelectedFile] =
    useState<File | null>(null);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [uploadingAvatar, setUploadingAvatar] =
    useState(false);

  const [removingAvatar, setRemovingAvatar] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  useEffect(() => {
    loadProfile();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }
    };
  }, [previewUrl]);

  async function loadProfile() {
    try {
      setLoading(true);
      setError("");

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
        router.replace(
          "/login?next=/buyer/account"
        );
        return;
      }

      const {
        data,
        error:
          profileError,
      } =
        await supabase
          .from("profiles")
          .select(
            `
              id,
              role,
              full_name,
              phone,
              email,
              avatar_url,
              location,
              created_at,
              updated_at
            `
          )
          .eq(
            "id",
            user.id
          )
          .maybeSingle();

      if (profileError) {
        throw profileError;
      }

      if (!data) {
        throw new Error(
          "Your MARKIT profile could not be found."
        );
      }

      if (
        data.role !==
        "buyer"
      ) {
        if (
          data.role ===
          "seller"
        ) {
          router.replace(
            "/seller"
          );
          return;
        }

        if (
          data.role ===
          "admin"
        ) {
          router.replace(
            "/admin"
          );
          return;
        }

        throw new Error(
          "This account is not registered as a buyer."
        );
      }

      const loadedProfile =
        data as Profile;

      setProfile(
        loadedProfile
      );

      setFullName(
        loadedProfile.full_name ||
          ""
      );

      setPhone(
        loadedProfile.phone ||
          ""
      );

      setEmail(
        loadedProfile.email ||
          user.email ||
          ""
      );

      setLocation(
        loadedProfile.location ||
          ""
      );

      setAvatarUrl(
        loadedProfile.avatar_url ||
          null
      );
    } catch (err) {
      console.error(
        "Buyer profile loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your account."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * =====================================================
   * FILE SELECTION
   * =====================================================
   */

  function handleFileSelect(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");
    setSuccess("");

    /*
     * Only images.
     */

    if (!file.type.startsWith("image/")) {
      setError(
        "Please choose an image file."
      );

      event.target.value = "";
      return;
    }

    /*
     * Maximum 5 MB.
     */

    const maxSize =
      5 * 1024 * 1024;

    if (file.size > maxSize) {
      setError(
        "Profile pictures must be 5 MB or smaller."
      );

      event.target.value = "";
      return;
    }

    /*
     * Create preview.
     */

    if (previewUrl) {
      URL.revokeObjectURL(
        previewUrl
      );
    }

    const newPreviewUrl =
      URL.createObjectURL(
        file
      );

    setSelectedFile(
      file
    );

    setPreviewUrl(
      newPreviewUrl
    );
  }

  /*
   * =====================================================
   * UPLOAD AVATAR
   * =====================================================
   */

  async function uploadAvatar(
    userId: string,
    file: File
  ) {
    setUploadingAvatar(
      true
    );

    try {
      const extension =
        file.name
          .split(".")
          .pop()
          ?.toLowerCase() ||
        "jpg";

      const filePath =
        `${userId}/${crypto.randomUUID()}.${extension}`;

      /*
       * Upload new picture.
       */

      const {
        error: uploadError,
      } =
        await supabase.storage
          .from(
            "profile-images"
          )
          .upload(
            filePath,
            file,
            {
              cacheControl:
                "3600",
              upsert: false,
              contentType:
                file.type,
            }
          );

      if (uploadError) {
        throw new Error(
          `Profile picture upload failed: ${uploadError.message}`
        );
      }

      /*
       * Get public URL.
       */

      const {
        data:
          publicUrlData,
      } =
        supabase.storage
          .from(
            "profile-images"
          )
          .getPublicUrl(
            filePath
          );

      const publicUrl =
        publicUrlData
          ?.publicUrl;

      if (!publicUrl) {
        throw new Error(
          "The picture was uploaded, but its URL could not be created."
        );
      }

      /*
       * Save URL to profile.
       */

      const {
        error:
          profileUpdateError,
      } =
        await supabase
          .from("profiles")
          .update({
            avatar_url:
              publicUrl,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            userId
          );

      if (profileUpdateError) {
        /*
         * Try to remove the uploaded file if saving
         * the profile fails.
         */
        await supabase.storage
          .from(
            "profile-images"
          )
          .remove([
            filePath,
          ]);

        throw new Error(
          `Profile picture could not be saved: ${profileUpdateError.message}`
        );
      }

      /*
       * Delete the previous picture if it belongs to
       * our profile-images bucket.
       */

      if (
        avatarUrl &&
        avatarUrl.includes(
          "/storage/v1/object/public/profile-images/"
        )
      ) {
        const oldPath =
          extractProfileImagePath(
            avatarUrl
          );

        if (oldPath) {
          await supabase.storage
            .from(
              "profile-images"
            )
            .remove([
              oldPath,
            ]);
        }
      }

      setAvatarUrl(
        publicUrl
      );

      setProfile(
        (current) =>
          current
            ? {
                ...current,
                avatar_url:
                  publicUrl,
              }
            : current
      );

      /*
       * Clear temporary selection.
       */

      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }

      setPreviewUrl(
        null
      );

      setSelectedFile(
        null
      );

      if (
        fileInputRef.current
      ) {
        fileInputRef.current.value =
          "";
      }

      setSuccess(
        "Your profile picture has been updated."
      );
    } finally {
      setUploadingAvatar(
        false
      );
    }
  }

  /*
   * =====================================================
   * SAVE PROFILE
   * =====================================================
   */

  async function saveProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        router.replace(
          "/login?next=/buyer/account"
        );
        return;
      }

      const cleanName =
        fullName.trim();

      if (!cleanName) {
        throw new Error(
          "Please enter your full name."
        );
      }

      /*
       * Update text profile data.
       */

      const {
        data: updatedProfile,
        error:
          updateError,
      } =
        await supabase
          .from("profiles")
          .update({
            full_name:
              cleanName,

            phone:
              phone.trim() ||
              null,

            email:
              email.trim() ||
              null,

            location:
              location.trim() ||
              null,

            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            user.id
          )
          .select(
            `
              id,
              role,
              full_name,
              phone,
              email,
              avatar_url,
              location,
              created_at,
              updated_at
            `
          )
          .single();

      if (updateError) {
        throw updateError;
      }

      setProfile(
        updatedProfile as Profile
      );

      /*
       * Upload selected avatar after successfully
       * saving the profile fields.
       */

      if (selectedFile) {
        await uploadAvatar(
          user.id,
          selectedFile
        );
      } else {
        setSuccess(
          "Your profile has been updated successfully."
        );
      }
    } catch (err) {
      console.error(
        "Buyer profile update error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  /*
   * =====================================================
   * REMOVE PROFILE PICTURE
   * =====================================================
   */

  async function removeAvatar() {
    if (!avatarUrl) {
      return;
    }

    try {
      setRemovingAvatar(
        true
      );

      setError("");
      setSuccess("");

      const {
        data: {
          user,
        },
      } =
        await supabase.auth.getUser();

      if (!user) {
        router.replace(
          "/login?next=/buyer/account"
        );
        return;
      }

      /*
       * Remove actual storage file when it is one of
       * our profile-images files.
       */

      const imagePath =
        extractProfileImagePath(
          avatarUrl
        );

      if (imagePath) {
        const {
          error:
            storageError,
        } =
          await supabase.storage
            .from(
              "profile-images"
            )
            .remove([
              imagePath,
            ]);

        if (storageError) {
          console.error(
            "Profile image storage deletion error:",
            storageError
          );
        }
      }

      /*
       * Remove URL from profile.
       */

      const {
        error:
          updateError,
      } =
        await supabase
          .from("profiles")
          .update({
            avatar_url:
              null,
            updated_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            user.id
          );

      if (updateError) {
        throw updateError;
      }

      setAvatarUrl(
        null
      );

      setProfile(
        (current) =>
          current
            ? {
                ...current,
                avatar_url:
                  null,
              }
            : current
      );

      if (previewUrl) {
        URL.revokeObjectURL(
          previewUrl
        );
      }

      setPreviewUrl(
        null
      );

      setSelectedFile(
        null
      );

      if (
        fileInputRef.current
      ) {
        fileInputRef.current.value =
          "";
      }

      setSuccess(
        "Your profile picture has been removed."
      );
    } catch (err) {
      console.error(
        "Remove avatar error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove your profile picture."
      );
    } finally {
      setRemovingAvatar(
        false
      );
    }
  }

  /*
   * =====================================================
   * LOGOUT
   * =====================================================
   */

  async function handleLogout() {
    try {
      setLoggingOut(
        true
      );

      setError("");

      const {
        error:
          logoutError,
      } =
        await supabase.auth.signOut();

      if (logoutError) {
        throw logoutError;
      }

      router.replace(
        "/login"
      );

      router.refresh();
    } catch (err) {
      console.error(
        "Buyer logout error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to log out."
      );

      setLoggingOut(
        false
      );
    }
  }

  function getInitials(
    name: string
  ) {
    const parts =
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (
      parts.length ===
      0
    ) {
      return "B";
    }

    if (
      parts.length ===
      1
    ) {
      return parts[0]
        .charAt(0)
        .toUpperCase();
    }

    return (
      parts[0]
        .charAt(0) +
      parts[1]
        .charAt(0)
    ).toUpperCase();
  }

  function formatJoinDate(
    date: string
  ) {
    const parsed =
      new Date(date);

    if (
      Number.isNaN(
        parsed.getTime()
      )
    ) {
      return "Member";
    }

    return parsed.toLocaleDateString(
      "en-SL",
      {
        month: "long",
        year: "numeric",
      }
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">

        <header className="border-b border-black/5 bg-white">

          <div className="mx-auto flex h-[76px] max-w-7xl items-center px-5 sm:px-8 lg:px-10">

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

        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">

          <div className="grid gap-6 lg:grid-cols-[300px_1fr]">

            <div className="h-[300px] animate-pulse rounded-3xl bg-white" />

            <div className="h-[500px] animate-pulse rounded-3xl bg-white" />

          </div>

        </div>

      </main>
    );
  }

  if (!profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-5">

        <div className="max-w-md text-center">

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl shadow-sm">
            !
          </div>

          <h1 className="mt-5 text-xl font-black">
            Account unavailable
          </h1>

          <p className="mt-2 text-xs leading-6 text-[#777777]">
            {error ||
              "Your buyer profile could not be loaded."}
          </p>

          <Link
            href="/buyer"
            className="mt-6 inline-flex rounded-xl bg-[#ff5a2a] px-5 py-3 text-xs font-black text-white"
          >
            Back to Marketplace
          </Link>

        </div>

      </main>
    );
  }

  const displayAvatar =
    previewUrl ||
    avatarUrl;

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
            href="/buyer"
            className="hidden rounded-xl px-3 py-2 text-[10px] font-black text-[#777777] hover:text-[#ff5a2a] sm:block"
          >
            Marketplace
          </Link>

          <Link
            href="/buyer/products"
            className="hidden rounded-xl px-3 py-2 text-[10px] font-black text-[#777777] hover:text-[#ff5a2a] sm:block"
          >
            Browse
          </Link>

          <Link
            href="/buyer/saved"
            className="hidden rounded-xl px-3 py-2 text-[10px] font-black text-[#777777] hover:text-[#ff5a2a] sm:block"
          >
            Saved
          </Link>
<div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]">

            {displayAvatar ? (
              <img
                src={
                  displayAvatar
                }
                alt={
                  profile.full_name ||
                  "Buyer"
                }
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(
                profile.full_name ||
                  "Buyer"
              )
            )}

          </div>

        </div>

      </header>

      {/* =================================================
       * PAGE
       * ================================================= */}

      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">

        <div className="mb-7">

          <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Account
          </p>

          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
            My Account
          </h1>

          <p className="mt-2 text-sm text-[#777777]">
            Manage your MARKIT buyer profile and account.
          </p>

        </div>

        {/* =================================================
         * ALERTS
         * ================================================= */}

        {error && (
          <div className="mb-5 rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

            <p className="text-xs font-black text-[#d94318]">
              Account notice
            </p>

            <p className="mt-1 break-words text-[10px] leading-5 text-[#8f321a]">
              {error}
            </p>

          </div>
        )}

        {success && (
          <div className="mb-5 rounded-2xl border border-[#d7eee1] bg-[#f5fbf7] p-5">

            <p className="text-xs font-black text-[#16734a]">
              ✓ {success}
            </p>

          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">

          {/* =================================================
           * SIDEBAR
           * ================================================= */}

          <aside className="space-y-4">

            <div className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm">

              <div className="flex items-center gap-4">

                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#111111] text-lg font-black text-[#ff5a2a]">

                  {displayAvatar ? (
                    <img
                      src={
                        displayAvatar
                      }
                      alt={
                        profile.full_name ||
                        "Buyer"
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(
                      profile.full_name ||
                        "Buyer"
                    )
                  )}

                </div>

                <div className="min-w-0">

                  <p className="truncate text-sm font-black">
                    {profile.full_name ||
                      "MARKIT Buyer"}
                  </p>

                  <p className="mt-1 truncate text-[10px] text-[#999999]">
                    {profile.email ||
                      "No email"}
                  </p>

                </div>

              </div>

              <div className="mt-5 rounded-xl bg-[#f7f7f5] p-4">

                <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Member Since
                </p>

                <p className="mt-1 text-xs font-black">
                  {formatJoinDate(
                    profile.created_at
                  )}
                </p>

              </div>

            </div>

            <div className="overflow-hidden rounded-2xl border border-black/5 bg-white">

              <AccountLink
                href="/buyer"
                icon="⌂"
                label="Marketplace"
              />

              <AccountLink
                href="/buyer/products"
                icon="▣"
                label="Browse Products"
              />

              <AccountLink
                href="/buyer/saved"
                icon="♡"
                label="Saved Products"
              />
</div>

            <button
              type="button"
              onClick={
                handleLogout
              }
              disabled={
                loggingOut
              }
              className="flex w-full items-center gap-3 rounded-2xl border border-[#ffd9d0] bg-white px-4 py-4 text-left text-xs font-black text-[#d94318] transition hover:bg-[#fff7f4] disabled:opacity-50"
            >

              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff0eb]">
                ↪
              </span>

              <span>
                {loggingOut
                  ? "Logging out..."
                  : "Log out"}
              </span>

            </button>

          </aside>

          {/* =================================================
           * MAIN
           * ================================================= */}

          <div className="space-y-6">

            {/* PROFILE */}

            <section className="rounded-3xl border border-black/5 bg-white shadow-sm">

              <div className="border-b border-black/5 p-5 sm:p-6">

                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                  Profile
                </p>

                <h2 className="mt-1 text-xl font-black tracking-[-0.03em]">
                  Personal Information
                </h2>

                <p className="mt-2 text-xs leading-5 text-[#999999]">
                  Update your information and profile picture.
                </p>

              </div>

              <form
                onSubmit={
                  saveProfile
                }
                className="p-5 sm:p-6"
              >

                {/* PROFILE PICTURE */}

                <div className="rounded-2xl border border-black/5 bg-[#fafaf9] p-5">

                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

                    <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-[#111111] text-2xl font-black text-[#ff5a2a]">

                      {displayAvatar ? (
                        <img
                          src={
                            displayAvatar
                          }
                          alt={
                            profile.full_name ||
                            "Buyer"
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(
                          profile.full_name ||
                            "Buyer"
                        )
                      )}

                    </div>

                    <div className="min-w-0 flex-1">

                      <p className="text-sm font-black">
                        Profile Picture
                      </p>

                      <p className="mt-1 max-w-lg text-[10px] leading-5 text-[#999999]">
                        Upload a clear profile picture. JPG, PNG,
                        WEBP and other standard image formats up to
                        5 MB are supported.
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">

                        <input
                          ref={
                            fileInputRef
                          }
                          type="file"
                          accept="image/*"
                          onChange={
                            handleFileSelect
                          }
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            fileInputRef.current?.click()
                          }
                          disabled={
                            uploadingAvatar ||
                            removingAvatar ||
                            saving
                          }
                          className="rounded-xl bg-[#111111] px-4 py-3 text-[10px] font-black text-white transition hover:bg-[#ff5a2a] disabled:opacity-50"
                        >
                          {selectedFile
                            ? "Choose Another"
                            : "Upload Picture"}
                        </button>

                        {avatarUrl &&
                          !selectedFile && (
                            <button
                              type="button"
                              onClick={
                                removeAvatar
                              }
                              disabled={
                                removingAvatar ||
                                saving
                              }
                              className="rounded-xl border border-[#ffd9d0] bg-white px-4 py-3 text-[10px] font-black text-[#d94318] transition hover:bg-[#fff7f4] disabled:opacity-50"
                            >
                              {removingAvatar
                                ? "Removing..."
                                : "Remove Picture"}
                            </button>
                          )}

                      </div>

                      {selectedFile && (
                        <div className="mt-3">

                          <p className="text-[9px] font-bold text-[#777777]">
                            Selected:
                            {" "}
                            <span className="font-black text-[#111111]">
                              {
                                selectedFile.name
                              }
                            </span>
                          </p>

                          <p className="mt-1 text-[8px] text-[#aaaaaa]">
                            Click “Save Changes” to upload it.
                          </p>

                        </div>
                      )}

                    </div>

                  </div>

                </div>

                {/* FIELDS */}

                <div className="mt-6 grid gap-5 md:grid-cols-2">

                  {/* FULL NAME */}

                  <div>

                    <label
                      htmlFor="full_name"
                      className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]"
                    >
                      Full Name
                    </label>

                    <input
                      id="full_name"
                      type="text"
                      value={
                        fullName
                      }
                      onChange={(
                        event
                      ) =>
                        setFullName(
                          event.target.value
                        )
                      }
                      placeholder="Your full name"
                      className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                  </div>

                  {/* EMAIL */}

                  <div>

                    <label
                      htmlFor="email"
                      className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]"
                    >
                      Email
                    </label>

                    <input
                      id="email"
                      type="email"
                      value={
                        email
                      }
                      onChange={(
                        event
                      ) =>
                        setEmail(
                          event.target.value
                        )
                      }
                      placeholder="Your email address"
                      className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                  </div>

                  {/* PHONE */}

                  <div>

                    <label
                      htmlFor="phone"
                      className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]"
                    >
                      Phone Number
                    </label>

                    <input
                      id="phone"
                      type="tel"
                      value={
                        phone
                      }
                      onChange={(
                        event
                      ) =>
                        setPhone(
                          event.target.value
                        )
                      }
                      placeholder="Your phone number"
                      className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                  </div>

                  {/* LOCATION */}

                  <div>

                    <label
                      htmlFor="location"
                      className="mb-2 block text-[10px] font-black uppercase tracking-wider text-[#777777]"
                    >
                      Location
                    </label>

                    <input
                      id="location"
                      type="text"
                      value={
                        location
                      }
                      onChange={(
                        event
                      ) =>
                        setLocation(
                          event.target.value
                        )
                      }
                      placeholder="Freetown, Bo, Kenema..."
                      className="h-12 w-full rounded-xl border border-black/10 bg-white px-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] focus:ring-4 focus:ring-[#ff5a2a]/10"
                    />

                  </div>

                </div>

                {/* SAVE */}

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">

                  <p className="text-[9px] text-[#aaaaaa]">
                    Changes are saved directly to your MARKIT profile.
                  </p>

                  <button
                    type="submit"
                    disabled={
                      saving ||
                      uploadingAvatar ||
                      removingAvatar
                    }
                    className="rounded-xl bg-[#ff5a2a] px-6 py-3.5 text-xs font-black text-white transition hover:bg-[#ef4d20] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ||
                    uploadingAvatar
                      ? "Saving..."
                      : "Save Changes"}
                  </button>

                </div>

              </form>

            </section>

            {/* ACCOUNT INFORMATION */}

            <section className="rounded-3xl border border-black/5 bg-white shadow-sm">

              <div className="border-b border-black/5 p-5 sm:p-6">

                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                  Account Details
                </p>

                <h2 className="mt-1 text-xl font-black tracking-[-0.03em]">
                  Account Information
                </h2>

              </div>

              <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">

                <AccountInfo
                  label="Account Type"
                  value="Buyer"
                />

                <AccountInfo
                  label="MARKIT ID"
                  value={
                    profile.id
                  }
                />

                <AccountInfo
                  label="Email"
                  value={
                    profile.email ||
                    "Not provided"
                  }
                />

                <AccountInfo
                  label="Phone"
                  value={
                    profile.phone ||
                    "Not provided"
                  }
                />

              </div>

            </section>

            {/* SAFETY */}

            <section className="rounded-3xl bg-[#111111] p-5 text-white sm:p-6">

              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                Account Safety
              </p>

              <h2 className="mt-2 text-lg font-black">
                Keep your account secure
              </h2>

              <p className="mt-2 max-w-2xl text-[10px] leading-5 text-white/50">
                Never share your MARKIT password with anyone.
                When contacting sellers, keep your account
                information and payment credentials secure.
              </p>

              <Link
                href="/forgot-password"
                className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 text-[10px] font-black text-[#111111] transition hover:bg-[#ff5a2a] hover:text-white"
              >
                Change / Reset Password
              </Link>

            </section>

          </div>

        </div>

      </section>

    </main>
  );
}

/* ========================================================
 * EXTRACT PROFILE IMAGE PATH
 * ======================================================== */

function extractProfileImagePath(
  url: string
) {
  const marker =
    "/storage/v1/object/public/profile-images/";

  const index =
    url.indexOf(marker);

  if (index === -1) {
    return null;
  }

  return decodeURIComponent(
    url.slice(
      index +
        marker.length
    )
  );
}

/* ========================================================
 * ACCOUNT LINK
 * ======================================================== */

function AccountLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 border-b border-black/5 px-4 py-3.5 text-xs font-bold text-[#555555] transition last:border-0 hover:bg-[#fafaf9] hover:text-[#ff5a2a]"
    >

      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f7f7f5] text-sm">
        {icon}
      </span>

      <span>
        {label}
      </span>

    </Link>
  );
}

/* ========================================================
 * ACCOUNT INFO
 * ======================================================== */

function AccountInfo({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-[#f7f7f5] p-4">

      <p className="text-[9px] font-bold uppercase tracking-wider text-[#aaaaaa]">
        {label}
      </p>

      <p className="mt-1 break-words text-xs font-black text-[#333333]">
        {value}
      </p>

    </div>
  );
}