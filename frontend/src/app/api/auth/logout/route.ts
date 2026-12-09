import { NextResponse, type NextRequest } from "next/server";
import { backendUrl, clearSession, forbiddenOrigin, forwardHeaders, isCrossOrigin, SESSION_COOKIE } from "@/lib/server";

export async function POST(request: NextRequest) {
  if (isCrossOrigin(request)) return forbiddenOrigin();

  // Cabut token di backend agar tidak bisa dipakai lagi. Cookie tetap dihapus walau
  // backend gagal dihubungi, supaya pengguna selalu bisa keluar.
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    await fetch(backendUrl("/api/v1/auth/logout"), {
      method: "POST",
      headers: forwardHeaders(request, token),
      cache: "no-store",
    }).catch(() => {});
  }

  const response = NextResponse.json({ success: true, message: "Signed out.", data: null });
  clearSession(response);
  return response;
}
