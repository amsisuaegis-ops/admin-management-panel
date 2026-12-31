import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getManagedNodeRelations,
  isLastCollectionChapter,
  getManagedParentCandidates,
  moveManagedSubtree,
  normalizeManagedTree,
  reorderManagedSiblings,
  validateManagedTree,
  type ManagedTreeRecord,
} from "../lib/learning-tree/manager-operations.ts";

type TestTreeRecord = ManagedTreeRecord & { sourceTag?: string; completion_mode?: string; target_count?: number; unit_label?: string; estimated_minutes?: number; source_roadmap_id?: string; source_roadmap_node_id?: string };

const collection: TestTreeRecord[] = [
  { id: "course-a", parent_id: null, node_type: "course", title: "A", position: 0, sourceTag: "keep-a" },
  { id: "chapter-a", parent_id: "course-a", node_type: "chapter", title: "A1", position: 1, sourceTag: "keep-b" },
  { id: "lesson-a", parent_id: "chapter-a", node_type: "lesson", title: "A1.1", position: 2, sourceTag: "keep-c" },
  { id: "chapter-a2", parent_id: "course-a", node_type: "chapter", title: "A2", position: 3 },
  { id: "course-b", parent_id: null, node_type: "course", title: "B", position: 4 },
  { id: "chapter-b", parent_id: "course-b", node_type: "chapter", title: "B1", position: 5 },
];

const assigned: TestTreeRecord[] = [
  { id: "section", parent_id: null, node_type: "section", title: "Course", position: 0 },
  { id: "chapter", parent_id: "section", node_type: "chapter", title: "Chapter", position: 1 },
  { id: "lesson", parent_id: "chapter", node_type: "lesson", title: "Legacy group", position: 2 },
  { id: "nested-activity", parent_id: "lesson", node_type: "practice", title: "Nested activity", position: 3, completion_mode: "checkbox" },
  { id: "legacy-activity", parent_id: "chapter", node_type: "episode", title: "Legacy direct activity", position: 4, completion_mode: "count", target_count: 7, unit_label: "reps", estimated_minutes: 12, source_roadmap_id: "source-roadmap", source_roadmap_node_id: "source-legacy" },
  { id: "section-2", parent_id: null, node_type: "section", title: "Second", position: 5 },
  { id: "chapter-2", parent_id: "section-2", node_type: "chapter", title: "Second chapter", position: 6 },
];

