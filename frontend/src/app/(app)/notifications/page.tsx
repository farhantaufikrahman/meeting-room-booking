"use client";

import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatDay, formatTime, relativeTime } from "@/lib/time";
import type { AppNotification } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { useApi, useNow } from "@/components/hooks";
import { NotificationIcon } from "@/components/NotificationIcon";
import { Button, EmptyState, ErrorNote, Spinner } from "@/components/ui";

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  const { notify, refreshUnread, unread } = useSession();
  const now = useNow(60_000);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [marking, setMarking] = useState(false);
  const list = useApi<AppNotification[]>(`/notifications?limit=${limit}${onlyUnread ? "&unread=true" : ""}`);
  const items = list.data ?? [];

  async function markRead(n: AppNotification) {
    if (n.is_read) return;
    try {
      await api.post(`/notifications/${n.id}/read`);
      list.reload();
      refreshUnread();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  }

  async function markAll() {
    setMarking(true);
    try {
      // Backend hanya punya endpoint per notifikasi; tandai yang belum dibaca satu per satu.
      const pending = await api.get<AppNotification[]>("/notifications?unread=true&limit=100");
      await Promise.all(pending.data.map((n) => api.post(`/notifications/${n.id}/read`)));
      notify("All notifications marked as read.");
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setMarking(false);
      list.reload();
      refreshUnread();
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <div className="frost-in lg:pr-72">
        <h1 className="page-title">Notifications</h1>
        <p className="mt-3 text-base text-ink-soft">Confirmations, reminders, and changes to your bookings.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="segmented" role="group" aria-label="Filter notifications">
          <button aria-pressed={!onlyUnread} onClick={() => { setOnlyUnread(false); setLimit(PAGE_SIZE); }}>
            All
          </button>
          <button aria-pressed={onlyUnread} onClick={() => { setOnlyUnread(true); setLimit(PAGE_SIZE); }}>
            Unread{unread ? ` (${unread})` : ""}
          </button>
        </div>
        <Button variant="secondary" onClick={markAll} loading={marking} disabled={!unread}>
          Mark all as read
        </Button>
      </div>

      {list.loading && !list.data ? (
        <Spinner label="Loading notifications" />
      ) : list.error ? (
        <ErrorNote message={list.error} onRetry={list.reload} />
      ) : !items.length ? (
        <div className="card">
          <EmptyState
            title={onlyUnread ? "You're all caught up" : "No notifications yet"}
            body={onlyUnread ? undefined : "You'll be notified when you book, change, or miss a booking."}
          />
        </div>
      ) : (
        <ul className="card frost-in divide-y divide-line overflow-hidden">
          {items.map((n) => (
            <li key={n.id}>
              <button
                className={`flex w-full gap-4 px-5 py-4 text-left transition-colors ${n.is_read ? "" : "bg-violet-soft/45 hover:bg-violet-soft/70"}`}
                onClick={() => markRead(n)}
                aria-label={n.is_read ? n.message : `Unread: ${n.message}. Mark as read`}
              >
                <NotificationIcon type={n.type} />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm leading-relaxed ${n.is_read ? "text-ink-soft" : "font-medium text-ink"}`}>{n.message}</p>
                  <p className="mt-1 text-xs text-ink-soft" title={`${formatDay(n.created_at)}, ${formatTime(n.created_at)} WIB`}>
                    {relativeTime(n.created_at, now)}
                  </p>
                </div>
                {!n.is_read && <span className="mt-2 h-2.5 w-2.5 flex-none rounded-full bg-violet" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.length === limit && (
        <Button variant="secondary" className="self-center" loading={list.loading} onClick={() => setLimit((l) => Math.min(l + PAGE_SIZE, 100))} disabled={limit >= 100}>
          Show more
        </Button>
      )}
    </div>
  );
}
