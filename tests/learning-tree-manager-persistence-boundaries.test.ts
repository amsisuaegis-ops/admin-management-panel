import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const assignedActions = readFileSync(new URL("../app/learning-paths/actions.ts", import.meta.url), "utf8");
const roadmapActions = readFileSync(new URL("../app/learning-paths/roadmap-actions.ts", import.meta.url), "utf8");
const assignedMigration = readFileSync(new URL("../supabase/migrations/20261223110558_learning_hub_editable_lessons.sql", import.meta.url), "utf8");
const roadmapMigration = readFileSync(new URL("../supabase/migrations/20261225050000_approved_learning_roadmap_revisions.sql", import.meta.url), "utf8");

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

  it("does not introduce direct client-table persistence for manager tree edits", () => {
    assert.ok(!assignedActions.includes('.from("learning_path_nodes").insert'));
    assert.ok(!assignedActions.includes('.from("learning_path_nodes").update'));
    assert.ok(!roadmapActions.includes('.from("learning_roadmap_nodes").insert'));
    assert.ok(!roadmapActions.includes('.from("learning_roadmap_nodes").update'));
  });
});
