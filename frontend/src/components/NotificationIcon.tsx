import { BellIcon, CalendarIcon, CheckIcon, DoorIcon, PencilIcon, RepeatIcon, StopIcon, XIcon } from "./Icons";

const ICONS: Record<string, { icon: typeof BellIcon; tone: string }> = {
  booking_created: { icon: CheckIcon, tone: "bg-mint text-mint-ink" },
  booking_updated: { icon: PencilIcon, tone: "bg-violet-soft text-violet" },
  booking_cancelled: { icon: XIcon, tone: "bg-rose text-rose-ink" },
  booking_reminder: { icon: CalendarIcon, tone: "bg-violet-soft text-violet" },
  series_created: { icon: RepeatIcon, tone: "bg-violet-soft text-violet" },
  series_cancelled: { icon: RepeatIcon, tone: "bg-rose text-rose-ink" },
  booking_released: { icon: DoorIcon, tone: "bg-amber text-amber-ink" },
  booking_ended: { icon: StopIcon, tone: "bg-violet-soft text-violet" },
};

export function NotificationIcon({ type }: { type: string }) {
  const { icon: Icon, tone } = ICONS[type] ?? { icon: BellIcon, tone: "bg-violet-soft text-violet" };
  return (
    <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl ${tone}`}>
      <Icon size={19} />
    </span>
  );
}
