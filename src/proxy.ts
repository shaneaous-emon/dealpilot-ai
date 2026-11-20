import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/leads",
  "/companies",
  "/contacts",
  "/import",
  "/deals",
  "/pipeline",
  "/targets",
  "/tasks",
  "/meetings",
  "/ai",
  "/proposals",
  "/analytics",
  "/settings",
  "/setup",
];

function hasSessionCookie(request: NextRequest): boolean {
  return Boolean(
    request.cookies.get("better-auth.session_token")?.value ||
      request.cookies.get("__Secure-better-auth.session_token")?.value,
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !hasSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/leads/:path*",
    "/companies/:path*",
    "/contacts/:path*",
    "/import/:path*",
    "/deals/:path*",
    "/pipeline/:path*",
    "/targets/:path*",
    "/tasks/:path*",
    "/meetings/:path*",
    "/ai/:path*",
    "/proposals/:path*",
    "/analytics/:path*",
    "/settings/:path*",
    "/setup/:path*",
  ],
};
