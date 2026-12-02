"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { adminNotificationsApi, getAccessToken, onAccessTokenChange } from "@/lib/api";
import { BellIcon } from "./DemoKit";

/** Fired by the notifications page after marking alerts read, so the bell refreshes at once. */
export const NOTIFICATIONS_CHANGED = "oc-admin-notifications-changed";

/** Header bell with the real unread-alert count (GET /admin/notifications), refreshed every minute. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    if (!getAccessToken()) return setUnread(0);
    try {
      const r = await adminNotificationsApi.list({ unreadOnly: true, limit: 1 });
      setUnread(r.unreadCount);
    } catch {
      // not signed in as staff, or offline — keep the bell quiet
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on mount
    void load();
    const t = setInterval(() => void load(), 60_000);
    const onChange = () => void load();
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange);
    const off = onAccessTokenChange(() => void load());
    return () => {
      clearInterval(t);
      window.removeEventListener(NOTIFICATIONS_CHANGED, onChange);
      off();
    };
  }, [load]);

  return (
    <Link
      href="/admin-dashboard/notifications"
      aria-label={unread ? `Notifications (${unread} unread)` : "Notifications"}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-brand hover:text-brand-dark"
    >
      <BellIcon className="h-[18px] w-[18px]" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
