import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStudentLearningRealtimeEligible } from "../lib/student-learning-realtime.ts";

describe("student learning realtime eligibility", () => {
  it("subscribes for a real student ID, including read-only preview contexts", () => {
    assert.equal(isStudentLearningRealtimeEligible("76888e88-c4c1-41e5-9e26-d4c178f7cee9"), true);
  });

  it("does not subscribe for missing or placeholder student IDs", () => {
    assert.equal(isStudentLearningRealtimeEligible(""), false);
    assert.equal(isStudentLearningRealtimeEligible("preview"), false);
  });
});
