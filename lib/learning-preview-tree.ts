import { adaptAssignedPathNode } from "./learning-tree/adapters.ts";
import { assignedPathPolicy } from "./learning-tree/policies.ts";
import { buildLearningTree } from "./learning-tree/build-tree.ts";
import type { LearningTreeNode } from "./learning-tree/types.ts";

export type LearningPreviewSourceNode = {
  id: string;
  parent_id: string | null;
  title: string;
  description?: string | null;
  node_type: string;
  position: number;
};

export type LearningPreviewPath = {
  id: string;
  title: string;
  description?: string | null;
  learning_path_nodes: LearningPreviewSourceNode[];
};

export type LearningPreviewTreeNode = {
  id: string;
  parent_id: string | null;
  title: string;
  description?: string;
  node_type: string;
  eyebrow: string;
  childrenLabel: string;
  children: LearningPreviewTreeNode[];
};

const nodeLabels: Record<string, string> = {
  section: "دوره آموزشی",
  chapter: "فصل",
  lesson: "بخش آموزشی",
  episode: "قسمت",
  video: "ویدئو",
  task: "فعالیت",
  practice: "تمرین",
  reading: "مطالعه",
  project: "پروژه",
  milestone: "مرحله",
};

const pluralNodeLabels: Record<string, string> = {
  section: "دوره",
  chapter: "فصل",
  lesson: "بخش",
  episode: "قسمت",
  video: "ویدئو",
  task: "فعالیت",
  practice: "تمرین",
  reading: "مطالعه",
  project: "پروژه",
  milestone: "مرحله",
};

const groupNodeTypes = new Set(["section", "chapter", "lesson"]);
const activityNodeTypes = new Set(["video", "episode", "task", "practice", "reading", "project", "milestone"]);

function compareNodes(a: LearningPreviewSourceNode, b: LearningPreviewSourceNode): number {
  const aPosition = Number.isFinite(a.position) ? a.position : Number.MAX_SAFE_INTEGER;
  const bPosition = Number.isFinite(b.position) ? b.position : Number.MAX_SAFE_INTEGER;
  return aPosition - bPosition || a.title.localeCompare(b.title, "fa") || a.id.localeCompare(b.id);
}

function getChildrenLabel(children: LearningPreviewTreeNode[], isRoot = false): string {
  if (!children.length) return isRoot ? "دوره" : "زیرشاخه";
  const firstType = children[0].node_type;
  return children.every(child => child.node_type === firstType)
    ? pluralNodeLabels[firstType] ?? "زیرشاخه"
    : "زیرشاخه";
}

function toPreviewNode(node: LearningTreeNode): LearningPreviewTreeNode {
  const children = node.children.map(toPreviewNode);
  return {
    id: node.id,
    parent_id: node.parentId,
    title: node.title,
    description: node.description ?? undefined,
    node_type: node.nodeType,
    eyebrow: nodeLabels[node.nodeType] ?? "مورد آموزشی",
    childrenLabel: getChildrenLabel(children),
    children,
  };
}

/**
 * Builds the display tree from the shared Assigned Learning Path engine.
 * The first occurrence of a duplicate ID remains eligible for the canonical
 * tree, matching the legacy preview; duplicate and blank-ID records remain
 * visible in the warning branch instead of being silently discarded.
 */
