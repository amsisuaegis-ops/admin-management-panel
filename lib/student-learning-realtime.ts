/**
 * Realtime is scoped to a real student ID. Read-only mode is deliberately not
 * part of this predicate: manager previews must receive the same live updates
 * while remaining unable to write student progress.
 */
export function isStudentLearningRealtimeEligible(studentId: string): boolean {
  return studentId.length > 0 && studentId !== "preview";
}
