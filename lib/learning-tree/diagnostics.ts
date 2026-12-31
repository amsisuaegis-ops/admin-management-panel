import type { LearningTreeDiagnostic, LearningTreeDiagnosticCode } from "./types.ts";

export function diagnostic(
  code: LearningTreeDiagnosticCode,
  message: string,
  details: Omit<LearningTreeDiagnostic, "code" | "message" | "severity"> & { severity?: "error" | "warning" } = {},
): LearningTreeDiagnostic {
  return { code, message, severity: details.severity ?? "error", ...details };
}

export function hasErrors(diagnostics: readonly LearningTreeDiagnostic[]): boolean {
  return diagnostics.some(item => item.severity === "error");
}
