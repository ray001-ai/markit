"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase";

type RevenuePayment = {
  id: string;
  sellerId: string;
  seller: string;
  phone: string;
  amount: number;
  currency: string;
  method: string;
  reference: string;
  status: "Paid" | "Pending" | "Failed";
  createdAt: string;
  paidAt: string | null;
};

type PaymentRow = {
  id: string;
  seller_id: string;
  amount: number | string;
  currency: string;
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  created_at: string;
};

type SellerRow = {
  id: string;
  business_name: string | null;
  business_phone: string | null;
};

function formatMoney(
  amount: number,
  currency = "SLE"
) {
  return `${currency} ${amount.toLocaleString(
    "en-SL",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )}`;
}

function formatDateTime(
  date: string | null
) {
  if (!date) {
    return "Not available";
  }

  const parsed =
    new Date(date);

  if (
    Number.isNaN(
      parsed.getTime()
    )
  ) {
    return "Not available";
  }

  return parsed.toLocaleString(
    "en-SL",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  );
}

function normalizeStatus(
  status: string
): RevenuePayment["status"] {
  const value =
    status
      .toLowerCase()
      .trim();

  if (
    value === "paid"
  ) {
    return "Paid";
  }

  if (
    value === "pending"
  ) {
    return "Pending";
  }

  return "Failed";
}

function normalizeMethod(
  method: string | null
) {
  const value =
    method
      ?.toLowerCase()
      .trim() || "";

  if (
    value.includes(
      "orange"
    )
  ) {
    return "Orange Money";
  }

  if (
    value.includes(
      "afri"
    ) ||
    value.includes(
      "afrimoney"
    )
  ) {
    return "Afrimoney";
  }

  return method?.trim() ||
    "Other";
}

