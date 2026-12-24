"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Circle, Clock3, GraduationCap, Minus, Network, Plus, Terminal } from "lucide-react";
import { setLearningPathProgress } from "@/app/my-learning/actions";
import styles from "./student-learning.module.css";

type Node = {
  id: string; parent_id: string | null; title: string; description: string | null;
  node_type: string; completion_mode: "checkbox" | "count" | null; target_count: number | null;
  unit_label: string | null; estimated_minutes: number | null; position: number;
  learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[];
};
type Path = { id: string; title: string; description: string | null; category: string; starts_on: string | null; ends_on: string | null; learning_path_nodes: Node[] };
type Progress = { is_completed: boolean; completed_count: number };

type PreviewTreeNode = {
  id: string;
  title: string;
  description?: string;
  eyebrow?: string;
  code?: string;
  branch?: string;
  children?: PreviewTreeNode[];
};

function buildPreviewTree(paths: Path[]): PreviewTreeNode[] {
  return paths.map(path => {
    const nodes = path.learning_path_nodes ?? [];
    const buildChildren = (parentId: string | null, branch: string, ancestors = new Set<string>()): PreviewTreeNode[] =>
      nodes
        .filter(node => node.parent_id === parentId && !ancestors.has(node.id))
        .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"))
        .map((node, index) => {
          const nextAncestors = new Set(ancestors);
          nextAncestors.add(node.id);
          const nodeBranch = parentId === null
            ? (index === 0 ? "network" : index === 1 ? "linux" : branch)
            : branch;
          return {
            id: node.id,
            title: node.title,
            description: node.description ?? undefined,
            eyebrow: node.node_type === "section" ? "دوره آموزشی" : node.node_type === "chapter" ? "فصل" : node.node_type === "lesson" ? "درس" : undefined,
            branch: nodeBranch,
            children: buildChildren(node.id, nodeBranch, nextAncestors)
          };
        });

    return {
      id: path.id,
      title: path.title,
      eyebrow: "LEARNING HUB",
      branch: "study",
      children: buildChildren(null, "network")
    };
  });
}

