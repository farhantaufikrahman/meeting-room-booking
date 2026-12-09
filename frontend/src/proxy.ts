import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "bookr_session";
const AUTH_PAGES = ["/login", "/register"];

// Pengecekan optimistis: hanya melihat ada/tidaknya cookie sesi.
// Validasi token yang sebenarnya tetap dilakukan backend pada setiap request API.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const onAuthPage = AUTH_PAGES.includes(pathname);

  if (!hasSession && !onAuthPage) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (hasSession && onAuthPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
  ],
};
