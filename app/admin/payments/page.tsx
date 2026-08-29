"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

type PaymentStatus = "Pending" | "Approved" | "Rejected";
type PaymentMethod = "Orange Money" | "Afrimoney" | "Other";

type Payment = {
  id: string;
  sellerId: string;
  seller: string;
  phone: string;
  method: PaymentMethod;
  amount: number;
  currency: string;
  status: PaymentStatus;
  date: string;
  receipt: string;
  receiptPath: string | null;
  receiptUrl: string | null;
  reference: string;
  rejectionReason: string | null;
};

type Seller = {
  id: string;
  business_name: string | null;
  business_phone: string | null;
};

type PaymentRow = {
  id: string;
  seller_id: string;
  amount: number | string;
  currency: string;
  status: string;
  monime_session_id: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  payment_method: string | null;
  receipt_url: string | null;
  rejection_reason: string | null;
  verified_at: string | null;
  verified_by: string | null;
};

function formatMoney(amount: number, currency = "SLE") {
  return `${currency} ${amount.toLocaleString("en-SL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(date: string | null) {
  if (!date) return "Not available";

  return new Date(date).toLocaleString("en-SL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatStatus(status: string): PaymentStatus {
  const value = status.toLowerCase().trim();

  if (
    value === "approved" ||
    value === "completed" ||
    value === "successful" ||
    value === "success" ||
    value === "paid"
  ) {
    return "Approved";
  }

  if (
    value === "rejected" ||
    value === "failed" ||
    value === "declined"
  ) {
    return "Rejected";
  }

  return "Pending";
}

function formatMethod(method: string | null): PaymentMethod {
  const value = method?.toLowerCase().trim() || "";

  if (value.includes("orange")) return "Orange Money";
  if (value.includes("afri")) return "Afrimoney";
  return "Other";
}

function receiptName(receiptUrl: string | null) {
  if (!receiptUrl) return "No receipt uploaded";

  const clean = receiptUrl.split("?")[0];
  const parts = clean.split("/");
  return parts[parts.length - 1] || "Uploaded receipt";
}

function isImageReceipt(path: string | null) {
  if (!path) return false;

  const value = path.split("?")[0].toLowerCase();

  return (
    value.endsWith(".jpg") ||
    value.endsWith(".jpeg") ||
    value.endsWith(".png") ||
    value.endsWith(".webp")
  );
}

export default function PaymentsPage() {
  const supabase = createClient();

  const [payments, setPayments] = useState<Payment[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");

  const [selectedPayment, setSelectedPayment] =
    useState<Payment | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    loadPayments();
  }, []);

  async function loadPayments() {
    try {
      setLoading(true);
      setError("");

      const { data, error: paymentError } = await supabase
        .from("seller_activation_payments")
        .select(`
          id,
          seller_id,
          amount,
          currency,
          status,
          monime_session_id,
          payment_reference,
          paid_at,
          created_at,
          updated_at,
          payment_method,
          receipt_url,
          rejection_reason,
          verified_at,
          verified_by
        `)
        .order("created_at", { ascending: false });

      if (paymentError) throw paymentError;

      const rows = (data as PaymentRow[]) || [];
      const sellerIds = [...new Set(rows.map((row) => row.seller_id))];

      let sellers: Seller[] = [];

      if (sellerIds.length > 0) {
        const { data: sellerData, error: sellerError } = await supabase
          .from("sellers")
          .select("id, business_name, business_phone")
          .in("id", sellerIds);

        if (sellerError) throw sellerError;
        sellers = (sellerData as Seller[]) || [];
      }

      const sellerMap = new Map(
        sellers.map((seller) => [seller.id, seller])
      );

      const mapped = rows.map((row) => {
        const seller = sellerMap.get(row.seller_id);

        return {
          id: row.id,
          sellerId: row.seller_id,
          seller: seller?.business_name?.trim() || "Unnamed Store",
          phone: seller?.business_phone?.trim() || "No phone",
          method: formatMethod(row.payment_method),
          amount: Number(row.amount),
          currency: row.currency || "SLE",
          status: formatStatus(row.status),
          date: formatDateTime(row.paid_at || row.created_at),
          receipt: receiptName(row.receipt_url),
          receiptPath: row.receipt_url,
          receiptUrl: null,
          reference:
            row.payment_reference || row.monime_session_id || row.id,
          rejectionReason: row.rejection_reason || null,
        } satisfies Payment;
      });

      setPayments(mapped);
    } catch (err) {
      console.error("Admin payments loading error:", err);
      setError(
        err instanceof Error ? err.message : "Unable to load payments."
      );
    } finally {
      setLoading(false);
    }
  }

  async function openPayment(payment: Payment) {
    setSelectedPayment(payment);
    setReceiptUrl(null);
    setRejectReason("");
    setError("");
    setSuccessMessage("");

    if (!payment.receiptPath) return;

    try {
      setReceiptLoading(true);

      const { data, error: signedUrlError } = await supabase.storage
        .from("seller-payment-receipts")
        .createSignedUrl(payment.receiptPath, 60 * 10);

      if (signedUrlError) throw signedUrlError;
      if (!data?.signedUrl) throw new Error("Unable to create receipt URL.");

      setReceiptUrl(data.signedUrl);
    } catch (err) {
      console.error("Receipt signed URL error:", err);
      setError(
        err instanceof Error
          ? `Unable to view receipt: ${err.message}`
          : "Unable to view receipt."
      );
    } finally {
      setReceiptLoading(false);
    }
  }

  function closeModal() {
    setSelectedPayment(null);
    setReceiptUrl(null);
    setRejectReason("");
    setActionLoading(false);
    setError("");
  }

  async function approvePayment() {
    if (!selectedPayment) return;

    setActionLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error(`Authentication error: ${authError.message}`);
      }

      if (!user) {
        throw new Error(
          "Your admin session has expired. Please sign in again."
        );
      }

      const now = new Date().toISOString();

      const { data: updatedPayment, error: paymentError } = await supabase
        .from("seller_activation_payments")
        .update({
          status: "paid",
          paid_at: now,
          verified_at: now,
          verified_by: user.id,
          rejection_reason: null,
          updated_at: now,
        })
        .eq("id", selectedPayment.id)
        .eq("status", "pending")
        .select("*")
        .maybeSingle();

      if (paymentError) {
        console.error("PAYMENT APPROVAL ERROR:", {
          message: paymentError.message,
          details: paymentError.details,
          hint: paymentError.hint,
          code: paymentError.code,
        });

        throw new Error(
          `Payment approval failed: ${
            paymentError.message ||
            paymentError.details ||
            paymentError.hint ||
            paymentError.code ||
            "Unknown Supabase error"
          }`
        );
      }

      if (!updatedPayment) {
        throw new Error(
          "The payment was not updated. It may already have been reviewed."
        );
      }

      const { data: updatedSeller, error: sellerError } = await supabase
        .from("sellers")
        .update({ seller_status: "active" })
        .eq("id", selectedPayment.sellerId)
        .select("id, seller_status")
        .maybeSingle();

      if (sellerError) {
        console.error("SELLER ACTIVATION ERROR:", {
          message: sellerError.message,
          details: sellerError.details,
          hint: sellerError.hint,
          code: sellerError.code,
        });

        throw new Error(
          `Payment was approved, but seller activation failed: ${
            sellerError.message ||
            sellerError.details ||
            sellerError.hint ||
            sellerError.code ||
            "Unknown Supabase error"
          }`
        );
      }

      if (!updatedSeller) {
        throw new Error(
          "Payment was approved, but the seller record was not updated."
        );
      }

      setPayments((current) =>
        current.map((payment) =>
          payment.id === selectedPayment.id
            ? {
                ...payment,
                status: "Approved",
                rejectionReason: null,
              }
            : payment
        )
      );

      setSelectedPayment((current) =>
        current
          ? {
              ...current,
              status: "Approved",
              rejectionReason: null,
            }
          : null
      );

      setSuccessMessage(
        "Payment approved and seller activated successfully."
      );
    } catch (err) {
      console.error("Approve payment error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to approve payment."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function rejectPayment() {
    if (!selectedPayment) return;

    const reason = rejectReason.trim();

    if (!reason) {
      setError(
        "Please enter a rejection reason before rejecting the payment."
      );
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccessMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        throw new Error(`Authentication error: ${authError.message}`);
      }

      if (!user) {
        throw new Error(
          "Your admin session has expired. Please sign in again."
        );
      }

      const now = new Date().toISOString();

      const { data: updatedPayment, error: paymentError } = await supabase
        .from("seller_activation_payments")
        .update({
          status: "failed",
          rejection_reason: reason,
          verified_at: now,
          verified_by: user.id,
          updated_at: now,
        })
        .eq("id", selectedPayment.id)
        .eq("status", "pending")
        .select("*")
        .maybeSingle();

      if (paymentError) {
        console.error("PAYMENT REJECTION ERROR:", {
          message: paymentError.message,
          details: paymentError.details,
          hint: paymentError.hint,
          code: paymentError.code,
        });

        throw new Error(
          `Payment rejection failed: ${
            paymentError.message ||
            paymentError.details ||
            paymentError.hint ||
            paymentError.code ||
            "Unknown Supabase error"
          }`
        );
      }

      if (!updatedPayment) {
        throw new Error(
          "The payment was not updated. It may already have been reviewed."
        );
      }

      setPayments((current) =>
        current.map((payment) =>
          payment.id === selectedPayment.id
            ? {
                ...payment,
                status: "Rejected",
                rejectionReason: reason,
              }
            : payment
        )
      );

      setSelectedPayment((current) =>
        current
          ? {
              ...current,
              status: "Rejected",
              rejectionReason: reason,
            }
          : null
      );

      setSuccessMessage(
        "Payment rejected. The seller can submit a new receipt."
      );
    } catch (err) {
      console.error("Reject payment error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to reject payment."
      );
    } finally {
      setActionLoading(false);
    }
  }

  const pendingCount = payments.filter(
    (payment) => payment.status === "Pending"
  ).length;

  const approvedCount = payments.filter(
    (payment) => payment.status === "Approved"
  ).length;

  const rejectedCount = payments.filter(
    (payment) => payment.status === "Rejected"
  ).length;

  const pendingAmount = payments
    .filter((payment) => payment.status === "Pending")
    .reduce((total, payment) => total + payment.amount, 0);

  const filteredPayments = useMemo(() => {
    const query = search.toLowerCase().trim();

    return payments.filter((payment) => {
      const matchesSearch =
        !query ||
        payment.id.toLowerCase().includes(query) ||
        payment.seller.toLowerCase().includes(query) ||
        payment.phone.toLowerCase().includes(query) ||
        payment.reference.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" ||
        payment.status === statusFilter;

      const matchesMethod =
        methodFilter === "All" ||
        payment.method === methodFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesMethod
      );
    });
  }, [payments, search, statusFilter, methodFilter]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Payment Verification
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Payments
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
            Review seller activation payments and verify uploaded receipts before
            activating seller accounts.
          </p>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-[#ffe0d4] bg-[#fff8f5] px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff5a2a] text-xs font-black text-white">
              !
            </div>

            <div>
              <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                Requires Attention
              </p>
              <p className="mt-1 text-xs font-black">
                {pendingCount} payment{pendingCount !== 1 ? "s" : ""} pending
              </p>
            </div>
          </div>
        )}
      </div>

      {successMessage && (
        <div className="rounded-2xl border border-[#d8eee2] bg-[#f4fbf7] p-5">
          <p className="text-xs font-black text-[#16734a]">
            ✓ {successMessage}
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">
          <p className="text-xs font-black text-[#d94318]">
            Payment System Notice
          </p>
          <p className="mt-1 break-words text-[10px] leading-5 text-[#8f321a]">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setError("")}
            className="mt-3 rounded-lg border border-black/10 bg-white px-3 py-2 text-[9px] font-black text-[#555555]"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-sm font-black text-white">
            $
          </div>

          <div className="flex-1">
            <p className="text-xs font-black">Seller Payment Verification</p>
            <p className="mt-1 text-[10px] leading-5 text-[#777777]">
              Sellers pay their activation fee manually and upload a receipt.
              Review the receipt before approving the payment.
            </p>
          </div>

          <div className="rounded-xl bg-[#f7f7f5] px-4 py-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
              Pending Value
            </p>
            <p className="mt-1 text-sm font-black">
              {formatMoney(pendingAmount)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Pending"
          value={loading ? "..." : pendingCount.toString()}
          description="Waiting for review"
          icon="!"
        />
        <MetricCard
          title="Approved"
          value={loading ? "..." : approvedCount.toString()}
          description="Successfully verified"
          icon="✓"
        />
        <MetricCard
          title="Rejected"
          value={loading ? "..." : rejectedCount.toString()}
          description="Payment submissions rejected"
          icon="×"
        />
        <MetricCard
          title="Pending Value"
          value={loading ? "..." : formatMoney(pendingAmount)}
          description="Awaiting verification"
          icon="S"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h3 className="text-sm font-black">Seller Payments</h3>
              <p className="mt-1 text-[10px] text-[#999999]">
                View receipts and review payment submissions.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#999999]">
                  ⌕
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search payments..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-60"
                />
              </div>

              <select
                value={methodFilter}
                onChange={(event) => setMethodFilter(event.target.value)}
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">All Methods</option>
                <option value="Orange Money">Orange Money</option>
                <option value="Afrimoney">Afrimoney</option>
                <option value="Other">Other</option>
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">All Status</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1180px]">
            <thead>
              <tr className="border-b border-black/5 bg-[#fafaf9] text-left">
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Seller
                </th>
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Method
                </th>
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Amount
                </th>
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Receipt
                </th>
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Reference
                </th>
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Date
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
                  <td colSpan={8} className="px-5 py-16 text-center">
                    <p className="text-sm font-black">Loading payments...</p>
                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching real seller activation payments.
                    </p>
                  </td>
                </tr>
              ) : filteredPayments.length > 0 ? (
                filteredPayments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                  >
                    <td className="px-5 py-4">
                      <p className="text-xs font-black">{payment.seller}</p>
                      <p className="mt-1 text-[9px] text-[#999999]">
                        {payment.phone}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <PaymentMethodBadge method={payment.method} />
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-xs font-black">
                        {formatMoney(payment.amount, payment.currency)}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      {payment.receiptPath ? (
                        <button
                          type="button"
                          onClick={() => openPayment(payment)}
                          className="rounded-lg border border-[#ff5a2a]/20 bg-[#fff8f5] px-3 py-2 text-[9px] font-black text-[#ff5a2a] transition hover:bg-[#ff5a2a] hover:text-white"
                        >
                          View Receipt
                        </button>
                      ) : (
                        <span className="text-[9px] font-bold text-[#aaaaaa]">
                          No receipt
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <p className="max-w-[160px] truncate text-[10px] font-bold text-[#555555]">
                        {payment.reference}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-[10px] text-[#777777]">{payment.date}</p>
                    </td>

                    <td className="px-5 py-4">
                      <PaymentStatusBadge status={payment.status} />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openPayment(payment)}
                        className={`rounded-lg px-3 py-2 text-[10px] font-black text-white transition ${
                          payment.status === "Pending"
                            ? "bg-[#ff5a2a] hover:bg-[#111111]"
                            : "bg-[#111111] hover:bg-[#ff5a2a]"
                        }`}
                      >
                        {payment.status === "Pending" ? "Review" : "View"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <EmptyState />
              )}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-black/5 md:hidden">
          {loading ? (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">Loading payments...</p>
              <p className="mt-1 text-xs text-[#999999]">
                Fetching real seller activation payments.
              </p>
            </div>
          ) : filteredPayments.length > 0 ? (
            filteredPayments.map((payment) => (
              <div key={payment.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black">{payment.seller}</p>
                    <p className="mt-1 text-[9px] text-[#999999]">{payment.phone}</p>
                  </div>
                  <PaymentStatusBadge status={payment.status} />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4">
                  <InfoItem label="Method" value={payment.method} />
                  <InfoItem
                    label="Amount"
                    value={formatMoney(payment.amount, payment.currency)}
                  />
                  <InfoItem label="Reference" value={payment.reference} />
                  <InfoItem
                    label="Receipt"
                    value={payment.receiptPath ? "Uploaded" : "Not uploaded"}
                  />
                </div>

                <p className="mt-4 text-[9px] text-[#999999]">{payment.date}</p>

                <button
                  type="button"
                  onClick={() => openPayment(payment)}
                  className={`mt-5 w-full rounded-xl py-3 text-[10px] font-black text-white ${
                    payment.status === "Pending"
                      ? "bg-[#ff5a2a]"
                      : "bg-[#111111]"
                  }`}
                >
                  {payment.status === "Pending" ? "Review Payment" : "View Payment"}
                </button>
              </div>
            ))
          ) : (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">No payments found</p>
              <p className="mt-1 text-xs text-[#999999]">
                Try changing your search or filters.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">
          <p className="text-[10px] font-bold text-[#999999]">
            Showing <span className="text-[#111111]">{filteredPayments.length}</span> of{" "}
            <span className="text-[#111111]">{payments.length}</span> payments
          </p>
        </div>
      </section>

      {selectedPayment && (
        <PaymentModal
          payment={selectedPayment}
          receiptUrl={receiptUrl}
          receiptLoading={receiptLoading}
          rejectReason={rejectReason}
          actionLoading={actionLoading}
          error={error}
          successMessage={successMessage}
          onRejectReasonChange={setRejectReason}
          onClose={closeModal}
          onApprove={approvePayment}
          onReject={rejectPayment}
        />
      )}
    </div>
  );
}

function PaymentModal({
  payment,
  receiptUrl,
  receiptLoading,
  rejectReason,
  actionLoading,
  error,
  successMessage,
  onRejectReasonChange,
  onClose,
  onApprove,
  onReject,
}: {
  payment: Payment;
  receiptUrl: string | null;
  receiptLoading: boolean;
  rejectReason: string;
  actionLoading: boolean;
  error: string;
  successMessage: string;
  onRejectReasonChange: (value: string) => void;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const isPending = payment.status === "Pending";

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/70 p-3 sm:p-6">
      <div className="mx-auto my-3 w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-black/5 p-5 sm:p-6">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Payment Review
            </p>
            <h3 className="mt-1 text-xl font-black sm:text-2xl">{payment.seller}</h3>
            <p className="mt-1 text-[9px] text-[#999999]">{payment.id}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-[#777777] hover:bg-[#f7f7f5]"
          >
            ×
          </button>
        </div>

        <div className="grid lg:grid-cols-[1.2fr_0.8fr]">
          <div className="border-b border-black/5 p-5 sm:p-6 lg:border-b-0 lg:border-r">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black">Payment Receipt</p>
                <p className="mt-1 text-[9px] text-[#999999]">{payment.receipt}</p>
              </div>
              <span className="rounded-lg bg-[#f7f7f5] px-2.5 py-1 text-[9px] font-black">
                PRIVATE
              </span>
            </div>

            <div className="flex min-h-[440px] items-center justify-center overflow-hidden rounded-2xl border border-black/10 bg-[#f7f7f5] p-4">
              {receiptLoading ? (
                <div className="text-center">
                  <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-black/10 border-t-[#ff5a2a]" />
                  <p className="mt-4 text-xs font-black">Loading receipt...</p>
                </div>
              ) : receiptUrl && isImageReceipt(payment.receiptPath) ? (
                <img
                  src={receiptUrl}
                  alt="Seller payment receipt"
                  className="max-h-[650px] w-full rounded-xl object-contain"
                />
              ) : receiptUrl ? (
                <div className="text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-white text-xl font-black shadow-sm">
                    PDF
                  </div>
                  <p className="mt-4 text-xs font-black">Receipt file available</p>
                  <a
                    href={receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex rounded-xl bg-[#111111] px-5 py-3 text-[10px] font-black text-white hover:bg-[#ff5a2a]"
                  >
                    Open Receipt
                  </a>
                </div>
              ) : (
                <div className="p-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-white text-xl shadow-sm">
                    🧾
                  </div>
                  <p className="mt-4 text-xs font-black">No Receipt</p>
                  <p className="mx-auto mt-2 max-w-[280px] text-[10px] leading-5 text-[#999999]">
                    No receipt file is available for this payment.
                  </p>
                </div>
              )}
            </div>

            {receiptUrl && (
              <a
                href={receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block text-center text-[9px] font-black text-[#ff5a2a] hover:underline"
              >
                Open receipt in new tab
              </a>
            )}
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-black">Payment Details</h4>
              <PaymentStatusBadge status={payment.status} />
            </div>

            <div className="mt-5 space-y-3">
              <DetailRow label="Seller" value={payment.seller} />
              <DetailRow label="Phone" value={payment.phone} />
              <DetailRow label="Payment Method" value={payment.method} />
              <DetailRow
                label="Amount"
                value={formatMoney(payment.amount, payment.currency)}
              />
              <DetailRow label="Reference" value={payment.reference} />
              <DetailRow label="Submitted" value={payment.date} />
            </div>

            {payment.rejectionReason && (
              <div className="mt-5 rounded-xl border border-[#ffd9d0] bg-[#fff7f4] p-4">
                <p className="text-[9px] font-black uppercase tracking-wider text-[#d94318]">
                  Rejection Reason
                </p>
                <p className="mt-2 text-xs font-bold leading-5 text-[#8f321a]">
                  {payment.rejectionReason}
                </p>
              </div>
            )}

            {error && (
              <div className="mt-5 rounded-xl border border-[#ffd9d0] bg-[#fff7f4] p-4">
                <p className="break-words text-[10px] font-black leading-5 text-[#d94318]">
                  {error}
                </p>
              </div>
            )}

            {successMessage && (
              <div className="mt-5 rounded-xl border border-[#d8eee2] bg-[#f4fbf7] p-4">
                <p className="text-[10px] font-black leading-5 text-[#16734a]">
                  ✓ {successMessage}
                </p>
              </div>
            )}

            {isPending && (
              <>
                <div className="mt-6 rounded-2xl border border-[#ffe0d4] bg-[#fff8f5] p-4">
                  <p className="text-[10px] font-black">Before approving</p>
                  <p className="mt-1 text-[9px] leading-5 text-[#777777]">
                    Confirm the receipt shows the correct payment amount,
                    payment method, transaction information, and a successful
                    payment.
                  </p>
                </div>

                <div className="mt-6">
                  <label className="mb-2 block text-[9px] font-black uppercase tracking-wider text-[#777777]">
                    Rejection Reason
                  </label>
                  <textarea
                    value={rejectReason}
                    onChange={(event) =>
                      onRejectReasonChange(event.target.value)
                    }
                    placeholder="Enter a reason if the payment is rejected..."
                    rows={4}
                    className="w-full resize-none rounded-xl border border-black/10 bg-[#f7f7f5] px-4 py-3 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a]"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <div className="border-t border-black/5 bg-[#fafaf9] p-5 sm:p-6">
          {isPending ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={onClose}
                disabled={actionLoading}
                className="rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555] hover:bg-[#f7f7f5] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={onReject}
                disabled={actionLoading}
                className="rounded-xl bg-[#d94318] py-3 text-xs font-black text-white hover:opacity-90 disabled:opacity-50"
              >
                {actionLoading ? "Processing..." : "Reject Payment"}
              </button>

              <button
                type="button"
                onClick={onApprove}
                disabled={actionLoading}
                className="rounded-xl bg-[#16734a] py-3 text-xs font-black text-white hover:opacity-90 disabled:opacity-50"
              >
                {actionLoading ? "Processing..." : "Approve & Activate"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555] hover:bg-[#f7f7f5]"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: string;
}) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7f7f5] text-sm font-black">
          {icon}
        </div>
        <span className="text-[9px] font-black uppercase tracking-wider text-[#bbbbbb]">
          MARKIT
        </span>
      </div>
      <p className="mt-5 text-[10px] font-bold uppercase tracking-wider text-[#999999]">
        {title}
      </p>
      <p className="mt-1 text-2xl font-black tracking-[-0.03em]">{value}</p>
      <p className="mt-1 text-[10px] text-[#999999]">{description}</p>
    </div>
  );
}

function PaymentStatusBadge({
  status,
}: {
  status: PaymentStatus;
}) {
  const styles: Record<PaymentStatus, string> = {
    Pending: "bg-[#fff7df] text-[#a16207]",
    Approved: "bg-[#eaf8f1] text-[#16734a]",
    Rejected: "bg-[#fff0eb] text-[#d94318]",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function PaymentMethodBadge({
  method,
}: {
  method: PaymentMethod;
}) {
  return (
    <span className="inline-flex rounded-full bg-[#f0f0ef] px-2.5 py-1 text-[9px] font-black text-[#555555]">
      {method}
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
      <span className="max-w-[65%] break-words text-right text-xs font-black text-[#222222]">
        {value}
      </span>
    </div>
  );
}

function EmptyState() {
  return (
    <tr>
      <td colSpan={8} className="px-5 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f7f7f5] text-xl">
          $
        </div>
        <p className="mt-4 text-sm font-black">No payments found</p>
        <p className="mt-1 text-xs text-[#999999]">
          Seller activation payments will appear here when submitted.
        </p>
      </td>
    </tr>
  );
}