import { describe, expect, it } from "vitest";
import { getRequiredPermission, routePermissions } from "../lib/auth/route-permissions";

describe("route authorization mapping", () => {
  it.each(routePermissions)("maps $path to $permission", ({ path, permission }) => {
    expect(getRequiredPermission(path)).toBe(permission);
  });

  it.each(["/", "/login"])("requires dashboard.read for %s", (path) => {
    expect(getRequiredPermission(path)).toBe("dashboard.read");
  });

  it.each([
    ["/students/123", "students.read"],
    ["/students/123/edit", "students.read"],
    ["/api/students/123/invite", "students.update"],
    ["/announcements/new", "announcements.read"],
    ["/roles/permissions", "roles.read"]
  ])("applies the parent route permission to %s", (path, permission) => {
    expect(getRequiredPermission(path)).toBe(permission);
  });

  it.each([
    "/unknown",
    "/students-archive",
    "/api/students-old",
    "/roleship",
    "/login/callback",
    "/settings-old"
  ])("fails closed for an unmapped route: %s", (path) => {
    expect(getRequiredPermission(path)).toBeNull();
  });

  it("does not contain duplicate route prefixes", () => {
    const paths = routePermissions.map(({ path }) => path);
    expect(new Set(paths).size).toBe(paths.length);
  });
});
