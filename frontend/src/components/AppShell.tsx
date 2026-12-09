"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, request } from "@/lib/api";
import type { AppNotification, User } from "@/lib/types";
import {
  BellIcon,
  CalendarPlusIcon,
  ChevronDownIcon,
  CubeIcon,
  PlanetIcon,
  HomeIcon,
  ListIcon,
  LogoMark,
  LogoutIcon,
  MenuIcon,
  ScanIcon,
  UserIcon,
  XIcon,
} from "./Icons";
import { Spinner } from "./ui";

interface Session {
  user: User | null;
  isAdmin: boolean;
  unread: number;
  refreshUnread: () => void;
  notify: (message: string, tone?: "success" | "error") => void;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error("useSession must be used inside AppShell");
  return session;
}

const NAV = [
  { href: "/", label: "Dashboard", icon: HomeIcon },
  { href: "/book", label: "Book a Room", icon: CalendarPlusIcon },
  { href: "/bookings", label: "My Bookings", adminLabel: "All Bookings", icon: ListIcon },
  { href: "/check-in", label: "Check-in", icon: ScanIcon },
  { href: "/rooms", label: "Rooms", icon: PlanetIcon },
  { href: "/notifications", label: "Notifications", icon: BellIcon, badge: true },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

const ADMIN_NAV = [{ href: "/admin/rooms", label: "Manage Rooms", icon: CubeIcon }];

// Backend menjalankan job reminder & auto-release tiap menit.
const UNREAD_POLL_MS = 60_000;

interface Toast {
  id: number;
  message: string;
  tone: "success" | "error";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  useEffect(() => {
    api.get<User>("/auth/me").then((res) => setUser(res.data)).catch(() => {});
  }, []);

  const refreshUnread = useCallback(() => {
    api
      .get<AppNotification[]>("/notifications?unread=true&limit=100")
      .then((res) => setUnread(res.data.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshUnread();
    const timer = setInterval(refreshUnread, UNREAD_POLL_MS);
    return () => clearInterval(timer);
  }, [refreshUnread]);

  // Tutup drawer & menu saat pindah halaman.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setNavOpen(false);
    setMenuOpen(false);
  }

  const notify = useCallback((message: string, tone: "success" | "error" = "success") => {
    const id = ++toastId.current;
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4500);
  }, []);

  const signOut = useCallback(async () => {
    await request("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
    // Muat ulang penuh agar semua state client milik sesi lama ikut hilang.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }, []);

  const isAdmin = user?.role === "admin";
  const session: Session = { user, isAdmin, unread, refreshUnread, notify, signOut };
  const initials = (user?.name ?? "?")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <SessionContext value={session}>
      <div className="app">
        <aside className={`sidebar ${navOpen ? "is-open" : ""}`} aria-label="Main navigation">
          <div className="relative flex items-center justify-between gap-2 px-5 pt-6 pb-4">
            <Link href="/" className="flex items-center gap-3 text-white">
              <LogoMark size={44} />
              <span>
                <span className="block text-xl leading-none font-bold tracking-tight">Bookr</span>
                <span className="mt-1 block text-[0.7rem] text-white/55">Meeting Room Booking</span>
              </span>
            </Link>
            <button className="icon-btn text-white lg:hidden" onClick={() => setNavOpen(false)} aria-label="Close menu">
              <XIcon />
            </button>
          </div>
          <nav className="relative flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-2">
            <p className="nav-section">MENU</p>
            {NAV.map((item) => (
              <NavLink
                key={item.href}
                href={item.href}
                label={isAdmin && item.adminLabel ? item.adminLabel : item.label}
                icon={item.icon}
                active={isActive(pathname, item.href)}
                badge={item.badge ? unread : 0}
              />
            ))}
            {isAdmin && (
              <>
                <p className="nav-section">ADMIN</p>
                {ADMIN_NAV.map((item) => (
                  <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} active={isActive(pathname, item.href)} />
                ))}
              </>
            )}
          </nav>
          <div className="user-card relative">
            <span className="avatar">{initials}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{user?.name ?? "…"}</span>
              <span className="block truncate text-xs text-ink-soft">{user?.email ?? ""}</span>
            </span>
            <button className="icon-btn h-9 w-9 text-ink-soft hover:text-white" onClick={signOut} aria-label="Sign out" title="Sign out">
              <LogoutIcon size={18} />
            </button>
          </div>
        </aside>
        {navOpen && <button className="scrim lg:hidden" aria-label="Close menu" onClick={() => setNavOpen(false)} />}

        <div className="main">
          <header className="topbar">
            <button className="icon-btn icon-btn-raised lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open menu">
              <MenuIcon />
            </button>
            <div className="flex-1" />
            <Link href="/notifications" className="icon-btn icon-btn-raised relative h-12 w-12" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
              <BellIcon size={21} />
              {unread > 0 && <span className="bell-dot" aria-hidden="true" />}
            </Link>
            <div className="relative">
              <button
                className="user-chip"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-label="Account menu"
                aria-haspopup="menu"
              >
                <span className="avatar">{initials}</span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-36 truncate text-sm font-semibold text-ink">{user?.name ?? "…"}</span>
                  <span className="block text-xs text-ink-soft capitalize">{user?.role ?? ""}</span>
                </span>
                <ChevronDownIcon size={18} />
              </button>
              {menuOpen && (
                <div className="menu" role="menu">
                  <div className="border-b border-line px-4 py-3">
                    <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                    <p className="truncate text-xs text-ink-soft">{user?.email}</p>
                  </div>
                  <Link href="/profile" className="menu-item" role="menuitem">
                    <UserIcon size={18} /> Profile
                  </Link>
                  <button className="menu-item w-full" role="menuitem" onClick={signOut}>
                    <LogoutIcon size={18} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </header>
          {/* Halaman baru dirender setelah sesi termuat: isinya bergantung pada user
              dan waktu saat ini, jadi tidak ikut diprerender di server. */}
          <main className="content">{user ? children : <Spinner label="Loading your workspace" />}</main>
        </div>

        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.tone}`} role={t.tone === "error" ? "alert" : "status"}>
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </SessionContext>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  badge = 0,
}: {
  href: string;
  label: string;
  icon: (props: { size?: number }) => ReactNode;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link href={href} className={`nav-link ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
      <Icon size={19} />
      <span className="flex-1">{label}</span>
      {badge > 0 && (
        <span className="nav-badge" aria-label={`${badge} unread`}>
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}
