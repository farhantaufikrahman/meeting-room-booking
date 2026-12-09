"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { formatDay, formatRange } from "@/lib/time";
import type { Booking, Room } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { BookingActions } from "@/components/BookingActions";
import { useApi, useNow } from "@/components/hooks";
import { ArrowRightIcon, FilterIcon, HistoryIcon } from "@/components/Icons";
import { NewBookingPanel } from "@/components/NewBookingPanel";
import { PlanetImage } from "@/components/PlanetImage";
import { Button, EmptyState, ErrorNote, Spinner, StatusBadge } from "@/components/ui";

type Tab = "upcoming" | "history";
const PAGE_SIZE = 20;

export default function BookingsPage() {
  const { isAdmin } = useSession();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [roomFilter, setRoomFilter] = useState("");
  const [items, setItems] = useState<Booking[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const rooms = useApi<Room[]>("/rooms");
  const history = useApi<Booking[]>(`/bookings/history?limit=${PAGE_SIZE}`);
  const upcomingCount = useApi<Booking[]>("/bookings?limit=100");

  const load = useCallback(async (which: Tab, upToPage: number) => {
    setLoading(true);
    try {
      const path = which === "upcoming" ? "/bookings" : "/bookings/history";
      // Muat ulang semua halaman yang sudah terbuka agar daftar tetap konsisten setelah ada aksi.
      const pages = await Promise.all(
        Array.from({ length: upToPage }, (_, i) => api.get<Booking[]>(`${path}?page=${i + 1}&limit=${PAGE_SIZE}`)),
      );
      const seen = new Set<number>();
      setItems(pages.flatMap((p) => p.data).filter((b) => !seen.has(b.id) && seen.add(b.id)));
      setHasMore(pages[pages.length - 1].data.length === PAGE_SIZE);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memuat data saat tab/halaman berganti
    load(tab, page);
  }, [load, tab, page, version]);

  const refresh = () => {
    setVersion((v) => v + 1);
    history.reload();
    upcomingCount.reload();
  };
  const switchTab = (t: Tab) => {
    setTab(t);
    setPage(1);
    setItems([]);
  };

  const visible = roomFilter ? items.filter((b) => String(b.room_id) === roomFilter) : items;
  const countLabel = (list: Booking[] | null, cap: number) => (list ? (list.length >= cap ? `${cap}+` : list.length) : "–");
  const recent = (history.data ?? []).slice(0, 4);

  return (
    <div className="grid gap-7 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="frost-in min-w-0 lg:pr-72 2xl:col-span-2">
        <h1 className="page-title">
          {isAdmin ? "All " : "My "}
          <span className="bg-gradient-to-r from-[#c4b5fd] to-violet bg-clip-text text-transparent">Bookings</span>
        </h1>
        <p className="mt-3 text-base text-ink-soft">
          {isAdmin ? "Every booking across all rooms. As an admin you can edit or cancel any of them." : "Check in, edit, or cancel your meetings."}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-7">
        <section className="card frost-in overflow-hidden" style={{ "--i": 1 } as React.CSSProperties}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <div className="segmented" role="group" aria-label="Booking list">
              <button aria-pressed={tab === "upcoming"} onClick={() => switchTab("upcoming")}>
                Upcoming <span className="count-chip">{countLabel(upcomingCount.data, 100)}</span>
              </button>
              <button aria-pressed={tab === "history"} onClick={() => switchTab("history")}>
                History <span className="count-chip">{countLabel(history.data, PAGE_SIZE)}</span>
              </button>
            </div>
            <label className="search-cell w-auto py-1.5">
              <FilterIcon size={16} className="flex-none text-violet-deep" />
              <span className="sr-only">Filter by room</span>
              <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)} className="pr-2 text-sm">
                <option value="">All rooms</option>
                {rooms.data?.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="p-4">
              <ErrorNote message={error} onRetry={refresh} />
            </div>
          )}

          {loading && !items.length ? (
            <Spinner label="Loading bookings" />
          ) : !visible.length && !error ? (
            tab === "upcoming" ? (
              <EmptyState
                title={roomFilter ? "No upcoming bookings in this room" : "No upcoming bookings"}
                body="Use the New booking panel to reserve a room."
              />
            ) : (
              <EmptyState title="No past bookings yet" body="Finished, cancelled, and released bookings are kept here." />
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="glass-table min-w-[720px]">
                <thead>
                  <tr>
                    <th>ROOM &amp; MEETING</th>
                    <th>SCHEDULE</th>
                    <th>STATUS</th>
                    {tab === "upcoming" && <th>ACTIONS</th>}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <PlanetImage name={b.room_name} size={40} className="flex-none" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{b.room_name}</p>
                            <p className="truncate text-xs text-ink-soft">
                              {b.title}
                              {isAdmin && ` · ${b.booked_by}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <p className="font-medium text-ink">{formatDay(b.start_at)}</p>
                        <p className="text-xs text-ink-soft">{formatRange(b.start_at, b.end_at)} WIB</p>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge status={b.status} />
                          {b.series_id && <span className="badge badge-series">Series</span>}
                        </div>
                      </td>
                      {tab === "upcoming" && (
                        <td>
                          <BookingActions booking={b} now={now} onChanged={refresh} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {hasMore && (
            <div className="flex justify-center border-t border-line p-4">
              <Button variant="secondary" className="btn-sm" loading={loading} onClick={() => setPage((p) => p + 1)}>
                Show more
              </Button>
            </div>
          )}
        </section>

        {tab === "upcoming" && (
          <section className="card panel frost-in" style={{ "--i": 2 } as React.CSSProperties}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="section-title flex items-center gap-2">
                <HistoryIcon size={18} className="text-violet-deep" /> Recent history
              </h2>
              <button onClick={() => switchTab("history")} className="flex items-center gap-1.5 text-sm text-ink-soft hover:text-white">
                View all history <ArrowRightIcon size={16} />
              </button>
            </div>
            {history.loading ? (
              <Spinner />
            ) : history.error ? (
              <ErrorNote message={history.error} onRetry={history.reload} />
            ) : !recent.length ? (
              <p className="py-4 text-center text-sm text-ink-soft">Past meetings will show up here.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {recent.map((b) => (
                  <li key={b.id} className="glass-inset flex items-center gap-3 p-3">
                    <PlanetImage name={b.room_name} size={36} className="flex-none" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{b.title}</p>
                      <p className="truncate text-xs text-ink-soft">
                        {b.room_name} · {formatDay(b.start_at)}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <aside className="min-w-0">
        <NewBookingPanel rooms={rooms.data ?? []} onCreated={refresh} />
      </aside>
    </div>
  );
}
