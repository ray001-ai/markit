"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

type ReportStatus =
  | "Open"
  | "Investigating"
  | "Resolved"
  | "Dismissed";

type ReportType =
  | "Listing"
  | "Seller"
  | "Buyer"
  | "Payment";

type ReportPriority =
  | "Low"
  | "Medium"
  | "High"
  | "Not Set";

type Report = {
  id: string;
  type: ReportType;
  status: ReportStatus;
  reason: string;
  description: string;
  reporter: string;
  reporterPhone: string;
  reportedUser: string;
  reportedListing?: string;
  listingId?: string;
  date: string;
  priority: ReportPriority;
};

type ReportRow = {
  id: string;
  reporter_id: string;
  product_id: string | null;
  seller_id: string | null;
  reason: string;
  description: string | null;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
};

type Seller = {
  id: string;
  business_name: string | null;
  business_phone: string | null;
};

type Product = {
  id: string;
  name: string;
  seller_id: string;
};

function formatStatus(
  status: string
): ReportStatus {
  const value = status
    .toLowerCase()
    .trim();

  switch (value) {
    case "open":
      return "Open";

    case "investigating":
      return "Investigating";

    case "resolved":
      return "Resolved";

    case "dismissed":
      return "Dismissed";

    default:
      return "Open";
  }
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

function determineType(
  report: ReportRow
): ReportType {
  const reason =
    report.reason
      .toLowerCase()
      .trim();

  if (
    reason.includes("payment") ||
    reason.includes("transaction") ||
    reason.includes("refund") ||
    reason.includes("money")
  ) {
    return "Payment";
  }

  if (report.product_id) {
    return "Listing";
  }

  if (report.seller_id) {
    return "Seller";
  }

  return "Buyer";
}

function determinePriority(): ReportPriority {
  /*
   * The real reports table has no priority column.
   * Therefore we do not invent a priority value.
   */
  return "Not Set";
}

export default function ReportsPage() {
  const [reports, setReports] =
    useState<Report[]>([]);

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [typeFilter, setTypeFilter] =
    useState("All");

  const [selectedReport, setSelectedReport] =
    useState<Report | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    loadReports();
  }, []);

  async function loadReports() {
    try {
      setLoading(true);
      setError("");

      const supabase = createClient();

      /*
       * LOAD REAL REPORTS
       */
      const {
        data: reportData,
        error: reportError,
      } = await supabase
        .from("reports")
        .select(
          `
            id,
            reporter_id,
            product_id,
            seller_id,
            reason,
            description,
            status,
            reviewed_by,
            reviewed_at,
            created_at
          `
        )
        .order("created_at", {
          ascending: false,
        });

      if (reportError) {
        throw reportError;
      }

      const rows =
        (reportData as ReportRow[]) ||
        [];

      if (rows.length === 0) {
        setReports([]);
        return;
      }

      /*
       * COLLECT IDS
       */
      const reporterIds = [
        ...new Set(
          rows.map(
            (row) => row.reporter_id
          )
        ),
      ];

      const sellerIds = [
        ...new Set(
          rows
            .map(
              (row) => row.seller_id
            )
            .filter(
              (
                id
              ): id is string =>
                Boolean(id)
            )
        ),
      ];

      const productIds = [
        ...new Set(
          rows
            .map(
              (row) => row.product_id
            )
            .filter(
              (
                id
              ): id is string =>
                Boolean(id)
            )
        ),
      ];

      /*
       * LOAD REPORTERS
       */
      let profiles: Profile[] =
        [];

      if (reporterIds.length > 0) {
        const {
          data: profileData,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select(
            `
              id,
              full_name,
              phone,
              email
            `
          )
          .in(
            "id",
            reporterIds
          );

        if (profileError) {
          throw profileError;
        }

        profiles =
          (profileData as Profile[]) ||
          [];
      }

      /*
       * LOAD SELLERS
       */
      let sellers: Seller[] =
        [];

      if (sellerIds.length > 0) {
        const {
          data: sellerData,
          error: sellerError,
        } = await supabase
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
          (sellerData as Seller[]) ||
          [];
      }

      /*
       * LOAD PRODUCTS
       */
      let products: Product[] =
        [];

      if (productIds.length > 0) {
        const {
          data: productData,
          error: productError,
        } = await supabase
          .from("products")
          .select(
            `
              id,
              name,
              seller_id
            `
          )
          .in(
            "id",
            productIds
          );

        if (productError) {
          throw productError;
        }

        products =
          (productData as Product[]) ||
          [];
      }

      /*
       * CREATE LOOKUP MAPS
       */
      const profileMap = new Map(
        profiles.map((profile) => [
          profile.id,
          profile,
        ])
      );

      const sellerMap = new Map(
        sellers.map((seller) => [
          seller.id,
          seller,
        ])
      );

      const productMap = new Map(
        products.map((product) => [
          product.id,
          product,
        ])
      );

      /*
       * MAP REAL DATABASE DATA
       */
      const mappedReports: Report[] =
        rows.map((row) => {
          const reporter =
            profileMap.get(
              row.reporter_id
            );

          const seller = row.seller_id
            ? sellerMap.get(
                row.seller_id
              )
            : undefined;

          const product = row.product_id
            ? productMap.get(
                row.product_id
              )
            : undefined;

          const type =
            determineType(row);

          let reportedUser =
            "Not specified";

          if (seller) {
            reportedUser =
              seller.business_name?.trim() ||
              "Unnamed Seller";
          }

          return {
            id: row.id,

            type,

            status:
              formatStatus(
                row.status
              ),

            reason: row.reason,

            description:
              row.description?.trim() ||
              "No description provided.",

            reporter:
              reporter?.full_name?.trim() ||
              reporter?.email?.trim() ||
              "Unknown User",

            reporterPhone:
              reporter?.phone?.trim() ||
              "No phone",

            reportedUser,

            reportedListing:
              product?.name ||
              undefined,

            listingId:
              product?.id ||
              undefined,

            date: formatDate(
              row.created_at
            ),

            priority:
              determinePriority(),
          };
        });

      setReports(
        mappedReports
      );
    } catch (err) {
      console.error(
        "Reports loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load reports."
      );
    } finally {
      setLoading(false);
    }
  }

  const openCount =
    reports.filter(
      (report) =>
        report.status === "Open"
    ).length;

  const investigatingCount =
    reports.filter(
      (report) =>
        report.status ===
        "Investigating"
    ).length;

  const resolvedCount =
    reports.filter(
      (report) =>
        report.status === "Resolved"
    ).length;

  const filteredReports =
    useMemo(() => {
      const query =
        search
          .toLowerCase()
          .trim();

      return reports.filter(
        (report) => {
          const matchesSearch =
            !query ||
            report.id
              .toLowerCase()
              .includes(query) ||
            report.reason
              .toLowerCase()
              .includes(query) ||
            report.reporter
              .toLowerCase()
              .includes(query) ||
            report.reportedUser
              .toLowerCase()
              .includes(query) ||
            report.reportedListing
              ?.toLowerCase()
              .includes(query);

          const matchesStatus =
            statusFilter ===
              "All" ||
            report.status ===
              statusFilter;

          const matchesType =
            typeFilter === "All" ||
            report.type ===
              typeFilter;

          return (
            matchesSearch &&
            matchesStatus &&
            matchesType
          );
        }
      );
    }, [
      reports,
      search,
      statusFilter,
      typeFilter,
    ]);

  return (
    <div className="space-y-7">
      {/* HEADER */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
          Safety & Moderation
        </p>

        <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
          Reports
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
          Review reports submitted by MARKIT
          users and take appropriate moderation
          actions when marketplace policies are
          violated.
        </p>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-xs font-black text-red-700">
            Unable to load reports
          </p>

          <p className="mt-1 text-[10px] leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={loadReports}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-[10px] font-black text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {/* IMPORTANT NOTICE */}
      <div className="flex flex-col gap-3 rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-sm font-black text-white">
          !
        </div>

        <div>
          <p className="text-xs font-black">
            Reports require administrator review
          </p>

          <p className="mt-1 text-[10px] leading-5 text-[#777777]">
            A report does not automatically
            suspend a listing or account. Review
            the evidence before taking action.
          </p>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Reports"
          value={
            loading
              ? "..."
              : reports.length.toString()
          }
          description="All submitted reports"
          icon="⚑"
        />

        <MetricCard
          title="Open"
          value={
            loading
              ? "..."
              : openCount.toString()
          }
          description="Waiting for review"
          icon="!"
        />

        <MetricCard
          title="Investigating"
          value={
            loading
              ? "..."
              : investigatingCount.toString()
          }
          description="Currently being reviewed"
          icon="⌕"
        />

        <MetricCard
          title="Resolved"
          value={
            loading
              ? "..."
              : resolvedCount.toString()
          }
          description="Completed reports"
          icon="✓"
        />
      </div>

      {/* REPORTS TABLE */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {/* TOOLBAR */}
        <div className="border-b border-black/5 p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h3 className="text-sm font-black">
                User Reports
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Investigate reported users, listings
                and payment disputes.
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
                  placeholder="Search reports..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-60"
                />
              </div>

              {/* TYPE */}
              <select
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(
                    event.target.value
                  )
                }
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">
                  All Types
                </option>

                <option value="Listing">
                  Listing
                </option>

                <option value="Seller">
                  Seller
                </option>

                <option value="Buyer">
                  Buyer
                </option>

                <option value="Payment">
                  Payment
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

                <option value="Open">
                  Open
                </option>

                <option value="Investigating">
                  Investigating
                </option>

                <option value="Resolved">
                  Resolved
                </option>

                <option value="Dismissed">
                  Dismissed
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
                  Report
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Type
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Reported
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Reporter
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Priority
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
                    colSpan={7}
                    className="px-5 py-16 text-center"
                  >
                    <p className="text-sm font-black">
                      Loading reports...
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching real marketplace reports.
                    </p>
                  </td>
                </tr>
              ) : filteredReports.length > 0 ? (
                filteredReports.map(
                  (report) => (
                    <tr
                      key={report.id}
                      className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                    >
                      <td className="px-5 py-4">
                        <p className="text-xs font-black">
                          {report.reason}
                        </p>

                        <p className="mt-1 text-[9px] text-[#999999]">
                          {report.id} • {report.date}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <TypeBadge
                          type={report.type}
                        />
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs font-bold">
                          {
                            report.reportedUser
                          }
                        </p>

                        {report.reportedListing && (
                          <p className="mt-1 max-w-[190px] truncate text-[9px] text-[#999999]">
                            {
                              report.reportedListing
                            }
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs font-bold">
                          {report.reporter}
                        </p>

                        <p className="mt-1 text-[9px] text-[#999999]">
                          {
                            report.reporterPhone
                          }
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <PriorityBadge
                          priority={
                            report.priority
                          }
                        />
                      </td>

                      <td className="px-5 py-4">
                        <ReportStatusBadge
                          status={
                            report.status
                          }
                        />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedReport(
                              report
                            )
                          }
                          className="rounded-lg bg-[#111111] px-3 py-2 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
                        >
                          Review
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

        {/* MOBILE */}
        <div className="divide-y divide-black/5 md:hidden">
          {loading ? (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                Loading reports...
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Fetching real marketplace reports.
              </p>
            </div>
          ) : filteredReports.length > 0 ? (
            filteredReports.map(
              (report) => (
                <div
                  key={report.id}
                  className="p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-black">
                        {report.reason}
                      </p>

                      <p className="mt-1 text-[9px] text-[#999999]">
                        {report.id} • {report.date}
                      </p>
                    </div>

                    <ReportStatusBadge
                      status={
                        report.status
                      }
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <InfoItem
                      label="Type"
                      value={
                        report.type
                      }
                    />

                    <InfoItem
                      label="Priority"
                      value={
                        report.priority
                      }
                    />

                    <InfoItem
                      label="Reporter"
                      value={
                        report.reporter
                      }
                    />

                    <InfoItem
                      label="Reported"
                      value={
                        report.reportedUser
                      }
                    />
                  </div>

                  {report.reportedListing && (
                    <div className="mt-4 rounded-xl bg-[#f7f7f5] p-3">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
                        Reported Listing
                      </p>

                      <p className="mt-1 text-xs font-black">
                        {
                          report.reportedListing
                        }
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedReport(
                        report
                      )
                    }
                    className="mt-5 w-full rounded-xl bg-[#111111] py-3 text-[10px] font-black text-white"
                  >
                    Review Report
                  </button>
                </div>
              )
            )
          ) : (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                No reports found
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Submitted reports will appear here.
              </p>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">
          <p className="text-[10px] font-bold text-[#999999]">
            Showing{" "}
            <span className="text-[#111111]">
              {
                filteredReports.length
              }
            </span>{" "}
            of{" "}
            <span className="text-[#111111]">
              {reports.length}
            </span>{" "}
            reports
          </p>
        </div>
      </section>

      {/* REVIEW MODAL */}
      {selectedReport && (
        <ReportModal
          report={selectedReport}
          onClose={() =>
            setSelectedReport(null)
          }
        />
      )}
    </div>
  );
}

function ReportModal({
  report,
  onClose,
}: {
  report: Report;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4 sm:p-8">
      <div className="mx-auto my-4 w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* HEADER */}
        <div className="flex items-start justify-between border-b border-black/5 p-5 sm:p-6">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Report Review
            </p>

            <h3 className="mt-1 text-xl font-black sm:text-2xl">
              {report.reason}
            </h3>

            <p className="mt-1 text-[10px] text-[#999999]">
              {report.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl text-[#777777] hover:bg-[#f7f7f5]"
          >
            ×
          </button>
        </div>

        {/* DETAILS */}
        <div className="space-y-5 p-5 sm:p-6">
          {/* STATUS */}
          <div className="flex flex-wrap items-center gap-2">
            <ReportStatusBadge
              status={report.status}
            />

            <TypeBadge type={report.type} />

            <PriorityBadge
              priority={
                report.priority
              }
            />
          </div>

          {/* DESCRIPTION */}
          <div className="rounded-2xl bg-[#f7f7f5] p-5">
            <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
              Report Description
            </p>

            <p className="mt-2 text-sm leading-6 text-[#333333]">
              {report.description}
            </p>
          </div>

          {/* PEOPLE */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-black/5 p-4">
              <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                Reported By
              </p>

              <p className="mt-2 text-xs font-black">
                {report.reporter}
              </p>

              <p className="mt-1 text-[10px] text-[#777777]">
                {report.reporterPhone}
              </p>
            </div>

            <div className="rounded-xl border border-black/5 p-4">
              <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                Reported User
              </p>

              <p className="mt-2 text-xs font-black">
                {report.reportedUser}
              </p>
            </div>
          </div>

          {/* LISTING */}
          {report.reportedListing && (
            <div className="rounded-xl border border-black/5 p-4">
              <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
                Reported Listing
              </p>

              <p className="mt-2 text-xs font-black">
                {report.reportedListing}
              </p>

              {report.listingId && (
                <p className="mt-1 break-all text-[10px] text-[#999999]">
                  {report.listingId}
                </p>
              )}
            </div>
          )}

          {/* REPORT DATE */}
          <div className="rounded-xl border border-black/5 p-4">
            <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
              Submitted
            </p>

            <p className="mt-2 text-xs font-black">
              {report.date}
            </p>
          </div>
        </div>

        {/* ACTIONS */}
        <div className="border-t border-black/5 bg-[#fafaf9] p-5 sm:p-6">
          <p className="mb-4 text-xs font-black">
            Administrative Actions
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555] transition hover:bg-[#f7f7f5]"
            >
              Close
            </button>

            {report.status === "Open" && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#111111] py-3 text-xs font-black text-white transition hover:bg-[#ff5a2a]"
              >
                Start Investigation
              </button>
            )}

            {report.status ===
              "Investigating" && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#16734a] py-3 text-xs font-black text-white"
              >
                Mark Resolved
              </button>
            )}

            {report.status === "Open" &&
              report.type ===
                "Listing" && (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-[#d97706] py-3 text-xs font-black text-white"
                  >
                    Suspend Listing
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl bg-[#d94318] py-3 text-xs font-black text-white"
                  >
                    Delete Listing
                  </button>
                </>
              )}

            {report.status !==
              "Resolved" &&
              report.status !==
                "Dismissed" && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555]"
                >
                  Dismiss Report
                </button>
              )}
          </div>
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

      <p className="mt-1 text-2xl font-black tracking-[-0.03em]">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-[#999999]">
        {description}
      </p>
    </div>
  );
}

function ReportStatusBadge({
  status,
}: {
  status: ReportStatus;
}) {
  const styles: Record<
    ReportStatus,
    string
  > = {
    Open:
      "bg-[#fff0eb] text-[#d94318]",
    Investigating:
      "bg-[#fff7df] text-[#a16207]",
    Resolved:
      "bg-[#eaf8f1] text-[#16734a]",
    Dismissed:
      "bg-[#f0f0ef] text-[#666666]",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function TypeBadge({
  type,
}: {
  type: ReportType;
}) {
  return (
    <span className="inline-flex rounded-full bg-[#f0f0ef] px-2.5 py-1 text-[9px] font-black text-[#555555]">
      {type}
    </span>
  );
}

function PriorityBadge({
  priority,
}: {
  priority: ReportPriority;
}) {
  const styles: Record<
    ReportPriority,
    string
  > = {
    Low:
      "bg-[#f0f0ef] text-[#666666]",
    Medium:
      "bg-[#fff7df] text-[#a16207]",
    High:
      "bg-[#fff0eb] text-[#d94318]",
    "Not Set":
      "bg-[#f0f0ef] text-[#999999]",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-black ${styles[priority]}`}
    >
      {priority}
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

function EmptyState() {
  return (
    <tr>
      <td
        colSpan={7}
        className="px-5 py-16 text-center"
      >
        <p className="text-sm font-black">
          No reports found
        </p>

        <p className="mt-1 text-xs text-[#999999]">
          Submitted user reports will appear here.
        </p>
      </td>
    </tr>
  );
}