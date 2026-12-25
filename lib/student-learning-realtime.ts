/**
 * Realtime is scoped to a real student ID. Read-only mode is deliberately not
 * part of this predicate: manager previews must receive the same live updates
 * while remaining unable to write student progress.
 */
export function isStudentLearningRealtimeEligible(studentId: string): boolean {
  return studentId.length > 0 && studentId !== "preview";
}

export type StudentLearningRealtimeTable = "learning_path_nodes" | "learning_path_progress";

export function getStudentLearningRealtimePathFilters(pathIds: string[]): Array<{
  table: StudentLearningRealtimeTable;
  filter: string;
}> {
  return [...new Set(pathIds.filter(Boolean))].sort().flatMap(pathId => [
    { table: "learning_path_nodes" as const, filter: `path_id=eq.${pathId}` },
    { table: "learning_path_progress" as const, filter: `path_id=eq.${pathId}` },
  ]);
}

/**
 * DELETE events cannot be filtered by Supabase Realtime. Scope their old-row
 * payload locally after REPLICA IDENTITY FULL has made the scope column available.
 */
export function matchesStudentLearningRealtimeDelete(
  oldRecord: unknown,
  scopeKey: "path_id" | "student_id",
  expectedValues: string[],
): boolean {
  if (!oldRecord || typeof oldRecord !== "object") return false;
  const value = (oldRecord as Record<string, unknown>)[scopeKey];
  return typeof value === "string" && expectedValues.includes(value);
}
