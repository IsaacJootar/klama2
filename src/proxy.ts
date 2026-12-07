import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE_NAME, verifyToken } from "@/lib/auth-shared";
import { canAccessPath, homePathFor } from "@/lib/permissions";

// Proxy (formerly Middleware) runs on the Node.js runtime in Next 16, so the
// Web Crypto token check in auth-shared works here. It guards every page:
//  - no valid session  -> /login (with a `next` param to return to)
//  - session, wrong role for the path -> the role's own home section
// The role travels in the signed token, so no database lookup is needed here.

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = await verifyToken(token);

  // Signed-in users never need the login page.
  if (pathname === "/login") {
    if (session) return NextResponse.redirect(new URL(homePathFor(session.role), request.url));
    return NextResponse.next();
  }

  if (!session) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  // Authenticated, but this role may not use this section.
  if (!canAccessPath(session.role, pathname)) {
    return NextResponse.redirect(new URL(homePathFor(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Run on every path except API routes, Next internals and static assets.
  // The payment callback lives under /api, so it stays public.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
