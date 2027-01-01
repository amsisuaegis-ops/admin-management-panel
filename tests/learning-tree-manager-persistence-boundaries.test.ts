import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { getStudentLearningRealtimePathFilters, isStudentLearningRealtimeEligible, matchesStudentLearningRealtimeDelete } from "../lib/student-learning-realtime.ts";

const assignedActions = readFileSync(new URL("../app/learning-paths/actions.ts", import.meta.url), "utf8");
const roadmapActions = readFileSync(new URL("../app/learning-paths/roadmap-actions.ts", import.meta.url), "utf8");
const assignedMigration = readFileSync(new URL("../supabase/migrations/20261223110558_learning_hub_editable_lessons.sql", import.meta.url), "utf8");
const roadmapMigration = readFileSync(new URL("../supabase/migrations/20261225050000_approved_learning_roadmap_revisions.sql", import.meta.url), "utf8");
const concurrencyMigration = readFileSync(new URL("../supabase/migrations/20261231040000_learning_tree_optimistic_concurrency.sql", import.meta.url), "utf8");
const learningPage = readFileSync(new URL("../app/learning-paths/page.tsx", import.meta.url), "utf8");
const learningManager = readFileSync(new URL("../components/learning-paths/learning-paths-manager.tsx", import.meta.url), "utf8");

describe("learning tree manager persistence boundaries", () => {
  it("keeps Assigned Path hierarchy validation and writes behind the authorized RPC", () => {
    assert.ok(assignedActions.includes("getLearningPathHierarchyError"));
    assert.ok(assignedActions.includes("db.rpc(rpcName, rpcArgs)"));
    assert.ok(assignedMigration.includes("private.has_permission('learning_paths.update')"));
    assert.ok(assignedMigration.includes("from public.learning_paths where id = p_path_id for update"));
    assert.ok(assignedMigration.includes("learning_path_nodes_have_progress"));
  });

  it("keeps Collection submission and approval behind manager-authorized transactional RPCs", () => {
    assert.ok(roadmapActions.includes('db.rpc("submit_learning_roadmap_revision"'));
    assert.ok(roadmapActions.includes('db.rpc("approve_learning_roadmap_revision"'));
    assert.ok(roadmapMigration.includes("private.has_permission('learning_paths.update')"));
    assert.ok(roadmapMigration.includes("from public.learning_roadmaps"));
    assert.ok(roadmapMigration.includes("perform 1 from public.learning_roadmaps"));
    assert.ok(roadmapMigration.includes("for update"));
    assert.ok(roadmapMigration.includes("for update\n  loop"));
  });

  it("requires the exact persisted Assigned Path version inside the locked RPC", () => {
    assert.ok(learningPage.includes("created_at,updated_at,students("));
    assert.ok(assignedActions.includes("p_expected_updated_at: expectedUpdatedAt"));
    assert.ok(assignedActions.includes("learning_path_stale_version"));
    assert.ok(concurrencyMigration.includes("drop function if exists public.update_learning_path(uuid, text, text, text, date, date, jsonb)"));
    assert.ok(concurrencyMigration.includes("p_expected_updated_at timestamptz"));
    assert.ok(concurrencyMigration.includes("select student_id, status, updated_at into v_student_id, v_status, v_updated_at"));
    assert.ok(concurrencyMigration.includes("if p_expected_updated_at is null or p_expected_updated_at is distinct from v_updated_at"));
    assert.ok(concurrencyMigration.includes("grant execute on function public.update_learning_path(uuid, text, text, text, date, date, jsonb, timestamptz) to authenticated"));
  });

  it("requires the current approved Collection revision before submitting a new revision", () => {
    assert.ok(learningPage.includes('eq("status", "approved").order("revision_number", { ascending: false })'));
    assert.ok(roadmapActions.includes("p_expected_revision_id: expectedRevisionId || null"));
    assert.ok(roadmapActions.includes("learning_roadmap_stale_revision"));
    assert.ok(concurrencyMigration.includes("drop function if exists public.submit_learning_roadmap_revision(uuid, text, text, jsonb)"));
    assert.ok(concurrencyMigration.includes("p_expected_revision_id uuid"));
    assert.ok(concurrencyMigration.includes("where roadmap_id = v_roadmap_id and status = 'approved'"));
    assert.ok(concurrencyMigration.includes("if v_current_revision_id is distinct from p_expected_revision_id"));
    assert.ok(concurrencyMigration.includes("grant execute on function public.submit_learning_roadmap_revision(uuid, uuid, text, text, jsonb) to authenticated"));
  });

  it("acquires the pending revision lock before the roadmap lock to avoid approval/submission deadlocks", () => {
    const pendingLock = concurrencyMigration.indexOf("from public.learning_roadmap_revisions\n     where roadmap_id = p_roadmap_id and status = 'pending'\n     for update");
    const roadmapLock = concurrencyMigration.indexOf("from public.learning_roadmaps\n     where id = p_roadmap_id and status = 'active'\n     for update");
    assert.ok(pendingLock >= 0);
    assert.ok(roadmapLock > pendingLock);
    assert.ok(roadmapActions.includes("learning_roadmap_pending_revision_exists"));
  });

  it("keeps archived source nodes out of the active editor and preserves them in storage", () => {
    assert.ok(learningManager.includes("(path.learning_path_nodes ?? []).filter(node => !node.is_archived)"));
    assert.ok(learningManager.includes("const activePathNodes = pathNodes.filter(node => !node.is_archived)"));
    assert.ok(concurrencyMigration.includes("not old_node.is_archived and not (old_node.id = any(v_ids))"));
    assert.ok(concurrencyMigration.includes("not is_archived and not (id = any(v_ids))"));
  });

  it("does not introduce direct client-table persistence for manager tree edits", () => {
    assert.ok(!assignedActions.includes('.from("learning_path_nodes").insert'));
    assert.ok(!assignedActions.includes('.from("learning_path_nodes").update'));
    assert.ok(!roadmapActions.includes('.from("learning_roadmap_nodes").insert'));
    assert.ok(!roadmapActions.includes('.from("learning_roadmap_nodes").update'));
  });
});


