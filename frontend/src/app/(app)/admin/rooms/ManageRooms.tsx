"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Booking, Room } from "@/lib/types";
import { useSession } from "@/components/AppShell";
import { useApi } from "@/components/hooks";
import { AlertIcon, CubeIcon, PencilIcon, PlusIcon, PowerIcon, SearchIcon, UsersIcon, XIcon } from "@/components/Icons";
import { PlanetImage } from "@/components/PlanetImage";
import { Button, EmptyState, ErrorNote, Field, Input, Spinner } from "@/components/ui";

type Tab = "all" | "active" | "inactive";
type Row = Room & { active: boolean };
type Panel = { kind: "create" } | { kind: "edit"; room: Row } | null;

const BOOKINGS_PAGE = 100;
const MAX_BOOKING_PAGES = 10;

/** Jumlah booking mendatang per ruangan; backend belum punya endpoint khusus,
 *  jadi dihitung dari daftar booking admin (semua ruangan). */
function useUpcomingCounts(version: number, enabled: boolean) {
  const [counts, setCounts] = useState<Map<number, number> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    (async () => {
      const map = new Map<number, number>();
      for (let page = 1; page <= MAX_BOOKING_PAGES; page++) {
        const res = await api.get<Booking[]>(`/bookings?page=${page}&limit=${BOOKINGS_PAGE}`);
        for (const b of res.data) {
          if (b.status === "confirmed" || b.status === "checked_in") map.set(b.room_id, (map.get(b.room_id) ?? 0) + 1);
        }
        if (res.data.length < BOOKINGS_PAGE) break;
      }
      if (active) setCounts(map);
    })().catch(() => active && setCounts(new Map()));
    return () => {
      active = false;
    };
  }, [version, enabled]);
  return counts;
}

