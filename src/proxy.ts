import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAME, verifyToken } from "@/lib/auth-shared";

// Proxy (formerly Middleware) runs on the Node.js runtime in Next 16, so the
// Web Crypto token check in auth-shared works here. It guards every page: an
// unauthenticated request is sent to /login with a `next` param to return to.

const PUBLIC_PATHS = ["/login"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const userId = await verifyToken(token);

  // Signed-in users never need the login page.
  if (pathname === "/login") {
    if (userId) return NextResponse.redirect(new URL("/", request.url));
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  if (!userId) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Run on every path except API routes, Next internals and static assets.
  // The payment callback lives under /api, so it stays public.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
