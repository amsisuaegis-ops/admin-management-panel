import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const routePermissions = [
  { path: "/students", permission: "students.read" },
  { path: "/api/students", permission: "students.update" },
  { path: "/my-training", permission: "student_portal.read" },
  { path: "/set-password", permission: "student_portal.read" },
  { path: "/student-preview", permission: "dashboard.read" },
  { path: "/setup", permission: "roles.read" },
  { path: "/terms", permission: "terms.read" },
  { path: "/classes", permission: "classes.read" },
  { path: "/sports", permission: "sports.read" },
  { path: "/pricing", permission: "pricing.read" },
  { path: "/enrollment-requests", permission: "enrollment_requests.read" },
  { path: "/exercises", permission: "exercises.read" },
  { path: "/announcements", permission: "announcements.read" },
  { path: "/reminders", permission: "reminders.read" },
  { path: "/banners", permission: "banners.read" },
  { path: "/telegram", permission: "telegram.read" },
  { path: "/users", permission: "users.read" },
  { path: "/roles", permission: "roles.read" },
  { path: "/projects", permission: "projects.read" },
  { path: "/orders", permission: "orders.read" },
  { path: "/finance", permission: "finance.read" },
  { path: "/reports", permission: "reports.read" },
  { path: "/activity", permission: "activity.read" },
  { path: "/modules", permission: "modules.read" },
  { path: "/settings", permission: "settings.read" }
] as const;

function getRequiredPermission(pathname: string): string | null {
  if (pathname === "/" || pathname === "/login") return "dashboard.read";

  const match = routePermissions.find(
    (route) => pathname === route.path || pathname.startsWith(`${route.path}/`)
  );

  return match?.permission ?? null;
}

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

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLoginPage = pathname === "/login";
  // This admin application is intentionally non-indexable; do not expose a public sitemap.
  const isPublicMetadata = ["/robots.txt", "/favicon.ico", "/manifest.webmanifest"].includes(pathname);
  if (isPublicMetadata) return NextResponse.next({ request });
  const isAuthCallback = pathname.startsWith("/auth/callback");
  const isStudentActivation = pathname === "/activate-student";
  const isStudentRedeemApi = pathname === "/api/student-invitations/redeem";
  const isAccessDenied = pathname === "/access-denied";

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    if (isLoginPage || isAuthCallback || isStudentActivation || isStudentRedeemApi || isAccessDenied) return supabaseResponse;

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("error", "configuration");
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

  if (isAuthCallback || isStudentActivation || isStudentRedeemApi) return supabaseResponse;

  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(data?.claims?.sub);

  if (!isAuthenticated) {
    if (isLoginPage || isAccessDenied) return supabaseResponse;

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return redirectWithCookies(request, redirectUrl.toString(), supabaseResponse);
  }

  if (isAccessDenied) return supabaseResponse;

  if (isLoginPage) {
    const { data: dashboardAccess } = await supabase.rpc("has_permission", {
      required_permission: "dashboard.read"
    });
    if (dashboardAccess === true) return redirectWithCookies(request, "/", supabaseResponse);

    const { data: studentAccess } = await supabase.rpc("has_permission", {
      required_permission: "student_portal.read"
    });
    if (studentAccess === true) return redirectWithCookies(request, "/my-training", supabaseResponse);
    return supabaseResponse;
  }

  const requiredPermission = getRequiredPermission(pathname);
  if (!requiredPermission) {
    return redirectWithCookies(request, "/access-denied", supabaseResponse);
  }

  const { data: authorized, error: authorizationError } = await supabase.rpc(
    "has_permission",
    { required_permission: requiredPermission }
  );

  if (authorizationError || authorized !== true) {
    const { data: studentAccess } = await supabase.rpc("has_permission", {
      required_permission: "student_portal.read"
    });
    if (studentAccess === true) {
      return redirectWithCookies(request, "/my-training", supabaseResponse);
    }
    return redirectWithCookies(request, "/access-denied", supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"
  ]
};
