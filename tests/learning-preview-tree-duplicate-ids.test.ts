import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLearningPreviewTree } from "../lib/learning-preview-tree.ts";

describe("learning preview tree duplicate handling", () => {
  it("surfaces duplicate node IDs as a structure warning without rendering duplicate keys", () => {
    const [tree] = buildLearningPreviewTree([{
      id: "path-1",
      title: "Test path",
      learning_path_nodes: [
        { id: "course", parent_id: null, title: "Course", node_type: "section", position: 0 },
        { id: "course", parent_id: null, title: "Duplicate course", node_type: "section", position: 1 },
      ],
    }]);

    assert.equal(tree.children.length, 2);
    assert.equal(tree.children[0].title, "Course");
    assert.equal(tree.children[1].node_type, "structure-warning");
    assert.equal(tree.children[1].children[0].title, "شناسه تکراری: course");
  });
});