describe("learning tree manager operations", () => {
  it("normalizes a collection while preserving IDs and metadata", () => {
    const result = normalizeManagedTree(collection, "collection");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.nodes.map(node => node.id), collection.map(node => node.id));
    assert.equal(result.nodes[0].sourceTag, "keep-a");
    assert.deepEqual(result.nodes.map(node => node.position), [0, 1, 2, 3, 4, 5]);
  });

  it("identifies the last chapter so collection edits cannot leave a course empty", () => {
    assert.equal(isLastCollectionChapter(collection, "chapter-a"), false);
    assert.equal(isLastCollectionChapter(collection, "chapter-a2"), false);
    assert.equal(isLastCollectionChapter(collection, "chapter-b"), true);
    assert.equal(isLastCollectionChapter(collection, "course-a"), false);
  });

  it("reorders siblings without moving their descendants", () => {
    const result = reorderManagedSiblings(collection, "collection", null, ["course-b", "course-a"]);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.nodes.map(node => node.id), ["course-b", "chapter-b", "course-a", "chapter-a", "lesson-a", "chapter-a2"]);
    assert.equal(result.nodes.find(node => node.id === "lesson-a")?.parent_id, "chapter-a");
  });

  it("allows intermediate incomplete Collection drafts during edits but blocks final normalization", () => {
    const incomplete: TestTreeRecord[] = [
      { id: "course-a", parent_id: null, node_type: "course", title: "A", position: 0 },
      { id: "course-b", parent_id: null, node_type: "course", title: "B", position: 1 },
      { id: "chapter-b", parent_id: "course-b", node_type: "chapter", title: "B1", position: 2 },
    ];
    const reordered = reorderManagedSiblings(incomplete, "collection", null, ["course-b", "course-a"]);
    assert.equal(reordered.ok, true);
    assert.equal(normalizeManagedTree(incomplete, "collection").ok, false);
  });

  it("rejects duplicate or incomplete sibling orders without changing the source tree", () => {
    const before = structuredClone(collection);
    const duplicate = reorderManagedSiblings(collection, "collection", null, ["course-a", "course-a"]);
    const incomplete = reorderManagedSiblings(collection, "collection", null, ["course-a"]);
    assert.equal(duplicate.ok, false);
    assert.equal(incomplete.ok, false);
    assert.deepEqual(collection, before);
  });

  it("moves a complete collection subtree and retains metadata", () => {
    const result = moveManagedSubtree(collection, "collection", "chapter-a", "course-b", 1);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.nodes.map(node => node.id), ["course-a", "chapter-a2", "course-b", "chapter-b", "chapter-a", "lesson-a"]);
    assert.equal(result.nodes.find(node => node.id === "chapter-a")?.parent_id, "course-b");
    assert.equal(result.nodes.find(node => node.id === "lesson-a")?.parent_id, "chapter-a");
    assert.equal(result.nodes.find(node => node.id === "lesson-a")?.sourceTag, "keep-c");
  });

  it("rejects invalid parent and descendant-cycle moves without mutating source", () => {
    const before = structuredClone(assigned);
    const invalidParent = moveManagedSubtree(assigned, "assigned-path", "lesson", "section", 0);
    assert.equal(invalidParent.ok, false);
    const intoDescendant = moveManagedSubtree(assigned, "assigned-path", "section", "nested-activity", 0);
    assert.equal(intoDescendant.ok, false);
    assert.deepEqual(assigned, before);
  });

  it("preserves legacy activities directly under chapters", () => {
    assert.equal(validateManagedTree(assigned, "assigned-path"), null);
    const result = normalizeManagedTree(assigned, "assigned-path");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.nodes.find(node => node.id === "legacy-activity")?.parent_id, "chapter");
    assert.equal(result.nodes.find(node => node.id === "legacy-activity")?.source_roadmap_node_id, "source-legacy");
  });

  it("moves a legacy direct activity to another valid chapter and preserves source identity", () => {
    const result = moveManagedSubtree(assigned, "assigned-path", "legacy-activity", "chapter-2", 0);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const moved = result.nodes.find(node => node.id === "legacy-activity");
    assert.equal(moved?.parent_id, "chapter-2");
    assert.equal(moved?.source_roadmap_node_id, "source-legacy");
    assert.equal(moved?.source_roadmap_id, "source-roadmap");
    assert.equal(moved?.completion_mode, "count");
    assert.equal(moved?.target_count, 7);
    assert.equal(moved?.unit_label, "reps");
    assert.equal(moved?.estimated_minutes, 12);
    assert.deepEqual(result.nodes.map(node => node.position), [0, 1, 2, 3, 4, 5, 6]);
  });

  it("provides ancestors, descendants and excludes cycle-forming parent choices", () => {
    const relations = getManagedNodeRelations(assigned, "assigned-path", "nested-activity");
    assert.deepEqual(relations.ancestorIds, ["section", "chapter", "lesson"]);
    assert.deepEqual(relations.descendantIds, []);
    const candidates = getManagedParentCandidates(assigned, "assigned-path", "chapter");
    assert.ok(candidates.some(node => node.id === "section"));
    assert.ok(!candidates.some(node => node.id === "chapter" || node.id === "lesson" || node.id === "nested-activity"));
  });

  it("rejects malformed and duplicate records before normalization", () => {
    const malformed = [...collection, { ...collection[0], title: "duplicate" }];
    const result = normalizeManagedTree(malformed, "collection");
    assert.equal(result.ok, false);
    assert.ok(result.ok === false && result.error.length > 0);
  });
});