export default function RevenuePage() {
  const supabase =
    createClient();

  const [payments, setPayments] =
    useState<RevenuePayment[]>(
      []
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [methodFilter, setMethodFilter] =
    useState("All");

  const [statusFilter, setStatusFilter] =
    useState("All");

  useEffect(() => {
    loadRevenue();
  }, []);

  async function loadRevenue() {
    try {
      setLoading(true);
      setError("");

      /*
       * ===================================================
       * LOAD REAL SELLER ACTIVATION PAYMENTS
       * ===================================================
       */

      const {
        data: paymentRows,
        error: paymentError,
      } = await supabase
        .from(
          "seller_activation_payments"
        )
        .select(
          `
            id,
            seller_id,
            amount,
            currency,
            status,
            payment_method,
            payment_reference,
            paid_at,
            created_at
          `
        )
        .order(
          "created_at",
          {
            ascending: false,
          }
        );

      if (paymentError) {
        throw paymentError;
      }

      const rows =
        (paymentRows as PaymentRow[]) ||
        [];

      /*
       * ===================================================
       * LOAD SELLER INFORMATION
       * ===================================================
       */

      const sellerIds = [
        ...new Set(
          rows.map(
            (row) =>
              row.seller_id
          )
        ),
      ];

      let sellers: SellerRow[] =
        [];

      if (
        sellerIds.length > 0
      ) {
        const {
          data: sellerRows,
          error: sellerError,
        } =
          await supabase
            .from("sellers")
            .select(
              `
                id,
                business_name,
                business_phone
              `
            )
            .in(
              "id",
              sellerIds
            );

        if (sellerError) {
          throw sellerError;
        }

        sellers =
          (sellerRows as SellerRow[]) ||
          [];
      }

      /*
       * ===================================================
       * SELLER MAP
       * ===================================================
       */

      const sellerMap =
        new Map(
          sellers.map(
            (seller) => [
              seller.id,
              seller,
            ]
          )
        );

      /*
       * ===================================================
       * CONVERT DATABASE DATA
       * ===================================================
       */

      const mappedPayments =
        rows.map(
          (row): RevenuePayment => {
            const seller =
              sellerMap.get(
                row.seller_id
              );

            return {
              id: row.id,

              sellerId:
                row.seller_id,

              seller:
                seller?.business_name?.trim() ||
                "Unnamed Store",

              phone:
                seller?.business_phone?.trim() ||
                "No phone",

              amount:
                Number(row.amount) ||
                0,

              currency:
                row.currency ||
                "SLE",

              method:
                normalizeMethod(
                  row.payment_method
                ),

              reference:
                row.payment_reference ||
                row.id,

              status:
                normalizeStatus(
                  row.status
                ),

              createdAt:
                row.created_at,

              paidAt:
                row.paid_at,
            };
          }
        );

      setPayments(
        mappedPayments
      );

      /*
       * Useful debugging information
       */
      console.log(
        "REVENUE PAYMENT ROWS:",
        rows
      );

      console.log(
        "REVENUE MAPPED PAYMENTS:",
        mappedPayments
      );
    } catch (err) {
      console.error(
        "Revenue loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load revenue data."
      );
    } finally {
      setLoading(false);
    }
  }

  /*
   * ===================================================
   * PAID PAYMENTS
   * ===================================================
   */

  const paidPayments =
    payments.filter(
      (payment) =>
        payment.status ===
        "Paid"
    );

  /*
   * ===================================================
   * PENDING PAYMENTS
   * ===================================================
   */

  const pendingPayments =
    payments.filter(
      (payment) =>
        payment.status ===
        "Pending"
    );

  /*
   * ===================================================
   * FAILED PAYMENTS
   * ===================================================
   */

  const failedPayments =
    payments.filter(
      (payment) =>
        payment.status ===
        "Failed"
    );

  /*
   * ===================================================
   * TOTAL REVENUE
   * ===================================================
   */

  const totalRevenue =
    paidPayments.reduce(
      (
        total,
        payment
      ) =>
        total +
        payment.amount,
      0
    );

  /*
   * ===================================================
   * PENDING VALUE
   * ===================================================
   */

  const pendingAmount =
    pendingPayments.reduce(
      (
        total,
        payment
      ) =>
        total +
        payment.amount,
      0
    );

  /*
   * ===================================================
   * ORANGE MONEY
   * ===================================================
   */

  const orangeRevenue =
    paidPayments
      .filter(
        (payment) =>
          payment.method ===
          "Orange Money"
      )
      .reduce(
        (
          total,
          payment
        ) =>
          total +
          payment.amount,
        0
      );

  /*
   * ===================================================
   * AFRIMONEY
   * ===================================================
   */

  const afriRevenue =
    paidPayments
      .filter(
        (payment) =>
          payment.method ===
          "Afrimoney"
      )
      .reduce(
        (
          total,
          payment
        ) =>
          total +
          payment.amount,
        0
      );

  /*
   * ===================================================
   * OTHER
   * ===================================================
   */

  const otherRevenue =
    paidPayments
      .filter(
        (payment) =>
          payment.method !==
            "Orange Money" &&
          payment.method !==
            "Afrimoney"
      )
      .reduce(
        (
          total,
          payment
        ) =>
          total +
          payment.amount,
        0
      );

  /*
   * ===================================================
   * THIS MONTH
   * ===================================================
   */

  const now =
    new Date();

  const thisMonthRevenue =
    paidPayments
      .filter(
        (payment) => {
          const date =
            new Date(
              payment.paidAt ||
                payment.createdAt
            );

          return (
            !Number.isNaN(
              date.getTime()
            ) &&
            date.getMonth() ===
              now.getMonth() &&
            date.getFullYear() ===
              now.getFullYear()
          );
        }
      )
      .reduce(
        (
          total,
          payment
        ) =>
          total +
          payment.amount,
        0
      );

  /*
   * ===================================================
   * FILTERED PAYMENTS
   * ===================================================
   */

  const filteredPayments =
    useMemo(() => {
      const query =
        search
          .toLowerCase()
          .trim();

      return payments.filter(
        (payment) => {
          const matchesSearch =
            !query ||
            payment.seller
              .toLowerCase()
              .includes(query) ||
            payment.phone
              .toLowerCase()
              .includes(query) ||
            payment.reference
              .toLowerCase()
              .includes(query);

          const matchesMethod =
            methodFilter ===
              "All" ||
            payment.method ===
              methodFilter;

          const matchesStatus =
            statusFilter ===
              "All" ||
            payment.status ===
              statusFilter;

          return (
            matchesSearch &&
            matchesMethod &&
            matchesStatus
          );
        }
      );
    }, [
      payments,
      search,
      methodFilter,
      statusFilter,
    ]);

  /*
   * ===================================================
   * PAGE
   * ===================================================
   */

  return (
    <div className="space-y-7">

      {/* HEADER */}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">

        <div>

          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Financial Overview
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Revenue
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
            Track revenue generated from approved seller
            activation payments.
          </p>

        </div>

        <div className="rounded-xl border border-black/5 bg-white px-4 py-3 shadow-sm">

          <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
            Revenue Source
          </p>

          <p className="mt-1 text-xs font-black">
            Seller Activation Payments
          </p>

        </div>

      </div>

      {/* ERROR */}

      {error && (
        <div className="rounded-2xl border border-[#ffd9d0] bg-[#fff7f4] p-5">

          <p className="text-xs font-black text-[#d94318]">
            Unable to load revenue
          </p>

          <p className="mt-1 break-words text-[10px] leading-5 text-[#8f321a]">
            {error}
          </p>

          <button
            type="button"
            onClick={
              loadRevenue
            }
            className="mt-3 rounded-lg bg-[#111111] px-4 py-2 text-[10px] font-black text-white hover:bg-[#ff5a2a]"
          >
            Try Again
          </button>

        </div>
      )}

      {/* MAIN REVENUE */}

      <section className="overflow-hidden rounded-3xl bg-[#111111] text-white shadow-sm">

        <div className="grid lg:grid-cols-[1.4fr_1fr]">

          <div className="p-6 sm:p-8">

            <div className="flex items-center gap-2">

              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ff5a2a] text-sm font-black">
                ₤
              </span>

              <span className="text-[9px] font-black uppercase tracking-[0.18em] text-white/50">
                Total Revenue
              </span>

            </div>

            <p className="mt-7 text-4xl font-black tracking-[-0.05em] sm:text-5xl">
              {loading
                ? "Loading..."
                : formatMoney(
                    totalRevenue
                  )}
            </p>

            <p className="mt-3 max-w-md text-xs leading-5 text-white/50">
              Total revenue from activation payments that
              have been approved by an administrator.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">

              <div className="rounded-xl bg-white/5 px-4 py-3">

                <p className="text-[9px] font-bold uppercase tracking-wider text-white/40">
                  Paid Payments
                </p>

                <p className="mt-1 text-sm font-black">
                  {loading
                    ? "..."
                    : paidPayments.length}
                </p>

              </div>

              <div className="rounded-xl bg-white/5 px-4 py-3">

                <p className="text-[9px] font-bold uppercase tracking-wider text-white/40">
                  Pending
                </p>

                <p className="mt-1 text-sm font-black">
                  {loading
                    ? "..."
                    : formatMoney(
                        pendingAmount
                      )}
                </p>

              </div>

              <div className="rounded-xl bg-white/5 px-4 py-3">

                <p className="text-[9px] font-bold uppercase tracking-wider text-white/40">
                  Failed
                </p>

                <p className="mt-1 text-sm font-black">
                  {loading
                    ? "..."
                    : failedPayments.length}
                </p>

              </div>

            </div>

          </div>

          {/* BREAKDOWN */}

          <div className="border-t border-white/10 p-6 sm:p-8 lg:border-l lg:border-t-0">

            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/40">
              Revenue Breakdown
            </p>

            <div className="mt-6 space-y-5">

              <RevenueBreakdown
                label="Orange Money"
                amount={
                  orangeRevenue
                }
                total={
                  totalRevenue
                }
              />

              <RevenueBreakdown
                label="Afrimoney"
                amount={
                  afriRevenue
                }
                total={
                  totalRevenue
                }
              />

              {otherRevenue >
                0 && (
                <RevenueBreakdown
                  label="Other"
                  amount={
                    otherRevenue
                  }
                  total={
                    totalRevenue
                  }
                />
              )}

            </div>

          </div>

        </div>

      </section>

      {/* STATISTICS */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Total Revenue"
          value={
            loading
              ? "..."
              : formatMoney(
                  totalRevenue
                )
          }
          description="Approved seller payments"
          icon="₤"
        />

        <MetricCard
          title="Payments Received"
          value={
            loading
              ? "..."
              : paidPayments.length.toString()
          }
          description="Payments marked as paid"
          icon="✓"
        />

        <MetricCard
          title="This Month"
          value={
            loading
              ? "..."
              : formatMoney(
                  thisMonthRevenue
                )
          }
          description="Current month revenue"
          icon="↗"
        />

        <MetricCard
          title="Pending"
          value={
            loading
              ? "..."
              : formatMoney(
                  pendingAmount
                )
          }
          description="Not yet revenue"
          icon="◷"
        />

      </div>

      {/* PAYMENT HISTORY */}

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">

        <div className="border-b border-black/5 p-5">

          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">

            <div>

              <h3 className="text-sm font-black">
                Revenue Payment History
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Real seller activation payments recorded in MARKIT.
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
                  placeholder="Search seller or reference..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-64"
                />

              </div>

              {/* METHOD */}

              <select
                value={methodFilter}
                onChange={(event) =>
                  setMethodFilter(
                    event.target.value
                  )
                }
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >

                <option value="All">
                  All Methods
                </option>

                <option value="Orange Money">
                  Orange Money
                </option>

                <option value="Afrimoney">
                  Afrimoney
                </option>

                <option value="Other">
                  Other
                </option>

              </select>

              {/* STATUS */}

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

                <option value="Paid">
                  Paid
                </option>

                <option value="Pending">
                  Pending
                </option>

                <option value="Failed">
                  Failed
                </option>

              </select>

            </div>

          </div>

        </div>

        {/* DESKTOP */}

        <div className="hidden overflow-x-auto md:block">

          <table className="w-full min-w-[1050px]">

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
                  Date
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Reference
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Status
                </th>

              </tr>

            </thead>

            <tbody>

              {loading ? (
                <tr>

                  <td
                    colSpan={6}
                    className="px-5 py-16 text-center"
                  >

                    <p className="text-sm font-black">
                      Loading revenue...
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching approved seller activation payments.
                    </p>

                  </td>

                </tr>
              ) : filteredPayments.length >
                0 ? (
                filteredPayments.map(
                  (payment) => (
                    <tr
                      key={
                        payment.id
                      }
                      className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                    >

                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <Avatar
                            name={
                              payment.seller
                            }
                          />

                          <div>

                            <p className="text-xs font-black">
                              {
                                payment.seller
                              }
                            </p>

                            <p className="mt-1 text-[9px] text-[#999999]">
                              {
                                payment.phone
                              }
                            </p>

                          </div>

                        </div>

                      </td>

                      <td className="px-5 py-4">

                        <PaymentMethodBadge
                          method={
                            payment.method
                          }
                        />

                      </td>

                      <td className="px-5 py-4">

                        <p className="text-xs font-black">
                          {formatMoney(
                            payment.amount,
                            payment.currency
                          )}
                        </p>

                      </td>

                      <td className="px-5 py-4">

                        <p className="text-[10px] font-bold text-[#777777]">
                          {formatDateTime(
                            payment.paidAt ||
                              payment.createdAt
                          )}
                        </p>

                      </td>

                      <td className="px-5 py-4">

                        <p className="font-mono text-[10px] font-bold text-[#555555]">
                          {
                            payment.reference
                          }
                        </p>

                      </td>

                      <td className="px-5 py-4">

                        <StatusBadge
                          status={
                            payment.status
                          }
                        />

                      </td>

                    </tr>
                  )
                )
              ) : (
                <tr>

                  <td
                    colSpan={6}
                    className="px-5 py-16 text-center"
                  >

                    <p className="text-sm font-black">
                      No payments found
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Try changing your search or filters.
                    </p>

                  </td>

                </tr>
              )}

            </tbody>

          </table>

        </div>

        {/* MOBILE */}

        <div className="divide-y divide-black/5 md:hidden">

          {loading ? (
            <div className="px-5 py-16 text-center">

              <p className="text-sm font-black">
                Loading revenue...
              </p>

            </div>
          ) : filteredPayments.length >
            0 ? (
            filteredPayments.map(
              (payment) => (
                <div
                  key={
                    payment.id
                  }
                  className="p-5"
                >

                  <div className="flex items-start justify-between gap-3">

                    <div className="flex items-center gap-3">

                      <Avatar
                        name={
                          payment.seller
                        }
                      />

                      <div>

                        <p className="text-xs font-black">
                          {
                            payment.seller
                          }
                        </p>

                        <p className="mt-1 text-[9px] text-[#999999]">
                          {
                            payment.phone
                          }
                        </p>

                      </div>

                    </div>

                    <StatusBadge
                      status={
                        payment.status
                      }
                    />

                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4">

                    <InfoItem
                      label="Amount"
                      value={formatMoney(
                        payment.amount,
                        payment.currency
                      )}
                    />

                    <InfoItem
                      label="Method"
                      value={
                        payment.method
                      }
                    />

                    <InfoItem
                      label="Date"
                      value={formatDateTime(
                        payment.paidAt ||
                          payment.createdAt
                      )}
                    />

                    <InfoItem
                      label="Reference"
                      value={
                        payment.reference
                      }
                    />

                  </div>

                </div>
              )
            )
          ) : (
            <div className="px-5 py-16 text-center">

              <p className="text-sm font-black">
                No payments found
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Try changing your search or filters.
              </p>

            </div>
          )}

        </div>

        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">

          <p className="text-[10px] font-bold text-[#999999]">
            Showing{" "}
            <span className="text-[#111111]">
              {
                filteredPayments.length
              }
            </span>{" "}
            of{" "}
            <span className="text-[#111111]">
              {
                payments.length
              }
            </span>{" "}
            payments
          </p>

        </div>

      </section>

    </div>
  );
}

/* ========================================================
 * METRIC CARD
 * ======================================================== */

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

      <p className="mt-1 truncate text-2xl font-black tracking-[-0.03em]">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-[#999999]">
        {description}
      </p>

    </div>
  );
}

