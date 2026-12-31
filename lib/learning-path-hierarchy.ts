import { assignedPathPolicy } from "./learning-tree/policies.ts";
import { validateLearningTree } from "./learning-tree/validate-tree.ts";
import { adaptAssignedPathNode } from "./learning-tree/adapters.ts";

export type LearningPathHierarchyNode = {
  id: string;
  parent_id: string | null;
  node_type: string;
};

/**
 * Validates persisted Assigned Learning Path nodes through the shared tree
 * engine while preserving the legacy activity-under-chapter contract.
 * Unknown non-structural types remain compatible as leaf activities here;
 * server actions still enforce their own explicit persisted type allowlist.
 */
export function getLearningPathHierarchyError(
  nodes: LearningPathHierarchyNode[],
): string | null {
  const structuralTypes = new Set(["section", "chapter", "lesson"]);
  const activityTypes = [...new Set(
    nodes.map(node => node.node_type).filter(type => !structuralTypes.has(type)),
  )];
  const allowedTypes = [...assignedPathPolicy.allowedTypes, ...activityTypes];
  const activityChildren = [...new Set([
    ...assignedPathPolicy.parentChild.chapter,
    ...activityTypes,
  ])];
  const compatibilityPolicy = {
    ...assignedPathPolicy,
    allowedTypes,
    parentChild: {
      ...assignedPathPolicy.parentChild,
      chapter: activityChildren,
      lesson: activityChildren,
      ...Object.fromEntries(activityTypes.map(type => [type, []])),
    },
  } as const;

  const adapted = nodes.map((node, position) => adaptAssignedPathNode({
    ...node,
    title: "",
    description: null,
    position,
  }));
  // The legacy validator reported the first error in source order. The shared
  // engine groups diagnostics by validation pass, so restore source ordering
  // before translating its first diagnostic into the persisted API message.
  const result = validateLearningTree(adapted, compatibilityPolicy);
  const first = result.diagnostics
    .slice()
    .sort((a, b) => (a.sourceIndex ?? Number.MAX_SAFE_INTEGER) - (b.sourceIndex ?? Number.MAX_SAFE_INTEGER))[0];
  if (!first) return null;

  switch (first.code) {
    case "BLANK_ID":
    case "DUPLICATE_ID":
      return "شناسه یکی از سرفصل‌ها خالی یا تکراری است.";
    case "INVALID_ROOT":
      return "فقط درس آموزشی می‌تواند در ریشه ساختار قرار بگیرد.";
    case "MISSING_PARENT":
    case "PARENT_AFTER_CHILD":
      return "ابتدا باید مورد والد را در ساختار تعریف کنید.";
    case "INVALID_PARENT_CHILD":
    case "UNKNOWN_NODE_TYPE":
    case "CYCLE":
    case "ACTIVITY_HAS_CHILDREN":
    case "UNREACHABLE_NODE":
      return "ساختار باید به‌ترتیب درس، فصل، بخش و قسمت باشد.";
    default:
      return "ساختار مسیر یادگیری معتبر نیست.";
  }
}