const realtimeHelpers = readFileSync(new URL("../lib/student-learning-realtime.ts", import.meta.url), "utf8");

describe("student learning Realtime scope", () => {
  it("subscribes only to non-preview student identities", () => {
    assert.ok(realtimeHelpers.includes('studentId.length > 0 && studentId !== "preview"'));
  });

  it("deduplicates and deterministically scopes node and progress subscriptions by assigned path", () => {
    assert.ok(realtimeHelpers.includes('[...new Set(pathIds.filter(Boolean))].sort()'));
    assert.ok(realtimeHelpers.includes('table: "learning_path_nodes"'));
    assert.ok(realtimeHelpers.includes('table: "learning_path_progress"'));
    assert.ok(realtimeHelpers.includes('filter: `path_id=eq.${pathId}`'));
  });

  it("fails closed when locally scoping unfilterable DELETE events", () => {
    assert.ok(realtimeHelpers.includes('if (!oldRecord || typeof oldRecord !== "object") return false'));
    assert.ok(realtimeHelpers.includes('typeof value === "string" && expectedValues.includes(value)'));
  });

  it("keeps read-only student previews subscribed without enabling progress writes", () => {
    const studentView = readFileSync(new URL("../components/student-portal/student-learning.tsx", import.meta.url), "utf8");
    assert.ok(studentView.includes("// Read-only manager previews must stay live too; readOnly disables progress writes, not subscriptions."));
    assert.ok(studentView.includes("if (!isStudentLearningRealtimeEligible(studentId)) return;"));
    assert.ok(studentView.includes("if (pending || readOnly) return;"));
  });
});


describe("student learning Realtime helper behavior", () => {
  it("rejects empty and preview identities while accepting a real student ID", () => {
    assert.equal(isStudentLearningRealtimeEligible(""), false);
    assert.equal(isStudentLearningRealtimeEligible("preview"), false);
    assert.equal(isStudentLearningRealtimeEligible("student-123"), true);
  });

  it("returns stable, deduplicated node and progress filters for non-empty path IDs", () => {
    assert.deepEqual(getStudentLearningRealtimePathFilters(["path-b", "", "path-a", "path-b"]), [
      { table: "learning_path_nodes", filter: "path_id=eq.path-a" },
      { table: "learning_path_progress", filter: "path_id=eq.path-a" },
      { table: "learning_path_nodes", filter: "path_id=eq.path-b" },
      { table: "learning_path_progress", filter: "path_id=eq.path-b" },
    ]);
  });

  it("matches DELETE rows only when the requested scope value is present and expected", () => {
    assert.equal(matchesStudentLearningRealtimeDelete({ path_id: "path-a" }, "path_id", ["path-a"]), true);
    assert.equal(matchesStudentLearningRealtimeDelete({ path_id: "path-b" }, "path_id", ["path-a"]), false);
    assert.equal(matchesStudentLearningRealtimeDelete({ path_id: 12 }, "path_id", ["12"]), false);
    assert.equal(matchesStudentLearningRealtimeDelete(null, "path_id", ["path-a"]), false);
    assert.equal(matchesStudentLearningRealtimeDelete({}, "path_id", ["path-a"]), false);
  });
});
