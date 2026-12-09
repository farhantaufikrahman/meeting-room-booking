import type { ReactNode } from "react";
import type { Room } from "@/lib/types";
import { PinIcon, UsersIcon } from "./Icons";
import { PlanetImage } from "./PlanetImage";

export function RoomCard({
  room,
  badge,
  actions,
  selected,
  index = 0,
}: {
  room: Room;
  badge?: ReactNode;
  actions?: ReactNode;
  selected?: boolean;
  index?: number;
}) {
  return (
    <article className={`card room-card frost-in ${selected ? "ring-2 ring-violet" : ""}`} style={{ "--i": index } as React.CSSProperties}>
      <div className="room-sky">
        <PlanetImage name={room.name} size={118} className="planet" />
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 pt-3 pb-5">
        <h3 className="text-base font-bold text-ink">{room.name}</h3>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[0.82rem] text-ink-soft">
          <span className="flex items-center gap-2">
            <UsersIcon size={17} /> {room.capacity} seats
          </span>
          <span className="flex items-center gap-2">
            <PinIcon size={17} /> {room.location}
          </span>
        </div>
        {(badge || actions) && (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
            {badge ?? <span />}
            {actions}
          </div>
        )}
      </div>
    </article>
  );
}
