import type { LearningTreeNode, LearningTreeSourceNode } from "./types.ts";

export function flattenTree<T extends LearningTreeSourceNode>(roots: readonly LearningTreeNode<T>[]): T[] {
  const result: T[] = [];
  const stack = roots.slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    result.push(node.source);
    for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
  }
  return result;
}

export function toPreorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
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
  const result: T[] = [];
  const stack = roots.slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    result.push(node);
    const nested = (children.get(node.id) ?? []).slice().reverse();
    stack.push(...nested);
  }
  return result.length === byId.size ? result : result;
}

export function rebuildFromPreorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const ordered = toPreorder(nodes);
  if (ordered.length !== nodes.length) throw new Error("Cannot rebuild preorder: one or more nodes are unreachable or identifiers are duplicated.");
  return ordered;
}
