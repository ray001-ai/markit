"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

type VerificationStatus =
  | "Pending"
  | "Approved"
  | "Rejected";

type VerificationRequest = {
  id: string;
  sellerId: string;
  seller: string;
  email: string;
  phone: string;
  location: string;
  idType: string;
  idNumber: string;
  idDocumentPath: string | null;
  submitted: string;
  status: VerificationStatus;
  rejectionReason?: string;
};

type VerificationRow = {
  id: string;
  seller_id: string;
  status: string;
  id_document_path: string | null;
  rejection_reason: string | null;
  submitted_at: string | null;
  created_at: string;
};

type Seller = {
  id: string;
  business_name: string | null;
  business_phone: string | null;
  business_email: string | null;
  business_location: string | null;
};

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
};

function formatStatus(
  status: string
): VerificationStatus {
  const value = status.toLowerCase().trim();

  if (value === "approved") {
    return "Approved";
  }

  if (value === "rejected") {
    return "Rejected";
  }

  return "Pending";
}

function formatDate(
  date: string | null
) {
  if (!date) {
    return "Not available";
  }

  return new Date(date).toLocaleDateString(
    "en-SL",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function maskDocumentPath(
  path: string | null
) {
  if (!path) {
    return "Not provided";
  }

  const parts = path.split("/");
  const filename =
    parts[parts.length - 1] || path;

  if (filename.length <= 12) {
    return filename;
  }

  return `${filename.slice(
    0,
    5
  )}...${filename.slice(-5)}`;
}

export default function VerificationPage() {
  const [requests, setRequests] =
    useState<VerificationRequest[]>([]);

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [selectedRequest, setSelectedRequest] =
    useState<VerificationRequest | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    loadVerificationRequests();
  }, []);

  async function loadVerificationRequests() {
    try {
      setLoading(true);
      setError("");

      const supabase = createClient();

      /*
       * LOAD VERIFICATION RECORDS
       */
      const {
        data: verificationData,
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
        .order("created_at", {
          ascending: false,
        });

      if (verificationError) {
        throw verificationError;
      }

      const verificationRows =
        (verificationData as VerificationRow[]) ||
        [];

      if (verificationRows.length === 0) {
        setRequests([]);
        return;
      }

      /*
       * GET SELLER IDS
       */
      const sellerIds = [
        ...new Set(
          verificationRows.map(
            (row) => row.seller_id
          )
        ),
      ];

      /*
       * LOAD SELLERS
       */
      const {
        data: sellerData,
        error: sellerError,
      } = await supabase
        .from("sellers")
        .select(
          `
            id,
            business_name,
            business_phone,
            business_email,
            business_location
          `
        )
        .in("id", sellerIds);

      if (sellerError) {
        throw sellerError;
      }

      /*
       * LOAD PROFILES
       */
      const {
        data: profileData,
        error: profileError,
      } = await supabase
        .from("profiles")
        .select(
          `
            id,
            full_name,
            email,
            phone
          `
        )
        .in("id", sellerIds);

      if (profileError) {
        throw profileError;
      }

      const sellers =
        (sellerData as Seller[]) || [];

      const profiles =
        (profileData as Profile[]) || [];

      /*
       * CREATE LOOKUP MAPS
       */
      const sellerMap = new Map(
        sellers.map((seller) => [
          seller.id,
          seller,
        ])
      );

      const profileMap = new Map(
        profiles.map((profile) => [
          profile.id,
          profile,
        ])
      );

      /*
       * MAP DATABASE DATA
       */
      const mappedRequests: VerificationRequest[] =
        verificationRows.map((row) => {
          const seller =
            sellerMap.get(row.seller_id);

          const profile =
            profileMap.get(row.seller_id);

          return {
            id: row.id,

            sellerId:
              row.seller_id,

            seller:
              seller?.business_name?.trim() ||
              profile?.full_name?.trim() ||
              "Unnamed Seller",

            email:
              seller?.business_email?.trim() ||
              profile?.email?.trim() ||
              "No email",

            phone:
              seller?.business_phone?.trim() ||
              profile?.phone?.trim() ||
              "No phone",

            location:
              seller?.business_location?.trim() ||
              "Not provided",

            idType:
              "Identification Document",

            idNumber:
              maskDocumentPath(
                row.id_document_path
              ),

            idDocumentPath:
              row.id_document_path,

            submitted: formatDate(
              row.submitted_at ||
                row.created_at
            ),

            status:
              formatStatus(row.status),

            rejectionReason:
              row.rejection_reason ||
              undefined,
          };
        });

      setRequests(mappedRequests);
    } catch (err) {
      console.error(
        "Verification loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load verification requests."
      );
    } finally {
      setLoading(false);
    }
  }

  const filteredRequests = useMemo(() => {
    const value =
      search.toLowerCase().trim();

    return requests.filter(
      (request) => {
        const matchesSearch =
          request.seller
            .toLowerCase()
            .includes(value) ||
          request.email
            .toLowerCase()
            .includes(value) ||
          request.phone
            .toLowerCase()
            .includes(value) ||
          request.location
            .toLowerCase()
            .includes(value) ||
          request.id
            .toLowerCase()
            .includes(value);

        const matchesStatus =
          statusFilter === "All" ||
          request.status ===
            statusFilter;

        return (
          matchesSearch &&
          matchesStatus
        );
      }
    );
  }, [
    requests,
    search,
    statusFilter,
  ]);

  const total = requests.length;

  const pending = requests.filter(
    (request) =>
      request.status === "Pending"
  ).length;

  const approved = requests.filter(
    (request) =>
      request.status === "Approved"
  ).length;

  const rejected = requests.filter(
    (request) =>
      request.status === "Rejected"
  ).length;

  return (
    <div className="space-y-7">
      {/* PAGE HEADER */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
          Seller Management
        </p>

        <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
          Verification Requests
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
          Review seller identity documents
          and verify sellers before they can
          use the marketplace.
        </p>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-xs font-black text-red-700">
            Unable to load verification requests
          </p>

          <p className="mt-1 text-[10px] leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={
              loadVerificationRequests
            }
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-[10px] font-black text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {/* STATS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Requests"
          value={loading ? 0 : total}
          description="All submitted requests"
          icon="▤"
        />

        <StatCard
          title="Pending Review"
          value={loading ? 0 : pending}
          description="Require admin action"
          icon="◷"
        />

        <StatCard
          title="Approved"
          value={loading ? 0 : approved}
          description="Verified sellers"
          icon="✓"
        />

        <StatCard
          title="Rejected"
          value={loading ? 0 : rejected}
          description="Rejected requests"
          icon="×"
        />
      </div>

      {/* VERIFICATION QUEUE */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-sm font-black">
                Identity Verification Queue
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Inspect submitted identification
                documents before approving sellers.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              {/* SEARCH */}
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#999999]">
                  ⌕
                </span>

                <input
                  type="text"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                  placeholder="Search seller..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-64"
                />
              </div>

              {/* FILTER */}
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value
                  )
                }
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">
                  All Status
                </option>

                <option value="Pending">
                  Pending
                </option>

                <option value="Approved">
                  Approved
                </option>

                <option value="Rejected">
                  Rejected
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1050px]">
            <thead>
              <tr className="border-b border-black/5 bg-[#fafaf9] text-left">
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Seller
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  ID Document
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Submitted
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Status
                </th>

                <th className="px-5 py-4 text-right text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-16 text-center"
                  >
                    <p className="text-sm font-black">
                      Loading verification requests...
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching real seller
                      verification data.
                    </p>
                  </td>
                </tr>
              ) : filteredRequests.length > 0 ? (
                filteredRequests.map(
                  (request) => (
                    <tr
                      key={request.id}
                      className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={
                              request.seller
                            }
                          />

                          <div>
                            <p className="text-xs font-black">
                              {
                                request.seller
                              }
                            </p>

                            <p className="mt-1 text-[9px] text-[#999999]">
                              {
                                request.email
                              }
                            </p>

                            <p className="mt-0.5 text-[9px] text-[#aaaaaa]">
                              {
                                request.id
                              }
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div>
                          <p className="text-xs font-bold">
                            {
                              request.idType
                            }
                          </p>

                          <p className="mt-1 font-mono text-[9px] text-[#999999]">
                            {
                              request.idNumber
                            }
                          </p>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-xs font-bold text-[#777777]">
                        {
                          request.submitted
                        }
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge
                          status={
                            request.status
                          }
                        />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRequest(
                              request
                            )
                          }
                          className="rounded-lg bg-[#111111] px-3 py-2 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
                        >
                          Review ID
                        </button>
                      </td>
                    </tr>
                  )
                )
              ) : (
                <EmptyState />
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="divide-y divide-black/5 md:hidden">
          {loading ? (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                Loading verification requests...
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Fetching real seller
                verification data.
              </p>
            </div>
          ) : filteredRequests.length > 0 ? (
            filteredRequests.map(
              (request) => (
                <div
                  key={request.id}
                  className="p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={
                          request.seller
                        }
                      />

                      <div>
                        <p className="text-xs font-black">
                          {
                            request.seller
                          }
                        </p>

                        <p className="mt-1 text-[9px] text-[#999999]">
                          {
                            request.email
                          }
                        </p>
                      </div>
                    </div>

                    <StatusBadge
                      status={
                        request.status
                      }
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <InfoItem
                      label="Document"
                      value={
                        request.idType
                      }
                    />

                    <InfoItem
                      label="Reference"
                      value={
                        request.idNumber
                      }
                    />

                    <InfoItem
                      label="Location"
                      value={
                        request.location
                      }
                    />

                    <InfoItem
                      label="Submitted"
                      value={
                        request.submitted
                      }
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRequest(
                        request
                      )
                    }
                    className="mt-5 w-full rounded-xl bg-[#111111] py-3 text-[10px] font-black text-white"
                  >
                    Review Identification
                  </button>
                </div>
              )
            )
          ) : (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                No requests found
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Try changing your search or
                filter.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">
          <p className="text-[10px] font-bold text-[#999999]">
            Showing{" "}
            <span className="text-[#111111]">
              {
                filteredRequests.length
              }
            </span>{" "}
            of{" "}
            <span className="text-[#111111]">
              {total}
            </span>{" "}
            verification requests
          </p>
        </div>
      </section>

      {/* REVIEW MODAL */}
      {selectedRequest && (
        <ReviewModal
          request={selectedRequest}
          onClose={() =>
            setSelectedRequest(null)
          }
          onReviewed={async () => {
            setSelectedRequest(null);
            await loadVerificationRequests();
          }}
        />
      )}
    </div>
  );
}

