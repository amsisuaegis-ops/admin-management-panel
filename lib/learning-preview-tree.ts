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
    const childrenByParent = new Map<string | null, LearningPreviewSourceNode[]>();
    for (const node of sourceNodes) {
      const siblings = childrenByParent.get(node.parent_id) ?? [];
      siblings.push(node);
      childrenByParent.set(node.parent_id, siblings);
    }
    for (const siblings of childrenByParent.values()) {
      siblings.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
    }

    const visited = new Set<string>();
    const buildNode = (node: LearningPreviewSourceNode): LearningPreviewTreeNode => {
      visited.add(node.id);
      const children = (childrenByParent.get(node.id) ?? [])
        .filter(child => !visited.has(child.id))
        .map(buildNode);
      return {
        id: node.id, title: node.title, description: node.description ?? undefined,
        node_type: node.node_type, eyebrow: nodeLabels[node.node_type] ?? "مورد آموزشی",
        childrenLabel: getChildrenLabel(children), children,
      };
    };

    const children = (childrenByParent.get(null) ?? []).map(buildNode);
    const orphanedNodes = sourceNodes.filter(node => !visited.has(node.id));
    if (orphanedNodes.length) {
      const orphanChildren: LearningPreviewTreeNode[] = [];
      for (const node of orphanedNodes) {
        if (!visited.has(node.id)) orphanChildren.push(buildNode(node));
      }
      children.push({
        id: `${path.id}:structure-warning`, title: "موارد خارج از ساختار",
        description: "این موارد والد معتبر ندارند یا در یک چرخه قرار گرفته‌اند و باید در مدیریت یادگیری اصلاح شوند.",
        node_type: "structure-warning", eyebrow: "ساختار نیازمند بررسی",
        childrenLabel: "مورد", children: orphanChildren,
      });
    }

    return {
      id: path.id, title: path.title, description: path.description ?? undefined,
      node_type: "path", eyebrow: "برنامه یادگیری",
      childrenLabel: getChildrenLabel(children, true), children,
    };
  });
}
