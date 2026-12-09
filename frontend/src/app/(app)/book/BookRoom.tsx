"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import { durationLabel, formatDay, formatLongDay, nextSlot, toIso } from "@/lib/time";
import type { Booking, RecurringResult, Room } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { useApi } from "@/components/hooks";
import { PlanetImage as Planet } from "@/components/PlanetImage";
import { RoomCard } from "@/components/RoomCard";
import { SlotSearch, type Slot } from "@/components/SlotSearch";
import { Button, EmptyState, ErrorNote, Field, Input, Modal, Spinner } from "@/components/ui";

type Repeat = "none" | "daily" | "weekly";

export function BookRoom() {
  const params = useSearchParams();
  const fallback = nextSlot();
  const fromUrl = params.has("date");
  const [slot, setSlot] = useState<Slot>({
    date: params.get("date") ?? fallback.date,
    start: params.get("start") ?? fallback.start,
    end: params.get("end") ?? fallback.end,
    capacity: params.get("capacity") ?? "",
  });
  const [searched, setSearched] = useState(fromUrl);
  const [chosen, setChosen] = useState<Room | null>(null);
  const preferredRoom = Number(params.get("room")) || null;

  const query = new URLSearchParams({ start_at: toIso(slot.date, slot.start), end_at: toIso(slot.date, slot.end) });
  if (slot.capacity) query.set("capacity", slot.capacity);
  const rooms = useApi<Room[]>(searched ? `/rooms/available?${query}` : null);
  const allRooms = useApi<Room[]>(preferredRoom ? "/rooms" : null);

  const results = [...(rooms.data ?? [])].sort((a, b) => Number(b.id === preferredRoom) - Number(a.id === preferredRoom));
  const preferred = allRooms.data?.find((r) => r.id === preferredRoom);
  const preferredFree = results.some((r) => r.id === preferredRoom);
  const duration = new Date(toIso(slot.date, slot.end)).getTime() - new Date(toIso(slot.date, slot.start)).getTime();

  return (
    <div className="flex flex-col gap-7">
      <div className="frost-in lg:pr-72">
        <h1 className="page-title">Book a room</h1>
        <p className="mt-3 text-base text-ink-soft">Pick a time, then choose one of the rooms that are free.</p>
      </div>

      <SlotSearch
        initial={slot}
        submitLabel="Check availability"
        onSearch={(s) => {
          setSlot(s);
          setSearched(true);
          rooms.reload();
        }}
      />

      {!searched ? (
        <div className="card">
          <EmptyState title="Choose when you need a room" body="Bookings can be up to 8 hours long and must start in the future." />
        </div>
      ) : rooms.loading ? (
        <Spinner label="Checking which rooms are free" />
      ) : rooms.error ? (
        <ErrorNote message={rooms.error} onRetry={rooms.reload} />
      ) : (
        <section>
          <div className="mb-4">
            <h2 className="section-title">
              {results.length} {results.length === 1 ? "room" : "rooms"} free
            </h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              {formatLongDay(toIso(slot.date, slot.start))}, {slot.start} – {slot.end} WIB · {durationLabel(duration)}
              {slot.capacity && ` · ${slot.capacity}+ people`}
            </p>
          </div>
          {preferred && !preferredFree && (
            <p className="mb-4 rounded-xl bg-amber px-4 py-3 text-sm text-amber-ink">
              {preferred.name} is already booked at this time
              {slot.capacity && Number(slot.capacity) > preferred.capacity ? " or too small for your group" : ""}. Pick another
              room below or change the time.
            </p>
          )}
          {!results.length ? (
            <div className="card">
              <EmptyState title="No rooms are free for this slot" body="Try a shorter meeting, another time, or a smaller group size." />
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {results.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  selected={room.id === preferredRoom}
                  badge={<span className="badge badge-available">Available</span>}
                  actions={
                    <Button className="btn-sm" onClick={() => setChosen(room)}>
                      Select
                    </Button>
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}

      {chosen && <ConfirmBooking room={chosen} slot={slot} onClose={() => setChosen(null)} />}
    </div>
  );
}

function ConfirmBooking({ room, slot, onClose }: { room: Room; slot: Slot; onClose: () => void }) {
  const router = useRouter();
  const { notify, refreshUnread } = useSession();
  const [title, setTitle] = useState("");
  const [repeat, setRepeat] = useState<Repeat>("none");
  const [count, setCount] = useState("4");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const occurrences = Number(count);
  const startIso = toIso(slot.date, slot.start);
  const lastDate = new Date(startIso);
  if (repeat !== "none" && occurrences > 1) {
    lastDate.setDate(lastDate.getDate() + (occurrences - 1) * (repeat === "weekly" ? 7 : 1));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!title.trim()) local.title = "Give the meeting a title.";
    if (repeat !== "none" && (!Number.isInteger(occurrences) || occurrences < 2 || occurrences > 30)) {
      local.count = "Choose between 2 and 30 meetings.";
    }
    setFields(local);
    setError("");
    if (Object.keys(local).length) return;

    const body = {
      room_id: room.id,
      title: title.trim(),
      start_at: startIso,
      end_at: toIso(slot.date, slot.end),
    };
    setSaving(true);
    try {
      if (repeat === "none") {
        const res = await api.post<Booking>("/bookings", body);
        notify(res.message);
      } else {
        const res = await api.post<RecurringResult>("/recurring-bookings", { ...body, frequency: repeat, count: occurrences });
        notify(`${res.message} ${res.data.bookings.length} meetings booked.`);
      }
      refreshUnread();
      onClose();
      router.push("/bookings");
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields({ title: err.fields.title, count: err.fields.count });
      setSaving(false);
    }
  }

  return (
    <Modal title="Confirm booking" onClose={onClose} wide>
      <div className="glass-inset mb-6 flex items-center gap-4 p-4 text-white">
        <Planet name={room.name} size={64} className="flex-none" />
        <div className="min-w-0">
          <p className="text-lg font-bold">{room.name}</p>
          <p className="text-sm text-white/75">
            {room.location} · {room.capacity} seats
          </p>
          <p className="mt-1 text-sm text-white/90">
            {formatDay(startIso)}, {slot.start} – {slot.end} WIB
          </p>
        </div>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label="Meeting title" htmlFor="book-title" error={fields.title}>
          <Input
            id="book-title"
            maxLength={150}
            placeholder="e.g. Sprint planning"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-autofocus
          />
        </Field>
        <div className="field">
          <span className="field-label" id="repeat-label">
            Repeat
          </span>
          <div className="segmented self-start" role="group" aria-labelledby="repeat-label">
            {(["none", "daily", "weekly"] as Repeat[]).map((r) => (
              <button key={r} type="button" aria-pressed={repeat === r} onClick={() => setRepeat(r)}>
                {r === "none" ? "Does not repeat" : r === "daily" ? "Daily" : "Weekly"}
              </button>
            ))}
          </div>
        </div>
        {repeat !== "none" && (
          <Field
            label="Number of meetings"
            htmlFor="book-count"
            error={fields.count}
            hint={
              occurrences >= 2 && occurrences <= 30
                ? `Last meeting on ${formatDay(lastDate)}. If any date is already taken, nothing is booked.`
                : "Between 2 and 30 meetings."
            }
          >
            <Input id="book-count" type="number" min={2} max={30} value={count} onChange={(e) => setCount(e.target.value)} />
          </Field>
        )}
        <p className="rounded-xl bg-violet-soft px-4 py-3 text-sm text-violet-deep">
          Check in within 15 minutes of the start time, or the room is released for others.
        </p>
        {error && <ErrorNote message={error} />}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Back
          </Button>
          <Button type="submit" loading={saving}>
            {repeat === "none" ? "Book room" : `Book ${occurrences >= 2 ? occurrences : ""} meetings`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