/* ========================================================
 * REVENUE BREAKDOWN
 * ======================================================== */

function RevenueBreakdown({
  label,
  amount,
  total,
}: {
  label: string;
  amount: number;
  total: number;
}) {
  const percentage =
    total > 0
      ? Math.round(
          (amount /
            total) *
            100
        )
      : 0;

  return (
    <div>

      <div className="flex items-center justify-between">

        <span className="text-xs font-bold text-white/70">
          {label}
        </span>

        <span className="text-xs font-black">
          {formatMoney(
            amount
          )}
        </span>

      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">

        <div
          className="h-full rounded-full bg-[#ff5a2a]"
          style={{
            width: `${percentage}%`,
          }}
        />

      </div>

      <p className="mt-1 text-right text-[9px] text-white/30">
        {percentage}% of revenue
      </p>

    </div>
  );
}

/* ========================================================
 * AVATAR
 * ======================================================== */

function Avatar({
  name,
}: {
  name: string;
}) {
  const initials =
    name
      .split(" ")
      .map(
        (part) =>
          part[0]
      )
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[10px] font-black text-[#ff5a2a]">
      {initials || "S"}
    </div>
  );
}

/* ========================================================
 * PAYMENT METHOD BADGE
 * ======================================================== */

function PaymentMethodBadge({
  method,
}: {
  method: string;
}) {
  return (
    <span className="inline-flex rounded-full bg-[#f0f0ef] px-2.5 py-1 text-[9px] font-black text-[#555555]">
      {method}
    </span>
  );
}

/* ========================================================
 * STATUS BADGE
 * ======================================================== */

function StatusBadge({
  status,
}: {
  status:
    | "Paid"
    | "Pending"
    | "Failed";
}) {
  const styles = {
    Paid:
      "bg-[#eaf8f1] text-[#16734a]",
    Pending:
      "bg-[#fff7df] text-[#a16207]",
    Failed:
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

/* ========================================================
 * INFO ITEM
 * ======================================================== */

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