import type { LearningTreeNode, LearningTreeSourceNode } from "./types.ts";

export function flattenTree<T extends LearningTreeSourceNode>(roots: readonly LearningTreeNode<T>[]): T[] {
  const result: T[] = [];
  const seen = new Set<string>();
  const stack = roots.slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.id)) throw new Error("Cannot flatten tree: duplicate node or cycle detected.");
    seen.add(node.id);
    result.push(node.source);
    for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
  }
  return result;
}

export function toPreorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  if (byId.size !== nodes.length) throw new Error("Cannot create preorder: duplicate node identifiers were found.");
  const children = new Map<string, T[]>();
  const roots: T[] = [];
  for (const node of nodes) {
    if (node.parentId === null) roots.push(node);
    else {
      const list = children.get(node.parentId) ?? [];
      list.push(node);
      children.set(node.parentId, list);
    }
  }
  for (const siblings of children.values()) {
    siblings.sort((a, b) => {
      const ap = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
      const bp = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
      return ap - bp;
    });
  }
  roots.sort((a, b) => a.position - b.position);
  const result: T[] = [];
  const seen = new Set<string>();
  const stack = roots.slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.id)) throw new Error("Cannot create preorder: a cycle or repeated reference was found.");
    seen.add(node.id);
    result.push(node);
    const nested = (children.get(node.id) ?? []).slice().reverse();
    stack.push(...nested);
  }
  if (result.length !== nodes.length) throw new Error("Cannot create preorder: one or more nodes are unreachable.");
  return result;
}

export function rebuildFromPreorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const ordered = toPreorder(nodes);
  if (ordered.length !== nodes.length) throw new Error("Cannot rebuild preorder: one or more nodes are unreachable.");
  return ordered;
}
