import { NextResponse, type NextRequest } from "next/server";
import { buildCspHeader, CSP_REQUEST_HEADER, generateNonce } from "@/lib/csp";

/**
 * - UX-only optimistic redirect (docs/08 §2.2.7): if the session cookie is
 *   missing on a protected route, send the visitor to /sign-in before rendering.
 *   This is NEVER the authorization boundary — pages and Server Actions always
 *   verify the session + allowlist + role through the DAL.
 * - Per-request CSP nonce: Next.js reads the nonce from the request CSP header
 *   and stamps it onto its framework/page scripts. The response carries the
 *   same policy so browsers enforce `script-src 'nonce-…' 'strict-dynamic'`.
 */

const SESSION_COOKIE_NAMES = ["authjs.session-token", "__Secure-authjs.session-token"];

const PROTECTED_PREFIXES = ["/student", "/teacher", "/admin"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  const nonce = generateNonce();
  const isDev = process.env.NODE_ENV === "development";
  const cspHeader = buildCspHeader(nonce, isDev);
  const { pathname } = request.nextUrl;

  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
  if (isProtectedPath(pathname) && !hasSessionCookie) {
    const signInUrl = request.nextUrl.clone();
    signInUrl.pathname = "/sign-in";
    signInUrl.search = "";
    const redirect = NextResponse.redirect(signInUrl);
    redirect.headers.set("Content-Security-Policy", cspHeader);
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(CSP_REQUEST_HEADER, cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}

export const config = {
  // Apply CSP nonce to every HTML route (pages, RSC navigations) while skipping
  // API handlers and static assets that never execute inline framework scripts.
  matcher: [
    {
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|models/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|glb|woff2?)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
