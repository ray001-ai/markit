"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";

type ListingStatus =
  | "Active"
  | "Suspended"
  | "Pending"
  | "Draft"
  | "Sold"
  | "Paused"
  | "Removed";

type Listing = {
  id: string;
  title: string;
  seller: string;
  category: string;
  location: string;
  price: number;
  currency: string;
  date: string;
  status: ListingStatus;
  views: number;
  image: string | null;
};

type Product = {
  id: string;
  seller_id: string;
  category_id: string | null;
  name: string;
  price: number;
  currency: string;
  location: string | null;
  status: string;
  views_count: number;
  created_at: string;
};

type Seller = {
  id: string;
  business_name: string | null;
};

type Category = {
  id: string;
  name: string;
};

type ProductImage = {
  id: string;
  product_id: string;
  storage_path: string;
  sort_order: number;
  is_cover: boolean;
};

const formatMoney = (
  amount: number,
  currency = "SLE"
) =>
  `${currency} ${amount.toLocaleString()}`;

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(
    "en-SL",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

function formatStatus(status: string): ListingStatus {
  const normalized = status.toLowerCase();

  switch (normalized) {
    case "active":
      return "Active";

    case "pending":
      return "Pending";

    case "draft":
      return "Draft";

    case "sold":
      return "Sold";

    case "paused":
      return "Paused";

    case "removed":
      return "Removed";

    case "suspended":
      return "Suspended";

    default:
      return "Suspended";
  }
}

export default function ListingsPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [selectedListing, setSelectedListing] =
    useState<Listing | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadListings();
  }, []);

  async function loadListings() {
    try {
      setLoading(true);
      setError("");

      const supabase = createClient();

      /*
       * LOAD PRODUCTS
       */
      const {
        data: productsData,
        error: productsError,
      } = await supabase
        .from("products")
        .select(
          `
            id,
            seller_id,
            category_id,
            name,
            price,
            currency,
            location,
            status,
            views_count,
            created_at
          `
        )
        .order("created_at", {
          ascending: false,
        });

      if (productsError) {
        throw productsError;
      }

      const products =
        (productsData as Product[]) || [];

      /*
       * LOAD SELLERS
       */
      const sellerIds = [
        ...new Set(
          products.map(
            (product) => product.seller_id
          )
        ),
      ];

      let sellers: Seller[] = [];

      if (sellerIds.length > 0) {
        const {
          data: sellerData,
          error: sellerError,
        } = await supabase
          .from("sellers")
          .select(
            "id, business_name"
          )
          .in("id", sellerIds);

        if (sellerError) {
          throw sellerError;
        }

        sellers =
          (sellerData as Seller[]) || [];
      }

      /*
       * LOAD CATEGORIES
       */
      const categoryIds = [
        ...new Set(
          products
            .map(
              (product) =>
                product.category_id
            )
            .filter(
              (
                id
              ): id is string =>
                Boolean(id)
            )
        ),
      ];

      let categories: Category[] = [];

      if (categoryIds.length > 0) {
        const {
          data: categoryData,
          error: categoryError,
        } = await supabase
          .from("categories")
          .select("id, name")
          .in("id", categoryIds);

        if (categoryError) {
          throw categoryError;
        }

        categories =
          (categoryData as Category[]) ||
          [];
      }

      /*
       * LOAD PRODUCT IMAGES
       */
      const productIds = products.map(
        (product) => product.id
      );

      let images: ProductImage[] = [];

      if (productIds.length > 0) {
        const {
          data: imageData,
          error: imageError,
        } = await supabase
          .from("product_images")
          .select(
            "id, product_id, storage_path, sort_order, is_cover"
          )
          .in("product_id", productIds)
          .order("sort_order", {
            ascending: true,
          });

        if (imageError) {
          throw imageError;
        }

        images =
          (imageData as ProductImage[]) ||
          [];
      }

      /*
       * CREATE LOOKUP MAPS
       */
      const sellerMap = new Map(
        sellers.map((seller) => [
          seller.id,
          seller,
        ])
      );

      const categoryMap = new Map(
        categories.map((category) => [
          category.id,
          category,
        ])
      );

      /*
       * MAP SUPABASE PRODUCTS TO UI LISTINGS
       */
      const mappedListings: Listing[] =
        products.map((product) => {
          const seller =
            sellerMap.get(
              product.seller_id
            );

          const category =
            product.category_id
              ? categoryMap.get(
                  product.category_id
                )
              : null;

          const productImages =
            images
              .filter(
                (image) =>
                  image.product_id ===
                  product.id
              )
              .sort((a, b) => {
                if (
                  a.is_cover &&
                  !b.is_cover
                ) {
                  return -1;
                }

                if (
                  !a.is_cover &&
                  b.is_cover
                ) {
                  return 1;
                }

                return (
                  a.sort_order -
                  b.sort_order
                );
              });

          let image: string | null = null;

          if (productImages.length > 0) {
            const cover =
              productImages[0];

            const {
              data: publicUrlData,
            } = supabase.storage
              .from("product-images")
              .getPublicUrl(
                cover.storage_path
              );

            image =
              publicUrlData.publicUrl;
          }

          return {
            id: product.id,
            title: product.name,
            seller:
              seller?.business_name?.trim() ||
              "Unnamed Store",
            category:
              category?.name ||
              "Uncategorized",
            location:
              product.location ||
              "Not specified",
            price: Number(
              product.price
            ),
            currency:
              product.currency ||
              "SLE",
            date: formatDate(
              product.created_at
            ),
            status: formatStatus(
              product.status
            ),
            views: Number(
              product.views_count || 0
            ),
            image,
          };
        });

      setListings(mappedListings);
    } catch (err) {
      console.error(
        "Listings loading error:",
        err
      );

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load listings."
      );
    } finally {
      setLoading(false);
    }
  }

  const activeCount =
    listings.filter(
      (listing) =>
        listing.status === "Active"
    ).length;

  const suspendedCount =
    listings.filter(
      (listing) =>
        listing.status ===
          "Suspended" ||
        listing.status === "Removed"
    ).length;

  const totalViews =
    listings.reduce(
      (total, listing) =>
        total + listing.views,
      0
    );

  const categories = useMemo(() => {
    return [
      ...new Set(
        listings.map(
          (listing) =>
            listing.category
        )
      ),
    ];
  }, [listings]);

  const statuses = useMemo(() => {
    return [
      ...new Set(
        listings.map(
          (listing) =>
            listing.status
        )
      ),
    ];
  }, [listings]);

  const filteredListings =
    useMemo(() => {
      const query = search
        .toLowerCase()
        .trim();

      return listings.filter(
        (listing) => {
          const matchesSearch =
            !query ||
            listing.title
              .toLowerCase()
              .includes(query) ||
            listing.seller
              .toLowerCase()
              .includes(query) ||
            listing.location
              .toLowerCase()
              .includes(query) ||
            listing.id
              .toLowerCase()
              .includes(query);

          const matchesStatus =
            statusFilter === "All" ||
            listing.status ===
              statusFilter;

          const matchesCategory =
            categoryFilter === "All" ||
            listing.category ===
              categoryFilter;

          return (
            matchesSearch &&
            matchesStatus &&
            matchesCategory
          );
        }
      );
    }, [
      listings,
      search,
      statusFilter,
      categoryFilter,
    ]);

  return (
    <div className="space-y-7">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
            Marketplace Management
          </p>

          <h2 className="mt-2 text-3xl font-black tracking-[-0.04em] sm:text-4xl">
            Listings
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#777777]">
            Monitor and manage listings
            published by sellers on
            MARKIT. Listings are published
            instantly and may be suspended
            or deleted when they violate
            marketplace policies.
          </p>
        </div>

        <div className="rounded-xl border border-black/5 bg-white px-4 py-3 shadow-sm">
          <p className="text-[9px] font-black uppercase tracking-wider text-[#999999]">
            Marketplace
          </p>

          <p className="mt-1 text-xs font-black">
            {loading
              ? "Loading..."
              : `${listings.length} Total Listings`}
          </p>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="text-xs font-black text-red-700">
            Unable to load listings
          </p>

          <p className="mt-1 text-[10px] leading-5 text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={loadListings}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-[10px] font-black text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {/* POLICY NOTICE */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#ffe0d4] bg-[#fff8f5] p-5 sm:flex-row sm:items-center">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff5a2a] text-sm font-black text-white">
          !
        </div>

        <div>
          <p className="text-xs font-black">
            Instant Listing Policy
          </p>

          <p className="mt-1 text-[10px] leading-5 text-[#777777]">
            Sellers do not need administrator
            approval to publish a listing.
            Admin intervention is only required
            when a listing violates MARKIT policy.
          </p>
        </div>
      </div>

      {/* STAT CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Listings"
          value={loading
            ? "..."
            : listings.length.toString()}
          description="All marketplace listings"
          icon="▣"
        />

        <MetricCard
          title="Active Listings"
          value={
            loading
              ? "..."
              : activeCount.toString()
          }
          description="Currently visible"
          icon="✓"
        />

        <MetricCard
          title="Suspended"
          value={
            loading
              ? "..."
              : suspendedCount.toString()
          }
          description="Hidden from marketplace"
          icon="!"
        />

        <MetricCard
          title="Total Views"
          value={
            loading
              ? "..."
              : totalViews.toLocaleString()
          }
          description="Listing views"
          icon="◉"
        />
      </div>

      {/* LISTINGS SECTION */}
      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {/* TOOLBAR */}
        <div className="border-b border-black/5 p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h3 className="text-sm font-black">
                Marketplace Listings
              </h3>

              <p className="mt-1 text-[10px] text-[#999999]">
                Review listings and take
                moderation actions when
                necessary.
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
                  placeholder="Search listings..."
                  className="h-10 w-full rounded-xl border border-black/10 bg-[#f7f7f5] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaaaaa] focus:border-[#ff5a2a] sm:w-60"
                />
              </div>

              {/* CATEGORY FILTER */}
              <select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(
                    event.target.value
                  )
                }
                className="h-10 rounded-xl border border-black/10 bg-[#f7f7f5] px-3 text-xs font-bold outline-none focus:border-[#ff5a2a]"
              >
                <option value="All">
                  All Categories
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={category}
                      value={category}
                    >
                      {category}
                    </option>
                  )
                )}
              </select>

              {/* STATUS FILTER */}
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

                {statuses.map(
                  (status) => (
                    <option
                      key={status}
                      value={status}
                    >
                      {status}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1150px]">
            <thead>
              <tr className="border-b border-black/5 bg-[#fafaf9] text-left">
                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Listing
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Seller
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Category
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Price
                </th>

                <th className="px-5 py-4 text-[9px] font-black uppercase tracking-wider text-[#999999]">
                  Views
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
                      Loading listings...
                    </p>

                    <p className="mt-1 text-xs text-[#999999]">
                      Fetching real marketplace
                      listings.
                    </p>
                  </td>
                </tr>
              ) : filteredListings.length > 0 ? (
                filteredListings.map(
                  (listing) => (
                    <tr
                      key={listing.id}
                      className="border-b border-black/5 last:border-0 hover:bg-[#fafaf9]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {listing.image ? (
                            <img
                              src={listing.image}
                              alt={listing.title}
                              className="h-12 w-16 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-16 items-center justify-center rounded-lg bg-[#eeeeec] text-[9px] font-bold text-[#999999]">
                              No image
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate text-xs font-black">
                              {listing.title}
                            </p>

                            <p className="mt-1 text-[9px] text-[#999999]">
                              {listing.id} •{" "}
                              {listing.location}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs font-bold">
                          {listing.seller}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-lg bg-[#f7f7f5] px-2.5 py-1 text-[9px] font-black">
                          {listing.category}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs font-black">
                          {formatMoney(
                            listing.price,
                            listing.currency
                          )}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-xs font-bold text-[#555555]">
                          {listing.views.toLocaleString()}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge
                          status={
                            listing.status
                          }
                        />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedListing(
                              listing
                            )
                          }
                          className="rounded-lg bg-[#111111] px-3 py-2 text-[10px] font-black text-white transition hover:bg-[#ff5a2a]"
                        >
                          Manage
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
                Loading listings...
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Fetching real marketplace
                listings.
              </p>
            </div>
          ) : filteredListings.length > 0 ? (
            filteredListings.map(
              (listing) => (
                <div
                  key={listing.id}
                  className="p-5"
                >
                  <div className="flex gap-4">
                    {listing.image ? (
                      <img
                        src={listing.image}
                        alt={listing.title}
                        className="h-20 w-24 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-[#eeeeec] text-[9px] font-bold text-[#999999]">
                        No image
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-black">
                            {listing.title}
                          </p>

                          <p className="mt-1 text-[9px] text-[#999999]">
                            {listing.id}
                          </p>
                        </div>

                        <StatusBadge
                          status={
                            listing.status
                          }
                        />
                      </div>

                      <p className="mt-2 text-[10px] font-bold text-[#777777]">
                        {listing.location}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <InfoItem
                      label="Seller"
                      value={
                        listing.seller
                      }
                    />

                    <InfoItem
                      label="Category"
                      value={
                        listing.category
                      }
                    />

                    <InfoItem
                      label="Price"
                      value={formatMoney(
                        listing.price,
                        listing.currency
                      )}
                    />

                    <InfoItem
                      label="Views"
                      value={listing.views.toLocaleString()}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedListing(
                        listing
                      )
                    }
                    className="mt-5 w-full rounded-xl bg-[#111111] py-3 text-[10px] font-black text-white"
                  >
                    Manage Listing
                  </button>
                </div>
              )
            )
          ) : (
            <div className="px-5 py-16 text-center">
              <p className="text-sm font-black">
                No listings found
              </p>

              <p className="mt-1 text-xs text-[#999999]">
                Try changing your search
                or filters.
              </p>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="border-t border-black/5 bg-[#fafaf9] px-5 py-4">
          <p className="text-[10px] font-bold text-[#999999]">
            Showing{" "}
            <span className="text-[#111111]">
              {filteredListings.length}
            </span>{" "}
            of{" "}
            <span className="text-[#111111]">
              {listings.length}
            </span>{" "}
            listings
          </p>
        </div>
      </section>

      {/* MANAGEMENT MODAL */}
      {selectedListing && (
        <ListingModal
          listing={selectedListing}
          onClose={() =>
            setSelectedListing(null)
          }
        />
      )}
    </div>
  );
}

function ListingModal({
  listing,
  onClose,
}: {
  listing: Listing;
  onClose: () => void;
}) {
  const isSuspended =
    listing.status === "Suspended" ||
    listing.status === "Removed";

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4 sm:p-8">
      <div className="mx-auto my-4 w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* MODAL HEADER */}
        <div className="flex items-start justify-between border-b border-black/5 p-5 sm:p-6">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
              Listing Management
            </p>

            <h3 className="mt-1 text-xl font-black sm:text-2xl">
              {listing.title}
            </h3>

            <p className="mt-1 text-[10px] text-[#999999]">
              {listing.id}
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

        {/* MODAL CONTENT */}
        <div className="grid lg:grid-cols-[1.15fr_1fr]">
          <div className="p-5 sm:p-6">
            {listing.image ? (
              <img
                src={listing.image}
                alt={listing.title}
                className="h-[280px] w-full rounded-2xl object-cover sm:h-[380px]"
              />
            ) : (
              <div className="flex h-[280px] w-full items-center justify-center rounded-2xl bg-[#eeeeec] text-xs font-bold text-[#999999] sm:h-[380px]">
                No product image
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            <h4 className="text-sm font-black">
              Listing Details
            </h4>

            <div className="mt-5 space-y-3">
              <DetailRow
                label="Title"
                value={listing.title}
              />

              <DetailRow
                label="Seller"
                value={listing.seller}
              />

              <DetailRow
                label="Category"
                value={listing.category}
              />

              <DetailRow
                label="Location"
                value={listing.location}
              />

              <DetailRow
                label="Price"
                value={formatMoney(
                  listing.price,
                  listing.currency
                )}
              />

              <DetailRow
                label="Views"
                value={listing.views.toLocaleString()}
              />

              <DetailRow
                label="Posted"
                value={listing.date}
              />

              <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f7f5] px-4 py-3">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#999999]">
                  Status
                </span>

                <StatusBadge
                  status={
                    listing.status
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* MODERATION ACTIONS */}
        <div className="border-t border-black/5 bg-[#fafaf9] p-5 sm:p-6">
          <div className="mb-4">
            <p className="text-xs font-black">
              Moderation Actions
            </p>

            <p className="mt-1 text-[10px] leading-5 text-[#999999]">
              Only take action if the listing
              violates MARKIT's marketplace
              policies.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {/* CLOSE */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-black/10 bg-white py-3 text-xs font-black text-[#555555] transition hover:bg-[#f7f7f5]"
            >
              Close
            </button>

            {/* SUSPEND / RESTORE */}
            {isSuspended ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#16734a] py-3 text-xs font-black text-white transition hover:opacity-90"
              >
                Restore Listing
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#d97706] py-3 text-xs font-black text-white transition hover:opacity-90"
              >
                Suspend Listing
              </button>
            )}

            {/* DELETE */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#d94318] py-3 text-xs font-black text-white transition hover:opacity-90"
            >
              Delete Listing
            </button>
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

function StatusBadge({
  status,
}: {
  status: ListingStatus;
}) {
  const styles: Record<
    ListingStatus,
    string
  > = {
    Active:
      "bg-[#eaf8f1] text-[#16734a]",
    Suspended:
      "bg-[#fff0eb] text-[#d94318]",
    Pending:
      "bg-[#fff7ed] text-[#c2410c]",
    Draft:
      "bg-[#f3f4f6] text-[#666666]",
    Sold:
      "bg-[#f3f4f6] text-[#555555]",
    Paused:
      "bg-[#fff7ed] text-[#9a6b00]",
    Removed:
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

      <span className="max-w-[65%] break-words text-right text-xs font-black text-[#222222]">
        {value}
      </span>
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
          No listings found
        </p>

        <p className="mt-1 text-xs text-[#999999]">
          Try changing your search or filters.
        </p>
      </td>
    </tr>
  );
}