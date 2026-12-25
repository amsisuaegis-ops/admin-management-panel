import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("../supabase/migrations/20261225002000_learning_tree_integrity_guards.sql", import.meta.url),
  "utf8",
);

describe("learning progress write-path migration", () => {
  it("runs the date-validating progress RPC with definer privileges", () => {
    assert.match(
      migration,
      /alter function public\.set_learning_path_progress\(uuid, boolean, integer, text, text\)\s+security definer;/i,
    );
  });

  it("keeps the SECURITY DEFINER RPC unavailable to anonymous and PUBLIC callers", () => {
    assert.match(
      migration,
      /revoke execute on function public\\.set_learning_path_progress\\(uuid, boolean, integer, text, text\\)\\s+from public, anon;/i,
    );
  });

  it("prevents authenticated clients from bypassing the RPC with direct writes", () => {
    assert.match(
      migration,
      /revoke insert, update on table public\.learning_path_progress from authenticated;/i,
    );
  });

  it("also revokes column-level write grants", () => {
    assert.match(
      migration,
      /revoke insert \([\s\S]*?\), update \([\s\S]*?\) on table public\.learning_path_progress from authenticated;/i,
    );
  });

  it("locks the path and student eligibility rows during progress writes", () => {
    assert.match(migration, /for share of n,\\s*lp,\\s*s,\\s*p;/i);
  });

  it("documents the RPC as the only authenticated progress write path", () => {
    assert.match(migration, /learning_path_progress_write_path_hardening/);
  });
});
