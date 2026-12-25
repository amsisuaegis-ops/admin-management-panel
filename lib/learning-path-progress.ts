export type LearningProgressNode = {
  id: string;
  parent_id: string | null;
  node_type: string;
  completion_mode: string | null;
  target_count: number | null;
  learning_path_progress?: {
    student_id: string;
    is_completed: boolean;
    completed_count: number;
  }[];
};

export type LearningProgressSummary = {
  done: number;
  total: number;
  percent: number;
  activities: number;
};

/**
 * Counts only terminal, trackable nodes. Structural groups and parent activities
 * (for example an episode that contains child tasks) must not be double-counted.
 */
export function calculateLearningPathProgress(
  nodes: LearningProgressNode[],
  studentId: string,
): LearningProgressSummary {
  const parentIds = new Set(
    nodes.map(node => node.parent_id).filter((id): id is string => id !== null),
  );
  const leaves = nodes.filter(node =>
    !["chapter", "section", "lesson"].includes(node.node_type) &&
    !parentIds.has(node.id),
  );

  let total = 0;
  let done = 0;

  for (const node of leaves) {
    const state = node.learning_path_progress?.find(
      item => item.student_id === studentId,
    );
    if (node.completion_mode === "count") {
      const target = Number.isInteger(node.target_count)
        ? Math.max(0, node.target_count ?? 0)
        : 0;
      total += target;
      done += Math.min(
        Math.max(0, state?.completed_count ?? 0),
        target,
      );
    } else {
      total += 1;
      done += state?.is_completed ? 1 : 0;
    }
  }

  return {
    done,
    total,
    percent: total ? Math.round(done / total * 100) : 0,
    activities: leaves.length,
  };
}
