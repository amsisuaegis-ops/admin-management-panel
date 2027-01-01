import { adaptAssignedPathNode, adaptCollectionNode } from "./adapters.ts";
import { buildLearningTree } from "./build-tree.ts";
import { flattenTree, rebuildFromPreorder } from "./flatten-tree.ts";
import { assignedPathPolicy, collectionPolicy } from "./policies.ts";
import { getAncestorIds, getDescendantIds, moveSubtree, reorderSiblings } from "./tree-operations.ts";
import { validateLearningTree } from "./validate-tree.ts";
import type { LearningTreePolicy, LearningTreeSourceNode } from "./types.ts";

export type ManagedTreeRecord = {
  id: string;
  parent_id: string | null;
  node_type: string;
  title: string;
  description?: string | null;
  position: number;
};

export type ManagedTreeModel = "collection" | "assigned-path";

export type ManagedTreeResult<T extends ManagedTreeRecord = ManagedTreeRecord> =
  | { ok: true; nodes: T[] }
  | { ok: false; error: string };

function policyFor(model: ManagedTreeModel): LearningTreePolicy {
  return model === "collection" ? collectionPolicy : assignedPathPolicy;
}

function adaptRecords(records: readonly ManagedTreeRecord[], model: ManagedTreeModel): LearningTreeSourceNode[] {
  return records.map(record => model === "collection"
    ? adaptCollectionNode(record as unknown as Parameters<typeof adaptCollectionNode>[0])
    : adaptAssignedPathNode(record as unknown as Parameters<typeof adaptAssignedPathNode>[0]));
}

function restoreRecords<T extends ManagedTreeRecord>(
  ordered: readonly LearningTreeSourceNode[],
  originals: readonly T[],
): T[] {
  const byId = new Map(originals.map(record => [record.id, record]));
  return ordered.map((node, position) => {
    const original = byId.get(node.id);
    if (!original) throw new Error("Tree operation returned an unknown node.");
    return { ...original, parent_id: node.parentId, position } as T;
  });
}

function firstValidationError(records: readonly ManagedTreeRecord[], model: ManagedTreeModel, requireComplete = true): string | null {
  const policy = policyFor(model);
  const validationPolicy = model === "collection" && !requireComplete
    ? { ...policy, requireChapterPerCourse: false }
    : policy;
  const result = validateLearningTree(adaptRecords(records, model), validationPolicy);
  const first = result.diagnostics.find(item => item.severity === "error");
  if (!first) return null;
  const labels: Record<string, string> = {
    BLANK_ID: "شناسه یک گره خالی است.",
    DUPLICATE_ID: "شناسه گره‌ها باید یکتا باشد.",
    MISSING_PARENT: "والد انتخاب‌شده در ساختار وجود ندارد.",
    ORPHAN_NODE: "یک گره به والد معتبر متصل نیست.",
    CYCLE: "ساختار شامل چرخه است.",
    UNKNOWN_NODE_TYPE: "نوع یکی از گره‌ها در این ساختار مجاز نیست.",
    INVALID_PARENT_CHILD: "نوع والد و فرزند با هم سازگار نیست.",
    INVALID_ROOT: "نوع گره برای قرارگیری در ریشه مجاز نیست.",
    ACTIVITY_HAS_CHILDREN: "فعالیت نمی‌تواند زیرمجموعه داشته باشد.",
    UNREACHABLE_NODE: "یک گره از ریشه درخت قابل دسترسی نیست.",
    COURSE_WITHOUT_CHAPTER: "هر درس مجموعه باید حداقل یک فصل داشته باشد.",
    PARENT_AFTER_CHILD: "والد باید پیش از فرزند در ترتیب درخت قرار بگیرد.",
    INVALID_PREORDER: "ترتیب فعلی درخت معتبر نیست.",
  };
  return labels[first.code] ?? "ساختار درخت آموزشی معتبر نیست.";
}

function canonicalize<T extends ManagedTreeRecord>(
  records: readonly T[],
  model: ManagedTreeModel,
  requireComplete = true,
): ManagedTreeResult<T> {
  const error = firstValidationError(records, model, requireComplete);
  if (error) return { ok: false, error };
  const adapted = adaptRecords(records, model);
  const policy = policyFor(model);
  const buildPolicy = model === "collection" && !requireComplete
    ? { ...policy, requireChapterPerCourse: false }
    : policy;
  const built = buildLearningTree(adapted, buildPolicy);
  if (built.attachedCount !== records.length) {
    return { ok: false, error: "تمام گره‌ها باید به یک ریشه معتبر متصل باشند." };
  }
  try {
    const flattened = flattenTree(built.roots);
    const rebuilt = rebuildFromPreorder(flattened);
    return { ok: true, nodes: restoreRecords(rebuilt, records) };
  } catch {
    return { ok: false, error: "بازسازی ترتیب درخت آموزشی انجام نشد." };
  }
}

