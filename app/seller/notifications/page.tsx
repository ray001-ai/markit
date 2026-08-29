"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase";

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string | null;
  is_read: boolean;
  related_id: string | null;
  created_at: string;
};

export default function SellerNotificationsPage() {
  const supabase = createClient();

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [loading, setLoading] = useState(true);
  const [markingRead, setMarkingRead] =
    useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    loadNotifications();
  }, []);

  async function loadNotifications() {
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

      const {
        data,
        error: notificationError,
      } = await supabase
        .from("notifications")
        .select(`
          id,
          title,
          message,
          type,
          is_read,
          related_id,
          created_at
        `)
        .eq("user_id", user.id)
        .order("created_at", {
          ascending: false,
        });

      if (notificationError) {
        console.error(
          "Notifications error:",
          notificationError
        );

        setError(
          "Unable to load notifications."
        );

        setLoading(false);
        return;
      }

      setNotifications(data ?? []);
    } catch (error) {
      console.error(
        "Notifications page error:",
        error
      );

      setError(
        "Something went wrong while loading notifications."
      );
    } finally {
      setLoading(false);
    }
  }

  // ==================================
  // MARK ALL AS READ
  // ==================================

  async function markAllAsRead() {
    if (markingRead) return;

    const unreadIds =
      notifications
        .filter(
          (notification) =>
            !notification.is_read
        )
        .map(
          (notification) =>
            notification.id
        );

    if (unreadIds.length === 0) {
      return;
    }

    setMarkingRead(true);

    try {
      const {
        error: updateError,
      } = await supabase
        .from("notifications")
        .update({
          is_read: true,
        })
        .in(
          "id",
          unreadIds
        );

      if (updateError) {
        console.error(
          "Mark read error:",
          updateError
        );

        setError(
          "Unable to mark notifications as read."
        );

        return;
      }

      setNotifications(
        (current) =>
          current.map(
            (notification) => ({
              ...notification,
              is_read: true,
            })
          )
      );
    } catch (error) {
      console.error(
        "Mark read error:",
        error
      );

      setError(
        "Unable to update notifications."
      );
    } finally {
      setMarkingRead(false);
    }
  }

  // ==================================
  // MARK ONE AS READ
  // ==================================

  async function markAsRead(
    notificationId: string
  ) {
    const notification =
      notifications.find(
        (item) =>
          item.id ===
          notificationId
      );

    if (
      !notification ||
      notification.is_read
    ) {
      return;
    }

    const {
      error: updateError,
    } = await supabase
      .from("notifications")
      .update({
        is_read: true,
      })
      .eq(
        "id",
        notificationId
      );

    if (updateError) {
      console.error(
        "Notification update error:",
        updateError
      );

      return;
    }

    setNotifications(
      (current) =>
        current.map(
          (item) =>
            item.id ===
            notificationId
              ? {
                  ...item,
                  is_read: true,
                }
              : item
        )
    );
  }

  const unreadCount =
    notifications.filter(
      (notification) =>
        !notification.is_read
    ).length;

  return (
    <main className="mx-auto w-full max-w-4xl">
      {/* ==================================
          HEADER
      ================================== */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#ff5a2a]">
            Seller
          </p>

          <h1 className="mt-2 text-3xl font-black tracking-[-0.05em] sm:text-4xl">
            Notifications
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#777777]">
            Stay updated with everything
            happening around your store.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={markingRead}
            className="rounded-xl bg-[#111111] px-5 py-3 text-xs font-black text-white transition hover:bg-[#ff5a2a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {markingRead
              ? "Updating..."
              : "Mark all as read"}
          </button>
        )}
      </section>

      {/* ==================================
          SUMMARY
      ================================== */}

      <section className="mt-8 flex items-center justify-between rounded-2xl border border-black/5 bg-white px-5 py-4 shadow-sm">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
            Updates
          </p>

          <p className="mt-1 text-sm font-black">
            {notifications.length}{" "}
            {notifications.length === 1
              ? "notification"
              : "notifications"}
          </p>
        </div>

        <div className="text-right">
          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#999999]">
            Unread
          </p>

          <p className="mt-1 text-sm font-black text-[#ff5a2a]">
            {unreadCount}
          </p>
        </div>
      </section>

      {/* ==================================
          ERROR
      ================================== */}

      {error && (
        <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-bold text-red-600">
          {error}
        </div>
      )}

      {/* ==================================
          NOTIFICATIONS
      ================================== */}

      <section className="mt-6 overflow-hidden rounded-3xl border border-black/5 bg-white shadow-sm">
        {loading ? (
          <NotificationSkeleton />
        ) : notifications.length === 0 ? (
          <EmptyNotifications />
        ) : (
          <div className="divide-y divide-black/5">
            {notifications.map(
              (notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={
                    notification
                  }
                  onRead={markAsRead}
                />
              )
            )}
          </div>
        )}
      </section>
    </main>
  );
}

