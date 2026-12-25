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

  const seen = new Map<string, ReusableRoadmapStructureNode>();
  for (const node of nodes) {
    if (!node.id.trim() || seen.has(node.id)) {
      return "شناسه یکی از موارد خالی یا تکراری است.";
    }

    if (node.node_type === "course") {
      if (node.parent_id !== null) {
        return "درس باید در ریشه مجموعه قرار بگیرد.";
      }
    } else {
      if (!node.parent_id) {
        return node.node_type === "chapter"
          ? "هر فصل باید مستقیماً زیرمجموعه یک درس باشد."
          : "هر قسمت باید مستقیماً زیرمجموعه یک فصل باشد.";
      }

      const parent = seen.get(node.parent_id);
      if (!parent) {
        return "ابتدا باید والد هر مورد در ساختار تعریف شود.";
      }

      if (node.node_type === "chapter" && parent.node_type !== "course") {
        return "هر فصل باید مستقیماً زیرمجموعه یک درس باشد.";
      }
      if (node.node_type === "lesson" && parent.node_type !== "chapter") {
        return "هر قسمت باید مستقیماً زیرمجموعه یک فصل باشد.";
      }
    }

    seen.set(node.id, node);
  }

  const courses = nodes.filter(node => node.node_type === "course");
  if (!courses.length) return "مجموعه باید حداقل یک درس در ریشه داشته باشد.";

  const chapterParents = new Set(
    nodes.filter(node => node.node_type === "chapter").map(node => node.parent_id),
  );
  if (courses.some(course => !chapterParents.has(course.id))) {
    return "هر درس باید دست‌کم یک فصل داشته باشد.";
  }

  return null;
}
