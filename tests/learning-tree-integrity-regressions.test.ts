import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLearningPathHierarchyError } from "../lib/learning-path-hierarchy.ts";
import { getReusableRoadmapStructureError } from "../lib/learning-roadmap-validation.ts";

describe("learning tree integrity regression cases", () => {
  it("rejects duplicate learning-path node IDs", () => {
    assert.match(getLearningPathHierarchyError([
      { id: "same", parent_id: null, node_type: "section" },
      { id: "same", parent_id: null, node_type: "section" },
    ]) ?? "", /تکراری/);
  });

  it("rejects duplicate reusable-roadmap node IDs", () => {
    assert.match(getReusableRoadmapStructureError([
      { id: "course", parent_id: null, node_type: "course" },
      { id: "course", parent_id: null, node_type: "course" },
      { id: "chapter", parent_id: "course", node_type: "chapter" },
    ]) ?? "", /تکراری/);
  });

  it("rejects a reusable-roadmap chapter nested under a chapter", () => {
    assert.match(getReusableRoadmapStructureError([
      { id: "course", parent_id: null, node_type: "course" },
      { id: "chapter-a", parent_id: "course", node_type: "chapter" },
      { id: "chapter-b", parent_id: "chapter-a", node_type: "chapter" },
    ]) ?? "", /زیرمجموعه یک درس/);
  });

  it("rejects a reusable-roadmap lesson nested directly under a course", () => {
    assert.match(getReusableRoadmapStructureError([
      { id: "course", parent_id: null, node_type: "course" },
      { id: "chapter", parent_id: "course", node_type: "chapter" },
      { id: "lesson", parent_id: "course", node_type: "lesson" },
    ]) ?? "", /زیرمجموعه یک فصل/);
  });

  it("rejects blank learning-path node IDs", () => {
    assert.match(getLearningPathHierarchyError([
      { id: " ", parent_id: null, node_type: "section" },
    ]) ?? "", /خالی یا تکراری/);
  });
});
