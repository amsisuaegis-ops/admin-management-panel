import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/20261219083000_enrollment_request_management.sql", import.meta.url),
  "utf8"
);
const auditMigration = readFileSync(
  new URL("../supabase/migrations/20261219052000_audit_core_mutation_triggers.sql", import.meta.url),
  "utf8"
);
const readPermissionsMigration = readFileSync(
  new URL("../supabase/migrations/20261217005541_sports_management_read_permissions.sql", import.meta.url),
  "utf8"
);

describe("enrollment request migration release contract", () => {
  it("creates a constrained request table with a terminal converted state", () => {
    assert.match(migration, /create table public\.enrollment_requests/i);
    assert.match(migration, /status in \('pending', 'reviewing', 'accepted', 'rejected', 'converted'\)/i);
    assert.match(migration, /status = 'converted' and student_id is not null/i);
    assert.match(migration, /status <> 'converted' and student_id is null/i);
  });

  it("defines and assigns the read permission required by the route and RLS", () => {
    assert.match(readPermissionsMigration, /'enrollment_requests\.read'/i);
    assert.match(readPermissionsMigration, /'enrollment_requests\.read'[\s\S]*?where r\.code in \('super_admin', 'admin'\)/i);
    assert.match(readPermissionsMigration, /'enrollment_requests\.read'[\s\S]*?where r\.code = 'manager'/i);
    assert.match(readPermissionsMigration, /'enrollment_requests\.read'[\s\S]*?where r\.code = 'support'/i);
  });

  it("enables row-level security and requires read permission for access", () => {
    assert.match(migration, /alter table public\.enrollment_requests enable row level security/i);
    assert.match(migration, /private\.has_permission\('enrollment_requests\.read'\)/i);
    assert.match(migration, /create policy "enrollment_requests_read_authorized"/i);
    assert.match(migration, /create policy "enrollment_requests_create_authorized"/i);
    assert.match(migration, /create policy "enrollment_requests_update_authorized"/i);
  });

  it("restricts direct writes to intake fields and protects system-owned columns", () => {
    assert.match(migration, /revoke all on public\.enrollment_requests from anon, authenticated/i);
    assert.match(migration, /grant insert \([\s\S]*?created_by[\s\S]*?\) on public\.enrollment_requests to authenticated/i);
    assert.match(migration, /grant update \([\s\S]*?notes[\s\S]*?\) on public\.enrollment_requests to authenticated/i);
    assert.doesNotMatch(
      migration.match(/grant update \(([\s\S]*?)\) on public\.enrollment_requests to authenticated/i)?.[1] ?? "",
      /status|student_id|reviewed_by|reviewed_at|created_by|created_at|updated_at|\bid\b/i
    );
  });

  it("serializes review transitions and rejects invalid states", () => {
    const review = migration.match(/create or replace function public\.review_enrollment_request\([\s\S]*?\$review\$;/i)?.[0] ?? "";
    assert.ok(review, "review RPC must exist");
    assert.match(review, /auth\.uid\(\) is null/i);
    assert.match(review, /private\.has_permission\('enrollment_requests\.read'\)/i);
    assert.match(review, /private\.has_permission\('enrollment_requests\.update'\)/i);
    assert.match(review, /for update/i);
    assert.match(review, /p_status is null/i);
    assert.match(review, /تغییر وضعیت از حالت فعلی/i);
    assert.match(review, /reviewed_by = case/i);
    assert.match(review, /reviewed_at = case/i);
    assert.match(migration, /grant execute on function public\.review_enrollment_request\(uuid, text\) to authenticated/i);
  });

  it("converts only accepted requests and keeps student/class creation atomic", () => {
    const convert = migration.match(/create or replace function public\.convert_enrollment_request\(p_request_id uuid\)[\s\S]*?\$\$;/i)?.[0] ?? "";
    assert.ok(convert, "conversion RPC must exist");
    assert.match(convert, /private\.has_permission\('students\.create'\)/i);
    assert.match(convert, /v_request\.status <> 'accepted'/i);
    assert.match(convert, /for update/i);
    assert.match(convert, /insert into public\.students/i);
    assert.match(convert, /private\.has_permission\('classes\.update'\)/i);
    assert.match(convert, /public\.enroll_student_in_class\(v_request\.requested_class_id, v_student_id\)/i);
    assert.match(convert, /status = 'converted'/i);
    assert.match(migration, /grant execute on function public\.convert_enrollment_request\(uuid\) to authenticated/i);
  });

  it("attaches audit logging and records only changed field names", () => {
    assert.match(migration, /create trigger audit_enrollment_requests_changes[\s\S]*?execute function private\.audit_row_change\(\)/i);
    assert.match(auditMigration, /create or replace function private\.audit_row_change\(\)/i);
    assert.match(auditMigration, /jsonb_build_object\('changed_fields', v_changed_fields\)/i);
    for (const sensitiveField of ["email", "phone", "first_name", "last_name", "notes", "instructions"]) {
      assert.match(auditMigration, new RegExp(`'${sensitiveField}'`));
    }
    assert.match(auditMigration, /revoke all on function private\.audit_row_change\(\) from public, anon, authenticated/i);
  });
});
