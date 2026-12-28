export const routePermissions = [
  { path: "/students", permission: "students.read" },
  { path: "/api/students", permission: "students.update" },
  { path: "/my-training", permission: "student_portal.read" },
  { path: "/my-learning", permission: "student_portal.read" },
  { path: "/set-password", permission: "student_portal.read" },
  { path: "/student-preview", permission: "dashboard.read" },
  { path: "/setup", permission: "roles.read" },
  { path: "/terms", permission: "terms.read" },
  { path: "/classes", permission: "classes.read" },
  { path: "/sports", permission: "sports.read" },
  { path: "/pricing", permission: "pricing.read" },
  { path: "/enrollment-requests", permission: "enrollment_requests.read" },
  { path: "/exercises", permission: "exercises.read" },
  { path: "/learning-paths", permission: "learning_paths.read" },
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
  { path: "/activity", permission: "audit.read" },
  { path: "/modules", permission: "modules.read" },
  { path: "/settings", permission: "settings.read" }
] as const;

/**
 * Password-reset links are bearer-token flows. Only the exact page and
 * redemption endpoint are public; all other application routes remain gated.
 */
export function isPublicStudentPasswordResetRoute(pathname: string): boolean {
  return pathname === "/reset-student-password" ||
    pathname === "/api/student-password-resets/redeem";
}

export function getRequiredPermission(pathname: string): string | null {
  if (pathname === "/" || pathname === "/login") return "dashboard.read";

  const match = routePermissions.find(
    (route) => pathname === route.path || pathname.startsWith(`${route.path}/`)
  );

  return match?.permission ?? null;
}

export function getUnauthorizedRedirect(
  dashboardAccess: boolean,
  studentAccess: boolean
): string {
  if (dashboardAccess) return "/";
  if (studentAccess) return "/my-training";
  return "/access-denied";
}
