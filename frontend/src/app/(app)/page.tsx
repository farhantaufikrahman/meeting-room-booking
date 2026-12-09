"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { checkInState } from "@/lib/booking-rules";
import {
  formatDay,
  formatRange,
  formatTime,
  isToday,
  nextSlot,
  relativeTime,
  toIso,
} from "@/lib/time";
import type { AppNotification, Booking, Room } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { useApi, useNow } from "@/components/hooks";
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  DoorIcon,
  RepeatIcon,
} from "@/components/Icons";
import { NotificationIcon } from "@/components/NotificationIcon";
import { PlanetImage } from "@/components/PlanetImage";
import { RoomCard } from "@/components/RoomCard";
import { Button, EmptyState, ErrorNote, Spinner } from "@/components/ui";

export default function DashboardPage() {
  const { isAdmin, user } = useSession();
  const now = useNow();
  const [slot] = useState(() => nextSlot());

  const upcoming = useApi<Booking[]>("/bookings?limit=100");
  const activity = useApi<AppNotification[]>("/notifications?limit=4");
  const available = useApi<Room[]>(
    `/rooms/available?start_at=${encodeURIComponent(toIso(slot.date, slot.start))}&end_at=${encodeURIComponent(toIso(slot.date, slot.end))}`,
  );

  const bookings = upcoming.data ?? [];
  const today = bookings.filter((b) => isToday(b.start_at));
  const waiting = today.filter((b) =>
    ["open", "upcoming"].includes(checkInState(b, now)),
  );
  const series = new Set(bookings.map((b) => b.series_id).filter(Boolean)).size;

  const stats = [
    {
      value: today.length,
      label: isAdmin ? "Bookings today" : "My bookings today",
      icon: CalendarIcon,
      tone: "bg-violet-soft text-violet",
    },
    {
      value: waiting.length,
      label: "Waiting for check-in",
      icon: CheckIcon,
      tone: "bg-mint text-mint-ink",
    },
    {
      value: series,
      label: "Recurring series",
      icon: RepeatIcon,
      tone: "bg-violet-soft text-violet",
    },
    {
      value: available.data?.length ?? "–",
      label: "Rooms free next slot",
      icon: DoorIcon,
      tone: "bg-mint text-mint-ink",
    },
  ];

  return (
    <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_370px]">
      <div className="frost-in min-w-0 xl:col-span-2 lg:pr-72">
        <h1 className="page-title">
          Welcome back,{" "}
          <span className="bg-gradient-to-r from-[#c4b5fd] to-violet bg-clip-text text-transparent">
            {user?.name.split(" ")[0]}
          </span>
        </h1>
        <p className="mt-3 text-base text-ink-soft">
          Find, book, and manage meeting rooms for your next meeting.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-7">
        <section
          aria-label="Overview"
          className="grid grid-cols-2 gap-4 2xl:grid-cols-4"
        >
          {stats.map(({ value, label, icon: Icon, tone }, i) => (
            <div
              key={label}
              className="card stat frost-in"
              style={{ "--i": i + 1 } as React.CSSProperties}
            >
              <span className={`stat-icon ${tone}`}>
                <Icon size={19} />
              </span>
              <div>
                <p className="stat-value">
                  {upcoming.loading && value === 0 ? "–" : value}
                </p>
                <p className="mt-1.5 text-sm text-ink-soft">{label}</p>
              </div>
            </div>
          ))}
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="section-title">Available Rooms</h2>
              <p className="mt-0.5 text-sm text-ink-soft">
                Free on {formatDay(toIso(slot.date, slot.start))}, {slot.start}{" "}
                – {slot.end} WIB
              </p>
            </div>
            <Link
              href="/rooms"
              className="flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-violet"
            >
              View all rooms <ArrowRightIcon size={17} />
            </Link>
          </div>
          {available.loading ? (
            <Spinner label="Looking for free rooms" />
          ) : available.error ? (
            <ErrorNote message={available.error} onRetry={available.reload} />
          ) : !available.data?.length ? (
            <div className="card">
              <EmptyState
                title="Every room is taken for this slot"
                body="Pick another time on the Book a Room page."
                action={
                  <Link href="/book" className="btn btn-secondary btn-sm mt-2">
                    Book a room
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
              {available.data.slice(0, 6).map((room, i) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  index={i}
                  badge={
                    <span className="badge badge-available">Available</span>
                  }
                  actions={
                    <Link
                      href={`/book?${new URLSearchParams({ date: slot.date, start: slot.start, end: slot.end, room: String(room.id) })}`}
                      className="flex items-center gap-1.5 text-sm font-semibold text-violet-deep hover:text-white"
                    >
                      Book <ArrowRightIcon size={16} />
                    </Link>
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <aside className="flex min-w-0 flex-col gap-7">
        <TodaySchedule
          bookings={today}
          loading={upcoming.loading}
          error={upcoming.error}
          now={now}
          onChanged={upcoming.reload}
        />

        <section
          className="card panel frost-in"
          style={{ "--i": 3 } as React.CSSProperties}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Notifications</h2>
            <Link
              href="/notifications"
              className="flex items-center gap-1.5 text-sm text-ink-soft hover:text-violet"
            >
              View all <ArrowRightIcon size={16} />
            </Link>
          </div>
          {activity.loading ? (
            <Spinner />
          ) : activity.error ? (
            <ErrorNote message={activity.error} onRetry={activity.reload} />
          ) : !activity.data?.length ? (
            <p className="py-6 text-center text-sm text-ink-soft">
              Updates about your bookings will show up here.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {activity.data.map((n) => (
                <li
                  key={n.id}
                  className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0"
                >
                  <NotificationIcon type={n.type} />
                  <p
                    className={`flex-1 text-sm leading-snug ${n.is_read ? "text-ink-soft" : "text-ink"}`}
                  >
                    {n.message}
                  </p>
                  <span className="text-xs whitespace-nowrap text-ink-soft">
                    {relativeTime(n.created_at, now)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

function TodaySchedule({
  bookings,
  loading,
  error,
  now,
  onChanged,
}: {
  bookings: Booking[];
  loading: boolean;
  error: string | null;
  now: number;
  onChanged: () => void;
}) {
  const { notify, refreshUnread } = useSession();
  const [busy, setBusy] = useState<number | null>(null);

  async function checkIn(b: Booking) {
    setBusy(b.id);
    try {
      const res = await api.post(`/bookings/${b.id}/check-in`);
      notify(res.message);
      onChanged();
      refreshUnread();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className="card glass-aurora panel frost-in"
      style={{ "--i": 2 } as React.CSSProperties}
    >
      <div className="mb-5 flex items-center justify-between">
        <h2 className="section-title">Today&rsquo;s Schedule</h2>
        <span className="text-sm text-ink-soft">
          {formatDay(new Date(now))}
        </span>
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorNote message={error} />
      ) : !bookings.length ? (
        <EmptyState
          title="Nothing booked today"
          body="Your meetings for today will line up here."
          action={
            <Link href="/book" className="btn btn-secondary btn-sm mt-2">
              Book a room
            </Link>
          }
        />
      ) : (
        <ol className="flex flex-col">
          {bookings.map((b) => {
            const state = checkInState(b, now);
            return (
              <li key={b.id} className="timeline-row pb-3 last:pb-0">
                <div className="pt-3 text-sm leading-6 text-ink">
                  <span className="block">{formatTime(b.start_at)}</span>
                  <span className="block text-ink-soft">
                    {formatTime(b.end_at)}
                  </span>
                </div>
                <div className="timeline-rail" aria-hidden="true" />
                <div className="glass-inset flex items-center gap-3 p-3">
                  <PlanetImage
                    name={b.room_name}
                    size={44}
                    className="flex-none"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">
                      {b.room_name}
                    </p>
                    <p className="truncate text-sm text-ink-soft">{b.title}</p>
                  </div>
                  {state === "done" ? (
                    <span
                      className="grid h-8 w-8 place-items-center rounded-full bg-mint text-mint-ink"
                      title="Checked in"
                    >
                      <CheckIcon size={17} />
                      <span className="sr-only">Checked in</span>
                    </span>
                  ) : state === "open" ? (
                    <Button
                      className="btn-sm btn-pill"
                      loading={busy === b.id}
                      onClick={() => checkIn(b)}
                    >
                      Check-in
                    </Button>
                  ) : (
                    <span
                      className="h-6 w-6 rounded-full border-2 border-ink-soft/60"
                      title={formatRange(b.start_at, b.end_at)}
                    >
                      <span className="sr-only">
                        Check-in opens 15 minutes before start
                      </span>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
