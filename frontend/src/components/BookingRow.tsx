"use client";

import { durationLabel, formatDay, formatRange } from "@/lib/time";
import type { Booking } from "@/lib/types";
import { BookingActions } from "./BookingActions";
import { ClockIcon, RepeatIcon, UserIcon } from "./Icons";
import { PlanetImage as Planet } from "./PlanetImage";
import { StatusBadge } from "./ui";

export function BookingRow({
  booking,
  now,
  showOwner,
  onChanged,
  actions = true,
}: {
  booking: Booking;
  now: number;
  showOwner?: boolean;
  onChanged: () => void;
  actions?: boolean;
}) {
  const ms = new Date(booking.end_at).getTime() - new Date(booking.start_at).getTime();
  return (
    <article className="card frost-in flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Planet name={booking.room_name} size={58} className="flex-none" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-bold text-ink">{booking.title}</h3>
            <StatusBadge status={booking.status} />
            {booking.series_id && (
              <span className="badge badge-series gap-1">
                <RepeatIcon size={13} /> Recurring
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            <span className="font-medium text-ink">{booking.room_name}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="flex items-center gap-1.5">
              <ClockIcon size={15} /> {formatDay(booking.start_at)}, {formatRange(booking.start_at, booking.end_at)} ·{" "}
              {durationLabel(ms)}
            </span>
            {showOwner && (
              <span className="flex items-center gap-1.5">
                <UserIcon size={15} /> {booking.booked_by}
              </span>
            )}
          </p>
        </div>
      </div>
      {actions && <BookingActions booking={booking} now={now} onChanged={onChanged} />}
    </article>
  );
}
