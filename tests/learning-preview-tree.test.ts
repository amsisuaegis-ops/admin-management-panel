import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLearningPreviewTree } from "../lib/learning-preview-tree.ts";

const path = (id: string, title: string, nodes: Array<{
  id: string; parent_id: string | null; title: string; node_type: string; position: number;
}>) => ({ id, title, learning_path_nodes: nodes });

describe("learning preview tree", () => {
  it("uses each real program title and never injects a fixed collection name", () => {
    const result = buildLearningPreviewTree([
      path("p1", "زبان", []),
      path("p2", "Course Roadmap", []),
    ]);
    assert.deepEqual(result.map(item => item.title), ["زبان", "Course Roadmap"]);
    assert.ok(result.every(item => item.eyebrow === "برنامه یادگیری"));
  });

  it("builds a data-driven course, chapter, episode tree in saved order", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "ENGLISH", [
        { id: "course", parent_id: null, title: "English", node_type: "section", position: 0 },
        { id: "chapter-2", parent_id: "course", title: "Unit 2", node_type: "chapter", position: 1 },
        { id: "chapter-1", parent_id: "course", title: "Unit 1", node_type: "chapter", position: 0 },
        { id: "episode", parent_id: "chapter-1", title: "Lesson 1", node_type: "episode", position: 0 },
      ]),
    ]);
    assert.equal(result.title, "ENGLISH");
    assert.equal(result.childrenLabel, "دوره");
    assert.equal(result.children[0].eyebrow, "دوره آموزشی");
    assert.deepEqual(result.children[0].children.map(item => item.title), ["Unit 1", "Unit 2"]);
    assert.equal(result.children[0].children[0].children[0].eyebrow, "قسمت");
  });

  it("preserves empty structural nodes as groups rather than completion activities", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Empty course", [
        { id: "course", parent_id: null, title: "Course A", node_type: "section", position: 0 },
      ]),
    ]);
    assert.equal(result.children[0].node_type, "section");
    assert.equal(result.children[0].children.length, 0);
    assert.equal(result.children[0].eyebrow, "دوره آموزشی");
  });

  it("surfaces orphaned or cyclic records instead of silently hiding them", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Broken tree", [
        { id: "orphan", parent_id: "missing", title: "Orphan", node_type: "chapter", position: 0 },
        { id: "cycle-a", parent_id: "cycle-b", title: "A", node_type: "chapter", position: 1 },
        { id: "cycle-b", parent_id: "cycle-a", title: "B", node_type: "chapter", position: 2 },
      ]),
    ]);
    assert.equal(result.children.length, 1);
    assert.equal(result.children[0].eyebrow, "ساختار نیازمند بررسی");
    assert.equal(result.children[0].children.length, 2);
    assert.equal(result.children[0].children[1].children.length, 1);
  });
  it("uses consistent course, chapter, section, and activity labels", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Network+", [
        { id: "course", parent_id: null, title: "Network+", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "course", title: "Chapter 1", node_type: "chapter", position: 0 },
        { id: "section", parent_id: "chapter", title: "Section 1", node_type: "lesson", position: 0 },
        { id: "episode", parent_id: "section", title: "Episode 1", node_type: "episode", position: 0 },
      ]),
    ]);
    const course = result.children[0];
    const chapter = course.children[0];
    const section = chapter.children[0];
    assert.equal(course.eyebrow, "دوره آموزشی");
    assert.equal(course.childrenLabel, "فصل");
    assert.equal(chapter.eyebrow, "فصل");
    assert.equal(chapter.childrenLabel, "بخش");
    assert.equal(section.eyebrow, "بخش آموزشی");
    assert.equal(section.childrenLabel, "قسمت");
    assert.equal(section.children[0].eyebrow, "قسمت");
  });

  it("retains unknown types and invalid roots in the warning branch", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Unknown nodes", [
        { id: "course", parent_id: null, title: "Course", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "course", title: "Chapter", node_type: "chapter", position: 0 },
        { id: "unknown", parent_id: "chapter", title: "Unknown", node_type: "mystery", position: 0 },
        { id: "nested", parent_id: "unknown", title: "Nested", node_type: "task", position: 0 },
        { id: "invalid-root", parent_id: null, title: "Invalid root", node_type: "chapter", position: 1 },
        { id: " ", parent_id: null, title: "Blank ID", node_type: "section", position: 2 },
      ]),
    ]);
    const warning = result.children.find(node => node.node_type === "structure-warning");
    assert.ok(warning);
    assert.equal(warning.children.length, 3);
    const unknown = warning.children.find(node => node.title === "Unknown");
    assert.ok(unknown);
    assert.equal(unknown.children[0].title, "Nested");
    assert.match(unknown.description ?? "", /نوع این مورد/);
    assert.ok(warning.children.some(node => node.title === "Invalid root"));
    assert.ok(warning.children.some(node => node.title === "شناسه خالی یا نامعتبر"));
  });

  it("keeps an activity visible while placing its invalid child in the warning branch", () => {
    const [result] = buildLearningPreviewTree([
      path("p1", "Activity with child", [
        { id: "course", parent_id: null, title: "Course", node_type: "section", position: 0 },
        { id: "chapter", parent_id: "course", title: "Chapter", node_type: "chapter", position: 0 },
        { id: "activity", parent_id: "chapter", title: "Practice", node_type: "practice", position: 0 },
        { id: "invalid-child", parent_id: "activity", title: "Nested item", node_type: "task", position: 0 },
      ]),
    ]);
    const course = result.children.find(node => node.id === "course");
    const chapter = course?.children.find(node => node.id === "chapter");
    assert.ok(chapter);
    assert.equal(chapter.children.length, 1);
    assert.equal(chapter.children[0].id, "activity");
    assert.equal(chapter.children[0].children.length, 0);

    const warning = result.children.find(node => node.node_type === "structure-warning");
    assert.ok(warning);
    assert.equal(warning.children.length, 1);
    assert.equal(warning.children[0].id, "invalid-child");
    assert.match(warning.children[0].description ?? "", /قواعد ساختار آموزشی/);
  });


});
