import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getLearningPathHierarchyError } from "../lib/learning-path-hierarchy.ts";

const node = (id: string, parent_id: string | null, node_type: string) => ({
  id,
  parent_id,
  node_type,
});

describe("learning path hierarchy validation", () => {
  it("accepts a course, chapter, lesson, and nested activity", () => {
    assert.equal(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("chapter", "course", "chapter"),
        node("lesson", "chapter", "lesson"),
        node("activity", "lesson", "practice"),
      ]),
      null,
    );
  });

  it("accepts a completable episode directly under a chapter", () => {
    assert.equal(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("chapter", "course", "chapter"),
        node("episode", "chapter", "episode"),
      ]),
      null,
    );
  });

  it("keeps legacy activities directly under chapters valid", () => {
    assert.equal(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("chapter", "course", "chapter"),
        node("activity", "chapter", "task"),
      ]),
      null,
    );
  });

  it("rejects a chapter at the root", () => {
    assert.match(
      getLearningPathHierarchyError([node("chapter", null, "chapter")]) ?? "",
      /ریشه/,
    );
  });

  it("rejects a lesson directly under a course", () => {
    assert.match(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("lesson", "course", "lesson"),
      ]) ?? "",
      /درس، فصل، بخش و قسمت/,
    );
  });

  it("rejects an activity under another activity", () => {
    assert.match(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("chapter", "course", "chapter"),
        node("task", "chapter", "task"),
        node("nested", "task", "practice"),
      ]) ?? "",
      /درس، فصل، بخش و قسمت/,
    );
  });

  it("requires parents to appear before their children", () => {
    assert.match(
      getLearningPathHierarchyError([
        node("chapter", "course", "chapter"),
        node("course", null, "section"),
      ]) ?? "",
      /والد/,
    );
  });

  it("rejects duplicate and blank identifiers", () => {
    assert.match(
      getLearningPathHierarchyError([
        node("course", null, "section"),
        node("course", null, "section"),
      ]) ?? "",
      /خالی یا تکراری/,
    );
    assert.match(
      getLearningPathHierarchyError([node(" ", null, "section")]) ?? "",
      /خالی یا تکراری/,
    );
  });
});
