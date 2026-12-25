import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLearningPreviewVisibleNodeParents } from "../lib/learning-preview-tree.ts";

describe("visible learning tree node index", () => {
  it("includes only unique nodes reachable from the path root", () => {
    const parents = getLearningPreviewVisibleNodeParents([{
      id: "path-1",
      title: "Path",
      learning_path_nodes: [
        { id: "course", parent_id: null, title: "Course", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "course", title: "Chapter", node_type: "chapter", position: 0 },
        { id: "activity", parent_id: "chapter", title: "Activity", node_type: "task", position: 0 },
        { id: "orphan", parent_id: "missing", title: "Orphan", node_type: "task", position: 1 },
        { id: "cycle-a", parent_id: "cycle-b", title: "A", node_type: "chapter", position: 2 },
        { id: "cycle-b", parent_id: "cycle-a", title: "B", node_type: "chapter", position: 3 },
        { id: "activity", parent_id: "chapter", title: "Duplicate activity", node_type: "task", position: 4 },
      ],
    }]).get("path-1")!;

    assert.equal(parents.get("course"), null);
    assert.equal(parents.get("chapter"), "course");
    assert.equal(parents.get("activity"), "chapter");
    assert.equal(parents.has("orphan"), false);
    assert.equal(parents.has("cycle-a"), false);
    assert.equal(parents.has("cycle-b"), false);
    assert.equal(parents.size, 3);
  });

  it("hides invalid parent types, invalid roots, and activities that contain children", () => {
    const parents = getLearningPreviewVisibleNodeParents([{
      id: "path-2",
      title: "Malformed path",
      learning_path_nodes: [
        { id: "section", parent_id: null, title: "Section", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "section", title: "Chapter", node_type: "chapter", position: 1 },
        { id: "activity-parent", parent_id: "chapter", title: "Activity with child", node_type: "task", position: 2 },
        { id: "nested-activity", parent_id: "activity-parent", title: "Nested activity", node_type: "practice", position: 3 },
        { id: "wrong-parent", parent_id: "section", title: "Wrong parent", node_type: "lesson", position: 4 },
        { id: "invalid-root", parent_id: null, title: "Invalid root", node_type: "chapter", position: 5 },
      ],
    }]).get("path-2")!;

    assert.equal(parents.get("section"), null);
    assert.equal(parents.get("chapter"), "section");
    assert.equal(parents.has("activity-parent"), false);
    assert.equal(parents.has("nested-activity"), false);
    assert.equal(parents.has("wrong-parent"), false);
    assert.equal(parents.has("invalid-root"), false);
  });
  });
});
