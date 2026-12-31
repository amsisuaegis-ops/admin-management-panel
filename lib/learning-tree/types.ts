export type LearningTreeModel = "collection" | "assigned-path";

export type LearningTreeSourceNode = {
  id: string;
  parentId: string | null;
  nodeType: string;
  title: string;
  description?: string | null;
  position: number;
  sourceId?: string | null;
  [metadata: string]: unknown;
};

export type LearningTreeNode<T extends LearningTreeSourceNode = LearningTreeSourceNode> = {
  id: string;
  sourceId: string | null;
  parentId: string | null;
  nodeType: string;
  title: string;
  description: string | null;
  position: number;
  source: T;
  children: LearningTreeNode<T>[];
};

export type LearningTreeDiagnosticCode =
  | "BLANK_ID" | "DUPLICATE_ID" | "MISSING_PARENT" | "ORPHAN_NODE"
  | "CYCLE" | "UNKNOWN_NODE_TYPE" | "INVALID_PARENT_CHILD"
  | "INVALID_ROOT" | "ACTIVITY_HAS_CHILDREN" | "UNREACHABLE_NODE"
  | "COURSE_WITHOUT_CHAPTER" | "PARENT_AFTER_CHILD" | "INVALID_PREORDER";

export type LearningTreeDiagnostic = {
  code: LearningTreeDiagnosticCode;
  severity: "error" | "warning";
  nodeId?: string;
  parentId?: string | null;
  message: string;
  sourceIndex?: number;
};

export type LearningTreeValidationResult = {
  valid: boolean;
  diagnostics: LearningTreeDiagnostic[];
};

export type LearningTreeBuildResult<T extends LearningTreeSourceNode = LearningTreeSourceNode> = {
  roots: LearningTreeNode<T>[];
  diagnostics: LearningTreeDiagnostic[];
  invalidRecords: T[];
  sourceCount: number;
  attachedCount: number;
};

export type LearningTreeMoveResult<T extends LearningTreeSourceNode = LearningTreeSourceNode> =
  | { ok: true; nodes: T[]; movedIds: string[] }
  | { ok: false; nodes: T[]; movedIds: []; diagnostics: LearningTreeDiagnostic[] };

export type LearningTreePolicy = {
  model: LearningTreeModel;
  rootTypes: readonly string[];
  allowedTypes: readonly string[];
  parentChild: Readonly<Record<string, readonly string[]>>;
  requireChapterPerCourse?: boolean;
  allowMultipleRoots?: boolean;
};
