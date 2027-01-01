import { diagnostic } from "./diagnostics.ts";
import { validateLearningTree } from "./validate-tree.ts";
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
  const ids = new Set(nodes.map(node => node.id));
  if (ids.size !== nodes.length) return fail("DUPLICATE_ID", "Cannot move a tree containing duplicate identifiers.");
  const sourceNodes = preorder(nodes);
  if (sourceNodes.length !== nodes.length) return fail("CYCLE", "Cannot move a tree containing cycles or unreachable nodes.");
  const sourceValidation = validateLearningTree(sourceNodes, policy);
  if (!sourceValidation.valid) {
    const first = sourceValidation.diagnostics[0];
    return fail(first.code, `Cannot move a structurally invalid tree: ${first.message}`, first.parentId);
  }
  const selected = sourceNodes.find(node => node.id === nodeId);
  if (!selected) return fail("UNREACHABLE_NODE", "Selected node does not exist.", destinationParentId);
  if (destinationParentId === nodeId || getDescendantIds(sourceNodes, nodeId).includes(destinationParentId ?? "")) {
    return fail("CYCLE", "A node cannot be moved into itself or one of its descendants.", destinationParentId);
  }
  if (destinationParentId === null) {
    if (!policy.rootTypes.includes(selected.nodeType)) return fail("INVALID_ROOT", "Selected node type cannot be placed at the root.", null);
  } else {
    const parent = sourceNodes.find(node => node.id === destinationParentId);
    if (!parent) return fail("MISSING_PARENT", "Destination parent does not exist.", destinationParentId);
    if (!(policy.parentChild[parent.nodeType] ?? []).includes(selected.nodeType)) {
      return fail("INVALID_PARENT_CHILD", "Destination parent cannot contain the selected node type.", destinationParentId);
    }
  }
  if (!Number.isInteger(siblingIndex) || siblingIndex < 0) return fail("INVALID_PREORDER", "Sibling position must be a non-negative integer.", destinationParentId);

  const subtreeIds = new Set([nodeId, ...getDescendantIds(sourceNodes, nodeId)]);
  const moving = sourceNodes.filter(node => subtreeIds.has(node.id));
  const remainder = sourceNodes.filter(node => !subtreeIds.has(node.id));
  const moved = moving.map(node => node.id === nodeId ? { ...node, parentId: destinationParentId } as T : node);
  const movedRoot = moved.find(node => node.id === nodeId)!;

  // Close the position gap left in the source sibling group when changing parents.
  let normalizedRemainder = remainder;
  if (selected.parentId !== destinationParentId) {
    const sourceSiblings = remainder
      .filter(node => node.parentId === selected.parentId)
      .slice()
      .sort(comparePosition);
    const sourcePositions = new Map(sourceSiblings.map((node, index) => [node.id, index]));
    normalizedRemainder = remainder.map(node => sourcePositions.has(node.id)
      ? ({ ...node, position: sourcePositions.get(node.id)! } as T)
      : node);
  }

  const siblings = normalizedRemainder.filter(node => node.parentId === destinationParentId).slice().sort(comparePosition);
  const insertAt = Math.min(siblingIndex, siblings.length);
  const orderedSiblings = siblings.slice();
  orderedSiblings.splice(insertAt, 0, movedRoot);
  const siblingOrder = new Map(orderedSiblings.map((node, index) => [node.id, index]));
  const withNewParent = normalizedRemainder.map(node => node.parentId === destinationParentId
    ? ({ ...node, position: siblingOrder.get(node.id)! } as T) : node);
  const positionedMovedRoot = { ...movedRoot, position: insertAt } as T;
  const combined = [...withNewParent, positionedMovedRoot, ...moved.filter(node => node.id !== nodeId)];
  const ordered = preorder(combined);
  if (ordered.length !== combined.length) return fail("INVALID_PREORDER", "Move would produce an invalid or disconnected preorder.", destinationParentId);

  const resultValidation = validateLearningTree(ordered, policy);
  if (!resultValidation.valid) {
    const first = resultValidation.diagnostics[0];
    return fail(first.code, `Move would violate tree integrity: ${first.message}`, first.parentId);
  }
  return { ok: true, nodes: ordered, movedIds: moved.map(node => node.id) };
}

function comparePosition<T extends LearningTreeSourceNode>(a: T, b: T): number {
  const ap = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
  const bp = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
  return ap - bp;
}

function preorder<T extends LearningTreeSourceNode>(nodes: readonly T[]): T[] {
  const children = new Map<string | null, T[]>();
  for (const node of nodes) {
    const list = children.get(node.parentId) ?? [];
    list.push(node); children.set(node.parentId, list);
  }
  for (const list of children.values()) list.sort(comparePosition);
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
  const orderedSet = new Set(orderedIds);
  if (siblings.length !== orderedIds.length || orderedSet.size !== orderedIds.length ||
      siblings.some(node => !orderedSet.has(node.id))) throw new Error("Sibling order must contain every sibling exactly once.");
  const positions = new Map(orderedIds.map((id, index) => [id, index]));
  const reordered = preorder(nodes.map(node => node.parentId === parentId ? { ...node, position: positions.get(node.id)! } as T : node));
  if (reordered.length !== nodes.length) throw new Error("Cannot reorder siblings in a tree containing cycles or unreachable nodes.");
  return reordered;
}
