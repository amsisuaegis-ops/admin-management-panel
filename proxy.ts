import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getRequiredPermission } from "@/lib/auth/route-permissions";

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

  const workspaceModuleByPath: Record<string,string> = {
    "/students":"students","/api/students":"students","/terms":"terms","/classes":"classes","/sports":"sports",
    "/pricing":"pricing","/enrollment-requests":"enrollment_requests","/exercises":"exercises",
    "/learning-paths":"learning_paths","/announcements":"announcements","/reminders":"reminders",
    "/banners":"banners","/telegram":"telegram","/finance":"finance","/reports":"reports",
    "/settings":"settings","/users":"users","/roles":"roles","/projects":"projects",
    "/orders":"orders","/activity":"audit"
  };
  const moduleKey=Object.entries(workspaceModuleByPath).find(([route])=>pathname===route||pathname.startsWith(route+"/"))?.[1];
  if(moduleKey){
    const {data:moduleEnabled,error:moduleError}=await supabase.rpc("is_workspace_module_enabled",{p_module_key:moduleKey});
    if(moduleError||moduleEnabled!==true)return redirectWithCookies(request,"/access-denied",supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"
  ]
};
