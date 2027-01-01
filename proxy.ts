import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getRequiredPermission, getUnauthorizedRedirect, isPublicStudentPasswordResetRoute } from "@/lib/auth/route-permissions";

function redirectWithCookies(
  request: NextRequest,
  destination: string,
  response: NextResponse
) {
  const redirectResponse = NextResponse.redirect(new URL(destination, request.url));

  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header);
    if (value) redirectResponse.headers.set(header, value);
  }

  return redirectResponse;
}

function loginRedirect(request: NextRequest, response: NextResponse, errorCode: string) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = "/login";
  redirectUrl.searchParams.set("error", errorCode);
  redirectUrl.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return redirectWithCookies(request, redirectUrl.toString(), response);
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLoginPage = pathname === "/login";
  // This admin application is intentionally non-indexable; do not expose a public sitemap.
  const isPublicMetadata = ["/robots.txt", "/favicon.ico", "/manifest.webmanifest"].includes(pathname);
  if (isPublicMetadata) return NextResponse.next({ request });
  const isAuthCallback = pathname.startsWith("/auth/callback");
  const isStudentActivation = pathname === "/activate-student";
  const isStudentRedeemApi = pathname === "/api/student-invitations/redeem";
  const isPublicPasswordResetRoute = isPublicStudentPasswordResetRoute(pathname);
  const isAccessDenied = pathname === "/access-denied";

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    if (isLoginPage || isAuthCallback || isStudentActivation || isStudentRedeemApi || isPublicPasswordResetRoute || isAccessDenied) return supabaseResponse;

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("error", "configuration");
    redirectUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(redirectUrl);
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      }
    }
  });

  if (isAuthCallback || isStudentActivation || isStudentRedeemApi || isPublicPasswordResetRoute) return supabaseResponse;

  let isAuthenticated = false;
  try {
    const { data, error } = await supabase.auth.getClaims();
    isAuthenticated = !error && Boolean(data?.claims?.sub);
  } catch (error) {
    // Authentication infrastructure failures must fail closed, but should not
    // escape the proxy and turn an otherwise recoverable request into a 500.
    console.error("Proxy auth claim check failed:", error);
    if (isLoginPage || isAccessDenied) return supabaseResponse;
    return loginRedirect(request, supabaseResponse, "session_check");
  }

  if (!isAuthenticated) {
    if (isLoginPage || isAccessDenied) return supabaseResponse;
    return loginRedirect(request, supabaseResponse, "session");
  }

  if (isAccessDenied) return supabaseResponse;

  if (isLoginPage) {
    try {
      const { data: dashboardAccess, error: dashboardError } = await supabase.rpc("has_permission", {
        required_permission: "dashboard.read"
      });
      if (dashboardError) throw dashboardError;
      if (dashboardAccess === true) return redirectWithCookies(request, "/", supabaseResponse);

      const { data: studentAccess, error: studentError } = await supabase.rpc("has_permission", {
        required_permission: "student_portal.read"
      });
      if (studentError) throw studentError;
      if (studentAccess === true) return redirectWithCookies(request, "/my-training", supabaseResponse);
    } catch (error) {
      // Keep the public login screen available if permission lookup is down.
      console.error("Proxy login permission lookup failed:", error);
    }
    return supabaseResponse;
  }

  const requiredPermission = getRequiredPermission(pathname);
  if (!requiredPermission) {
    return redirectWithCookies(request, "/access-denied", supabaseResponse);
  }

  let authorized = false;
  let authorizationError: unknown = null;
  try {
    const result = await supabase.rpc("has_permission", {
      required_permission: requiredPermission
    });
    authorizationError = result.error;
    authorized = result.data === true;
  } catch (error) {
    authorizationError = error;
  }

  if (authorizationError || !authorized) {
    // Resolve the account's home area before denying the route. If these
    // secondary checks fail, remain fail-closed and show the access-denied page.
    try {
      const [{ data: dashboardAccess }, { data: studentAccess }] = await Promise.all([
        supabase.rpc("has_permission", { required_permission: "dashboard.read" }),
        supabase.rpc("has_permission", { required_permission: "student_portal.read" })
      ]);
      const destination = getUnauthorizedRedirect(
        dashboardAccess === true,
        studentAccess === true
      );
      return redirectWithCookies(request, destination, supabaseResponse);
    } catch (error) {
      console.error("Proxy fallback permission lookup failed:", error);
      return redirectWithCookies(request, "/access-denied", supabaseResponse);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"
  ]
};
