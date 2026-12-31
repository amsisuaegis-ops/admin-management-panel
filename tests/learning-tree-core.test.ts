import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adaptAssignedPathNode, adaptCollectionNode, assignedPathPolicy, buildLearningTree,
  collectionPolicy, findNode, flattenTree, getAncestorIds, getDescendantIds,
  moveSubtree, rebuildFromPreorder, reorderSiblings, toPreorder, validateLearningTree,
  type LearningTreeSourceNode,
} from "../lib/learning-tree/index.ts";

const n = (id: string, parentId: string | null, nodeType: string, position = 0, extra: Record<string, unknown> = {}): LearningTreeSourceNode =>
  ({ id, parentId, nodeType, title: id, position, ...extra });

describe("learning tree core construction and model policies", () => {
  it("builds empty, single-root, multi-root, nested, ordered and deep structures", () => {
    assert.equal(buildLearningTree([], assignedPathPolicy).roots.length, 0);
    const single = buildLearningTree([n("s", null, "section")], assignedPathPolicy);
    assert.equal(single.roots[0].id, "s");
    const multi = buildLearningTree([n("s2", null, "section", 2), n("s1", null, "section", 1)], assignedPathPolicy);
    assert.deepEqual(multi.roots.map(x => x.id), ["s1", "s2"]);
    const nested = [n("s", null, "section"), n("c", "s", "chapter"), n("l", "c", "lesson"), n("a", "l", "task")];
    const tree = buildLearningTree(nested, assignedPathPolicy);
    assert.equal(tree.attachedCount, 4);
    assert.equal(tree.roots[0].children[0].children[0].children[0].id, "a");
    const deep = [n("s", null, "section")];
    let parent = "s";
    for (let i = 0; i < 1200; i++) { const id = `node-${i}`; deep.push(n(id, parent, i === 1199 ? "task" : "chapter")); parent = id; }
    // Deep invalid hierarchy remains bounded and is diagnosed without recursive overflow.
    assert.ok(buildLearningTree(deep, assignedPathPolicy).diagnostics.length > 0);
  });

  it("keeps Collection lesson and Assigned Path lesson semantics separate", () => {
    const collection = [n("course", null, "course"), n("chapter", "course", "chapter"), n("lesson", "chapter", "lesson")];
    const assigned = [n("section", null, "section"), n("chapter", "section", "chapter"), n("lesson", "chapter", "lesson"), n("activity", "lesson", "episode")];
    assert.equal(validateLearningTree(collection, collectionPolicy).valid, true);
    assert.equal(validateLearningTree(assigned, assignedPathPolicy).valid, true);
    assert.equal(buildLearningTree(collection, collectionPolicy).roots[0].children[0].children[0].nodeType, "lesson");
    assert.equal(buildLearningTree(assigned, assignedPathPolicy).roots[0].children[0].children[0].nodeType, "lesson");
  });

  it("supports legacy activities directly below chapters", () => {
    const nodes = [n("s", null, "section"), n("c", "s", "chapter"), n("a", "c", "practice")];
    assert.equal(validateLearningTree(nodes, assignedPathPolicy).valid, true);
    assert.equal(buildLearningTree(nodes, assignedPathPolicy).attachedCount, 3);
  });

  it("enforces the single-root policy when configured", () => {
    const policy = { ...assignedPathPolicy, allowMultipleRoots: false };
    const nodes = [n("first", null, "section"), n("second", null, "section")];
    assert.equal(validateLearningTree(nodes, policy).valid, false);
    const built = buildLearningTree(nodes, policy);
    assert.ok(built.diagnostics.some(item => item.code === "INVALID_ROOT"));
    assert.equal(built.roots.length, 1);
  });

  it("retains source metadata and source identity through adapters", () => {
    const collection = adaptCollectionNode({ id: "l", parent_id: "c", node_type: "lesson", title: "Lesson", position: 2, custom: "keep" });
    const assigned = adaptAssignedPathNode({ id: "ep", parent_id: "ch", node_type: "episode", title: "Episode", position: 1, source_roadmap_node_id: "source-ep", completion_mode: "checkbox" });
    assert.equal(collection.parentId, "c");
    assert.equal(collection.custom, "keep");
    assert.equal(assigned.sourceId, "source-ep");
    assert.equal(assigned.completion_mode, "checkbox");
  });

  it("reports duplicate, blank, missing-parent, unknown, invalid-root and disconnected records", () => {
    const records = [n(" ", null, "section"), n("dup", null, "section"), n("dup", null, "section"), n("orphan", "missing", "chapter"), n("bad", null, "chapter"), n("unknown", null, "mystery")];
    const result = buildLearningTree(records, assignedPathPolicy);
    const codes = result.diagnostics.map(d => d.code);
    for (const code of ["BLANK_ID", "DUPLICATE_ID", "MISSING_PARENT", "INVALID_ROOT", "UNKNOWN_NODE_TYPE"] as const) assert.ok(codes.includes(code), code);
    assert.equal(result.sourceCount, records.length);
    assert.ok(result.invalidRecords.length >= 5);
  });

  it("detects cycles without recursion and invalid parent-child relationships", () => {
    const result = buildLearningTree([n("a", "b", "chapter"), n("b", "a", "chapter")], assignedPathPolicy);
    assert.ok(result.diagnostics.some(d => d.code === "CYCLE"));
    assert.ok(result.diagnostics.some(d => d.code === "INVALID_PARENT_CHILD"));
  });

  it("excludes invalid activity parents that contain children", () => {
    const records = [
      n("section", null, "section"),
      n("chapter", "section", "chapter"),
      n("activity", "chapter", "task"),
      n("nested", "activity", "episode"),
    ];
    const result = buildLearningTree(records, assignedPathPolicy);
    assert.ok(result.diagnostics.some(item => item.code === "ACTIVITY_HAS_CHILDREN"));
    assert.ok(result.invalidRecords.some(item => item.id === "activity"));
    assert.equal(result.roots[0].children[0].children.length, 0);
    assert.equal(result.attachedCount, 2);
  });

  it("enforces the collection course chapter requirement", () => {
    const result = validateLearningTree([n("course", null, "course")], collectionPolicy);
    assert.ok(result.diagnostics.some(d => d.code === "COURSE_WITHOUT_CHAPTER"));
  });
});

