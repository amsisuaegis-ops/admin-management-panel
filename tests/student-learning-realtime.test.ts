import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getStudentLearningRealtimePathFilters,
  isStudentLearningRealtimeEligible,
  matchesStudentLearningRealtimeDelete,
} from "../lib/student-learning-realtime.ts";

describe("student learning realtime eligibility", () => {
  it("subscribes for a real student ID, including read-only preview contexts", () => {
    assert.equal(isStudentLearningRealtimeEligible("76888e88-c4c1-41e5-9e26-d4c178f7cee9"), true);
  });

  it("does not subscribe for missing or placeholder student IDs", () => {
    assert.equal(isStudentLearningRealtimeEligible(""), false);
    assert.equal(isStudentLearningRealtimeEligible("preview"), false);
  });
});

describe("student learning realtime path filters", () => {
  it("subscribes to node and progress changes for each assigned path", () => {
    assert.deepEqual(
      getStudentLearningRealtimePathFilters(["path-b", "path-a"]),
      [
        { table: "learning_path_nodes", filter: "path_id=eq.path-a" },
        { table: "learning_path_progress", filter: "path_id=eq.path-a" },
        { table: "learning_path_nodes", filter: "path_id=eq.path-b" },
        { table: "learning_path_progress", filter: "path_id=eq.path-b" },
      ],
    );
  });

  it("deduplicates path IDs and ignores empty values", () => {
    assert.deepEqual(
      getStudentLearningRealtimePathFilters(["path-a", "", "path-a"]),
      [
        { table: "learning_path_nodes", filter: "path_id=eq.path-a" },
        { table: "learning_path_progress", filter: "path_id=eq.path-a" },
      ],
    );
  });
});

describe("student learning realtime delete scoping", () => {
  it("accepts deletes belonging to an assigned path", () => {
    assert.equal(
      matchesStudentLearningRealtimeDelete({ path_id: "path-a" }, "path_id", ["path-a", "path-b"]),
      true,
    );
  });

  it("accepts deletes belonging to the current student", () => {
    assert.equal(
      matchesStudentLearningRealtimeDelete({ student_id: "student-a" }, "student_id", ["student-a"]),
      true,
    );
  });

  it("ignores deletes outside the assigned scope or without old-row data", () => {
    assert.equal(
      matchesStudentLearningRealtimeDelete({ path_id: "path-z" }, "path_id", ["path-a"]),
      false,
    );
    assert.equal(matchesStudentLearningRealtimeDelete({}, "path_id", ["path-a"]), false);
    assert.equal(matchesStudentLearningRealtimeDelete(null, "path_id", ["path-a"]), false);
  });
});
