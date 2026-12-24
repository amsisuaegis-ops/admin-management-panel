import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLearningPreviewTree } from "../lib/learning-preview-tree.ts";

const path = (id: string, title: string, nodes: Array<{
  id: string; parent_id: string | null; title: string; node_type: string; position: number;
}>) => ({ id, title, learning_path_nodes: nodes });

describe("learning preview tree", () => {
  it("uses each real program title and never injects a fixed collection name", () => {
    const result = buildLearningPreviewTree([
      path("p1", "زبان", []),
      path("p2", "Course Roadmap", []),
    ]);
    assert.deepEqual(result.map(item => item.title), ["زبان", "Course Roadmap"]);
    assert.ok(result.every(item => item.eyebrow === "برنامه یادگیری"));
  });

  it("builds a data-driven course, chapter, episode tree in saved order", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "ENGLISH", [
        { id: "course", parent_id: null, title: "English", node_type: "section", position: 0 },
        { id: "chapter-2", parent_id: "course", title: "Unit 2", node_type: "chapter", position: 1 },
        { id: "chapter-1", parent_id: "course", title: "Unit 1", node_type: "chapter", position: 0 },
        { id: "episode", parent_id: "chapter-1", title: "Lesson 1", node_type: "episode", position: 0 },
      ]),
    ]);
    assert.equal(result.title, "ENGLISH");
    assert.equal(result.childrenLabel, "درس");
    assert.equal(result.children[0].eyebrow, "درس آموزشی");
    assert.deepEqual(result.children[0].children.map(item => item.title), ["Unit 1", "Unit 2"]);
    assert.equal(result.children[0].children[0].children[0].eyebrow, "قسمت آموزشی");
  });

  it("preserves empty structural nodes as groups rather than completion activities", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Empty course", [
        { id: "course", parent_id: null, title: "Course A", node_type: "section", position: 0 },
      ]),
    ]);
    assert.equal(result.children[0].node_type, "section");
    assert.equal(result.children[0].children.length, 0);
    assert.equal(result.children[0].eyebrow, "درس آموزشی");
  });

  it("surfaces orphaned or cyclic records instead of silently hiding them", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Broken tree", [
        { id: "orphan", parent_id: "missing", title: "Orphan", node_type: "chapter", position: 0 },
        { id: "cycle-a", parent_id: "cycle-b", title: "A", node_type: "chapter", position: 1 },
        { id: "cycle-b", parent_id: "cycle-a", title: "B", node_type: "chapter", position: 2 },
      ]),
    ]);
    assert.equal(result.children.length, 1);
    assert.equal(result.children[0].eyebrow, "ساختار نیازمند بررسی");
    assert.equal(result.children[0].children.length, 2);
    assert.equal(result.children[0].children[1].children.length, 1);
  });
});
