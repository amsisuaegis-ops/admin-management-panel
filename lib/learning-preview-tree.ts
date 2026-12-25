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
  section: "درس آموزشی", chapter: "فصل", lesson: "بخش", episode: "قسمت آموزشی",
  video: "ویدئو", task: "فعالیت", practice: "تمرین", reading: "مطالعه",
  project: "پروژه", milestone: "مرحله",
};

const pluralNodeLabels: Record<string, string> = {
  section: "درس", chapter: "فصل", lesson: "بخش", episode: "قسمت",
  video: "ویدئو", task: "فعالیت", practice: "تمرین", reading: "مطالعه",
  project: "پروژه", milestone: "مرحله",
};

const groupNodeTypes = new Set(["section", "chapter", "lesson"]);
const activityNodeTypes = new Set([
  "video", "episode", "task", "practice", "reading", "project", "milestone",
]);

function isVisibleChild(
  parent: LearningPreviewSourceNode,
  child: LearningPreviewSourceNode,
  childrenByParent: Map<string | null, LearningPreviewSourceNode[]>,
): boolean {
  const validType =
    (parent.node_type === "section" && child.node_type === "chapter") ||
    (parent.node_type === "chapter" && (child.node_type === "lesson" || activityNodeTypes.has(child.node_type))) ||
    (parent.node_type === "lesson" && activityNodeTypes.has(child.node_type));

  if (!validType) return false;
  if (!groupNodeTypes.has(child.node_type) && (childrenByParent.get(child.id)?.length ?? 0) > 0) {
    return false;
  }
  return true;
}


function getChildrenLabel(children: LearningPreviewTreeNode[], isRoot = false): string {
  if (!children.length) return isRoot ? "درس" : "زیرشاخه";
  const firstType = children[0].node_type;
  return children.every(child => child.node_type === firstType)
    ? pluralNodeLabels[firstType] ?? "زیرشاخه"
    : "زیرشاخه";
}

export function buildLearningPreviewTree(paths: LearningPreviewPath[]): LearningPreviewTreeNode[] {
  return paths.map(path => {
    const sourceNodes = path.learning_path_nodes ?? [];
    const seenIds = new Set<string>();
    const uniqueNodes: LearningPreviewSourceNode[] = [];
    const duplicateNodes: LearningPreviewSourceNode[] = [];

    for (const node of sourceNodes) {
      if (!node.id.trim() || seenIds.has(node.id)) duplicateNodes.push(node);
      else {
        seenIds.add(node.id);
        uniqueNodes.push(node);
      }
    }

    const childrenByParent = new Map<string | null, LearningPreviewSourceNode[]>();
    for (const node of uniqueNodes) {
      const siblings = childrenByParent.get(node.parent_id) ?? [];
      siblings.push(node);
      childrenByParent.set(node.parent_id, siblings);
    }
    for (const siblings of childrenByParent.values()) {
      siblings.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
    }

    const visited = new Set<string>();
    const buildNode = (node: LearningPreviewSourceNode, visibleOnly = false): LearningPreviewTreeNode => {
      visited.add(node.id);
      const children = (childrenByParent.get(node.id) ?? [])
        .filter(child => !visited.has(child.id))
        .filter(child => !visibleOnly || isVisibleChild(node, child, childrenByParent))
        .map(child => buildNode(child, visibleOnly));
      return {
        id: node.id, parent_id: node.parent_id, title: node.title, description: node.description ?? undefined,
        node_type: node.node_type, eyebrow: nodeLabels[node.node_type] ?? "مورد آموزشی",
        childrenLabel: getChildrenLabel(children), children,
      };
    };

    const children = (childrenByParent.get(null) ?? [])
      .filter(node => node.node_type === "section")
      .map(node => buildNode(node, true));
    const warningChildren: LearningPreviewTreeNode[] = [];

    const orphanedNodes = uniqueNodes.filter(node => !visited.has(node.id));
    for (const node of orphanedNodes) {
      if (!visited.has(node.id)) warningChildren.push(buildNode(node));
    }

    duplicateNodes.forEach((node, index) => {
      warningChildren.push({
        id: `${path.id}:duplicate:${index}`,
        parent_id: null,
        title: node.id.trim() ? `شناسه تکراری: ${node.id}` : "شناسه خالی",
        description: `مورد «${node.title}» شناسه‌ای دارد که در همین مسیر بیش از یک بار استفاده شده است.`,
        node_type: "structure-warning",
        eyebrow: "شناسه تکراری",
        childrenLabel: "مورد",
        children: [],
      });
    });

    if (warningChildren.length) {
      children.push({
        id: `${path.id}:structure-warning`,
        parent_id: null,
        title: "موارد خارج از ساختار",
        description: "این موارد والد معتبر ندارند، در چرخه قرار گرفته‌اند یا شناسه تکراری دارند و باید در مدیریت یادگیری اصلاح شوند.",
        node_type: "structure-warning", eyebrow: "ساختار نیازمند بررسی",
        childrenLabel: "مورد", children: warningChildren,
      });
    }

    return {
      id: path.id, parent_id: null, title: path.title, description: path.description ?? undefined,
      node_type: "path", eyebrow: "برنامه یادگیری",
      childrenLabel: getChildrenLabel(children, true), children,
    };
  });
}

export function getLearningPreviewVisibleNodeParents(
  paths: LearningPreviewPath[],
): Map<string, Map<string, string | null>> {
  const result = new Map<string, Map<string, string | null>>();

  for (const tree of buildLearningPreviewTree(paths)) {
    const parents = new Map<string, string | null>();
    const visit = (nodes: LearningPreviewTreeNode[]) => {
      for (const node of nodes) {
        if (node.node_type === "structure-warning") continue;
        parents.set(node.id, node.parent_id);
        visit(node.children);
      }
    };
    visit(tree.children);
    result.set(tree.id, parents);
  }

  return result;
}