// ======================================
// NOTIFICATION ITEM
// ======================================

function NotificationItem({
  notification,
  onRead,
}: {
  notification: Notification;
  onRead: (
    id: string
  ) => void;
}) {
  return (
    <button
      type="button"
      onClick={() =>
        onRead(notification.id)
      }
      className={`flex w-full gap-4 px-5 py-5 text-left transition hover:bg-[#fafafa] ${
        notification.is_read
          ? "bg-white"
          : "bg-[#fff8f5]"
      }`}
    >
      {/* ICON */}

      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm ${
          notification.is_read
            ? "bg-[#f5f5f3]"
            : "bg-[#ffebe4]"
        }`}
      >
        {getNotificationIcon(
          notification.type
        )}
      </div>

      {/* CONTENT */}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xs font-black text-[#111111]">
            {notification.title}
          </h2>

          {!notification.is_read && (
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#ff5a2a]" />
          )}
        </div>

        <p className="mt-1 text-xs leading-5 text-[#777777]">
          {notification.message}
        </p>

        <p className="mt-2 text-[9px] font-medium text-[#aaaaaa]">
          {formatRelativeTime(
            notification.created_at
          )}
        </p>
      </div>
    </button>
  );
}

// ======================================
// ICON
// ======================================

function getNotificationIcon(
  type: string | null
) {
  switch (type) {
    case "message":
      return "💬";

    case "favorite":
    case "like":
      return "❤️";

    case "product":
      return "📦";

    case "verification":
      return "✓";

    case "payment":
      return "₣";

    case "warning":
      return "⚠️";

    case "success":
      return "✓";

    default:
      return "🔔";
  }
}

// ======================================
// RELATIVE TIME
// ======================================

function formatRelativeTime(
  dateString: string
) {
  const date =
    new Date(dateString);

  const now = new Date();

  const difference =
    now.getTime() -
    date.getTime();

  const seconds = Math.floor(
    difference / 1000
  );

  if (seconds < 60) {
    return "Just now";
  }

  const minutes = Math.floor(
    seconds / 60
  );

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(
    minutes / 60
  );

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(
    hours / 24
  );

  if (days < 7) {
    return `${days}d ago`;
  }

  return date.toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}

// ======================================
// EMPTY STATE
// ======================================

function EmptyNotifications() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#f7f7f5] text-2xl">
        🔔
      </div>

      <h2 className="mt-5 text-base font-black">
        No notifications yet
      </h2>

      <p className="mt-2 max-w-sm text-xs leading-5 text-[#999999]">
        When something happens with
        your products, store or seller
        account, you&apos;ll see it here.
      </p>
    </div>
  );
}

// ======================================
// LOADING
// ======================================

function NotificationSkeleton() {
  return (
    <div className="divide-y divide-black/5">
      {[1, 2, 3, 4].map(
        (item) => (
          <div
            key={item}
            className="flex gap-4 px-5 py-5"
          >
            <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-[#eeeeec]" />

            <div className="flex-1 space-y-2">
              <div className="h-3 w-1/3 animate-pulse rounded bg-[#eeeeec]" />

              <div className="h-3 w-4/5 animate-pulse rounded bg-[#eeeeec]" />

              <div className="h-2 w-1/5 animate-pulse rounded bg-[#eeeeec]" />
            </div>
          </div>
        )
      )}
    </div>
  );
}