describe("learning tree operations", () => {
  const flat = [n("s", null, "section", 0), n("c1", "s", "chapter", 0), n("l1", "c1", "lesson", 0), n("a1", "l1", "task", 0, { sourceId: "origin" }), n("c2", "s", "chapter", 1)];
  it("supports lookup, ancestors and descendants", () => {
    assert.equal(findNode(flat, "l1")?.id, "l1");
    assert.deepEqual(getAncestorIds(flat, "a1"), ["s", "c1", "l1"]);
    assert.deepEqual(getDescendantIds(flat, "c1"), ["l1", "a1"]);
  });

  it("flattens, serializes preorder and rebuilds without loss", () => {
    const built = buildLearningTree(flat, assignedPathPolicy);
    assert.deepEqual(flattenTree(built.roots).map(x => x.id), flat.map(x => x.id));
    assert.deepEqual(toPreorder(flat).map(x => x.id), flat.map(x => x.id));
    assert.deepEqual(rebuildFromPreorder(flat).map(x => x.id), flat.map(x => x.id));
  });

  it("moves a leaf and preserves original input", () => {
    const before = structuredClone(flat);
    const result = moveSubtree(flat, "a1", "c2", 0, assignedPathPolicy);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.nodes.find(x => x.id === "a1")?.parentId, "c2");
      assert.deepEqual(result.movedIds, ["a1"]);
    }
    assert.deepEqual(flat, before);
  });

  it("moves a complete subtree between parents and preserves metadata and IDs", () => {
    const result = moveSubtree(flat, "c1", "s", 1, assignedPathPolicy);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.movedIds, ["c1", "l1", "a1"]);
      assert.equal(result.nodes.find(x => x.id === "a1")?.sourceId, "origin");
      assert.deepEqual(result.nodes.map(x => x.id), ["s", "c2", "c1", "l1", "a1"]);
    }
  });

  it("rejects moves that would violate the Collection course chapter invariant", () => {
    const collection = [
      n("course-a", null, "course", 0),
      n("chapter-a", "course-a", "chapter", 0),
      n("course-b", null, "course", 1),
      n("chapter-b", "course-b", "chapter", 0),
    ];
    const before = structuredClone(collection);
    const result = moveSubtree(collection, "chapter-a", "course-b", 1, collectionPolicy);
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.diagnostics.some(item => item.code === "COURSE_WITHOUT_CHAPTER"));
    assert.deepEqual(collection, before);
  });

  it("rejects a move when the input tree already violates model relationships", () => {
    const invalid = [n("s", null, "section"), n("lesson", "s", "lesson")];
    const result = moveSubtree(invalid, "lesson", "s", 0, assignedPathPolicy);
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.diagnostics.some(item => item.code === "INVALID_PARENT_CHILD"));
  });

  it("compacts source sibling positions after moving a node to another parent", () => {
    const nodes = [
      n("s", null, "section"), n("c1", "s", "chapter"), n("l1", "c1", "lesson", 0),
      n("l2", "c1", "lesson", 1), n("c2", "s", "chapter", 1),
    ];
    const result = moveSubtree(nodes, "l1", "c2", 0, assignedPathPolicy);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.nodes.find(node => node.id === "l2")?.position, 0);
      assert.equal(result.nodes.find(node => node.id === "l1")?.position, 0);
    }
  });

  it("normalizes unordered source records before moving a subtree", () => {
    const unordered = flat.slice().reverse();
    const result = moveSubtree(unordered, "a1", "c2", 0, assignedPathPolicy);
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.nodes.map(node => node.id), ["s", "c1", "l1", "c2", "a1"]);
  });

  it("rejects descendant, invalid-parent, missing-parent and cyclic moves atomically", () => {
    const before = structuredClone(flat);
    const intoDescendant = moveSubtree(flat, "c1", "a1", 0, assignedPathPolicy);
    assert.equal(intoDescendant.ok, false);
    const invalidParent = moveSubtree(flat, "c1", "l1", 0, assignedPathPolicy);
    assert.equal(invalidParent.ok, false);
    const missingParent = moveSubtree(flat, "c1", "absent", 0, assignedPathPolicy);
    assert.equal(missingParent.ok, false);
    assert.deepEqual(flat, before);
  });

  it("reorders siblings deterministically", () => {
    const result = reorderSiblings(flat, "s", ["c2", "c1"]);
    assert.deepEqual(result.map(x => x.id), ["s", "c2", "c1", "l1", "a1"]);
  });
});
