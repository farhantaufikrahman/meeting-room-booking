"use client";

import { useSession } from "@/components/AppShell";
import { LogoutIcon, ShieldIcon, UserIcon } from "@/components/Icons";
import { PlanetImage as Planet } from "@/components/PlanetImage";
import { Button, Spinner } from "@/components/ui";

export default function ProfilePage() {
  const { user, isAdmin, signOut } = useSession();

  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <div className="frost-in lg:pr-72">
        <h1 className="page-title">Profile</h1>
        <p className="mt-3 text-base text-ink-soft">Your account details.</p>
      </div>

      {!user ? (
        <Spinner />
      ) : (
        <section className="card frost-in overflow-hidden">
          <div className="relative h-32 overflow-hidden bg-gradient-to-br from-violet/30 via-transparent to-[#1e3a8a]/40">
            <Planet name="Earth" size={220} className="absolute -right-10 -bottom-32" />
          </div>
          <div className="px-6 pb-6 sm:px-8">
            <div className="-mt-10 mb-5 grid h-20 w-20 place-items-center rounded-full border-4 border-[#1a1538] bg-[radial-gradient(circle_at_30%_30%,#a78bfa,#6d28d9)] text-2xl font-bold text-white">
              {user.name
                .split(/\s+/)
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <h2 className="text-2xl font-bold text-ink">{user.name}</h2>
            <p className="text-ink-soft">{user.email}</p>

            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-line p-4">
                <dt className="flex items-center gap-2 text-sm text-ink-soft">
                  {isAdmin ? <ShieldIcon size={17} /> : <UserIcon size={17} />} Role
                </dt>
                <dd className="mt-1 font-semibold text-ink">{isAdmin ? "Administrator" : "Member"}</dd>
              </div>
              <div className="rounded-2xl border border-line p-4">
                <dt className="text-sm text-ink-soft">What you can do</dt>
                <dd className="mt-1 text-sm text-ink">
                  {isAdmin
                    ? "Book rooms, manage every booking, and add, edit, or deactivate rooms."
                    : "Book rooms, check in, and manage your own bookings."}
                </dd>
              </div>
            </dl>

            <div className="mt-8 flex justify-end border-t border-line pt-6">
              <Button variant="danger" onClick={signOut}>
                <LogoutIcon size={18} /> Sign out
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
