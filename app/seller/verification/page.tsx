"use client";

import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

type VerificationStatus =
  | "not_submitted"
  | "not_started"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected";

type VerificationRecord = {
  id: string;
  seller_id: string;
  status: string;
  id_document_path: string | null;
  rejection_reason: string | null;
  submitted_at: string | null;
  created_at: string;
};

export default function SellerVerificationPage() {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] =
    useState<string | null>(null);

  const [verification, setVerification] =
    useState<VerificationRecord | null>(null);

  const [file, setFile] =
    useState<File | null>(null);

  const [fileName, setFileName] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [uploading, setUploading] =
    useState(false);

  const [checkingStatus, setCheckingStatus] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  useEffect(() => {
    loadVerification();
  }, []);

  useEffect(() => {
    const status =
      getNormalizedStatus(
        verification?.status
      );

    if (
      status !== "submitted" &&
      status !== "under_review"
    ) {
      return;
    }

    const interval =
      window.setInterval(() => {
        refreshVerificationStatus();
      }, 10000);

    return () => {
      window.clearInterval(interval);
    };
  }, [verification]);

  async function loadVerification() {
    try {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw authError;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      setUserId(user.id);

      const {
        data,
        error: verificationError,
      } = await supabase
        .from("seller_verifications")
        .select(
          `
            id,
            seller_id,
            status,
            id_document_path,
            rejection_reason,
            submitted_at,
            created_at
          `
        )
        .eq(
          "seller_id",
          user.id
        )
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

      if (verificationError) {
        throw verificationError;
      }

      setVerification(
        data as VerificationRecord | null
      );
    } catch (err) {
      console.error(
        "Verification loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your verification status."
      );
    } finally {
      setLoading(false);
    }
  }

  async function refreshVerificationStatus() {
    if (!userId) {
      return;
    }

    try {
      setCheckingStatus(true);

      const {
        data,
        error: verificationError,
      } = await supabase
        .from("seller_verifications")
        .select(
          `
            id,
            seller_id,
            status,
            id_document_path,
            rejection_reason,
            submitted_at,
            created_at
          `
        )
        .eq(
          "seller_id",
          userId
        )
        .order("created_at", {
          ascending: false,
        })
        .limit(1)
        .maybeSingle();

      if (verificationError) {
        throw verificationError;
      }

      setVerification(
        data as VerificationRecord | null
      );
    } catch (err) {
      console.error(
        "Verification status refresh error:",
        err
      );
    } finally {
      setCheckingStatus(false);
    }
  }

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setError("");
    setMessage("");

    const selectedFile =
      event.target.files?.[0] || null;

    if (!selectedFile) {
      setFile(null);
      setFileName("");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (
      !allowedTypes.includes(
        selectedFile.type
      )
    ) {
      setError(
        "Please upload a JPG, PNG, WEBP, or PDF document."
      );

      event.target.value = "";
      setFile(null);
      setFileName("");
      return;
    }

    const maxSize =
      10 * 1024 * 1024;

    if (
      selectedFile.size > maxSize
    ) {
      setError(
        "The document must be 10MB or smaller."
      );

      event.target.value = "";
      setFile(null);
      setFileName("");
      return;
    }

    setFile(selectedFile);
    setFileName(
      selectedFile.name
    );
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!userId) {
      setError(
        "Your account could not be identified."
      );
      return;
    }

    if (!file) {
      setError(
        "Please upload your identification document."
      );
      return;
    }

    const currentStatus =
      getNormalizedStatus(
        verification?.status
      );

    if (
      currentStatus ===
        "submitted" ||
      currentStatus ===
        "under_review"
    ) {
      setError(
        "Your verification is already under review."
      );
      return;
    }

    if (
      currentStatus ===
      "approved"
    ) {
      setError(
        "Your identity is already verified."
      );
      return;
    }

    setUploading(true);

    try {
      const extension =
        getFileExtension(file);

      const filePath =
        `${userId}/${crypto.randomUUID()}.${extension}`;

      /*
       * ==========================================
       * UPLOAD IDENTIFICATION DOCUMENT
       * ==========================================
       */
      const {
        error: uploadError,
      } = await supabase.storage
        .from(
          "seller-verification"
        )
        .upload(
          filePath,
          file,
          {
            upsert: false,
            contentType:
              file.type,
          }
        );

      if (uploadError) {
        throw new Error(
          `Document upload failed: ${uploadError.message}`
        );
      }

      /*
       * ==========================================
       * UPDATE EXISTING VERIFICATION RECORD
       * ==========================================
       */
      if (verification?.id) {
        const {
          data,
          error: updateError,
        } = await supabase
          .from(
            "seller_verifications"
          )
          .update({
            id_document_path:
              filePath,

            /*
             * IMPORTANT:
             * The database enum accepts "submitted",
             * not "pending".
             */
            status:
              "submitted",

            rejection_reason:
              null,

            submitted_at:
              new Date().toISOString(),
          })
          .eq(
            "id",
            verification.id
          )
          .eq(
            "seller_id",
            userId
          )
          .select(
            `
              id,
              seller_id,
              status,
              id_document_path,
              rejection_reason,
              submitted_at,
              created_at
            `
          )
          .single();

        if (updateError) {
          await supabase.storage
            .from(
              "seller-verification"
            )
            .remove([
              filePath,
            ]);

          throw new Error(
            `Verification record update failed: ${updateError.message}`
          );
        }

        /*
         * Remove old document after successful
         * database update.
         */
        if (
          verification.id_document_path &&
          verification.id_document_path !==
            filePath
        ) {
          const {
            error: removeError,
          } =
            await supabase.storage
              .from(
                "seller-verification"
              )
              .remove([
                verification.id_document_path,
              ]);

          if (removeError) {
            console.warn(
              "Old verification document could not be removed:",
              removeError
            );
          }
        }

        setVerification(
          data as VerificationRecord
        );
      } else {
        /*
         * Fallback if the verification record
         * wasn't created during signup.
         */
        const {
          data,
          error: insertError,
        } = await supabase
          .from(
            "seller_verifications"
          )
          .insert({
            seller_id:
              userId,

            id_document_path:
              filePath,

            status:
              "submitted",

            submitted_at:
              new Date().toISOString(),
          })
          .select(
            `
              id,
              seller_id,
              status,
              id_document_path,
              rejection_reason,
              submitted_at,
              created_at
            `
          )
          .single();

        if (insertError) {
          await supabase.storage
            .from(
              "seller-verification"
            )
            .remove([
              filePath,
            ]);

          throw new Error(
            `Verification record creation failed: ${insertError.message}`
          );
        }

        setVerification(
          data as VerificationRecord
        );
      }

      setFile(null);
      setFileName("");

      const input =
        document.getElementById(
          "verification-document"
        ) as HTMLInputElement | null;

      if (input) {
        input.value = "";
      }

      setMessage(
        "Your identification document has been submitted successfully. Your verification is now awaiting review."
      );
    } catch (err) {
      console.error(
        "Verification submission error:",
        err
      );

      setError(
        err instanceof Error
          ? `Unable to submit your verification document: ${err.message}`
          : "Unable to submit your verification document."
      );
    } finally {
      setUploading(false);
    }
  }

  function handleContinueToActivation() {
    router.push(
      "/seller/activation"
    );
  }

  const status =
    getNormalizedStatus(
      verification?.status
    );

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] px-5 py-10 text-[#111111]">
        <div className="mx-auto w-full max-w-2xl">
          <div className="rounded-3xl border border-black/5 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111111] text-xl font-black text-[#ff5a2a]">
              M
            </div>

            <p className="mt-5 text-sm font-black">
              Loading verification...
            </p>

            <p className="mt-1 text-xs text-[#999999]">
              Checking your seller account.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-5 py-8 text-[#111111] sm:px-8 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">

        {/* BRAND */}
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ff5a2a] text-xl font-black text-white">
            M
          </div>

          <p className="mt-4 text-[9px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
            MARKIT SELLER
          </p>

          <h1 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Verify Your Identity
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#777777]">
            Complete identity verification before
            activating your seller account.
          </p>
        </div>

        {/* PROGRESS */}
        <div className="mb-6 rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-center gap-2">

            <ProgressStep
              number="1"
              label="Verification"
              active={
                status !==
                "approved"
              }
              completed={
                status ===
                "approved"
              }
            />

            <div className="mt-4 h-px flex-1 bg-black/10" />

            <ProgressStep
              number="2"
              label="Activation"
              active={
                status ===
                "approved"
              }
              completed={false}
            />

            <div className="mt-4 h-px flex-1 bg-black/10" />

            <ProgressStep
              number="3"
              label="Seller Home"
              active={false}
              completed={false}
            />

          </div>
        </div>

        {/* APPROVED */}
        {status === "approved" && (
          <div className="mb-6 rounded-2xl border border-[#d8eee2] bg-[#f4fbf7] p-5">
            <div className="flex items-start gap-4">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16734a] text-sm font-black text-white">
                ✓
              </div>

              <div className="flex-1">

                <p className="text-sm font-black text-[#16734a]">
                  Identity Verified
                </p>

                <p className="mt-1 text-xs leading-5 text-[#4b7b65]">
                  Your identity verification has been
                  approved. You can now continue to
                  seller activation.
                </p>

                <button
                  type="button"
                  onClick={
                    handleContinueToActivation
                  }
                  className="mt-4 rounded-xl bg-[#16734a] px-5 py-3 text-xs font-black text-white transition hover:opacity-90"
                >
                  Continue to Activation →
                </button>

              </div>
            </div>
          </div>
        )}

        {/* SUBMITTED / UNDER REVIEW */}
        {(status === "submitted" ||
          status ===
            "under_review") && (
          <div className="mb-6 rounded-2xl border border-[#f1dfb5] bg-[#fffaf0] p-5">
            <div className="flex items-start gap-4">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a16207] text-sm font-black text-white">
                ◷
              </div>

              <div className="flex-1">

                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-black text-[#8a6207]">
                    Verification Under Review
                  </p>

                  {checkingStatus && (
                    <span className="text-[9px] font-bold text-[#a58a4c]">
                      Checking...
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs leading-5 text-[#806d36]">
                  Your identification document has
                  been submitted successfully. Our
                  administration team is reviewing it.
                </p>

                {verification?.submitted_at && (
                  <p className="mt-2 text-[10px] font-bold text-[#a58a4c]">
                    Submitted{" "}
                    {formatDate(
                      verification.submitted_at
                    )}
                  </p>
                )}

                <button
                  type="button"
                  onClick={
                    refreshVerificationStatus
                  }
                  disabled={
                    checkingStatus
                  }
                  className="mt-4 rounded-lg border border-[#e8d9b0] bg-white px-4 py-2 text-[10px] font-black text-[#8a6207] transition hover:bg-[#fffdf6] disabled:opacity-50"
                >
                  {checkingStatus
                    ? "Checking..."
                    : "Check Status"}
                </button>

              </div>
            </div>
          </div>
        )}

        {/* REJECTED */}
        {status === "rejected" && (
          <div className="mb-6 rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">
            <div className="flex items-start gap-4">

              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d94318] text-sm font-black text-white">
                ×
              </div>

              <div className="flex-1">

                <p className="text-sm font-black text-[#d94318]">
                  Verification Rejected
                </p>

                <p className="mt-1 text-xs leading-5 text-[#8f321a]">
                  Your previous identification
                  document was not approved. Review
                  the reason and submit a new document.
                </p>

                {verification?.rejection_reason && (
                  <div className="mt-4 rounded-xl bg-white p-4">

                    <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                      Rejection Reason
                    </p>

                    <p className="mt-2 text-xs font-bold leading-5 text-[#8f321a]">
                      {
                        verification.rejection_reason
                      }
                    </p>

                  </div>
                )}

              </div>
            </div>
          </div>
        )}

        {/* SUCCESS */}
        {message && (
          <div className="mb-6 rounded-2xl border border-[#d8eee2] bg-[#f4fbf7] p-5">
            <p className="text-xs font-black text-[#16734a]">
              ✓ {message}
            </p>
          </div>
        )}

        {/* UPLOAD */}
        {status !== "approved" &&
          status !== "submitted" &&
          status !==
            "under_review" && (
            <section className="overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">

              <div className="border-b border-black/5 p-6 sm:p-8">

                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                  Step 1
                </p>

                <h2 className="mt-2 text-xl font-black sm:text-2xl">
                  {status === "rejected"
                    ? "Submit a New Document"
                    : "Upload Identification"}
                </h2>

                <p className="mt-2 text-xs leading-5 text-[#777777]">
                  Upload a clear photo or PDF of a
                  valid identification document.
                </p>

              </div>

              <form
                onSubmit={
                  handleSubmit
                }
                className="p-6 sm:p-8"
              >

                {/* UPLOAD BOX */}
                <label
                  htmlFor="verification-document"
                  className={`block cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
                    file
                      ? "border-[#16734a] bg-[#f4fbf7]"
                      : "border-black/10 bg-[#fafaf9] hover:border-[#ff5a2a] hover:bg-[#fff8f5]"
                  }`}
                >

                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111111] text-xl font-black text-white">
                    ↑
                  </div>

                  <p className="mt-4 text-sm font-black">
                    {file
                      ? "Document selected"
                      : "Upload your ID document"}
                  </p>

                  <p className="mt-2 text-[10px] leading-5 text-[#999999]">
                    JPG, PNG, WEBP or PDF
                    <br />
                    Maximum file size: 10MB
                  </p>

                  {fileName && (
                    <div className="mx-auto mt-4 max-w-md rounded-xl bg-white px-4 py-3 shadow-sm">
                      <p className="truncate text-xs font-black">
                        {fileName}
                      </p>
                    </div>
                  )}

                  <input
                    id="verification-document"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    onChange={
                      handleFileChange
                    }
                    className="hidden"
                    disabled={
                      uploading
                    }
                  />

                </label>

                {/* REQUIREMENTS */}
                <div className="mt-6 rounded-2xl bg-[#f7f7f5] p-5">

                  <p className="text-[10px] font-black uppercase tracking-wider text-[#777777]">
                    Document Requirements
                  </p>

                  <div className="mt-4 space-y-3">

                    <Requirement
                      text="Document must be clear and readable."
                    />

                    <Requirement
                      text="Your name and identifying information must be visible."
                    />

                    <Requirement
                      text="The document must belong to you."
                    />

                    <Requirement
                      text="Do not upload an edited or altered document."
                    />

                    <Requirement
                      text="Accepted formats: JPG, PNG, WEBP or PDF."
                    />

                  </div>
                </div>

                {/* ERROR */}
                {error && (
                  <div className="mt-5 rounded-xl border border-[#ffd9d0] bg-[#fff7f4] px-4 py-3">
                    <p className="break-words text-xs font-black leading-5 text-[#d94318]">
                      × {error}
                    </p>
                  </div>
                )}

                {/* BUTTON */}
                <button
                  type="submit"
                  disabled={
                    uploading ||
                    !file
                  }
                  className="mt-6 w-full rounded-xl bg-[#111111] px-5 py-4 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploading
                    ? "Submitting Document..."
                    : status === "rejected"
                    ? "Resubmit for Verification"
                    : "Submit for Verification"}
                </button>

              </form>
            </section>
          )}

        {/* DOCUMENT INFORMATION */}
        {(status ===
          "submitted" ||
          status ===
            "under_review") &&
          verification?.id_document_path && (
            <div className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">

              <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                Submitted Document
              </p>

              <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#f7f7f5] p-4">

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-xs font-black text-white">
                  ID
                </div>

                <div className="min-w-0">

                  <p className="text-xs font-black">
                    Identification document submitted
                  </p>

                  <p className="mt-1 truncate text-[9px] text-[#999999]">
                    {
                      verification.id_document_path
                    }
                  </p>

                </div>

              </div>
            </div>
          )}

        {/* FOOTER */}
        <div className="mt-6 text-center">
          <p className="text-[9px] leading-5 text-[#999999]">
            Your identification document is stored
            securely and is only used for MARKIT seller
            verification.
          </p>
        </div>

      </div>
    </main>
  );
}

