import type { Booking } from "./types";
import { CHECK_IN_WINDOW_MS } from "./time";

// Aturan ini mencerminkan backend (check_in_controller.go, booking_controller.go)
// agar tombol hanya muncul saat aksinya memang bisa dilakukan.

const ms = (iso: string) => new Date(iso).getTime();

export function checkInDeadline(b: Booking): number {
  return Math.min(ms(b.start_at) + CHECK_IN_WINDOW_MS, ms(b.end_at));
}

export function checkInOpensAt(b: Booking): number {
  return ms(b.start_at) - CHECK_IN_WINDOW_MS;
}

export type CheckInState = "open" | "upcoming" | "done" | "closed";

export function checkInState(b: Booking, now = Date.now()): CheckInState {
  if (b.status === "checked_in") return "done";
  if (b.status !== "confirmed") return "closed";
  if (now < checkInOpensAt(b)) return "upcoming";
  if (now >= checkInDeadline(b)) return "closed";
  return "open";
}

export function canEdit(b: Booking, now = Date.now()): boolean {
  return b.status === "confirmed" && ms(b.start_at) > now;
}

export function canCancel(b: Booking, now = Date.now()): boolean {
  return (b.status === "confirmed" || b.status === "checked_in") && ms(b.end_at) > now;
}

/** Booking yang sudah check-in dan sedang berjalan diakhiri lebih awal, bukan dibatalkan. */
export function endsEarly(b: Booking, now = Date.now()): boolean {
  return b.status === "checked_in" && ms(b.start_at) < now;
}

export function isOngoing(b: Booking, now = Date.now()): boolean {
  return ms(b.start_at) <= now && ms(b.end_at) > now;
}
