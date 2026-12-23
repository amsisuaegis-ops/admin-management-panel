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
    assert.match(migration, /create table public\\.admin_workspace_records/i);
    assert.match(migration, /admin_workspace_records_status_by_module/i);
    assert.match(migration, /admin_workspace_records_payload_by_module/i);
    assert.match(migration, /admin_workspace_records_order_code_uidx/i);
    assert.match(migration, /admin_workspace_records_module_key_uidx/i);
  });

  it("enforces module-scoped RLS and least-privilege table grants", () => {
    assert.match(migration, /alter table public\\.admin_workspace_records enable row level security/i);
    for (const operation of ["read", "insert", "update", "delete"]) {
      assert.match(migration, new RegExp("admin_workspace_records_" + operation + "_by_module", "i"));
    }
    assert.match(migration, /revoke all on public\\.admin_workspace_records from anon,authenticated/i);
    assert.doesNotMatch(migration, /grant all on public\\.admin_workspace_records/i);
  });

  it("protects module disablement with a server-side permission check", () => {
    assert.match(migration, /create or replace function public\\.is_workspace_module_enabled/i);
    assert.match(migration, /private\\.has_permission\\(p_module_key \\|\\| '\\.read'\\)/i);
    assert.match(proxy, /is_workspace_module_enabled/);
    assert.match(proxy, /moduleError\\|\\|moduleEnabled!==true/);
  });

  it("keeps order records unique and preserves order history", () => {
    assert.match(migration, /create unique index admin_workspace_records_order_code_uidx/i);
    assert.match(migration, /when 'orders' then false/i);
    assert.match(actions, /if\\(key==="orders"\\)return \\{error:/);
    assert.match(actions, /pricing_record_id/);
    assert.match(actions, /student_id/);
  });

  it("stores banner publication windows and validates date ranges", () => {
    assert.match(actions, /starts_at:startsAt/);
    assert.match(actions, /ends_at:endsAt/);
    assert.match(actions, /تاریخ پایان نمایش نمی‌تواند قبل از تاریخ شروع باشد/);
    assert.match(migration, /r\\.starts_at is null or r\\.starts_at<=now\\(\\)/);
    assert.match(migration, /r\\.ends_at is null or r\\.ends_at>=now\\(\\)/);
    assert.match(bannerComponent, /get_published_workspace_banners/);
  });

  it("returns only published, active-window banner fields to authenticated sessions", () => {
    assert.match(migration, /auth\\.uid\\(\\) is not null and r\\.module_key='banners' and r\\.status='published'/);
    assert.match(migration, /revoke all on function public\\.get_published_workspace_banners\\(text\\) from public, anon/i);
    assert.match(migration, /grant execute on function public\\.get_published_workspace_banners\\(text\\) to authenticated/i);
  });
});
