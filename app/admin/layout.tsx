"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase";

const navItems = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: "▦",
  },
  {
    label: "Sellers",
    href: "/admin/sellers",
    icon: "♟",
  },
  {
    label: "Buyers",
    href: "/admin/buyers",
    icon: "♙",
  },
  {
    label: "Verification",
    href: "/admin/verification",
    icon: "✓",
  },
  {
    label: "Listings",
    href: "/admin/listings",
    icon: "▣",
  },
  {
    label: "Payments",
    href: "/admin/payments",
    icon: "₦",
  },
  {
    label: "Revenue",
    href: "/admin/revenue",
    icon: "◆",
  },
  {
    label: "Activation Settings",
    href: "/admin/activation-settings",
    icon: "⚙",
  },
  {
    label: "Reports",
    href: "/admin/reports",
    icon: "▥",
  },
];

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const [collapsed, setCollapsed] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const isActive = (href: string) => {
    if (href === "/admin") {
      return pathname === "/admin";
    }

    return pathname.startsWith(href);
  };

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to log out?"
    );

    if (!confirmed) {
      return;
    }

    setLoggingOut(true);

    try {
      const supabase = createClient();

      const { error } =
        await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error(
        "Admin logout error:",
        error
      );

      window.alert(
        error instanceof Error
          ? error.message
          : "Unable to log out."
      );

      setLoggingOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-[#111111]">
      {/* MOBILE OVERLAY */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      {/* MOBILE MENU BUTTON */}
      <button
        type="button"
        onClick={() => setSidebarOpen(true)}
        aria-label="Open admin menu"
        className="fixed left-4 top-4 z-30 flex h-11 w-11 items-center justify-center rounded-xl bg-[#111111] text-lg text-white shadow-lg lg:hidden"
      >
        ☰
      </button>

      {/* SIDEBAR */}
      <aside
        className={`
          fixed left-0 top-0 z-50 flex h-screen flex-col
          border-r border-black/5 bg-white
          transition-all duration-300
          ${collapsed ? "w-[84px]" : "w-[260px]"}
          ${
            sidebarOpen
              ? "translate-x-0"
              : "-translate-x-full lg:translate-x-0"
          }
        `}
      >
        {/* BRAND */}
        <div
          className={`
            flex h-[82px] shrink-0 items-center border-b border-black/5
            ${
              collapsed
                ? "justify-center px-3"
                : "justify-between px-5"
            }
          `}
        >
          <Link
            href="/admin"
            onClick={() =>
              setSidebarOpen(false)
            }
            className="flex items-center gap-3"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ff5a2a] text-xl font-black text-white shadow-sm">
              M
            </div>

            {!collapsed && (
              <div>
                <div className="text-xl font-black tracking-[-0.05em]">
                  MARK<span className="text-[#ff5a2a]">
                    IT
                  </span>
                </div>

                <div className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#999999]">
                  Admin Panel
                </div>
              </div>
            )}
          </Link>

          {/* MOBILE CLOSE */}
          <button
            type="button"
            onClick={() =>
              setSidebarOpen(false)
            }
            aria-label="Close sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-lg text-[#777777] hover:bg-[#f7f7f5] lg:hidden"
          >
            ×
          </button>
        </div>

        {/* NAVIGATION */}
        <nav className="flex-1 overflow-y-auto px-3 py-6">
          {!collapsed && (
            <div className="mb-3 px-3 text-[9px] font-black uppercase tracking-[0.18em] text-[#aaaaaa]">
              Management
            </div>
          )}

          <div className="space-y-1">
            {navItems.map((item) => {
              const active = isActive(
                item.href
              );

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() =>
                    setSidebarOpen(false)
                  }
                  title={
                    collapsed
                      ? item.label
                      : undefined
                  }
                  className={`
                    group flex items-center rounded-xl py-3 text-xs font-bold
                    transition-all duration-200
                    ${
                      collapsed
                        ? "justify-center px-2"
                        : "gap-3 px-3"
                    }
                    ${
                      active
                        ? "bg-[#fff0eb] text-[#ff5a2a]"
                        : "text-[#777777] hover:bg-[#f7f7f5] hover:text-[#111111]"
                    }
                  `}
                >
                  <span
                    className={`
                      flex h-8 w-8 shrink-0 items-center justify-center
                      rounded-lg text-base transition
                      ${
                        active
                          ? "bg-[#ff5a2a] text-white"
                          : "bg-[#f7f7f5] text-[#777777] group-hover:bg-white"
                      }
                    `}
                  >
                    {item.icon}
                  </span>

                  {!collapsed && (
                    <span className="truncate">
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* SIDEBAR FOOTER */}
        <div className="border-t border-black/5 p-3">
          {/* COLLAPSE BUTTON */}
          <button
            type="button"
            onClick={() =>
              setCollapsed(!collapsed)
            }
            className={`
              flex w-full items-center rounded-xl py-3 text-xs font-bold
              text-[#777777] transition hover:bg-[#f7f7f5]
              ${
                collapsed
                  ? "justify-center px-2"
                  : "gap-3 px-3"
              }
            `}
            title={
              collapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }
          >
            <span className="text-lg">
              {collapsed ? "→" : "←"}
            </span>

            {!collapsed && (
              <span>Collapse Menu</span>
            )}
          </button>

          {/* LOGOUT BUTTON */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title={
              collapsed
                ? "Logout"
                : undefined
            }
            className={`
              mt-1 flex w-full items-center rounded-xl py-3
              text-xs font-bold text-[#777777]
              transition
              hover:bg-red-50 hover:text-red-600
              disabled:cursor-not-allowed
              disabled:opacity-50
              ${
                collapsed
                  ? "justify-center px-2"
                  : "gap-3 px-3"
              }
            `}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f7f7f5] transition group-hover:bg-red-50">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M10 17L15 12L10 7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <path
                  d="M15 12H3"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                <path
                  d="M21 19V5C21 3.895 20.105 3 19 3H13"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            {!collapsed && (
              <span>
                {loggingOut
                  ? "Logging out..."
                  : "Logout"}
              </span>
            )}
          </button>

          {/* ADMIN CARD */}
          {!collapsed && (
            <div className="mt-2 rounded-xl bg-[#f7f7f5] px-3 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]">
                  A
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xs font-black">
                    Administrator
                  </p>

                  <p className="text-[9px] text-[#888888]">
                    MARKIT Admin
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div
        className={`
          min-h-screen transition-all duration-300
          ${
            collapsed
              ? "lg:pl-[84px]"
              : "lg:pl-[260px]"
          }
        `}
      >
        {/* TOP HEADER */}
        <header className="sticky top-0 z-20 border-b border-black/5 bg-white/95 backdrop-blur">
          <div className="flex h-[82px] items-center justify-between px-5 pl-20 sm:px-8 sm:pl-24 lg:px-10 lg:pl-10">
            {/* PAGE CONTEXT */}
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#ff5a2a]">
                MARKIT ADMIN
              </p>

              <h1 className="mt-1 text-xl font-black tracking-[-0.03em] sm:text-2xl">
                Control Center
              </h1>
            </div>

            {/* HEADER ACTIONS */}
            <div className="flex items-center gap-3">
              {/* Notification */}
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-black/5 bg-[#f7f7f5] text-sm transition hover:bg-[#eeeeeb]"
              >
                ♢

                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#ff5a2a]" />
              </button>

              {/* Admin */}
              <div className="hidden items-center gap-3 sm:flex">
                <div className="text-right">
                  <p className="text-xs font-black">
                    Administrator
                  </p>

                  <p className="text-[9px] text-[#888888]">
                    System Admin
                  </p>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111] text-xs font-black text-[#ff5a2a]">
                  A
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* PAGE */}
        <section className="px-5 py-7 sm:px-8 sm:py-8 lg:px-10">
          {children}
        </section>
      </div>
    </main>
  );
}