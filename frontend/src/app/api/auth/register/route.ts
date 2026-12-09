import { NextResponse, type NextRequest } from "next/server";
import { backendUnavailable, backendUrl, forbiddenOrigin, forwardHeaders, isCrossOrigin } from "@/lib/server";

export async function POST(request: NextRequest) {
  if (isCrossOrigin(request)) return forbiddenOrigin();

  let upstream: Response;
  try {
    upstream = await fetch(backendUrl("/api/v1/auth/register"), {
      method: "POST",
      headers: forwardHeaders(request),
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return backendUnavailable();
  }

  const body = await upstream.json().catch(() => null);
  return NextResponse.json(
    body ?? { success: false, message: "Registration failed. Please try again.", errors: null },
    { status: upstream.status },
  );
}
