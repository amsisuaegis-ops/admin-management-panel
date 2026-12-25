import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateLearningPathProgress } from "../lib/learning-path-progress.ts";

describe("learning path progress summary", () => {
  it("does not double-count a parent episode and its child activities", () => {
    const result = calculateLearningPathProgress([
      { id: "course", parent_id: null, node_type: "section", completion_mode: null, target_count: null },
      { id: "chapter", parent_id: "course", node_type: "chapter", completion_mode: null, target_count: null },
      { id: "episode", parent_id: "chapter", node_type: "episode", completion_mode: "checkbox", target_count: null,
        learning_path_progress: [{ student_id: "student-1", is_completed: true, completed_count: 1 }] },
      { id: "task-1", parent_id: "episode", node_type: "task", completion_mode: "checkbox", target_count: null,
        learning_path_progress: [{ student_id: "student-1", is_completed: true, completed_count: 1 }] },
      { id: "task-2", parent_id: "episode", node_type: "task", completion_mode: "checkbox", target_count: null },
    ], "student-1");

    assert.deepEqual(result, { done: 1, total: 2, percent: 50, activities: 2 });
  });

  it("uses counted targets and caps completion at the target", () => {
    const result = calculateLearningPathProgress([
      { id: "practice", parent_id: null, node_type: "practice", completion_mode: "count", target_count: 5,
        learning_path_progress: [{ student_id: "student-1", is_completed: false, completed_count: 8 }] },
    ], "student-1");

    assert.deepEqual(result, { done: 5, total: 5, percent: 100, activities: 1 });
  });

  it("does not include another student's progress", () => {
    const result = calculateLearningPathProgress([
      { id: "video", parent_id: null, node_type: "video", completion_mode: "checkbox", target_count: null,
        learning_path_progress: [{ student_id: "student-2", is_completed: true, completed_count: 1 }] },
    ], "student-1");

    assert.deepEqual(result, { done: 0, total: 1, percent: 0, activities: 1 });
  });

  it("returns zero totals for structural-only paths", () => {
    const result = calculateLearningPathProgress([
      { id: "course", parent_id: null, node_type: "section", completion_mode: null, target_count: null },
      { id: "chapter", parent_id: "course", node_type: "chapter", completion_mode: null, target_count: null },
    ], "student-1");

    assert.deepEqual(result, { done: 0, total: 0, percent: 0, activities: 0 });
  });
});
