"use client";

import Link from "next/link";
import { useState } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Room } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { useApi } from "@/components/hooks";
import { PencilIcon, PlusIcon, PowerIcon, SearchIcon } from "@/components/Icons";
import { RoomCard } from "@/components/RoomCard";
import { Button, ConfirmModal, EmptyState, ErrorNote, Field, Input, Modal, Spinner } from "@/components/ui";

type Tab = "active" | "inactive";
type Dialog = { kind: "create" } | { kind: "edit"; room: Room } | { kind: "deactivate"; room: Room } | null;

export default function RoomsPage() {
  const { isAdmin, notify } = useSession();
  const [tab, setTab] = useState<Tab>("active");
  const [query, setQuery] = useState("");
  const [floor, setFloor] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const rooms = useApi<Room[]>(tab === "active" ? "/rooms" : "/rooms/inactive");

  const list = rooms.data ?? [];
  const floors = [...new Set(list.map((r) => r.location))].sort();
  const shown = list.filter(
    (r) => (!floor || r.location === floor) && r.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function activate(room: Room) {
    setBusyId(room.id);
    try {
      const res = await api.post(`/rooms/${room.id}/activate`);
      notify(`${room.name}: ${res.message}`);
      rooms.reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function deactivate(room: Room) {
    setBusyId(room.id);
    setActionError("");
    try {
      const res = await api.del(`/rooms/${room.id}`);
      notify(`${room.name}: ${res.message}`);
      setDialog(null);
      rooms.reload();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="frost-in lg:pr-72">
        <h1 className="page-title">Rooms</h1>
        <p className="mt-3 text-base text-ink-soft">
          {isAdmin ? "Browse every room, add new ones, and take rooms out of service." : "Every room you can book, by floor."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {isAdmin && (
          <div className="segmented" role="group" aria-label="Room status">
            {(["active", "inactive"] as Tab[]).map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  setTab(t);
                  setFloor("");
                }}
              >
                {t === "active" ? "Active" : "Inactive"}
              </button>
            ))}
          </div>
        )}
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <SearchIcon size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-soft" />
          <input
            className="input pl-10"
            placeholder="Search rooms"
            aria-label="Search rooms by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="input w-auto" aria-label="Filter by floor" value={floor} onChange={(e) => setFloor(e.target.value)}>
          <option value="">All floors</option>
          {floors.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <div className="flex-1" />
        {isAdmin && tab === "active" && (
          <Button onClick={() => setDialog({ kind: "create" })}>
            <PlusIcon size={18} /> Add room
          </Button>
        )}
      </div>

      {rooms.loading && !rooms.data ? (
        <Spinner label="Loading rooms" />
      ) : rooms.error ? (
        <ErrorNote message={rooms.error} onRetry={rooms.reload} />
      ) : !shown.length ? (
        <div className="card">
          <EmptyState
            title={tab === "inactive" ? "No inactive rooms" : list.length ? "No rooms match your search" : "No rooms yet"}
            body={tab === "inactive" ? "Rooms you take out of service show up here." : undefined}
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              actions={
                tab === "inactive" ? (
                  <Button className="btn-sm" loading={busyId === room.id} onClick={() => activate(room)}>
                    <PowerIcon size={16} /> Activate
                  </Button>
                ) : (
                  <div className="flex w-full items-center gap-2">
                    <Link href={`/book?room=${room.id}`} className="btn btn-secondary btn-sm">
                      Book
                    </Link>
                    <div className="flex-1" />
                    {isAdmin && (
                      <>
                        <button className="icon-btn h-9 w-9" aria-label={`Edit ${room.name}`} onClick={() => setDialog({ kind: "edit", room })}>
                          <PencilIcon size={17} />
                        </button>
                        <button
                          className="icon-btn h-9 w-9 text-rose-ink"
                          aria-label={`Deactivate ${room.name}`}
                          onClick={() => {
                            setActionError("");
                            setDialog({ kind: "deactivate", room });
                          }}
                        >
                          <PowerIcon size={17} />
                        </button>
                      </>
                    )}
                  </div>
                )
              }
            />
          ))}
        </div>
      )}

      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <RoomForm
          room={dialog.kind === "edit" ? dialog.room : undefined}
          onClose={() => setDialog(null)}
          onSaved={(message) => {
            notify(message);
            setDialog(null);
            rooms.reload();
          }}
        />
      )}
      {dialog?.kind === "deactivate" && (
        <ConfirmModal
          title={`Deactivate ${dialog.room.name}?`}
          body="The room disappears from search and can't be booked until you activate it again. Rooms with upcoming bookings can't be deactivated."
          confirmLabel="Deactivate room"
          danger
          loading={busyId === dialog.room.id}
          error={actionError}
          onClose={() => setDialog(null)}
          onConfirm={() => deactivate(dialog.room)}
        />
      )}
    </div>
  );
}

function RoomForm({ room, onClose, onSaved }: { room?: Room; onClose: () => void; onSaved: (message: string) => void }) {
  const [form, setForm] = useState({
    name: room?.name ?? "",
    location: room?.location ?? "",
    capacity: room ? String(room.capacity) : "",
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    // Aturan sama dengan backend: nama & lokasi ≤ 100 karakter, kapasitas 1–1000.
    const capacity = Number(form.capacity);
    const local: Record<string, string> = {};
    if (!form.name.trim()) local.name = "Enter a room name.";
    if (!form.location.trim()) local.location = "Enter where the room is, e.g. Lantai 2.";
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000) local.capacity = "Enter a number from 1 to 1000.";
    setFields(local);
    setError("");
    if (Object.keys(local).length) return;

    setSaving(true);
    const body = { name: form.name.trim(), location: form.location.trim(), capacity };
    try {
      const res = room ? await api.put(`/rooms/${room.id}`, body) : await api.post("/rooms", body);
      onSaved(res.message);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setSaving(false);
    }
  }

  return (
    <Modal title={room ? `Edit ${room.name}` : "Add a room"} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-5" noValidate>
        <Field label="Room name" htmlFor="room-name" error={fields.name} hint="Planet names get their own artwork.">
          <Input id="room-name" maxLength={100} value={form.name} onChange={set("name")} data-autofocus />
        </Field>
        <Field label="Location" htmlFor="room-location" error={fields.location}>
          <Input id="room-location" maxLength={100} placeholder="Lantai 2" value={form.location} onChange={set("location")} />
        </Field>
        <Field label="Capacity" htmlFor="room-capacity" error={fields.capacity}>
          <Input id="room-capacity" type="number" min={1} max={1000} value={form.capacity} onChange={set("capacity")} />
        </Field>
        {error && <ErrorNote message={error} />}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Discard
          </Button>
          <Button type="submit" loading={saving}>
            {room ? "Save changes" : "Add room"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
