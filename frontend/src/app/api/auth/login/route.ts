import { NextResponse, type NextRequest } from "next/server";
import {
  backendUnavailable,
  backendUrl,
  forbiddenOrigin,
  forwardHeaders,
  isCrossOrigin,
  setSession,
} from "@/lib/server";

export async function POST(request: NextRequest) {
  if (isCrossOrigin(request)) return forbiddenOrigin();

  let upstream: Response;
  try {
    upstream = await fetch(backendUrl("/api/v1/auth/login"), {
      method: "POST",
      headers: forwardHeaders(request),
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return backendUnavailable();
  }

  const body = await upstream.json().catch(() => null);
  if (!upstream.ok || !body?.data?.token) {
    const response = NextResponse.json(
      body ?? { success: false, message: "Login failed. Please try again.", errors: null },
      { status: upstream.ok ? 502 : upstream.status },
    );
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) response.headers.set("Retry-After", retryAfter);
    return response;
  }

  // Token hanya disimpan di cookie httpOnly; browser cukup menerima data user.
  const response = NextResponse.json({ success: true, message: body.message, data: body.data.user });
  setSession(response, body.data.token);
  return response;
}
