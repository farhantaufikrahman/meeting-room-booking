import Link from "next/link";
import { LogoMark } from "@/components/Icons";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <>
      <Link href="/login" className="mb-8 flex items-center justify-center gap-3 text-white">
        <LogoMark size={60} />
        <span>
          <span className="block text-3xl leading-none font-bold tracking-tight">Bookr</span>
          <span className="mt-1 block text-xs text-white/70">Meeting Room Booking</span>
        </span>
      </Link>
      <div className="card glass-aurora frost-in p-7 sm:p-9">
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
        <p className="mt-1.5 mb-7 text-sm text-ink-soft">{subtitle}</p>
        {children}
      </div>
      <p className="mt-6 text-center text-sm text-white/80">{footer}</p>
    </>
  );
}
