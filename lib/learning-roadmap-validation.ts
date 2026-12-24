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

  const courses = nodes.filter(node => node.node_type === "course" && node.parent_id === null);
  if (!courses.length) return "مجموعه باید حداقل یک درس در ریشه داشته باشد.";

  const chapterParents = new Set(
    nodes.filter(node => node.node_type === "chapter" && node.parent_id).map(node => node.parent_id),
  );
  if (courses.some(course => !chapterParents.has(course.id))) {
    return "هر درس باید دست‌کم یک فصل داشته باشد.";
  }

  return null;
}
