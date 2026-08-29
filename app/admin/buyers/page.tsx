"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

type BuyerStatus = "Active" | "Inactive";

type Buyer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  status: BuyerStatus;
  joined: string;
};

export default function BuyersPage() {
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadBuyers();
  }, []);

  async function loadBuyers() {
    try {
      setLoading(true);

      const supabase = createClient();

      const { data, error } = await supabase
        .from("profiles")
        .select(
          `
            id,
            role,
            full_name,
            phone,
            email,
            location,
            created_at
          `
        )
        .eq("role", "buyer")
        .order("created_at", {
          ascending: false,
        });

      if (error) {
        console.error("Buyer loading error:", error);
        return;
      }

      const realBuyers: Buyer[] = (data || []).map((buyer) => ({
        id: buyer.id,
        name: buyer.full_name?.trim() || "Unnamed Buyer",
        email: buyer.email?.trim() || "No email",
        phone: buyer.phone?.trim() || "No phone",
        location: buyer.location?.trim() || "Not provided",
        status: "Active",
        joined: formatDate(buyer.created_at),
      }));

      setBuyers(realBuyers);
    } catch (error) {
      console.error("Buyer loading error:", error);
    } finally {
      setLoading(false);
    }
  }

  const filteredBuyers = useMemo(() => {
    return buyers.filter((buyer) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        buyer.name.toLowerCase().includes(searchValue) ||
        buyer.email.toLowerCase().includes(searchValue) ||
        buyer.phone.toLowerCase().includes(searchValue) ||
        buyer.location.toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === "All" ||
        buyer.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [buyers, search, statusFilter]);

  const totalBuyers = buyers.length;

  const activeBuyers = buyers.filter(
    (buyer) => buyer.status === "Active"
  ).length;

  const inactiveBuyers = buyers.filter(
    (buyer) => buyer.status === "Inactive"
  ).length;

  return (
    <div className="space-y-7">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Marketplace Management
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Buyers
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
            View and manage people using MARKIT to discover and purchase
            products.
          </p>
        </div>

        <div className="rounded-2xl bg-[#111111] px-5 py-4 text-white">
          <p className="text-[9px] font-bold uppercase tracking-wider text-[#aaaaaa]">
            Buyer Accounts
          </p>

          <p className="mt-1 text-2xl font-black">
            {loading ? "..." : totalBuyers}
          </p>
        </div>
      </div>

      {/* STAT CARDS */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Buyers"
          value={loading ? 0 : totalBuyers}
          description="All registered buyers"
          icon="♙"
        />

        <StatCard
          title="Active Buyers"
          value={loading ? 0 : activeBuyers}
          description="Currently active"
          icon="✓"
        />

        <StatCard
          title="Inactive"
          value={loading ? 0 : inactiveBuyers}
          description="Inactive accounts"
          icon="○"
        />
      </div>

      {/* BUYER TABLE */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {/* HEADER */}
        <div className="border-b border-black/5 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-sm font-black">
                Buyer Accounts
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                View registered buyers and their account information.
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
                    setSearch(event.target.value)
                  }
                  placeholder="Search buyers..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-64"
                />
              </div>

              {/* FILTER */}
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">
                  All Status
                </option>

                <option value="Active">
                  Active
                </option>

                <option value="Inactive">
                  Inactive
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[850px]">
            <thead>
              <tr className="border-b border-black/5 bg-[#fafaf9] text-left">
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Buyer
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Contact
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Location
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Status
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Joined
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
                    colSpan={6}
                    className="px-5 py-16 text-center"
                  >
                    <p className="text-sm font-black">
                      Loading buyers...
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching real buyer accounts.
                    </p>
                  </td>
                </tr>
              ) : filteredBuyers.length > 0 ? (
                filteredBuyers.map((buyer) => (
                  <tr
                    key={buyer.id}
                    className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={buyer.name} />

                        <div>
                          <p className="text-xs font-black">
                            {buyer.name}
                          </p>

                          <p className="mt-1 text-[9px] text-[#999999]">
                            {buyer.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-xs font-bold">
                        {buyer.email}
                      </p>

                      <p className="mt-1 text-[9px] text-[#999999]">
                        {buyer.phone}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-xs font-bold">
                      {buyer.location}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={buyer.status} />
                    </td>

                    <td className="px-5 py-4 text-xs font-bold text-[#777777]">
                      {buyer.joined}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/admin/buyers/${buyer.id}`}
                        className="inline-block rounded-lg border border-black/10 px-3 py-2 text-[10px] font-black transition hover:bg-[#111111] hover:text-white"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-16 text-center"
                  >
                    <p className="text-sm font-black">
                      No buyers found
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Try changing your search or filter.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="divide-y divide-black/5 md:hidden">
          {loading ? (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                Loading buyers...
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Fetching real buyer accounts.
              </p>
            </div>
          ) : filteredBuyers.length > 0 ? (
            filteredBuyers.map((buyer) => (
              <div
                key={buyer.id}
                className="p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={buyer.name} />

                    <div>
                      <p className="text-xs font-black">
                        {buyer.name}
                      </p>

                      <p className="mt-1 text-[9px] text-[#999999]">
                        {buyer.id}
                      </p>
                    </div>
                  </div>

                  <StatusBadge status={buyer.status} />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4">
                  <InfoItem
                    label="Email"
                    value={buyer.email}
                  />

                  <InfoItem
                    label="Phone"
                    value={buyer.phone}
                  />

                  <InfoItem
                    label="Location"
                    value={buyer.location}
                  />

                  <InfoItem
                    label="Joined"
                    value={buyer.joined}
                  />
                </div>

                <div className="mt-5 flex justify-end border-t border-black/5 pt-4">
                  <Link
                    href={`/admin/buyers/${buyer.id}`}
                    className="rounded-lg border border-black/10 px-3 py-2 text-[10px] font-black"
                  >
                    View Buyer
                  </Link>
                </div>
              </div>
            ))
          ) : (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                No buyers found
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Try changing your search or filter.
              </p>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">
          <p className="text-[10px] font-bold text-[#999999]">
            Showing{" "}
            <span className="text-[#111111]">
              {filteredBuyers.length}
            </span>{" "}
            of{" "}
            <span className="text-[#111111]">
              {totalBuyers}
            </span>{" "}
            buyers
          </p>
        </div>
      </section>
    </div>
  );
}

function formatDate(date: string | null) {
  if (!date) {
    return "Unknown";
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
      {initials || "B"}
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: BuyerStatus;
}) {
  const styles: Record<BuyerStatus, string> = {
    Active: "bg-[#eaf8f1] text-[#16734a]",
    Inactive: "bg-[#f1f1f1] text-[#777777]",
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