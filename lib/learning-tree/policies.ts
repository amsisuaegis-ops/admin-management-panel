import type { LearningTreePolicy } from "./types.ts";

export const collectionPolicy: LearningTreePolicy = {
  model: "collection",
  rootTypes: ["course"],
  allowedTypes: ["course", "chapter", "lesson"],
  parentChild: { course: ["chapter"], chapter: ["lesson"], lesson: [] },
  requireChapterPerCourse: true,
  allowMultipleRoots: true,
};

export const assignedPathPolicy: LearningTreePolicy = {
  model: "assigned-path",
  rootTypes: ["section"],
  allowedTypes: ["section", "chapter", "lesson", "video", "episode", "task", "practice", "reading", "project", "milestone"],
  parentChild: {
    section: ["chapter"],
    chapter: ["lesson", "video", "episode", "task", "practice", "reading", "project", "milestone"],
    lesson: ["video", "episode", "task", "practice", "reading", "project", "milestone"],
    video: [], episode: [], task: [], practice: [], reading: [], project: [], milestone: [],
  },
  allowMultipleRoots: true,
};

export function isActivityType(nodeType: string, policy: LearningTreePolicy): boolean {
  if (policy.model !== "assigned-path") return false;
  return ["video", "episode", "task", "practice", "reading", "project", "milestone"].includes(nodeType);
}
