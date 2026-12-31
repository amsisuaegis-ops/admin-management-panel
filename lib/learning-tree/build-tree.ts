import { diagnostic } from "./diagnostics.ts";
import type { LearningTreeBuildResult, LearningTreeNode, LearningTreePolicy, LearningTreeSourceNode } from "./types.ts";

function compare<T extends LearningTreeSourceNode>(a: T, b: T): number {
  const ap = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
  const bp = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
  return ap - bp;
}

export function buildLearningTree<T extends LearningTreeSourceNode>(
  records: readonly T[],
  policy: LearningTreePolicy,
): LearningTreeBuildResult<T> {
  const diagnostics = [];
  const invalidRecords: T[] = [];
  const firstById = new Map<string, T>();
  const indexById = new Map<string, number>();
  const sourceIndexById = new Map<string, number>();
  records.forEach((record, index) => {
    if (typeof record.id === "string" && record.id.trim() && !sourceIndexById.has(record.id)) {
      sourceIndexById.set(record.id, index);
    }
  });
  const valid: T[] = [];

  records.forEach((record, index) => {
    const id = typeof record.id === "string" ? record.id : "";
    if (!id.trim()) {
      diagnostics.push(diagnostic("BLANK_ID", "Source record has a blank identifier.", { nodeId: record.id, parentId: record.parentId, sourceIndex: index }));
      invalidRecords.push(record);
      return;
    }
    if (firstById.has(id)) {
      diagnostics.push(diagnostic("DUPLICATE_ID", "A duplicate identifier was found; all records using this identifier are excluded from the canonical tree.", { nodeId: id, parentId: record.parentId, sourceIndex: index }));
      const original = firstById.get(id);
      if (original && !invalidRecords.includes(original)) invalidRecords.push(original);
      invalidRecords.push(record);
      return;
    }
    firstById.set(id, record);
    indexById.set(id, index);
    valid.push(record);
    if (record.parentId !== null && sourceIndexById.get(record.parentId) !== undefined && sourceIndexById.get(record.parentId)! > index) {
      diagnostics.push(diagnostic("PARENT_AFTER_CHILD", "Parent appears after its child in the source sequence.", { nodeId: id, parentId: record.parentId, sourceIndex: index }));
    }
    if (!policy.allowedTypes.includes(record.nodeType)) {
      diagnostics.push(diagnostic("UNKNOWN_NODE_TYPE", "Node type is not supported by the selected model.", { nodeId: id, parentId: record.parentId, sourceIndex: index }));
      invalidRecords.push(record);
    }
  });

  const byId = new Map(valid.map(node => [node.id, node]));
  for (const node of valid) {
    if (!byId.has(node.id) || !policy.allowedTypes.includes(node.nodeType)) continue;
    if (node.parentId !== null && !byId.has(node.parentId)) {
      diagnostics.push(diagnostic("MISSING_PARENT", "Referenced parent does not exist.", { nodeId: node.id, parentId: node.parentId, sourceIndex: indexById.get(node.id) }));
      invalidRecords.push(node);
      continue;
    }
    if (node.parentId !== null) {
      const parent = byId.get(node.parentId)!;
      if (!(policy.parentChild[parent.nodeType] ?? []).includes(node.nodeType)) {
        diagnostics.push(diagnostic("INVALID_PARENT_CHILD", "Parent and child types are not valid for this model.", { nodeId: node.id, parentId: node.parentId, sourceIndex: indexById.get(node.id) }));
        invalidRecords.push(node);
        continue;
      }
    }
  }

  const validRoots = valid.filter(node => node.parentId === null && policy.rootTypes.includes(node.nodeType) && policy.allowedTypes.includes(node.nodeType)).sort(compare);
  if (policy.allowMultipleRoots === false) {
    for (const root of validRoots.slice(1)) {
      diagnostics.push(diagnostic("INVALID_ROOT", "This model permits only one root node.", { nodeId: root.id, parentId: null, sourceIndex: indexById.get(root.id) }));
      invalidRecords.push(root);
    }
  }
  for (const node of valid.filter(n => n.parentId === null && !policy.rootTypes.includes(n.nodeType))) {
    diagnostics.push(diagnostic("INVALID_ROOT", "Node type is not permitted at the root.", { nodeId: node.id, parentId: null, sourceIndex: indexById.get(node.id) }));
    invalidRecords.push(node);
  }

  // Detect parent-reference cycles in linear time without recursive traversal.
  const cycleIds = new Set<string>();
  const completed = new Set<string>();
  for (const start of valid) {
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
      current = current.parentId === null ? undefined : byId.get(current.parentId);
    }
    for (const id of chain) completed.add(id);
  }
  for (const id of cycleIds) {
    const node = byId.get(id)!;
    diagnostics.push(diagnostic("CYCLE", "Node belongs to a parent-reference cycle.", { nodeId: id, parentId: node.parentId, sourceIndex: indexById.get(id) }));
    if (!invalidRecords.includes(node)) invalidRecords.push(node);
  }

  if (policy.model === "assigned-path") {
    const parentIdsWithChildren = new Set(valid.flatMap(node => node.parentId === null ? [] : [node.parentId]));
    for (const node of valid) {
      if (["video", "episode", "task", "practice", "reading", "project", "milestone"].includes(node.nodeType) &&
          parentIdsWithChildren.has(node.id)) {
        diagnostics.push(diagnostic("ACTIVITY_HAS_CHILDREN", "Activity nodes cannot contain child nodes.", { nodeId: node.id, parentId: node.parentId, sourceIndex: indexById.get(node.id) }));
        if (!invalidRecords.includes(node)) invalidRecords.push(node);
      }
    }
  }

  const blocked = new Set(invalidRecords.map(node => node.id));
  const reachable = new Set<string>();
  const stack = validRoots.filter(root => !blocked.has(root.id)).slice().reverse();
  const rootChildren = new Map<string, T[]>();
  for (const node of valid) {
    if (node.parentId === null || blocked.has(node.id) || blocked.has(node.parentId ?? "")) continue;
    const parent = byId.get(node.parentId);
    if (!parent || !(policy.parentChild[parent.nodeType] ?? []).includes(node.nodeType)) continue;
    const siblings = rootChildren.get(parent.id) ?? [];
    siblings.push(node);
    rootChildren.set(parent.id, siblings);
  }
  for (const list of rootChildren.values()) list.sort(compare);
  const roots: LearningTreeNode<T>[] = [];
  while (stack.length) {
    const source = stack.pop()!;
    if (reachable.has(source.id)) continue;
    reachable.add(source.id);
    const nodeChildren = (rootChildren.get(source.id) ?? []).filter(child => !blocked.has(child.id));
    const built: LearningTreeNode<T> = {
      id: source.id, sourceId: source.sourceId ?? null, parentId: source.parentId,
      nodeType: source.nodeType, title: source.title, description: source.description ?? null,
      position: source.position, source, children: [],
    };
    // Build with an explicit stack to remain safe for deep input.
    const pending: Array<{ target: LearningTreeNode<T>; source: T }> = nodeChildren.slice().reverse().map(child => ({ target: built, source: child }));
    while (pending.length) {
      const item = pending.pop()!;
      if (reachable.has(item.source.id)) continue;
      reachable.add(item.source.id);
      const childNode: LearningTreeNode<T> = {
        id: item.source.id, sourceId: item.source.sourceId ?? null, parentId: item.source.parentId,
        nodeType: item.source.nodeType, title: item.source.title, description: item.source.description ?? null,
        position: item.source.position, source: item.source, children: [],
      };
      item.target.children.push(childNode);
      const nested = (rootChildren.get(item.source.id) ?? []).filter(child => !blocked.has(child.id)).slice().reverse();
      for (const child of nested) pending.push({ target: childNode, source: child });
    }
    roots.push(built);
  }

  for (const node of valid) {
    if (!reachable.has(node.id) && !blocked.has(node.id)) {
      const code = node.parentId !== null && !byId.has(node.parentId) ? "ORPHAN_NODE" : "UNREACHABLE_NODE";
      diagnostics.push(diagnostic(code, code === "ORPHAN_NODE" ? "Node cannot be attached because its parent is unavailable." : "Node is not reachable from a valid root.", { nodeId: node.id, parentId: node.parentId, sourceIndex: indexById.get(node.id) }));
      invalidRecords.push(node);
    }
  }

  if (policy.model === "collection" && policy.requireChapterPerCourse) {
    for (const root of validRoots) {
      if (!(rootChildren.get(root.id) ?? []).some(child => child.nodeType === "chapter")) {
        diagnostics.push(diagnostic("COURSE_WITHOUT_CHAPTER", "Every collection course must contain at least one chapter.", { nodeId: root.id, parentId: null, sourceIndex: indexById.get(root.id) }));
      }
    }
  }

  return { roots, diagnostics, invalidRecords: [...new Set(invalidRecords)], sourceCount: records.length, attachedCount: reachable.size };
}
