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

  for (const [i, node] of nodes.entries()) {
    if (!node.id.trim() || first.get(node.id) !== node) continue;
    if (node.parentId === null) {
      if (!policy.rootTypes.includes(node.nodeType)) diagnostics.push(diagnostic("INVALID_ROOT", "Node type is not allowed at root.", { nodeId: node.id, parentId: null, sourceIndex: i }));
    } else {
      const parent = first.get(node.parentId);
      if (!parent) diagnostics.push(diagnostic("MISSING_PARENT", "Parent reference does not exist.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
      else {
        if (!(policy.parentChild[parent.nodeType] ?? []).includes(node.nodeType)) diagnostics.push(diagnostic("INVALID_PARENT_CHILD", "Invalid parent-child type relationship.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
        if ((index.get(node.parentId) ?? Infinity) >= i) diagnostics.push(diagnostic("PARENT_AFTER_CHILD", "Parent must appear before its child in preorder.", { nodeId: node.id, parentId: node.parentId, sourceIndex: i }));
      }
    }
  }
  const cycleIds = new Set<string>();
  const completed = new Set<string>();
  for (const start of first.values()) {
    const chain: string[] = [];
    const positions = new Map<string, number>();
    let current: T | undefined = start;
    while (current && !completed.has(current.id)) {
      if (positions.has(current.id)) {
        for (const id of chain.slice(positions.get(current.id)!)) cycleIds.add(id);
        break;
      }
      positions.set(current.id, chain.length);
      chain.push(current.id);
      current = current.parentId === null ? undefined : first.get(current.parentId);
    }
    for (const id of chain) completed.add(id);
  }
  for (const id of cycleIds) {
    const node = first.get(id)!;
    diagnostics.push(diagnostic("CYCLE", "Parent references contain a cycle.", { nodeId: id, parentId: node.parentId }));
  }
  const childrenByParent = new Map<string, T[]>();
  for (const node of nodes) {
    if (node.parentId === null) continue;
    const children = childrenByParent.get(node.parentId) ?? [];
    children.push(node);
    childrenByParent.set(node.parentId, children);
  }
  if (policy.allowMultipleRoots === false) {
    const roots = nodes.filter(node => node.parentId === null && policy.rootTypes.includes(node.nodeType));
    for (const root of roots.slice(1)) {
      diagnostics.push(diagnostic("INVALID_ROOT", "This model permits only one root node.", { nodeId: root.id, parentId: null }));
    }
  }
  if (policy.model === "collection" && policy.requireChapterPerCourse) {
    for (const course of nodes.filter(n => n.nodeType === "course" && n.parentId === null)) {
      if (!(childrenByParent.get(course.id) ?? []).some(child => child.nodeType === "chapter")) diagnostics.push(diagnostic("COURSE_WITHOUT_CHAPTER", "Every collection course must contain at least one chapter.", { nodeId: course.id }));
    }
  }
  if (policy.model === "assigned-path") {
    const activity = new Set(["video", "episode", "task", "practice", "reading", "project", "milestone"]);
    for (const node of nodes.filter(n => activity.has(n.nodeType))) {
      if (childrenByParent.has(node.id)) diagnostics.push(diagnostic("ACTIVITY_HAS_CHILDREN", "Activity nodes cannot contain children.", { nodeId: node.id }));
    }
  }
  return { valid: !diagnostics.some(item => item.severity === "error"), diagnostics };
}
