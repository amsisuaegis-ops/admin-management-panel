import { diagnostic } from "./diagnostics.ts";
import type { LearningTreeDiagnostic, LearningTreeMoveResult, LearningTreePolicy, LearningTreeSourceNode } from "./types.ts";

export function findNode<T extends LearningTreeSourceNode>(nodes: readonly T[], id: string): T | undefined {
  return nodes.find(node => node.id === id);
}

export function getDescendantIds<T extends LearningTreeSourceNode>(nodes: readonly T[], id: string): string[] {
  const children = new Map<string, T[]>();
  for (const node of nodes) if (node.parentId !== null) {
    const list = children.get(node.parentId) ?? [];
    list.push(node); children.set(node.parentId, list);
  }
  const result: string[] = [];
  const seen = new Set<string>([id]);
  const stack = (children.get(id) ?? []).slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    result.push(node.id);
    stack.push(...(children.get(node.id) ?? []).slice().reverse());
  }
  return result;
}

export function getAncestorIds<T extends LearningTreeSourceNode>(nodes: readonly T[], id: string): string[] {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const result: string[] = [];
  const seen = new Set<string>();
  let current = byId.get(id);
  while (current?.parentId) {
    if (seen.has(current.parentId)) break;
    seen.add(current.parentId);
    result.push(current.parentId);
    current = byId.get(current.parentId);
  }
  return result.reverse();
}

export function moveSubtree<T extends LearningTreeSourceNode>(
  nodes: readonly T[],
  nodeId: string,
  destinationParentId: string | null,
  siblingIndex: number,
  policy: LearningTreePolicy,
): LearningTreeMoveResult<T> {
  const fail = (code: LearningTreeDiagnostic["code"], message: string, parentId?: string | null): LearningTreeMoveResult<T> => ({
    ok: false, nodes: nodes.slice(), movedIds: [],
    diagnostics: [diagnostic(code, message, { nodeId, parentId })],
  });
  const selected = nodes.find(node => node.id === nodeId);
  if (!selected) return fail("UNREACHABLE_NODE", "Selected node does not exist.", destinationParentId);
  const ids = new Set(nodes.map(node => node.id));
  if (ids.size !== nodes.length) return fail("DUPLICATE_ID", "Cannot move a tree containing duplicate identifiers.");
  if (preorder(nodes).length !== nodes.length) return fail("CYCLE", "Cannot move a tree containing cycles or unreachable nodes.");
  if (destinationParentId === nodeId || getDescendantIds(nodes, nodeId).includes(destinationParentId ?? "")) {
    return fail("CYCLE", "A node cannot be moved into itself or one of its descendants.", destinationParentId);
  }
  if (destinationParentId === null) {
    if (!policy.rootTypes.includes(selected.nodeType)) return fail("INVALID_ROOT", "Selected node type cannot be placed at the root.", null);
  } else {
    const parent = nodes.find(node => node.id === destinationParentId);
    if (!parent) return fail("MISSING_PARENT", "Destination parent does not exist.", destinationParentId);
    if (!(policy.parentChild[parent.nodeType] ?? []).includes(selected.nodeType)) {
      return fail("INVALID_PARENT_CHILD", "Destination parent cannot contain the selected node type.", destinationParentId);
    }
  }
  if (!Number.isInteger(siblingIndex) || siblingIndex < 0) return fail("INVALID_PREORDER", "Sibling position must be a non-negative integer.", destinationParentId);

  const subtreeIds = new Set([nodeId, ...getDescendantIds(nodes, nodeId)]);
  const moving = nodes.filter(node => subtreeIds.has(node.id));
  const remainder = nodes.filter(node => !subtreeIds.has(node.id));
  const moved = moving.map(node => node.id === nodeId ? { ...node, parentId: destinationParentId } as T : node);
  const movedRoot = moved.find(node => node.id === nodeId)!;
  const siblings = remainder.filter(node => node.parentId === destinationParentId);
  const insertAt = Math.min(siblingIndex, siblings.length);
  const orderedSiblings = siblings.slice();
  orderedSiblings.splice(insertAt, 0, movedRoot);
  const siblingOrder = new Map(orderedSiblings.map((node, index) => [node.id, index]));
  const withNewParent = remainder.map(node => node.parentId === destinationParentId
    ? ({ ...node, position: siblingOrder.get(node.id)! } as T) : node);
  const positionedMovedRoot = { ...movedRoot, position: insertAt } as T;
  const combined = [...withNewParent, positionedMovedRoot, ...moved.filter(node => node.id !== nodeId)];
  const ordered = preorder(combined);
  if (ordered.length !== combined.length) return fail("INVALID_PREORDER", "Move would produce an invalid or disconnected preorder.", destinationParentId);
  return { ok: true, nodes: ordered, movedIds: moved.map(node => node.id) };
}

function preorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const children = new Map<string | null, T[]>();
  for (const node of nodes) {
    const list = children.get(node.parentId) ?? [];
    list.push(node); children.set(node.parentId, list);
  }
  for (const list of children.values()) list.sort((a, b) => a.position - b.position);
  const result: T[] = [];
  const seen = new Set<string>();
  const stack = (children.get(null) ?? []).slice().reverse();
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.id)) continue;
    seen.add(node.id); result.push(node);
    stack.push(...(children.get(node.id) ?? []).slice().reverse());
  }
  return result;
}

export function reorderSiblings<T extends LearningTreeSourceNode>(
  nodes: readonly T[], parentId: string | null, orderedIds: readonly string[],
): T[] {
  const siblings = nodes.filter(node => node.parentId === parentId);
  if (siblings.length !== orderedIds.length || new Set(orderedIds).size !== orderedIds.length ||
      siblings.some(node => !orderedIds.includes(node.id))) throw new Error("Sibling order must contain every sibling exactly once.");
  const positions = new Map(orderedIds.map((id, index) => [id, index]));
  const reordered = preorder(nodes.map(node => node.parentId === parentId ? { ...node, position: positions.get(node.id)! } as T : node));
  if (reordered.length !== nodes.length) throw new Error("Cannot reorder siblings in a tree containing cycles or unreachable nodes.");
  return reordered;
}