export function buildLearningPreviewTree(paths: LearningPreviewPath[]): LearningPreviewTreeNode[] {
  return paths.map(path => {
    const sourceNodes = path.learning_path_nodes ?? [];
    const seenIds = new Set<string>();
    const uniqueNodes: LearningPreviewSourceNode[] = [];
    const duplicateNodes: LearningPreviewSourceNode[] = [];
    const invalidIdNodes: LearningPreviewSourceNode[] = [];

    for (const node of sourceNodes) {
      const normalizedId = typeof node.id === "string" ? node.id.trim() : "";
      if (!normalizedId) {
        invalidIdNodes.push(node);
      } else if (seenIds.has(normalizedId)) {
        duplicateNodes.push(node);
      } else {
        seenIds.add(normalizedId);
        uniqueNodes.push(node);
      }
    }

    const sourceById = new Map(uniqueNodes.map(node => [node.id, node] as const));
    const orderedNodes = uniqueNodes.slice().sort(compareNodes);
    // Keep the activity itself in the canonical tree, but detach its invalid
    // children for the engine build so those children can be shown in the
    // warning branch without hiding the valid activity (legacy preview parity).
    const adaptedNodes = orderedNodes.map(node => {
      const parent = node.parent_id === null ? undefined : sourceById.get(node.parent_id);
      return adaptAssignedPathNode(
        parent && activityNodeTypes.has(parent.node_type) ? { ...node, parent_id: null } : node,
      );
    });
    const built = buildLearningTree(adaptedNodes, assignedPathPolicy);
    const visibleIds = new Set<string>();
    const pending = built.roots.slice();
    while (pending.length) {
      const current = pending.pop()!;
      if (visibleIds.has(current.id)) continue;
      visibleIds.add(current.id);
      pending.push(...current.children);
    }

    const children = built.roots.map(toPreviewNode);
    const orphanedNodes = uniqueNodes
      .filter(node => !visibleIds.has(node.id))
      .sort(compareNodes);
    const orphanIds = new Set(orphanedNodes.map(node => node.id));
    const childrenByParent = new Map<string | null, LearningPreviewSourceNode[]>();
    for (const node of uniqueNodes) {
      const siblings = childrenByParent.get(node.parent_id) ?? [];
      siblings.push(node);
      childrenByParent.set(node.parent_id, siblings);
    }
    for (const siblings of childrenByParent.values()) siblings.sort(compareNodes);

    const warningVisited = new Set<string>();
    const buildWarningNode = (node: LearningPreviewSourceNode): LearningPreviewTreeNode => {
      warningVisited.add(node.id);
      const nested = (childrenByParent.get(node.id) ?? [])
        .filter(child => !warningVisited.has(child.id))
        .map(buildWarningNode);
      const missingParent = node.parent_id !== null && !sourceById.has(node.parent_id);
      const unknownType = !groupNodeTypes.has(node.node_type) &&
        !assignedPathPolicy.allowedTypes.includes(node.node_type);
      const reason = missingParent
        ? "والد این مورد در همین مسیر پیدا نشد."
        : unknownType
          ? "نوع این مورد در مدل آموزشی تعریف نشده است."
          : "جایگاه والد و فرزند با قواعد ساختار آموزشی سازگار نیست یا در چرخه قرار گرفته است.";
      return {
        id: node.id,
        parent_id: node.parent_id,
        title: node.title || "بدون عنوان",
        description: [node.description, reason].filter(Boolean).join(" "),
        node_type: node.node_type,
        eyebrow: nodeLabels[node.node_type] ?? "نوع ناشناخته",
        childrenLabel: getChildrenLabel(nested),
        children: nested,
      };
    };

    const warningChildren: LearningPreviewTreeNode[] = [];
    const warningRoots = orphanedNodes.filter(node =>
      node.parent_id === null || !orphanIds.has(node.parent_id) || visibleIds.has(node.parent_id),
    );
    for (const node of warningRoots) {
      if (!warningVisited.has(node.id)) warningChildren.push(buildWarningNode(node));
    }
    // A cycle has no natural root. Start from each remaining node once.
    for (const node of orphanedNodes) {
      if (!warningVisited.has(node.id)) warningChildren.push(buildWarningNode(node));
    }

    duplicateNodes.forEach((node, index) => {
      warningChildren.push({
        id: `${path.id}:duplicate:${index}`,
        parent_id: null,
        title: `شناسه تکراری: ${node.id}`,
        description: `مورد «${node.title}» شناسه‌ای دارد که در همین مسیر بیش از یک بار استفاده شده است.`,
        node_type: "structure-warning",
        eyebrow: "شناسه تکراری",
        childrenLabel: "مورد",
        children: [],
      });
    });

    invalidIdNodes.forEach((node, index) => {
      warningChildren.push({
        id: `${path.id}:invalid-id:${index}`,
        parent_id: null,
        title: "شناسه خالی یا نامعتبر",
        description: `مورد «${node.title}» شناسه قابل استفاده‌ای ندارد.`,
        node_type: "structure-warning",
        eyebrow: "شناسه نامعتبر",
        childrenLabel: "مورد",
        children: [],
      });
    });

    if (warningChildren.length) {
      children.push({
        id: `${path.id}:structure-warning`,
        parent_id: null,
        title: "موارد خارج از ساختار",
        description: "این موارد در نقشه اصلی نمایش داده نمی‌شوند تا ترتیب و معنای مسیر مخدوش نشود؛ برای اصلاح آن‌ها به مدیریت یادگیری مراجعه کنید.",
        node_type: "structure-warning",
        eyebrow: "ساختار نیازمند بررسی",
        childrenLabel: "مورد",
        children: warningChildren,
      });
    }

    return {
      id: path.id,
      parent_id: null,
      title: path.title,
      description: path.description ?? undefined,
      node_type: "path",
      eyebrow: "برنامه یادگیری",
      childrenLabel: getChildrenLabel(children, true),
      children,
    };
  });
}

/** A compatibility index derived from the canonical tree, not a second tree builder. */
export function getLearningPreviewVisibleNodeParents(
  paths: LearningPreviewPath[],
): Map<string, Map<string, string | null>> {
  const result = new Map<string, Map<string, string | null>>();

  for (const tree of buildLearningPreviewTree(paths)) {
    const parents = new Map<string, string | null>();
    const source = paths.find(path => path.id === tree.id)?.learning_path_nodes ?? [];
    // Keep this compatibility index aligned with its historical contract:
    // activities that had persisted children are excluded, even though the
    // canonical preview now retains the activity and moves invalid children
    // into its separate warning branch.
    const parentIds = new Set(source.flatMap(node => node.parent_id === null ? [] : [node.parent_id]));
    const activityIdsWithChildren = new Set(
      source
        .filter(node => activityNodeTypes.has(node.node_type) && parentIds.has(node.id))
        .map(node => node.id),
    );
    const visit = (nodes: LearningPreviewTreeNode[]) => {
      for (const node of nodes) {
        if (node.node_type === "structure-warning" || activityIdsWithChildren.has(node.id)) continue;
        parents.set(node.id, node.parent_id);
        visit(node.children);
      }
    };
    visit(tree.children);
    result.set(tree.id, parents);
  }

  return result;
}

/** Returns the path root and every expandable structural node exactly once. */
export function getLearningPreviewExpandableNodeIdsFromTrees(trees: LearningPreviewTreeNode[]): string[] {
  const ids: string[] = [];
  for (const tree of trees) {
    if (tree.children.some(node => node.node_type !== "structure-warning")) ids.push(tree.id);
    const visit = (nodes: LearningPreviewTreeNode[]) => {
      for (const node of nodes) {
        if (node.node_type === "structure-warning") continue;
        if (groupNodeTypes.has(node.node_type) && node.children.length > 0) ids.push(node.id);
        visit(node.children);
      }
    };
    visit(tree.children);
  }
  return ids;
}

export function getLearningPreviewExpandableNodeIds(paths: LearningPreviewPath[]): string[] {
  return getLearningPreviewExpandableNodeIdsFromTrees(buildLearningPreviewTree(paths));
}
