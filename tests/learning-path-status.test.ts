import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLearningPathRestoreStatus, getLearningRoadmapRestoreStatus } from "../lib/learning-path-status.ts";

describe("learning archive restoration", () => {
  it("restores archived student programs as drafts, never directly as published", () => {
    assert.equal(getLearningPathRestoreStatus("archived"), "draft");
    assert.equal(getLearningPathRestoreStatus("published"), null);
    assert.equal(getLearningPathRestoreStatus("draft"), null);
  });

  it("restores archived reusable collections as active", () => {
    assert.equal(getLearningRoadmapRestoreStatus("archived"), "active");
    assert.equal(getLearningRoadmapRestoreStatus("active"), null);
  });
});
