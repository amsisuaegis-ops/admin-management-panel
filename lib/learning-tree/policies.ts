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
  return policy.allowedTypes.includes(nodeType) &&
    !Object.prototype.hasOwnProperty.call(policy.parentChild, nodeType) ||
    (policy.allowedTypes.includes(nodeType) && (policy.parentChild[nodeType]?.length ?? 0) === 0);
}
