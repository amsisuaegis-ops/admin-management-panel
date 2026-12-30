import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLearningPreviewExpandableNodeIds } from "../lib/learning-preview-tree.ts";

describe("learning preview expansion index", () => {
  it("includes the path root and every non-empty structural group, but excludes activities and warnings", () => {
    const ids = getLearningPreviewExpandableNodeIds([{
      id: "path-1",
      title: "Network+",
      learning_path_nodes: [
        { id: "course", parent_id: null, title: "Network+", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "course", title: "Chapter 1", node_type: "chapter", position: 0 },
        { id: "section", parent_id: "chapter", title: "Section 1", node_type: "lesson", position: 0 },
        { id: "episode", parent_id: "section", title: "Episode 1", node_type: "episode", position: 0 },
        { id: "empty-chapter", parent_id: "course", title: "Empty chapter", node_type: "chapter", position: 1 },
        { id: "orphan", parent_id: "missing", title: "Orphan", node_type: "chapter", position: 2 },
      ],
    }, {
      id: "path-empty",
      title: "Empty path",
      learning_path_nodes: [],
    }]);

    assert.deepEqual(ids, ["path-1", "course", "chapter", "section"]);
    assert.equal(new Set(ids).size, ids.length);
  });
});