function ReviewModal({
  request,
  onClose,
  onReviewed,
}: {
  request: VerificationRequest;
  onClose: () => void;
  onReviewed: () => Promise<void> | void;
}) {
  const [documentUrl, setDocumentUrl] =
    useState<string | null>(null);

  const [documentLoading, setDocumentLoading] =
    useState(false);

  const [documentError, setDocumentError] =
    useState("");

  const [processing, setProcessing] =
    useState(false);

  const [rejectionReason, setRejectionReason] =
    useState("");

  useEffect(() => {
    let objectUrl: string | null = null;

    async function loadDocument() {
      if (!request.idDocumentPath) {
        setDocumentUrl(null);
        return;
      }

      setDocumentLoading(true);
      setDocumentError("");

      try {
        const supabase = createClient();

        const {
          data,
          error,
        } = await supabase.storage
          .from("seller-verification")
          .download(
            request.idDocumentPath
          );

        if (error) {
          throw error;
        }

        objectUrl =
          URL.createObjectURL(data);

        setDocumentUrl(objectUrl);
      } catch (err) {
        console.error(
          "Verification document error:",
          err
        );

        setDocumentUrl(null);

        setDocumentError(
          err instanceof Error
            ? err.message
            : "Unable to load the verification document."
        );
      } finally {
        setDocumentLoading(false);
      }
    }

    loadDocument();

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [request.idDocumentPath]);

  async function reviewSeller(
    decision: "approved" | "rejected"
  ) {
    if (processing) {
      return;
    }

    if (
      decision === "rejected" &&
      !rejectionReason.trim()
    ) {
      window.alert(
        "Please enter a rejection reason."
      );
      return;
    }

    const confirmed =
      window.confirm(
        decision === "approved"
          ? "Are you sure you want to approve and verify this seller?"
          : "Are you sure you want to reject this seller verification request?"
      );

    if (!confirmed) {
      return;
    }

    setProcessing(true);

    try {
      const supabase = createClient();

      const {
        data,
        error,
      } = await supabase.rpc(
        "admin_review_seller_verification",
        {
          p_verification_id:
            request.id,

          p_decision:
            decision,

          p_rejection_reason:
            decision === "rejected"
              ? rejectionReason.trim()
              : null,
        }
      );

      if (error) {
        throw error;
      }

      if (!data?.success) {
        throw new Error(
          "The verification decision could not be completed."
        );
      }

      window.alert(
        decision === "approved"
          ? "Seller verification approved successfully."
          : "Seller verification rejected successfully."
      );

      await onReviewed();
    } catch (err) {
      console.error(
        "Seller verification review error:",
        err
      );

      window.alert(
        err instanceof Error
          ? err.message
          : "Unable to process verification."
      );
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4 sm:p-8">
      <div className="mx-auto my-4 w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* MODAL HEADER */}
        <div className="flex items-start justify-between border-b border-black/5 p-5 sm:p-6">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Identity Verification
            </p>

            <h3 className="mt-1 text-xl font-black sm:text-2xl">
              {request.seller}
            </h3>

            <p className="mt-1 text-[10px] text-[#999999]">
              Verification request{" "}
              {request.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-[#777777] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-50"
          >
            ×
          </button>
        </div>

        {/* CONTENT */}
        <div className="grid lg:grid-cols-[1fr_360px]">
          {/* DOCUMENT */}
          <div className="border-b border-black/5 p-5 sm:p-6 lg:border-b-0 lg:border-r">
            <div className="mb-4">
              <h4 className="text-sm font-black">
                Identification Document
              </h4>

              <p className="mt-1 text-[10px] text-[#999999]">
                Inspect the submitted document
                carefully before making a decision.
              </p>
            </div>

            {/* DOCUMENT PREVIEW */}
            <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#111111]">
              <div className="flex min-h-[280px] items-center justify-center p-4 sm:min-h-[450px]">
                {documentLoading ? (
                  <div className="text-center">
                    <p className="text-xs font-black text-white">
                      Loading document...
                    </p>

                    <p className="mt-1 text-[10px] text-white/40">
                      Securely retrieving the
                      submitted document.
                    </p>
                  </div>
                ) : documentUrl ? (
                  <img
                    src={documentUrl}
                    alt="Seller verification document"
                    className="max-h-[520px] w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="px-5 text-center">
                    <p className="text-sm font-black text-white">
                      Document unavailable
                    </p>

                    <p className="mt-2 text-[10px] leading-5 text-white/50">
                      {documentError ||
                        "No identification document was submitted."}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {request.idDocumentPath && (
              <p className="mt-3 text-center text-[9px] text-[#999999]">
                Secure verification document
              </p>
            )}
          </div>

          {/* SELLER INFORMATION */}
          <div className="p-5 sm:p-6">
            <h4 className="text-sm font-black">
              Seller Information
            </h4>

            <div className="mt-5 space-y-3">
              <DetailRow
                label="Seller"
                value={request.seller}
              />

              <DetailRow
                label="Email"
                value={request.email}
              />

              <DetailRow
                label="Phone"
                value={request.phone}
              />

              <DetailRow
                label="Location"
                value={request.location}
              />

              <DetailRow
                label="Document"
                value={request.idType}
              />

              <DetailRow
                label="Document Reference"
                value={request.idNumber}
              />

              <DetailRow
                label="Submitted"
                value={request.submitted}
              />

              <DetailRow
                label="Status"
                value={request.status}
              />
            </div>

            {request.status ===
              "Rejected" &&
              request.rejectionReason && (
                <div className="mt-4 rounded-xl bg-[#fff0eb] p-4">
                  <p className="text-[9px] font-black uppercase tracking-wider text-[#d94318]">
                    Rejection Reason
                  </p>

                  <p className="mt-2 text-xs font-bold leading-5 text-[#8f321a]">
                    {
                      request.rejectionReason
                    }
                  </p>
                </div>
              )}
          </div>
        </div>

        {/* ACTIONS */}
        {request.status ===
          "Pending" && (
          <div className="border-t border-black/5 bg-[#fafaf9] p-5 sm:p-6">
            <div className="mb-4">
              <p className="text-xs font-black">
                Verification Decision
              </p>

              <p className="mt-1 text-[10px] text-[#999999]">
                Approve only when the identification
                document is valid and belongs to the
                applicant.
              </p>
            </div>

            {/* REJECTION REASON */}
            <div className="mb-4">
              <label
                htmlFor="rejectionReason"
                className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#999999]"
              >
                Rejection Reason
              </label>

              <textarea
                id="rejectionReason"
                value={rejectionReason}
                onChange={(event) =>
                  setRejectionReason(
                    event.target.value
                  )
                }
                placeholder="Enter a reason only when rejecting..."
                rows={3}
                disabled={processing}
                className="w-full resize-none rounded-xl border border-black/10 bg-white px-4 py-3 text-xs font-medium outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                disabled={processing}
                className="flex-1 rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555] transition hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() =>
                  reviewSeller(
                    "rejected"
                  )
                }
                disabled={
                  processing ||
                  !rejectionReason.trim()
                }
                className="flex-1 rounded-xl bg-[#d94318] py-3 text-xs font-black text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing
                  ? "Processing..."
                  : "Reject Verification"}
              </button>

              <button
                type="button"
                onClick={() =>
                  reviewSeller(
                    "approved"
                  )
                }
                disabled={processing}
                className="flex-1 rounded-xl bg-[#16734a] py-3 text-xs font-black text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {processing
                  ? "Processing..."
                  : "Approve & Verify Seller"}
              </button>
            </div>
          </div>
        )}

        {request.status !==
          "Pending" && (
          <div className="border-t border-black/5 bg-[#fafaf9] p-5">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#111111] py-3 text-xs font-black text-white"
            >
              Close Review
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#fff0eb] text-lg font-black text-[#ff5a2a]">
        {icon}
      </div>

      <p className="mt-5 text-xs font-bold text-[#777777]">
        {title}
      </p>

      <p className="mt-1 text-2xl font-black tracking-[-0.03em]">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-[#999999]">
        {description}
      </p>
    </div>
  );
}

function Avatar({
  name,
}: {
  name: string;
}) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[10px] font-black text-[#ff5a2a]">
      {initials || "S"}
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: VerificationStatus;
}) {
  const styles: Record<
    VerificationStatus,
    string
  > = {
    Pending:
      "bg-[#fff6df] text-[#9a6b00]",
    Approved:
      "bg-[#eaf8f1] text-[#16734a]",
    Rejected:
      "bg-[#fff0eb] text-[#d94318]",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-wider text-[#aaaaaa]">
        {label}
      </p>

      <p className="mt-1 break-words text-[11px] font-bold text-[#333333]">
        {value}
      </p>
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] px-4 py-3">
      <span className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
        {label}
      </span>

      <span className="max-w-[65%] break-all text-right text-xs font-black text-[#222222]">
        {value}
      </span>
    </div>
  );
}

function EmptyState() {
  return (
    <tr>
      <td
        colSpan={5}
        className="px-5 py-16 text-center"
      >
        <p className="text-sm font-black">
          No verification requests found
        </p>

        <p className="mt-1 text-xs text-[#999999]">
          Try changing your search or filter.
        </p>
      </td>
    </tr>
  );
}