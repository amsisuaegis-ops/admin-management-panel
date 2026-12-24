import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getReusableRoadmapStructureError } from "../lib/learning-roadmap-validation.ts";

const node = (id: string, parent_id: string | null, node_type: "course" | "chapter" | "lesson") => ({
  id, parent_id, node_type,
});

describe("reusable learning roadmap validation", () => {
  it("requires at least one course and one chapter", () => {
    assert.match(getReusableRoadmapStructureError([]) ?? "", /حداقل یک درس و یک فصل/);
    assert.match(getReusableRoadmapStructureError([node("c1", null, "course")]) ?? "", /حداقل یک درس و یک فصل/);
    assert.match(getReusableRoadmapStructureError([node("ch1", null, "chapter"), node("ch2", null, "chapter")]) ?? "", /حداقل یک درس در ریشه/);
  });

  it("requires every course to contain a chapter", () => {
    assert.match(getReusableRoadmapStructureError([
      node("c1", null, "course"),
      node("c2", null, "course"),
      node("ch1", "c1", "chapter"),
    ]) ?? "", /هر درس باید دست‌کم یک فصل/);
  });

  it("allows chapters without lessons so content can be completed later", () => {
    assert.equal(getReusableRoadmapStructureError([
      node("c1", null, "course"),
      node("ch1", "c1", "chapter"),
    ]), null);
  });
});