export function isLastCollectionChapter(records: readonly ManagedTreeRecord[], nodeId: string): boolean {
  const node = records.find(record => record.id === nodeId);
  return Boolean(node && node.node_type === "chapter" && node.parent_id
    && records.filter(record => record.node_type === "chapter" && record.parent_id === node.parent_id).length <= 1);
}

export function validateManagedTree(
  records: readonly ManagedTreeRecord[],
  model: ManagedTreeModel,
): string | null {
  return firstValidationError(records, model);
}

export function normalizeManagedTree<T extends ManagedTreeRecord>(
  records: readonly T[],
  model: ManagedTreeModel,
): ManagedTreeResult<T> {
  return canonicalize(records, model);
}

export function reorderManagedSiblings<T extends ManagedTreeRecord>(
  records: readonly T[],
  model: ManagedTreeModel,
  parentId: string | null,
  orderedIds: readonly string[],
): ManagedTreeResult<T> {
  const error = firstValidationError(records, model, false);
  if (error) return { ok: false, error };
  try {
    const reordered = reorderSiblings(adaptRecords(records, model), parentId, orderedIds);
    return canonicalize(restoreRecords(reordered, records), model, false);
  } catch {
    return { ok: false, error: "ترتیب جدید باید همه خواهر/برادرها را دقیقاً یک‌بار شامل شود." };
  }
}

const moveErrorLabels: Record<string, string> = {
  CYCLE: "انتقال به خود گره یا یکی از زیرمجموعه‌هایش مجاز نیست.",
  INVALID_PARENT_CHILD: "والد انتخاب‌شده نمی‌تواند این نوع گره را بپذیرد.",
  INVALID_ROOT: "این نوع گره نمی‌تواند در ریشه قرار بگیرد.",
  MISSING_PARENT: "والد مقصد دیگر در ساختار وجود ندارد.",
  UNREACHABLE_NODE: "گره انتخاب‌شده در ساختار فعلی پیدا نشد.",
  INVALID_PREORDER: "ترتیب جدید درخت معتبر نیست.",
  DUPLICATE_ID: "شناسه گره‌ها باید یکتا باشد.",
};

export function moveManagedSubtree<T extends ManagedTreeRecord>(
  records: readonly T[],
  model: ManagedTreeModel,
  nodeId: string,
  destinationParentId: string | null,
  siblingIndex: number,
): ManagedTreeResult<T> {
  const error = firstValidationError(records, model, false);
  if (error) return { ok: false, error };
  const policy = policyFor(model);
  const operationPolicy = model === "collection" ? { ...policy, requireChapterPerCourse: false } : policy;
  const result = moveSubtree(adaptRecords(records, model), nodeId, destinationParentId, siblingIndex, operationPolicy);
  if (!result.ok) {
    const code = result.diagnostics[0]?.code ?? "";
    return { ok: false, error: moveErrorLabels[code] ?? "انتقال زیر‌درخت معتبر نیست." };
  }
  return canonicalize(restoreRecords(result.nodes, records), model, false);
}

export function getManagedNodeRelations(
  records: readonly ManagedTreeRecord[],
  model: ManagedTreeModel,
  nodeId: string,
): { ancestorIds: string[]; descendantIds: string[] } {
  const adapted = adaptRecords(records, model);
  return {
    ancestorIds: getAncestorIds(adapted, nodeId),
    descendantIds: getDescendantIds(adapted, nodeId),
  };
}

export function getManagedParentCandidates<T extends ManagedTreeRecord>(
  records: readonly T[],
  model: ManagedTreeModel,
  nodeId: string,
): T[] {
  const adapted = adaptRecords(records, model);
  const selected = adapted.find(node => node.id === nodeId);
  if (!selected) return [];
  const blocked = new Set([nodeId, ...getDescendantIds(adapted, nodeId)]);
  const allowedTypes = new Set(Object.entries(policyFor(model).parentChild)
    .filter(([, childTypes]) => childTypes.includes(selected.nodeType))
    .map(([parentType]) => parentType));
  return records.filter(record => !blocked.has(record.id) && allowedTypes.has(record.node_type));
}
