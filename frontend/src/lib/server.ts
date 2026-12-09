import "server-only";

import { NextResponse, type NextRequest } from "next/server";

export const SESSION_COOKIE = "bookr_session";

// Sama dengan masa berlaku JWT di backend (24 jam).
const SESSION_MAX_AGE = 60 * 60 * 24;

export function backendUrl(path: string): string {
  const base = (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/+$/, "");
  return `${base}${path}`;
}

// Header yang diteruskan ke backend. X-Forwarded-For hanya dipakai backend
// jika alamat server Next terdaftar di TRUSTED_PROXIES.
export function forwardHeaders(request: NextRequest, token?: string): Headers {
  const headers = new Headers({ Accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

// Menolak request yang mengubah data jika datang dari origin lain (lapisan CSRF
// tambahan selain cookie SameSite=Lax).
export function isCrossOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== request.headers.get("host");
  } catch {
    return true;
  }
}

export function forbiddenOrigin() {
  return NextResponse.json(
    { success: false, message: "This request was blocked because it came from another site.", errors: null },
    { status: 403 },
  );
}

export function backendUnavailable() {
  return NextResponse.json(
    { success: false, message: "The booking service cannot be reached. Please try again in a moment.", errors: null },
    { status: 502 },
  );
}

export function setSession(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSession(response: NextResponse) {
  response.cookies.delete(SESSION_COOKIE);
}
