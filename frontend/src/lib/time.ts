// Semua waktu ditampilkan dan diinput dalam zona kantor (WIB), sama seperti
// pesan notifikasi dari backend (helpers/notification.go).
export const OFFICE_TZ = "Asia/Jakarta";
export const OFFICE_TZ_LABEL = "WIB";
const OFFICE_OFFSET = "+07:00";

export const CHECK_IN_WINDOW_MS = 15 * 60 * 1000;
export const MAX_BOOKING_MS = 8 * 60 * 60 * 1000;

const keyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: OFFICE_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: OFFICE_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: OFFICE_TZ,
  weekday: "short",
  month: "short",
  day: "numeric",
});
const longDayFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: OFFICE_TZ,
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/** YYYY-MM-DD di zona kantor. */
export function dateKey(value: Date | string = new Date()): string {
  return keyFormat.format(new Date(value));
}

/** HH:mm di zona kantor. */
export function formatTime(value: Date | string): string {
  return timeFormat.format(new Date(value));
}

/** "Tue, Jan 28" */
export function formatDay(value: Date | string): string {
  return dayFormat.format(new Date(value));
}

export function formatLongDay(value: Date | string): string {
  return longDayFormat.format(new Date(value));
}

export function formatRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Menggabungkan input tanggal & jam (WIB) menjadi ISO 8601 untuk backend. */
export function toIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00${OFFICE_OFFSET}`).toISOString();
}

export function splitIso(value: string): { date: string; time: string } {
  return { date: dateKey(value), time: formatTime(value) };
}

export function isToday(value: string): boolean {
  return dateKey(value) === dateKey();
}

/** Slot default: kelipatan 30 menit berikutnya, durasi 1 jam. */
export function nextSlot(now = new Date()): { date: string; start: string; end: string } {
  const step = 30 * 60 * 1000;
  const start = new Date(Math.ceil((now.getTime() + 60 * 1000) / step) * step);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { date: dateKey(start), start: formatTime(start), end: dateKey(end) === dateKey(start) ? formatTime(end) : "23:59" };
}

export function relativeTime(value: string, now = Date.now()): string {
  const diff = now - new Date(value).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return formatDay(value);
}

export function durationLabel(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h}h ${m}m`;
  return h ? `${h}h` : `${m}m`;
}

/** Validasi yang sama dengan backend sebelum request dikirim. */
export function validateSlot(date: string, start: string, end: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!date) errors.date = "Pick a date.";
  if (!start) errors.start = "Pick a start time.";
  if (!end) errors.end = "Pick an end time.";
  if (Object.keys(errors).length) return errors;

  const startAt = new Date(toIso(date, start)).getTime();
  const endAt = new Date(toIso(date, end)).getTime();
  if (startAt <= Date.now()) errors.start = "Start time must be in the future.";
  if (endAt <= startAt) errors.end = "End time must be later than the start time.";
  else if (endAt - startAt > MAX_BOOKING_MS) errors.end = "A booking cannot exceed 8 hours.";
  return errors;
}