function getNormalizedStatus(
  value?: string | null
): VerificationStatus {
  if (!value) {
    return "not_submitted";
  }

  const normalized =
    value
      .toLowerCase()
      .trim();

  switch (normalized) {
    case "approved":
    case "verified":
      return "approved";

    case "rejected":
    case "declined":
      return "rejected";

    case "submitted":
      return "submitted";

    case "under_review":
    case "under review":
      return "under_review";

    case "not_started":
    case "not started":
      return "not_started";

    default:
      return "not_submitted";
  }
}

function getFileExtension(
  file: File
) {
  const parts =
    file.name.split(".");

  if (parts.length <= 1) {
    return "file";
  }

  return (
    parts[
      parts.length - 1
    ]?.toLowerCase() ||
    "file"
  );
}

function formatDate(
  value: string
) {
  return new Date(
    value
  ).toLocaleString("en-SL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ProgressStep({
  number,
  label,
  active,
  completed,
}: {
  number: string;
  label: string;
  active: boolean;
  completed: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">

      <div
        className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black ${
          completed
            ? "bg-[#16734a] text-white"
            : active
            ? "bg-[#ff5a2a] text-white"
            : "bg-[#eeeeec] text-[#999999]"
        }`}
      >
        {completed
          ? "✓"
          : number}
      </div>

      <span
        className={`text-[8px] font-black uppercase tracking-wider ${
          active ||
          completed
            ? "text-[#111111]"
            : "text-[#aaaaaa]"
        }`}
      >
        {label}
      </span>

    </div>
  );
}

function Requirement({
  text,
}: {
  text: string;
}) {
  return (
    <div className="flex items-start gap-3">

      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[8px] font-black text-white">
        ✓
      </span>

      <p className="text-[10px] leading-5 text-[#555555]">
        {text}
      </p>

    </div>
  );
}