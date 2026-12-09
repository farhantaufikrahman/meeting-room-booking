"use client";

import { useState, type FormEvent } from "react";
import { dateKey, validateSlot } from "@/lib/time";
import { CalendarIcon, ClockIcon, SearchIcon, UsersIcon } from "./Icons";

export interface Slot {
  date: string;
  start: string;
  end: string;
  capacity: string;
}

const CAPACITY_OPTIONS = ["", "5", "10", "20", "30", "50", "100"];

/** Bar pencarian ruangan: tanggal, rentang jam, dan kapasitas minimum. */
export function SlotSearch({
  initial,
  onSearch,
  submitLabel = "Find a Room",
  className = "",
}: {
  initial: Slot;
  onSearch: (slot: Slot) => void;
  submitLabel?: string;
  className?: string;
}) {
  const [slot, setSlot] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof Slot) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setSlot((s) => ({ ...s, [key]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateSlot(slot.date, slot.start, slot.end);
    setErrors(found);
    if (!Object.keys(found).length) onSearch(slot);
  }

  const firstError = errors.date ?? errors.start ?? errors.end;

  return (
    <form onSubmit={submit} className={`card search-bar ${className}`} noValidate>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[1.1fr_1.3fr_0.9fr_auto]">
        <div className="search-cell">
          <CalendarIcon size={20} className="flex-none text-violet-deep" />
          <div className="min-w-0 flex-1">
            <label htmlFor="slot-date">Date</label>
            <input id="slot-date" type="date" min={dateKey()} value={slot.date} onChange={set("date")} required />
          </div>
        </div>
        <div className="search-cell">
          <ClockIcon size={20} className="flex-none text-violet-deep" />
          <div className="min-w-0 flex-1">
            <span className="block text-[0.8rem] text-ink-soft" id="slot-time-label">
              Time (WIB)
            </span>
            <div className="flex items-center gap-1" role="group" aria-labelledby="slot-time-label">
              <input aria-label="Start time" type="time" step={300} value={slot.start} onChange={set("start")} required />
              <span className="font-semibold text-ink-soft">–</span>
              <input aria-label="End time" type="time" step={300} value={slot.end} onChange={set("end")} required />
            </div>
          </div>
        </div>
        <div className="search-cell">
          <UsersIcon size={20} className="flex-none text-violet-deep" />
          <div className="min-w-0 flex-1">
            <label htmlFor="slot-capacity">Capacity</label>
            <select id="slot-capacity" value={slot.capacity} onChange={set("capacity")}>
              {CAPACITY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c ? `${c}+ people` : "Any"}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" className="btn btn-primary h-auto min-h-14 rounded-2xl px-7 text-base">
          <SearchIcon size={21} /> {submitLabel}
        </button>
      </div>
      {firstError && (
        <p className="px-2 text-sm text-rose-ink" role="alert">
          {firstError}
        </p>
      )}
    </form>
  );
}
