import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adaptAssignedPathNode, adaptCollectionNode } from "../lib/learning-tree/adapters.ts";
import { getLearningPathHierarchyError } from "../lib/learning-path-hierarchy.ts";
import { getReusableRoadmapStructureError } from "../lib/learning-roadmap-validation.ts";

describe("shared learning tree integration parity", () => {
  it("keeps Collection course, chapter and lesson semantics", () => {
    const nodes = [
      { id: "course", parent_id: null, node_type: "course" as const },
      { id: "chapter", parent_id: "course", node_type: "chapter" as const },
      { id: "lesson", parent_id: "chapter", node_type: "lesson" as const },
    ];
    assert.equal(getReusableRoadmapStructureError(nodes), null);
    assert.equal(
      getReusableRoadmapStructureError([nodes[0]]),
      "برای ذخیره مجموعه، حداقل یک درس و یک فصل لازم است.",
    );
  });

  it("preserves the Collection course-at-root rule", () => {
    assert.equal(
      getReusableRoadmapStructureError([
        { id: "parent", parent_id: null, node_type: "course" },
        { id: "course", parent_id: "parent", node_type: "course" },
      ]),
      "درس باید در ریشه مجموعه قرار بگیرد.",
    );
  });

  it("preserves Collection hierarchy errors for missing parents and empty courses", () => {
    assert.equal(
      getReusableRoadmapStructureError([
        { id: "course", parent_id: null, node_type: "course" },
        { id: "chapter", parent_id: "missing", node_type: "chapter" },
      ]),
      "ابتدا باید والد هر مورد در ساختار تعریف شود.",
    );
    assert.equal(
      getReusableRoadmapStructureError([
        { id: "course", parent_id: null, node_type: "course" },
        { id: "chapter", parent_id: null, node_type: "chapter" },
      ]),
      "هر فصل باید مستقیماً زیرمجموعه یک درس باشد.",
    );
  });

  it("keeps Assigned Path nested and legacy direct-under-chapter activities valid", () => {
    assert.equal(getLearningPathHierarchyError([
      { id: "section", parent_id: null, node_type: "section" },
      { id: "chapter", parent_id: "section", node_type: "chapter" },
      { id: "lesson", parent_id: "chapter", node_type: "lesson" },
      { id: "nested", parent_id: "lesson", node_type: "practice" },
      { id: "legacy", parent_id: "chapter", node_type: "episode" },
    ]), null);
  });

  it("retains legacy non-structural leaf types while rejecting children under activities", () => {
    assert.equal(getLearningPathHierarchyError([
      { id: "section", parent_id: null, node_type: "section" },
      { id: "chapter", parent_id: "section", node_type: "chapter" },
      { id: "legacy-custom", parent_id: "chapter", node_type: "custom_activity" },
    ]), null);
    assert.notEqual(getLearningPathHierarchyError([
      { id: "section", parent_id: null, node_type: "section" },
      { id: "chapter", parent_id: "section", node_type: "chapter" },
      { id: "legacy-custom", parent_id: "chapter", node_type: "custom_activity" },
      { id: "nested", parent_id: "legacy-custom", node_type: "practice" },
    ]), null);
  });


  it("preserves first-error source ordering for Collection validation", () => {
    assert.equal(
      getReusableRoadmapStructureError([
        { id: "course", parent_id: null, node_type: "course" },
        { id: "missing-parent", parent_id: "missing", node_type: "chapter" },
        { id: "course", parent_id: null, node_type: "course" },
      ]),
      "ابتدا باید والد هر مورد در ساختار تعریف شود.",
    );
  });

  it("preserves first-error source ordering for Assigned Path validation", () => {
    assert.equal(
      getLearningPathHierarchyError([
        { id: "section", parent_id: null, node_type: "section" },
        { id: "missing-parent", parent_id: "missing", node_type: "chapter" },
        { id: "section", parent_id: null, node_type: "section" },
      ]),
      "ابتدا باید مورد والد را در ساختار تعریف کنید.",
    );
  });

  it("preserves adapter identity, parent, ordering and source metadata", () => {
    const collection = adaptCollectionNode({
      id: "lesson", parent_id: "chapter", node_type: "lesson",
      title: "Lesson", description: "Description", position: 4, custom_flag: true,
    });
    const assigned = adaptAssignedPathNode({
      id: "activity", parent_id: "chapter", node_type: "episode",
      title: "Episode", description: null, position: 7,
      source_roadmap_id: "roadmap-id", source_roadmap_node_id: "source-node-id",
      completion_mode: "checkbox",
    });

    assert.equal(collection.id, "lesson");
    assert.equal(collection.parentId, "chapter");
    assert.equal(collection.position, 4);
    assert.equal(collection.custom_flag, true);
    assert.equal(assigned.id, "activity");
    assert.equal(assigned.parentId, "chapter");
    assert.equal(assigned.position, 7);
    assert.equal(assigned.sourceId, "source-node-id");
    assert.equal(assigned.completion_mode, "checkbox");
  });
});
