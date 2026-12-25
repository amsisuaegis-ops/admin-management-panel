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
});
