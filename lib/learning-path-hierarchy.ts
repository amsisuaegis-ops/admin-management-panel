export type LearningPathHierarchyNode = {
  id: string;
  parent_id: string | null;
  node_type: string;
};

/**
 * Validates a persisted learning tree in parent-before-child order.
 * Supported shape: section -> chapter -> lesson -> activity,
 * while legacy activities directly under a chapter remain valid.
 */
export function getLearningPathHierarchyError(
  nodes: LearningPathHierarchyNode[],
): string | null {
  const seen = new Map<string, LearningPathHierarchyNode>();

  for (const node of nodes) {
    if (!node.id.trim() || seen.has(node.id)) {
      return "شناسه یکی از سرفصل‌ها خالی یا تکراری است.";
    }

    if (node.parent_id === null) {
      if (node.node_type !== "section") {
        return "فقط درس آموزشی می‌تواند در ریشه ساختار قرار بگیرد.";
      }
      seen.set(node.id, node);
      continue;
    }

    const parent = seen.get(node.parent_id);
    if (!parent) {
      return "ابتدا باید مورد والد را در ساختار تعریف کنید.";
    }

    const validParent =
      (node.node_type === "chapter" && parent.node_type === "section") ||
      (node.node_type === "lesson" && parent.node_type === "chapter") ||
      (!["section", "chapter", "lesson"].includes(node.node_type) &&
        ["chapter", "lesson"].includes(parent.node_type));

    if (!validParent) {
      return "ساختار باید به‌ترتیب درس، فصل، بخش و قسمت باشد.";
    }

    seen.set(node.id, node);
  }

  return null;
}
