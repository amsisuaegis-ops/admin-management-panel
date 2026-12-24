export function getLearningPathRestoreStatus(status: string): "draft" | null {
  return status === "archived" ? "draft" : null;
}

export function getLearningRoadmapRestoreStatus(status: string): "active" | null {
  return status === "archived" ? "active" : null;
}
