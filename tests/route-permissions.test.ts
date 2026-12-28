import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getRequiredPermission,
  getUnauthorizedRedirect,
  isPublicStudentPasswordResetRoute,
  routePermissions
} from "../lib/auth/route-permissions.ts";


describe("unauthorized route fallback", () => {
  it("returns managers to the dashboard before considering student access", () => {
    assert.equal(getUnauthorizedRedirect(true, false), "/");
    assert.equal(getUnauthorizedRedirect(true, true), "/");
  });

  it("returns students to their portal when they do not have dashboard access", () => {
    assert.equal(getUnauthorizedRedirect(false, true), "/my-training");
  });

  it("denies access when neither account area is authorized", () => {
    assert.equal(getUnauthorizedRedirect(false, false), "/access-denied");
  });
});

describe("public student password-reset routes", () => {
  it("allows only the reset page and its redemption endpoint", () => {
    assert.equal(isPublicStudentPasswordResetRoute("/reset-student-password"), true);
    assert.equal(isPublicStudentPasswordResetRoute("/api/student-password-resets/redeem"), true);
  });

  it("does not make neighboring or nested routes public", () => {
    for (const path of [
      "/reset-student-password/extra",
      "/reset-student-password-old",
      "/api/student-password-resets",
      "/api/student-password-resets/redeem/extra",
      "/api/student-password-resets/redeem-old",
      "/api/students/123"
    ]) {
      assert.equal(isPublicStudentPasswordResetRoute(path), false, path);
    }
  });
});

describe("route authorization mapping", () => {
  for (const { path, permission } of routePermissions) {
    it(`maps ${path} to ${permission}`, () => {
      assert.equal(getRequiredPermission(path), permission);
    });
  }

  it("uses the same audit permission required by the activity page", () => {
    assert.equal(getRequiredPermission("/activity"), "audit.read");
  });

  for (const path of ["/", "/login"]) {
    it(`requires dashboard.read for ${path}`, () => {
      assert.equal(getRequiredPermission(path), "dashboard.read");
    });
  }

  for (const [path, permission] of [
    ["/students/123", "students.read"],
    ["/students/123/preview", "students.read"],
    ["/my-learning", "student_portal.read"],
    ["/learning-paths", "learning_paths.read"],
    ["/students/123/edit", "students.read"],
    ["/api/students/123/invite", "students.update"],
    ["/announcements/new", "announcements.read"],
    ["/roles/permissions", "roles.read"]
  ]) {
    it(`applies the parent route permission to ${path}`, () => {
      assert.equal(getRequiredPermission(path), permission);
    });
  }

  it("keeps nested demo student preview pages under dashboard.read", () => {
    assert.equal(getRequiredPermission("/student-preview/learning"), "dashboard.read");
  });

  for (const path of [
    "/unknown",
    "/students-archive",
    "/api/students-old",
    "/roleship",
    "/login/callback",
    "/settings-old"
  ]) {
    it(`fails closed for an unmapped route: ${path}`, () => {
      assert.equal(getRequiredPermission(path), null);
    });
  }

  it("does not contain duplicate route prefixes", () => {
    const paths = routePermissions.map(({ path }) => path);
    assert.equal(new Set(paths).size, paths.length);
  });
});
