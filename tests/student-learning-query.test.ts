import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STUDENT_LEARNING_PREVIEW_SELECT } from "../lib/student-learning-query.ts";

describe("read-only student learning preview query", () => {
  it("loads the hierarchy fields needed to render the preview", () => {
    for (const field of [
      "id", "title", "description", "category", "starts_on", "ends_on",
      "learning_path_nodes(id,parent_id,title,description,node_type,position,is_archived)",
    ]) {
      assert.ok(STUDENT_LEARNING_PREVIEW_SELECT.includes(field), `missing ${field}`);
    }
  });

  it("does not load progress rows for read-only previews", () => {
    assert.doesNotMatch(STUDENT_LEARNING_PREVIEW_SELECT, /learning_path_progress/);
    assert.doesNotMatch(STUDENT_LEARNING_PREVIEW_SELECT, /completed_count|is_completed/);
  });
});
