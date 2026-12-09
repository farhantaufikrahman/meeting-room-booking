import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  backendUnavailable,
  backendUrl,
  clearSession,
  forbiddenOrigin,
  forwardHeaders,
  isCrossOrigin,
} from "@/lib/server";

// Meneruskan /api/v1/* ke backend Go dengan token dari cookie httpOnly,
// sehingga browser tidak pernah memegang JWT dan tidak butuh CORS.
async function forward(request: NextRequest, ctx: RouteContext<"/api/v1/[...path]">) {
  const method = request.method;
  if (method !== "GET" && isCrossOrigin(request)) return forbiddenOrigin();

  const { path } = await ctx.params;
  // Login dan register punya handler sendiri yang mengatur cookie.
  if (path[0] === "auth" && path[1] !== "me") {
    return NextResponse.json(
      { success: false, message: "The requested resource was not found.", errors: null },
      { status: 404 },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const target = backendUrl(`/api/v1/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`);

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method,
      headers: forwardHeaders(request, token),
      body: method === "GET" || method === "DELETE" ? undefined : await request.text(),
      cache: "no-store",
    });
  } catch {
    return backendUnavailable();
  }

  const body = await upstream.text();
  const response = new NextResponse(body || null, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
  });
  const retryAfter = upstream.headers.get("retry-after");
  if (retryAfter) response.headers.set("Retry-After", retryAfter);
  if (upstream.status === 401) clearSession(response);
  return response;
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