export function ManageRooms() {
  const { isAdmin, notify } = useSession();
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [banner, setBanner] = useState("");
  const [version, setVersion] = useState(0);

  const activeRooms = useApi<Room[]>(isAdmin ? "/rooms" : null);
  const inactiveRooms = useApi<Room[]>(isAdmin ? "/rooms/inactive" : null);
  const upcoming = useUpcomingCounts(version, isAdmin);

  if (!isAdmin) {
    return (
      <div className="card frost-in">
        <EmptyState title="Admins only" body="Only administrators can manage rooms." />
      </div>
    );
  }

  const reload = () => {
    activeRooms.reload();
    inactiveRooms.reload();
    setVersion((v) => v + 1);
  };

  const rows: Row[] = [
    ...(activeRooms.data ?? []).map((r) => ({ ...r, active: true })),
    ...(inactiveRooms.data ?? []).map((r) => ({ ...r, active: false })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const counts = { all: rows.length, active: rows.filter((r) => r.active).length, inactive: rows.filter((r) => !r.active).length };
  const seats = rows.filter((r) => r.active).reduce((sum, r) => sum + r.capacity, 0);
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (tab === "all" || (tab === "active") === r.active) && (r.name.toLowerCase().includes(q) || r.location.toLowerCase().includes(q)),
  );
  const loading = (activeRooms.loading && !activeRooms.data) || (inactiveRooms.loading && !inactiveRooms.data);
  const loadError = activeRooms.error ?? inactiveRooms.error;

  async function toggle(room: Row) {
    setBusyId(room.id);
    setBanner("");
    try {
      const res = room.active ? await api.del(`/rooms/${room.id}`) : await api.post(`/rooms/${room.id}/activate`);
      notify(`${room.name}: ${res.message}`);
      if (panel?.kind === "edit" && panel.room.id === room.id) setPanel(null);
      reload();
    } catch (err) {
      setBanner(`${room.name}: ${errorMessage(err)}`);
    } finally {
      setBusyId(null);
    }
  }

  const stats = [
    { label: "Total rooms", value: counts.all, icon: CubeIcon, tone: "bg-violet-soft text-violet-deep" },
    { label: "Active", value: counts.active, icon: PowerIcon, tone: "bg-mint text-mint-ink" },
    { label: "Inactive", value: counts.inactive, icon: XIcon, tone: "bg-rose text-rose-ink" },
    { label: "Total seats", value: seats.toLocaleString("en-US"), icon: UsersIcon, tone: "bg-sky text-sky-ink" },
  ];

  return (
    <div className="grid gap-7 2xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="frost-in min-w-0 lg:pr-72 2xl:col-span-2">
        <h1 className="page-title">
          Manage <span className="bg-gradient-to-r from-[#c4b5fd] to-violet bg-clip-text text-transparent">Rooms</span>
        </h1>
        <p className="mt-3 text-base text-ink-soft">Add rooms, update their details, and take them out of service.</p>
      </div>

      <div className="flex min-w-0 flex-col gap-6">
        <section aria-label="Room overview" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, tone }, i) => (
            <div key={label} className="card stat frost-in" style={{ "--i": i + 1 } as React.CSSProperties}>
              <span className={`stat-icon ${tone}`}>
                <Icon size={18} />
              </span>
              <div>
                <p className="stat-value">{loading ? "–" : value}</p>
                <p className="mt-1.5 text-sm text-ink-soft">{label}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="card frost-in overflow-hidden" style={{ "--i": 5 } as React.CSSProperties}>
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <div className="segmented" role="group" aria-label="Room status">
              {(["all", "active", "inactive"] as Tab[]).map((t) => (
                <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t[0].toUpperCase() + t.slice(1)} <span className="count-chip">{counts[t]}</span>
                </button>
              ))}
            </div>
            <label className="search-cell min-w-48 flex-1 py-2 sm:max-w-xs">
              <SearchIcon size={16} className="flex-none text-violet-deep" />
              <span className="sr-only">Search rooms</span>
              <input placeholder="Search rooms" value={query} onChange={(e) => setQuery(e.target.value)} className="text-sm" />
            </label>
            <div className="flex-1" />
            <Button
              onClick={() => {
                setBanner("");
                setPanel({ kind: "create" });
              }}
            >
              <PlusIcon size={17} /> Add room
            </Button>
          </div>

          {banner && (
            <div className="border-b border-line p-4">
              <div className="error-note">
                <AlertIcon size={18} />
                <span className="flex-1">{banner}</span>
                <button className="icon-btn h-7 w-7" onClick={() => setBanner("")} aria-label="Dismiss">
                  <XIcon size={15} />
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <Spinner label="Loading rooms" />
          ) : loadError ? (
            <div className="p-4">
              <ErrorNote message={loadError} onRetry={reload} />
            </div>
          ) : !shown.length ? (
            <EmptyState title={rows.length ? "No rooms match" : "No rooms yet"} body={rows.length ? "Try another search or tab." : "Add the first room to get started."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="glass-table min-w-[760px]">
                <thead>
                  <tr>
                    <th>ROOM</th>
                    <th>LOCATION</th>
                    <th>CAPACITY</th>
                    <th>UPCOMING</th>
                    <th>STATUS</th>
                    <th className="text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((room) => {
                    const n = upcoming?.get(room.id) ?? 0;
                    const selected = panel?.kind === "edit" && panel.room.id === room.id;
                    return (
                      <tr key={`${room.id}-${room.active}`} className={selected ? "is-selected" : ""}>
                        <td>
                          <div className="flex items-center gap-3">
                            <PlanetImage name={room.name} size={38} className={`flex-none ${room.active ? "" : "opacity-50 grayscale"}`} />
                            <span className="font-semibold text-ink">{room.name}</span>
                          </div>
                        </td>
                        <td className="text-ink-soft">{room.location}</td>
                        <td className="text-ink-soft">{room.capacity} seats</td>
                        <td className={n ? "text-ink" : "text-ink-soft"}>{upcoming ? `${n} booking${n === 1 ? "" : "s"}` : "…"}</td>
                        <td>
                          <span className={`badge ${room.active ? "badge-active" : "badge-inactive"}`}>{room.active ? "Active" : "Inactive"}</span>
                        </td>
                        <td>
                          <div className="flex justify-end gap-1.5">
                            {room.active ? (
                              <>
                                <button
                                  className="icon-btn h-8 w-8"
                                  aria-label={`Edit ${room.name}`}
                                  onClick={() => {
                                    setBanner("");
                                    setPanel({ kind: "edit", room });
                                  }}
                                >
                                  <PencilIcon size={16} />
                                </button>
                                <button
                                  className="icon-btn h-8 w-8 text-rose-ink"
                                  aria-label={`Deactivate ${room.name}`}
                                  disabled={busyId === room.id}
                                  onClick={() => toggle(room)}
                                >
                                  {busyId === room.id ? <span className="spinner spinner-dark" /> : <PowerIcon size={16} />}
                                </button>
                              </>
                            ) : (
                              <Button variant="secondary" className="btn-sm" loading={busyId === room.id} onClick={() => toggle(room)}>
                                <PowerIcon size={15} /> Activate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <aside className="min-w-0">
        {panel ? (
          <RoomPanel
            key={panel.kind === "edit" ? panel.room.id : "new"}
            room={panel.kind === "edit" ? panel.room : undefined}
            upcoming={panel.kind === "edit" ? (upcoming?.get(panel.room.id) ?? 0) : 0}
            busy={panel.kind === "edit" && busyId === panel.room.id}
            onClose={() => setPanel(null)}
            onDeactivate={(room) => toggle(room)}
            onSaved={(message) => {
              notify(message);
              setPanel(null);
              reload();
            }}
          />
        ) : (
          <div className="card glass-aurora panel frost-in flex flex-col items-center gap-3 py-10 text-center 2xl:sticky 2xl:top-6" style={{ "--i": 3 } as React.CSSProperties}>
            <PlanetImage name="Saturn" size={110} className="[animation:planet-float_9s_ease-in-out_infinite]" />
            <p className="font-semibold text-ink">Select a room to edit</p>
            <p className="max-w-60 text-sm text-ink-soft">Use the pencil icon in the table, or add a new room.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function RoomPanel({
  room,
  upcoming,
  busy,
  onClose,
  onSaved,
  onDeactivate,
}: {
  room?: Row;
  upcoming: number;
  busy: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  onDeactivate: (room: Row) => void;
}) {
  const [form, setForm] = useState({
    name: room?.name ?? "",
    location: room?.location ?? "",
    capacity: room ? String(room.capacity) : "",
  });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function save(e: FormEvent) {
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
    <form onSubmit={save} noValidate className="card glass-aurora panel flex flex-col gap-4 [animation:glass-bloom_0.5s_var(--ease-glass)] 2xl:sticky 2xl:top-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{room ? "Edit room" : "Add room"}</h2>
          <p className="mt-0.5 text-sm text-ink-soft">{room ? "Update the details people see when booking." : "New rooms are bookable right away."}</p>
        </div>
        <button type="button" className="icon-btn h-8 w-8" onClick={onClose} aria-label="Close panel">
          <XIcon size={16} />
        </button>
      </div>

      <div className="glass-inset grid h-36 place-items-center overflow-hidden">
        <PlanetImage key={form.name || "placeholder"} name={form.name || "Bookr"} size={118} className="[animation:planet-float_8s_ease-in-out_infinite]" />
      </div>

      <Field label="Room name" htmlFor="rp-name" error={fields.name} hint="Planet names get their own artwork.">
        <Input id="rp-name" maxLength={100} value={form.name} onChange={set("name")} />
      </Field>
      <Field label="Location" htmlFor="rp-location" error={fields.location}>
        <Input id="rp-location" maxLength={100} placeholder="Lantai 2" value={form.location} onChange={set("location")} />
      </Field>
      <Field label="Capacity" htmlFor="rp-capacity" error={fields.capacity} hint="Between 1 and 1,000 seats.">
        <Input id="rp-capacity" type="number" min={1} max={1000} value={form.capacity} onChange={set("capacity")} />
      </Field>

      {room && (
        <p className="note flex gap-2.5 bg-amber text-amber-ink">
          <AlertIcon size={17} className="mt-px flex-none" />
          <span>
            {upcoming
              ? `${room.name} has ${upcoming} upcoming booking${upcoming === 1 ? "" : "s"}, so it can't be deactivated yet.`
              : "Rooms with upcoming bookings can't be deactivated."}
          </span>
        </p>
      )}

      {error && <ErrorNote message={error} />}

      <Button type="submit" loading={saving}>
        {room ? "Save changes" : "Add room"}
      </Button>
      {room ? (
        <Button type="button" variant="danger" loading={busy} disabled={saving || upcoming > 0} onClick={() => onDeactivate(room)}>
          <PowerIcon size={16} /> Deactivate room
        </Button>
      ) : (
        <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
      )}
    </form>
  );
}
