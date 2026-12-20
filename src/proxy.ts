import { NextResponse, type NextRequest } from "next/server";

/**
 * UX-only optimistic redirect (docs/08 §2.2.7): if the session cookie is
 * missing on a protected route, send the visitor to /sign-in before rendering.
 * This is NEVER the authorization boundary — pages and Server Actions always
 * verify the session + allowlist + role through the DAL.
 */

const SESSION_COOKIE_NAMES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
  if (hasSessionCookie) return NextResponse.next();

  const signInUrl = request.nextUrl.clone();
  signInUrl.pathname = "/sign-in";
  signInUrl.search = "";
  return NextResponse.redirect(signInUrl);
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*", "/admin/:path*"],
};
