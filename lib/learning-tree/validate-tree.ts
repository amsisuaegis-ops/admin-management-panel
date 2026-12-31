import { diagnostic } from "./diagnostics.ts";
import type { LearningTreePolicy, LearningTreeSourceNode, LearningTreeValidationResult } from "./types.ts";

export function validateLearningTree<T extends LearningTreeSourceNode>(
  nodes: readonly T[], policy: LearningTreePolicy,
): LearningTreeValidationResult {
  const diagnostics = [];
  const first = new Map<string, T>();
  const index = new Map<string, number>();
  nodes.forEach((node, i) => {
    if (!node.id.trim()) diagnostics.push(diagnostic("BLANK_ID", "Node identifier must not be blank.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
    else if (first.has(node.id)) diagnostics.push(diagnostic("DUPLICATE_ID", "Node identifier must be unique.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
    else { first.set(node.id, node); index.set(node.id, i); }
    if (!policy.allowedTypes.includes(node.nodeType)) diagnostics.push(diagnostic("UNKNOWN_NODE_TYPE", "Node type is unknown for this model.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
  });
  const positions = new Map(nodes.map((node, i) => [node.id, i]));
  for (const [i, node] of nodes.entries()) {
    if (!node.id.trim() || first.get(node.id) !== node) continue;
    if (node.parentId === null) {
      if (!policy.rootTypes.includes(node.nodeType)) diagnostics.push(diagnostic("INVALID_ROOT", "Node type is not allowed at root.", { nodeId: node.id, parentId: null, sourceIndex: i }));
    } else {
      const parent = first.get(node.parentId);
      if (!parent) diagnostics.push(diagnostic("MISSING_PARENT", "Parent reference does not exist.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
      else {
        if (!(policy.parentChild[parent.nodeType] ?? []).includes(node.nodeType)) diagnostics.push(diagnostic("INVALID_PARENT_CHILD", "Invalid parent-child type relationship.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
        if ((positions.get(node.parentId) ?? Infinity) >= i) diagnostics.push(diagnostic("PARENT_AFTER_CHILD", "Parent must appear before its child in preorder.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
      }
    }
  }
  const ids = new Set(nodes.map(node => node.id));
  for (const node of nodes) {
    const seen = new Set<string>([node.id]);
    let current = node;
    while (current.parentId !== null && ids.has(current.parentId)) {
      if (seen.has(current.parentId)) {
        diagnostics.push(diagnostic("CYCLE", "Parent references contain a cycle.", { nodeId: node.id, parentId: current.parentId }));
        break;
      }
      seen.add(current.parentId);
      const parent = first.get(current.parentId);
      if (!parent) break;
      current = parent;
    }
  }
  if (policy.model === "collection" && policy.requireChapterPerCourse) {
    for (const course of nodes.filter(n => n.nodeType === "course" && n.parentId === null)) {
      if (!nodes.some(n => n.parentId === course.id && n.nodeType === "chapter")) diagnostics.push(diagnostic("COURSE_WITHOUT_CHAPTER", "Every collection course must contain at least one chapter.", { nodeId: course.id }));
    }
  }
  if (policy.model === "assigned-path") {
    const activity = new Set(["video", "episode", "task", "practice", "reading", "project", "milestone"]);
    for (const node of nodes.filter(n => activity.has(n.nodeType))) {
      if (nodes.some(child => child.parentId === node.id)) diagnostics.push(diagnostic("ACTIVITY_HAS_CHILDREN", "Activity nodes cannot contain children.", { nodeId: node.id }));
    }
  }
  return { valid: !diagnostics.some(item => item.severity === "error"), diagnostics };
}
