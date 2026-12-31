import { adaptCollectionNode } from "./learning-tree/adapters.ts";
import { collectionPolicy } from "./learning-tree/policies.ts";
import { validateLearningTree } from "./learning-tree/validate-tree.ts";

export type ReusableRoadmapStructureNode = {
  id: string;
  parent_id: string | null;
  node_type: "course" | "chapter" | "lesson";
};

export function getReusableRoadmapStructureError(
  nodes: ReusableRoadmapStructureNode[],
): string | null {
  if (nodes.length < 2) {
    return "برای ذخیره مجموعه، حداقل یک درس و یک فصل لازم است.";
  }

  if (!nodes.some(node => node.node_type === "course" && node.parent_id === null)) {
    return "مجموعه باید حداقل یک درس در ریشه داشته باشد.";
  }

  const adapted = nodes.map((node, position) => adaptCollectionNode({
    ...node,
    title: "",
    description: null,
    position,
  }));
  // Preserve the pre-integration validator's first-error-in-source-order
  // behavior even though the shared engine emits diagnostics by validation pass.
  const result = validateLearningTree(adapted, collectionPolicy);
  const first = result.diagnostics
    .slice()
    .sort((a, b) => (a.sourceIndex ?? Number.MAX_SAFE_INTEGER) - (b.sourceIndex ?? Number.MAX_SAFE_INTEGER))[0];
  if (!first) return null;

  switch (first.code) {
    case "BLANK_ID":
    case "DUPLICATE_ID":
      return "شناسه یکی از موارد خالی یا تکراری است.";
    case "INVALID_ROOT":
      if (first.nodeId) {
        const invalid = nodes.find(node => node.id === first.nodeId);
        if (invalid?.node_type === "chapter") return "هر فصل باید مستقیماً زیرمجموعه یک درس باشد.";
        if (invalid?.node_type === "lesson") return "هر قسمت باید مستقیماً زیرمجموعه یک فصل باشد.";
      }
      return "درس باید در ریشه مجموعه قرار بگیرد.";
    case "MISSING_PARENT":
    case "PARENT_AFTER_CHILD":
      if (first.nodeId && nodes.find(node => node.id === first.nodeId)?.node_type === "course") {
        return "درس باید در ریشه مجموعه قرار بگیرد.";
      }
      return "ابتدا باید والد هر مورد در ساختار تعریف شود.";
    case "INVALID_PARENT_CHILD":
      if (first.nodeId) {
        const invalid = nodes.find(node => node.id === first.nodeId);
        if (invalid?.node_type === "course") return "درس باید در ریشه مجموعه قرار بگیرد.";
        if (invalid?.node_type === "chapter") return "هر فصل باید مستقیماً زیرمجموعه یک درس باشد.";
        if (invalid?.node_type === "lesson") return "هر قسمت باید مستقیماً زیرمجموعه یک فصل باشد.";
      }
      return "ساختار درس، فصل و قسمت معتبر نیست.";
    case "COURSE_WITHOUT_CHAPTER":
      return "هر درس باید دست‌کم یک فصل داشته باشد.";
    case "CYCLE":
    case "UNREACHABLE_NODE":
      return "ساختار درس، فصل و قسمت معتبر نیست.";
    default:
      return "ساختار مجموعه آموزشی معتبر نیست.";
  }
}
