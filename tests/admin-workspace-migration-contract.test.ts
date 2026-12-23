import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/20261224120000_admin_workspace_modules.sql", import.meta.url),
  "utf8"
);
const actions = readFileSync(
  new URL("../app/admin-workspace/actions.ts", import.meta.url),
  "utf8"
);
const proxy = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");
const bannerComponent = readFileSync(
  new URL("../components/shared/published-banners.tsx", import.meta.url),
  "utf8"
);

describe("admin workspace modules release contract", () => {
  it("creates isolated records with module-specific status and payload constraints", () => {
    assert.ok(migration.includes("create table public.admin_workspace_records"));
    assert.ok(migration.includes("admin_workspace_records_status_by_module"));
    assert.ok(migration.includes("admin_workspace_records_payload_by_module"));
    assert.ok(migration.includes("admin_workspace_records_order_code_uidx"));
    assert.ok(migration.includes("admin_workspace_records_module_key_uidx"));
    assert.ok(migration.includes("private.validate_admin_workspace_record_links"));
    assert.ok(migration.includes("Order pricing must reference an active pricing record"));
  });

  it("enforces module-scoped RLS and least-privilege table grants", () => {
    assert.ok(migration.includes("alter table public.admin_workspace_records enable row level security"));
    for (const operation of ["read", "insert", "update", "delete"]) {
      assert.ok(migration.includes("admin_workspace_records_" + operation + "_by_module"));
    }
    assert.ok(migration.includes("revoke all on public.admin_workspace_records from anon,authenticated"));
    assert.ok(!migration.includes("grant all on public.admin_workspace_records"));
  });

  it("protects module disablement with a server-side permission check", () => {
    assert.ok(migration.includes("create or replace function public.is_workspace_module_enabled"));
    assert.ok(migration.includes("private.has_permission(p_module_key || '.read')"));
    assert.ok(proxy.includes("is_workspace_module_enabled"));
    assert.ok(proxy.includes("\"/api/students\":\"students\""));
    assert.ok(proxy.includes("moduleError||moduleEnabled!==true"));
  });

  it("keeps order records unique and preserves order history", () => {
    assert.ok(migration.includes("create unique index admin_workspace_records_order_code_uidx"));
    assert.ok(migration.includes("when 'orders' then false"));
    assert.ok(actions.includes('if(key==="orders")return {error:'));
    assert.ok(actions.includes("pricing_record_id"));
    assert.ok(actions.includes("student_id"));
  });

  it("stores banner publication windows and validates date ranges", () => {
    assert.ok(actions.includes("starts_at:startsAt"));
    assert.ok(actions.includes("ends_at:endsAt"));
    assert.ok(actions.includes("تاریخ پایان نمایش نمی‌تواند قبل از تاریخ شروع باشد"));
    assert.ok(migration.includes("r.starts_at is null or r.starts_at<=now()"));
    assert.ok(migration.includes("r.ends_at is null or r.ends_at>=now()"));
    assert.ok(bannerComponent.includes("get_published_workspace_banners"));
  });

  it("returns only published, active-window banner fields to authenticated sessions", () => {
    assert.ok(migration.includes("auth.uid() is not null and r.module_key='banners' and r.status='published'"));
    assert.ok(migration.includes("revoke all on function public.get_published_workspace_banners(text) from public, anon"));
    assert.ok(migration.includes("grant execute on function public.get_published_workspace_banners(text) to authenticated"));
  });
});
