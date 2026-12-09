"use client";

import { useState, type FormEvent } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { dateKey, formatDay, nextSlot, toIso, validateSlot } from "@/lib/time";
import type { Booking, RecurringResult, Room } from "@/lib/types";
import { useSession } from "./AppShell";
import { InfoIcon, MinusIcon, PlusIcon, RepeatIcon } from "./Icons";
import { PlanetImage } from "./PlanetImage";
import { Button, ErrorNote, Field, Input } from "./ui";

type Frequency = "daily" | "weekly";
const MIN_COUNT = 2;
const MAX_COUNT = 30;

/** Panel "New booking" di samping daftar booking (desain Figma). */
export function NewBookingPanel({ rooms, onCreated }: { rooms: Room[]; onCreated: () => void }) {
  const { notify, refreshUnread } = useSession();
  const [initial] = useState(() => nextSlot());
  const [roomId, setRoomId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [repeat, setRepeat] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [count, setCount] = useState(4);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const room = rooms.find((r) => String(r.id) === roomId) ?? null;
  const lastDate = new Date(toIso(date || initial.date, start || "00:00"));
  lastDate.setDate(lastDate.getDate() + (count - 1) * (frequency === "weekly" ? 7 : 1));

  function reset() {
    const slot = nextSlot();
    setRoomId("");
    setTitle("");
    setDate(slot.date);
    setStart(slot.start);
    setEnd(slot.end);
    setRepeat(false);
    setCount(4);
    setFields({});
    setError("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = { ...validateSlot(date, start, end) };
    if (!room) local.room = "Pick a room.";
    if (!title.trim()) local.title = "Give the meeting a title.";
    setFields(local);
    setError("");
    if (Object.keys(local).length || !room) return;

    const body = { room_id: room.id, title: title.trim(), start_at: toIso(date, start), end_at: toIso(date, end) };
    setSaving(true);
    try {
      if (!repeat) {
        const res = await api.post<Booking>("/bookings", body);
        notify(res.message);
      } else {
        const res = await api.post<RecurringResult>("/recurring-bookings", { ...body, frequency, count });
        notify(`${res.message} ${res.data.bookings.length} meetings booked.`);
      }
      refreshUnread();
      onCreated();
      reset();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields({ title: err.fields.title, start: err.fields.start_at, end: err.fields.end_at });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card glass-aurora panel frost-in flex flex-col gap-4 2xl:sticky 2xl:top-6" style={{ "--i": 2 } as React.CSSProperties}>
      <div>
        <h2 className="section-title">New booking</h2>
        <p className="mt-0.5 text-sm text-ink-soft">Reserve a room in a few seconds.</p>
      </div>

      <Field label="Room" htmlFor="nb-room" error={fields.room}>
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 flex-none place-items-center">
            {room ? <PlanetImage key={room.id} name={room.name} size={42} /> : <span className="h-8 w-8 rounded-full border border-dashed border-violet-deep/50" />}
          </span>
          <select id="nb-room" className="input" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            <option value="">Choose a room</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.capacity} seats · {r.location}
              </option>
            ))}
          </select>
        </div>
      </Field>

      <Field label="Meeting title" htmlFor="nb-title" error={fields.title}>
        <Input id="nb-title" maxLength={150} placeholder="e.g. Sprint planning" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>

      <Field label="Date" htmlFor="nb-date" error={fields.date}>
        <Input id="nb-date" type="date" min={dateKey()} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Start (WIB)" htmlFor="nb-start" error={fields.start}>
          <Input id="nb-start" type="time" step={300} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="End (WIB)" htmlFor="nb-end" error={fields.end}>
          <Input id="nb-end" type="time" step={300} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>

      <div className="glass-inset flex flex-col gap-3 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <span id="nb-repeat" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <RepeatIcon size={17} className="text-violet-deep" /> Repeat this booking
          </span>
          <button type="button" role="switch" aria-checked={repeat} aria-labelledby="nb-repeat" className="switch" onClick={() => setRepeat((r) => !r)} />
        </div>
        {repeat && (
          <div className="flex flex-wrap items-center justify-between gap-3 [animation:glass-pop_0.35s_var(--ease-glass)]">
            <div className="segmented" role="group" aria-label="Frequency">
              {(["daily", "weekly"] as Frequency[]).map((f) => (
                <button key={f} type="button" aria-pressed={frequency === f} onClick={() => setFrequency(f)}>
                  {f === "daily" ? "Daily" : "Weekly"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2" role="group" aria-label="Number of meetings">
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setCount((c) => Math.max(MIN_COUNT, c - 1))} disabled={count <= MIN_COUNT} aria-label="Fewer meetings">
                <MinusIcon size={15} />
              </button>
              <span className="w-8 text-center font-bold text-ink" aria-live="polite">
                {count}
              </span>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setCount((c) => Math.min(MAX_COUNT, c + 1))} disabled={count >= MAX_COUNT} aria-label="More meetings">
                <PlusIcon size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="note flex gap-2.5 bg-violet-soft text-violet-deep">
        <InfoIcon size={17} className="mt-px flex-none" />
        <span>
          {repeat
            ? `${count} ${frequency} bookings, last one on ${formatDay(lastDate)}. If any date is taken, nothing is booked.`
            : "Check in within 15 minutes of the start time, or the room is released for others."}
        </span>
      </p>

      {error && <ErrorNote message={error} />}

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" variant="ghost" onClick={reset} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Create booking
        </Button>
      </div>
    </form>
  );
}