function renderPreviewTree(
  nodes: PreviewTreeNode[],
  expandedNodes: Set<string>,
  onToggle: (id: string) => void,
  checkedNodes: Set<string>,
  onCheck: (id: string, checked: boolean) => void,
  level = 1
): ReactNode {
  return (
    <ul className={level === 1 ? styles.previewRootList : styles.previewChildren} role={level === 1 ? undefined : "group"}>
      {nodes.map(node => {
        const hasChildren = Boolean(node.children?.length);
        const expanded = expandedNodes.has(node.id);
        const isRoot = level === 1;
        const BranchIcon = isRoot ? GraduationCap : node.branch === "network" ? Network : Terminal;
        return (
          <li className={styles.previewNode} key={node.id} data-branch={node.branch ?? node.id} role="treeitem" aria-level={level} aria-selected={false} aria-expanded={hasChildren ? expanded : undefined}>
            {hasChildren ? (
              <button
                type="button"
                className={isRoot ? styles.previewRootToggle : styles.previewChildToggle}
                aria-expanded={expanded}
                aria-controls={`preview-branch-${node.id}`}
                onClick={() => onToggle(node.id)}
              >
                <span className={styles.previewNodeIcon} aria-hidden="true"><BranchIcon size={isRoot ? 21 : 18} strokeWidth={1.8} /></span>
                <span className={styles.previewNodeInfo}>
                  <span className={styles.previewNodeEyebrow}>{node.eyebrow}</span>
                  <span className={isRoot ? styles.previewRootLabel : styles.previewChildLabel}>{node.title}</span>
                  {node.description ? <span className={styles.previewNodeDescription}>{node.description}</span> : null}
                </span>
                <span className={styles.previewNodeCount}>{isRoot ? `${fa(node.children?.length ?? 0)} مسیر` : `${fa(node.children?.length ?? 0)} زیرشاخه`}</span>
                <ChevronDown size={16} className={styles.previewChevron} aria-hidden="true" />
              </button>
            ) : (
              <label className={`${styles.previewLeaf} ${checkedNodes.has(node.id) ? styles.previewLeafChecked : ""}`}>
                <input
                  className={styles.previewLeafCheckbox}
                  type="checkbox"
                  checked={checkedNodes.has(node.id)}
                  onChange={event => onCheck(node.id, event.target.checked)}
                  aria-label={`علامت‌گذاری ${node.title} به‌عنوان انجام‌شده`}
                />
                <span className={styles.previewLeafDot} aria-hidden="true" />
                <span className={styles.previewChildLabel}>{node.title}</span>
                {node.description ? <span className={styles.previewLeafDescription}>{node.description}</span> : null}
                {node.code ? <span className={styles.previewLeafCode}>{node.code}</span> : null}
                <span className={styles.previewLeafType}>{checkedNodes.has(node.id) ? "انجام‌شده" : "واحد آموزشی"}</span>
              </label>
            )}
            {hasChildren && expanded ? (
              <div id={`preview-branch-${node.id}`} className={styles.previewBranchContent}>
                {renderPreviewTree(node.children ?? [], expandedNodes, onToggle, checkedNodes, onCheck, level + 1)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const groups = ["chapter", "section", "lesson"];
const labels: Record<string, string> = { chapter: "فصل", section: "LEARNING TRACK", video: "فصل / قسمت", lesson: "درس", task: "فعالیت", practice: "تمرین", reading: "مطالعه", project: "پروژه", milestone: "مرحله" };
const fa = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0).toLocaleString("fa-IR");

function buildInitial(nodes: Node[], studentId: string) {
  const state: Record<string, Progress> = {};
  for (const node of nodes) {
    const row = node.learning_path_progress?.find(item => item.student_id === studentId);
    const completedCount = Number.isFinite(row?.completed_count) ? Math.max(0, Math.trunc(row?.completed_count ?? 0)) : 0;
    state[node.id] = { is_completed: Boolean(row?.is_completed), completed_count: completedCount };
  }
  return state;
}

function buildProgress(paths: Path[], studentId: string) {
  return Object.fromEntries(paths.map(path => [path.id, buildInitial(path.learning_path_nodes ?? [], studentId)]));
}

function StudentLearningContent({ paths, studentId, readOnly = false }: { paths: Path[]; studentId: string; readOnly?: boolean }) {
  const router = useRouter();
  const [progressByPath, setProgressByPath] = useState<Record<string, Record<string, Progress>>>(() => buildProgress(paths, studentId));
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => new Set());
  const [expandedPreviewNodes, setExpandedPreviewNodes] = useState<Set<string>>(() => new Set(paths.flatMap(path => [path.id, ...(path.learning_path_nodes ?? []).filter(node => (path.learning_path_nodes ?? []).some(child => child.parent_id === node.id)).map(node => node.id)])));
  useEffect(() => {
    setExpandedPreviewNodes(new Set(paths.flatMap(path => [
      path.id,
      ...(path.learning_path_nodes ?? [])
        .filter(node => (path.learning_path_nodes ?? []).some(child => child.parent_id === node.id))
        .map(node => node.id)
    ])));
  }, [paths]);
  const [checkedPreviewNodes, setCheckedPreviewNodes] = useState<Set<string>>(() => new Set());
  const rootNodeIds = useMemo(() => paths.flatMap(path => [path.id, ...(path.learning_path_nodes ?? []).filter(node => node.parent_id === null).map(node => node.id)]), [paths]);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function update(pathId: string, node: Node, next: Progress) {
    if (pending || readOnly) return;
    setError("");
    setPendingId(node.id);
    startTransition(async () => {
      try {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
        const result = await setLearningPathProgress({
          nodeId: node.id,
          completed: next.is_completed,
          completedCount: next.completed_count,
          timezone
        });
        if (!result.success) {
          setError(result.error ?? "ذخیره پیشرفت انجام نشد.");
          return;
        }
        const saved: Progress = {
          is_completed: result.completed ?? next.is_completed,
          completed_count: Number.isFinite(result.completedCount)
            ? Math.max(0, Math.trunc(result.completedCount ?? 0))
            : next.completed_count
        };
        setProgressByPath(current => ({
          ...current,
          [pathId]: { ...current[pathId], [node.id]: saved }
        }));
        router.refresh();
      } catch {
        setError("ارتباط با سرور برقرار نشد. اتصال را بررسی و دوباره تلاش کنید.");
      } finally {
        setPendingId("");
      }
    });
  }

  function renderNode(path: Path, parentId: string | null, depth = 0, ancestors = new Set<string>()): ReactNode {
    const children = (path.learning_path_nodes ?? [])
      .filter(node => node.parent_id === parentId && !ancestors.has(node.id))
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
    if (!children.length) return null;

    return children.map((node, nodeIndex) => {
      const isLast = nodeIndex === children.length - 1;
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      const descendants = (path.learning_path_nodes ?? []).some(item => item.parent_id === node.id);
      const state = progressByPath[path.id]?.[node.id] ?? { is_completed: false, completed_count: 0 };
      const isGroup = groups.includes(node.node_type) || descendants;

      if (isGroup) {
        const childCount = (path.learning_path_nodes ?? []).filter(item => item.parent_id === node.id).length;
        const descendantIds = new Set<string>();
        const collect = (id: string, visited: Set<string>) => {
          for (const item of path.learning_path_nodes ?? []) {
            if (item.parent_id !== id || visited.has(item.id)) continue;
            visited.add(item.id);
            descendantIds.add(item.id);
            collect(item.id, visited);
          }
        };
        collect(node.id, new Set([node.id]));
        const leafNodes = (path.learning_path_nodes ?? []).filter(item =>
          descendantIds.has(item.id) &&
          !groups.includes(item.node_type) &&
          !(path.learning_path_nodes ?? []).some(child => child.parent_id === item.id)
        );
        const finished = leafNodes.reduce((sum, item) =>
          sum + (progressByPath[path.id]?.[item.id]?.is_completed ? 1 : 0), 0
        );

        const expanded = expandedNodes.has(node.id);
        return (
          <div className={styles.treeNode} key={node.id} data-last={isLast ? "true" : "false"} data-depth={depth}>
            <div className={styles.group} data-open={expanded ? "true" : "false"}>
              <button
                type="button"
                className={styles.groupSummary}
                style={{ paddingInlineStart: depth * 14 }}
                aria-expanded={expanded}
                onClick={() => setExpandedNodes(current => {
                  const next = new Set(current);
                  if (next.has(node.id)) next.delete(node.id);
                  else next.add(node.id);
                  return next;
                })}
              >
                <span className={styles.groupGlyph}><BookOpen size={15} /></span>
                <span className={styles.groupTitle}>{node.title}</span>
                <span className={styles.groupCount}>{fa(finished)} / {fa(leafNodes.length)}</span>
                <ChevronDown size={15} className={styles.chevron} />
              </button>
              {node.description ? <p className={styles.groupDescription}>{node.description}</p> : null}
              {expanded && <div className={styles.children} data-multiple={childCount > 1 ? "true" : "false"}>{renderNode(path, node.id, depth + 1, nextAncestors)}</div>}
            </div>
          </div>
        );
      }

      const isCount = node.completion_mode === "count";
      const targetCount = Number.isInteger(node.target_count) ? Math.max(0, node.target_count ?? 0) : 0;
      const completedCount = Math.max(0, state.completed_count);
      const countCompleted = targetCount > 0 && completedCount >= targetCount;
      const activityCompleted = isCount ? countCompleted : state.is_completed;
      const busy = pending && pendingId === node.id;

      return (
        <div className={styles.treeNode} key={node.id} data-last={isLast ? "true" : "false"} data-depth={depth}>
          <article className={`${styles.activity} ${activityCompleted ? styles.completed : ""}`}>
            <div className={styles.activityIcon}>{activityCompleted ? <Check size={15} /> : <Circle size={14} />}</div>
            <div className={styles.activityMain}>
              <div className={styles.activityHeading}>
                <span className={styles.typeLabel}>{labels[node.node_type] ?? "فعالیت"}</span>
                <strong>{node.title}</strong>
              </div>
              {node.description ? <p className={styles.activityDescription}>{node.description}</p> : null}
              <div className={styles.activityMeta}>
                {node.estimated_minutes && node.estimated_minutes > 0
                  ? <span><Clock3 size={11} />{fa(node.estimated_minutes)} دقیقه</span>
                  : null}
                {isCount
                  ? <span>{fa(completedCount)} از {fa(targetCount)} {node.unit_label || "واحد"}</span>
                  : null}
              </div>
              {isCount && (
                <div
                  className={styles.countTrack}
                  role="progressbar"
                  aria-label={`پیشرفت ${node.title}`}
                  aria-valuemin={0}
                  aria-valuemax={targetCount}
                  aria-valuenow={Math.min(completedCount, targetCount)}
                >
                  <i style={{ width: `${targetCount > 0 ? Math.min(100, completedCount / targetCount * 100) : 0}%` }} />
                </div>
              )}
            </div>
            {readOnly ? (
              <span className={styles.previewState}>
                {isCount
                  ? targetCount <= 0
                    ? "هدف تعریف نشده"
                    : countCompleted
                      ? "تکمیل‌شده"
                      : completedCount > 0
                        ? "در حال انجام"
                        : "شروع‌نشده"
                  : state.is_completed ? "تکمیل‌شده" : "شروع‌نشده"}
              </span>
            ) : isCount ? (
              <div className={styles.countControls}>
                <button
                  type="button"
                  disabled={pending || targetCount <= 0 || completedCount <= 0}
                  onClick={() => update(path.id, node, { completed_count: Math.max(0, completedCount - 1), is_completed: false })}
                  aria-label="کاهش پیشرفت"
                >
                  <Minus size={14} />
                </button>
                <span>{fa(completedCount)}</span>
                <button
                  type="button"
                  disabled={pending || targetCount <= 0 || completedCount >= targetCount}
                  onClick={() => update(path.id, node, { completed_count: Math.min(targetCount, completedCount + 1), is_completed: completedCount + 1 >= targetCount })}
                  aria-label="افزایش پیشرفت"
                >
                  <Plus size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={styles.checkButton}
                aria-pressed={state.is_completed}
                disabled={pending}
                onClick={() => update(path.id, node, { is_completed: !state.is_completed, completed_count: state.is_completed ? 0 : 1 })}
              >
                {busy ? "..." : state.is_completed ? "تکمیل شد" : "انجام شد"}
              </button>
            )}
          </article>
        </div>
      );
    });
  }

  function renderPathRoot(path: Path): ReactNode {
    const expanded = expandedNodes.has(path.id);
    const directChildren = (path.learning_path_nodes ?? []).filter(node => node.parent_id === null).length;
    return (
      <div className={styles.treeNode} key={path.id} data-last="true" data-depth={0}>
        <div className={styles.group} data-open={expanded ? "true" : "false"} data-path-root="true">
          <button
            type="button"
            className={styles.groupSummary}
            aria-expanded={expanded}
            onClick={() => setExpandedNodes(current => {
              const next = new Set(current);
              if (next.has(path.id)) next.delete(path.id);
              else next.add(path.id);
              return next;
            })}
          >
            <span className={styles.groupGlyph}><GraduationCap size={16} /></span>
            <span className={styles.groupTitle}>{path.title}</span>
            <span className={styles.groupCount}>{fa(directChildren)} مسیر</span>
            <ChevronDown size={15} className={styles.chevron} />
          </button>
          {expanded && <div className={styles.children}>{renderNode(path, null, 1)}</div>}
        </div>
      </div>
    );
  }

  const pathStats = useMemo(() => Object.fromEntries(paths.map(path => {
    const nodes = path.learning_path_nodes ?? [];
    const leaves = nodes.filter(node =>
      !groups.includes(node.node_type) &&
      !nodes.some(child => child.parent_id === node.id)
    );
    let total = 0;
    let done = 0;
    for (const node of leaves) {
      const state = progressByPath[path.id]?.[node.id] ?? { is_completed: false, completed_count: 0 };
      if (node.completion_mode === "count") {
        const target = Number.isInteger(node.target_count) ? Math.max(0, node.target_count ?? 0) : 0;
        total += target;
        done += Math.min(Math.max(0, state.completed_count), target);
      } else {
        total++;
        done += state.is_completed ? 1 : 0;
      }
    }
    return [path.id, { total, done, percent: total ? Math.round(done / total * 100) : 0, activities: leaves.length }];
  })), [paths, progressByPath]);

  const roadmapStats = Object.values(pathStats).reduce((sum, item) => ({
    total: sum.total + item.total,
    done: sum.done + item.done,
    activities: sum.activities + item.activities
  }), { total: 0, done: 0, activities: 0 });
  const roadmapPercent = roadmapStats.total ? Math.round(roadmapStats.done / roadmapStats.total * 100) : 0;

  if (readOnly) {
    return (
      <div className={styles.previewOnly}>
        <div className={styles.previewTree} role="tree" aria-label="مسیر یادگیری">
          {renderPreviewTree(
            buildPreviewTree(paths),
            expandedPreviewNodes,
            id => setExpandedPreviewNodes(current => {
              const next = new Set(current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            }),
            checkedPreviewNodes,
            (id, checked) => setCheckedPreviewNodes(current => {
              const next = new Set(current);
              if (checked) next.add(id);
              else next.delete(id);
              return next;
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.roadmapHeading}>
        <div>
          <span>LEARNING HUB</span>
          <h2>{paths.length === 1 ? paths[0].title : "مسیرهای یادگیری"}</h2>
          <p>مسیرهای آموزشی و فصل‌های قابل پیگیری در یک ساختار درختی</p>
        </div>
        <BookOpen size={21} />
      </div>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {paths.length ? (
        <section className={styles.pathCard} data-unified-roadmap="true">
          <div className={styles.stats}>
            <div><strong>{fa(roadmapPercent)}٪</strong><span>پیشرفت کل</span></div>
            <div><strong>{fa(roadmapStats.done)} / {fa(roadmapStats.total)}</strong><span>واحد تکمیل‌شده</span></div>
          </div>
          <div className={styles.progressTrack} role="progressbar" aria-label="پیشرفت کل مسیر یادگیری" aria-valuemin={0} aria-valuemax={100} aria-valuenow={roadmapPercent}>
            <i style={{ width: `${roadmapPercent}%` }} />
          </div>
          <div className={styles.treeHeading}>
            <h3>ساختار مسیر</h3>
            <span>{fa(paths.reduce((sum, path) => sum + (path.learning_path_nodes ?? []).filter(node => node.parent_id === null).length, 0))} مسیر اصلی</span>
          </div>
          <div className={styles.treeTools}>
            <span>{fa(roadmapStats.activities)} واحد آموزشی</span>
            <button type="button" onClick={() => setExpandedNodes(new Set())} disabled={expandedNodes.size === 0}>جمع‌کردن همه</button>
            <button type="button" onClick={() => setExpandedNodes(new Set(rootNodeIds))} disabled={rootNodeIds.length === 0 || rootNodeIds.every(id => expandedNodes.has(id))}>نمایش دوره‌ها</button>
          </div>
          <div className={styles.tree}>
            <div className={styles.treeBranches} data-multiple="true">
              {paths.map(path => renderPathRoot(path))}
            </div>
          </div>
        </section>
      ) : (
        <section className={styles.empty}>
          <BookOpen size={30} />
          <h2>هنوز هدفی برای شما تعریف نشده است</h2>
          <p>پس از اختصاص و انتشار هدف توسط مدیریت، مسیر یادگیری شما در این صفحه نمایش داده می‌شود.</p>
        </section>
      )}
    </div>
  );
}


export default function StudentLearning(props: { paths: Path[]; studentId: string; readOnly?: boolean }) {
  const progressKey = JSON.stringify([props.studentId, (props.paths ?? []).map(path => [
    path.id,
    (path.learning_path_nodes ?? []).map(node => [
      node.id,
      (node.learning_path_progress ?? []).map(row => [row.student_id, row.is_completed, row.completed_count])
    ])
  ])]);

  return <StudentLearningContent key={progressKey} paths={props.paths} studentId={props.studentId} readOnly={props.readOnly} />;
}
