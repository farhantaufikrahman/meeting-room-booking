"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { checkInDeadline, checkInOpensAt, checkInState, isOngoing } from "@/lib/booking-rules";
import { durationLabel, formatRange, formatTime, isToday } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { BookingActions } from "@/components/BookingActions";
import { useApi, useNow } from "@/components/hooks";
import { CheckIcon, ClockIcon, PinIcon } from "@/components/Icons";
import { PlanetImage as Planet } from "@/components/PlanetImage";
import { Button, EmptyState, ErrorNote, Spinner } from "@/components/ui";

export default function CheckInPage() {
  const { isAdmin, notify, refreshUnread } = useSession();
  const now = useNow(15_000);
  const upcoming = useApi<Booking[]>("/bookings?limit=100");
  const [busy, setBusy] = useState<number | null>(null);

  const today = (upcoming.data ?? []).filter((b) => isToday(b.start_at) || isOngoing(b, now));
  const ready = today.filter((b) => checkInState(b, now) === "open");
  const later = today.filter((b) => checkInState(b, now) === "upcoming");
  const done = today.filter((b) => checkInState(b, now) === "done");

  async function checkIn(b: Booking) {
    setBusy(b.id);
    try {
      const res = await api.post(`/bookings/${b.id}/check-in`);
      notify(res.message);
      upcoming.reload();
      refreshUnread();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="frost-in lg:pr-72">
        <h1 className="page-title">Check-in</h1>
        <p className="mt-3 max-w-2xl text-lg text-ink-soft">
          Check-in opens 15 minutes before a meeting and closes 15 minutes after it starts. Rooms nobody checks in to are
          released automatically.
        </p>
      </div>

      {upcoming.loading && !upcoming.data ? (
        <Spinner label="Loading today's meetings" />
      ) : upcoming.error ? (
        <ErrorNote message={upcoming.error} onRetry={upcoming.reload} />
      ) : !today.length ? (
        <div className="card">
          <EmptyState
            title={isAdmin ? "No meetings left today" : "You have no meetings left today"}
            body="Bookings for today appear here when it's time to check in."
            action={
              <Link href="/book" className="btn btn-secondary btn-sm mt-2">
                Book a room
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <section>
            <h2 className="section-title mb-4">Ready to check in</h2>
            {!ready.length ? (
              <p className="card px-5 py-6 text-sm text-ink-soft">Nothing is open for check-in right now.</p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {ready.map((b) => {
                  const left = checkInDeadline(b) - now;
                  return (
                    <article key={b.id} className="card glass-aurora frost-in relative overflow-hidden p-6 text-white">
                      <Planet name={b.room_name} size={170} className="planet absolute -top-8 -right-10 opacity-95 [animation:planet-float_8s_ease-in-out_infinite]" />
                      <div className="relative max-w-[60%]">
                        <p className="text-sm text-white/70">{formatRange(b.start_at, b.end_at)} WIB</p>
                        <h3 className="mt-1 text-2xl font-bold">{b.room_name}</h3>
                        <p className="mt-0.5 text-white/85">{b.title}</p>
                        {isAdmin && <p className="mt-1 text-sm text-white/70">Booked by {b.booked_by}</p>}
                      </div>
                      <div className="relative mt-6 flex flex-wrap items-center gap-4">
                        <Button className="h-12 px-7 text-base" loading={busy === b.id} onClick={() => checkIn(b)}>
                          <CheckIcon size={19} /> Check in now
                        </Button>
                        <span className="text-sm text-white/80">Closes in {durationLabel(left)}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {later.length > 0 && (
            <section>
              <h2 className="section-title mb-4">Later today</h2>
              <div className="flex flex-col gap-3">
                {later.map((b) => (
                  <article key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
                    <Planet name={b.room_name} size={50} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{b.title}</p>
                      <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                        <PinIcon size={14} /> {b.room_name} · {formatRange(b.start_at, b.end_at)}
                      </p>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1.5 text-sm font-medium text-violet-deep">
                      <ClockIcon size={15} /> Opens at {formatTime(new Date(checkInOpensAt(b)))}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          )}

          {done.length > 0 && (
            <section>
              <h2 className="section-title mb-4">Checked in</h2>
              <div className="flex flex-col gap-3">
                {done.map((b) => (
                  <article key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-mint text-mint-ink">
                      <CheckIcon size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">{b.title}</p>
                      <p className="text-sm text-ink-soft">
                        {b.room_name} · {formatRange(b.start_at, b.end_at)}
                        {b.checked_in_at && ` · checked in at ${formatTime(b.checked_in_at)}`}
                      </p>
                    </div>
                    <BookingActions booking={b} now={now} onChanged={upcoming.reload} compact />
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
