"use client";

import { useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { canCancel, canEdit, checkInState, endsEarly } from "@/lib/booking-rules";
import { formatDay, formatRange, OFFICE_TZ_LABEL, splitIso, toIso, validateSlot } from "@/lib/time";
import type { Booking, Room } from "@/lib/types";
import { useSession } from "./AppShell";
import { useApi } from "./hooks";
import { CalendarIcon, ClockIcon } from "./Icons";
import { Button, ConfirmModal, ErrorNote, Field, Input, Modal } from "./ui";

type Dialog = "edit" | "cancel" | "series" | null;

/** Tombol aksi sebuah booking. Hanya aksi yang diizinkan backend yang ditampilkan. */
export function BookingActions({
  booking,
  now,
  onChanged,
  compact,
}: {
  booking: Booking;
  now: number;
  onChanged: () => void;
  compact?: boolean;
}) {
  const { notify, refreshUnread } = useSession();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const state = checkInState(booking, now);
  const early = endsEarly(booking, now);

  async function run(action: () => Promise<{ message: string }>) {
    setBusy(true);
    setError("");
    try {
      const res = await action();
      notify(res.message);
      setDialog(null);
      onChanged();
      refreshUnread();
    } catch (err) {
      if (dialog) setError(errorMessage(err));
      else notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  const checkIn = () => run(() => api.post(`/bookings/${booking.id}/check-in`));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {state === "open" && (
          <Button className="btn-sm btn-pill" onClick={checkIn} loading={busy && !dialog}>
            Check in
          </Button>
        )}
        {canEdit(booking, now) && (
          <Button variant="secondary" className="btn-sm" onClick={() => setDialog("edit")}>
            Edit
          </Button>
        )}
        {canCancel(booking, now) && (
          <Button variant="ghost" className="btn-sm" onClick={() => setDialog("cancel")}>
            {early ? "End now" : "Cancel"}
          </Button>
        )}
        {booking.series_id && booking.status === "confirmed" && !compact && (
          <Button variant="ghost" className="btn-sm" onClick={() => setDialog("series")}>
            Cancel series
          </Button>
        )}
      </div>

      {dialog === "edit" && (
        <EditBookingModal
          booking={booking}
          onClose={() => setDialog(null)}
          onSaved={(message) => {
            notify(message);
            setDialog(null);
            onChanged();
            refreshUnread();
          }}
        />
      )}
      {dialog === "cancel" && (
        <ConfirmModal
          title={early ? "End this meeting now?" : "Cancel this booking?"}
          body={
            early
              ? `"${booking.title}" in ${booking.room_name} will end now and the room becomes free for others.`
              : `"${booking.title}" in ${booking.room_name} on ${formatDay(booking.start_at)}, ${formatRange(booking.start_at, booking.end_at)} will be cancelled.`
          }
          confirmLabel={early ? "End meeting" : "Cancel booking"}
          danger
          loading={busy}
          error={error}
          onClose={() => setDialog(null)}
          onConfirm={() => run(() => api.post(`/bookings/${booking.id}/cancel`))}
        />
      )}
      {dialog === "series" && (
        <ConfirmModal
          title="Cancel the whole series?"
          body={`Every upcoming booking of "${booking.title}" that hasn't started yet will be cancelled. Past and ongoing meetings stay as they are.`}
          confirmLabel="Cancel series"
          danger
          loading={busy}
          error={error}
          onClose={() => setDialog(null)}
          onConfirm={() => run(() => api.post(`/recurring-bookings/${booking.series_id}/cancel`))}
        />
      )}
    </>
  );
}

function EditBookingModal({
  booking,
  onClose,
  onSaved,
}: {
  booking: Booking;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const rooms = useApi<Room[]>("/rooms");
  const start = splitIso(booking.start_at);
  const end = splitIso(booking.end_at);
  const [form, setForm] = useState({
    title: booking.title,
    room_id: String(booking.room_id),
    date: start.date,
    start: start.time,
    end: end.time,
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const local = validateSlot(form.date, form.start, form.end);
    if (!form.title.trim()) local.title = "Give the meeting a title.";
    setFields(local);
    setError("");
    if (Object.keys(local).length) return;

    setSaving(true);
    try {
      const res = await api.put(`/bookings/${booking.id}`, {
        room_id: Number(form.room_id),
        title: form.title.trim(),
        start_at: toIso(form.date, form.start),
        end_at: toIso(form.date, form.end),
      });
      onSaved(res.message);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) {
        setFields({ title: err.fields.title, start: err.fields.start_at, end: err.fields.end_at, room_id: err.fields.room_id });
      }
      setSaving(false);
    }
  }

  // Ruangan saat ini tetap ada di daftar meski sedang dinonaktifkan admin.
  const roomOptions = rooms.data ?? [];
  const hasCurrent = roomOptions.some((r) => r.id === booking.room_id);

  return (
    <Modal title="Edit booking" description={`Times are in ${OFFICE_TZ_LABEL}.`} onClose={onClose} wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2">
          <Field label="Meeting title" htmlFor="edit-title" error={fields.title}>
            <Input id="edit-title" maxLength={150} value={form.title} onChange={set("title")} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Room" htmlFor="edit-room" error={fields.room_id}>
            <select id="edit-room" className="input" value={form.room_id} onChange={set("room_id")}>
              {!hasCurrent && <option value={booking.room_id}>{booking.room_name}</option>}
              {roomOptions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.capacity} seats · {r.location}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Date" htmlFor="edit-date" error={fields.date} icon={<CalendarIcon size={18} />}>
            <Input id="edit-date" type="date" value={form.date} onChange={set("date")} />
          </Field>
        </div>
        <Field label="Starts" htmlFor="edit-start" error={fields.start} icon={<ClockIcon size={18} />}>
          <Input id="edit-start" type="time" step={300} value={form.start} onChange={set("start")} />
        </Field>
        <Field label="Ends" htmlFor="edit-end" error={fields.end} icon={<ClockIcon size={18} />}>
          <Input id="edit-end" type="time" step={300} value={form.end} onChange={set("end")} />
        </Field>
        {error && (
          <div className="sm:col-span-2">
            <ErrorNote message={error} />
          </div>
        )}
        <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Discard
          </Button>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
