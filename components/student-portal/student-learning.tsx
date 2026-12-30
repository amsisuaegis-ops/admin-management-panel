"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Circle, Clock3, FolderTree, GraduationCap, Minus, Plus } from "lucide-react";
import { setLearningPathProgress } from "@/app/my-learning/actions";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { getStudentLearningRealtimePathFilters, isStudentLearningRealtimeEligible, matchesStudentLearningRealtimeDelete } from "@/lib/student-learning-realtime";
import { buildLearningPreviewTree, getLearningPreviewVisibleNodeParents, type LearningPreviewTreeNode } from "@/lib/learning-preview-tree";
import styles from "./student-learning.module.css";

type Node = {
  id: string; parent_id: string | null; title: string; description: string | null;
  node_type: string; completion_mode: "checkbox" | "count" | null; target_count: number | null;
  unit_label: string | null; estimated_minutes: number | null; position: number; is_archived?: boolean;
  learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[];
};
type Path = { id: string; title: string; description: string | null; category: string; starts_on: string | null; ends_on: string | null; learning_path_nodes: Node[] };
type Progress = { is_completed: boolean; completed_count: number };


function renderPreviewTree(
  nodes: LearningPreviewTreeNode[],
  expandedNodes: Set<string>,
  onToggle: (id: string) => void,
  level = 1
): ReactNode {
  return (
    <ul className={level === 1 ? styles.previewRootList : styles.previewChildren} role={level === 1 ? undefined : "group"}>
      {nodes.map(node => {
        const children = node.children ?? [];
        const hasChildren = children.length > 0;
        const isRoot = level === 1;
        const isGroup = isRoot || ["section", "chapter", "lesson"].includes(node.node_type) || hasChildren;
        const expanded = expandedNodes.has(node.id);
        const BranchIcon = isRoot ? GraduationCap : node.node_type === "chapter" ? FolderTree : BookOpen;
        return (
          <li className={styles.previewNode} key={node.id} data-branch={node.node_type} role="treeitem" aria-level={level} aria-selected={false} aria-expanded={isGroup && hasChildren ? expanded : undefined}>
            {isGroup ? (
              <button
                type="button"
                className={isRoot ? styles.previewRootToggle : styles.previewChildToggle}
                aria-expanded={hasChildren ? expanded : undefined}
                aria-controls={hasChildren ? `preview-branch-${node.id}` : undefined}
                disabled={!hasChildren}
                onClick={() => hasChildren && onToggle(node.id)}
              >
                <span className={styles.previewNodeIcon} aria-hidden="true"><BranchIcon size={isRoot ? 21 : 18} strokeWidth={1.8} /></span>
                <span className={styles.previewNodeInfo}>
                  <span className={styles.previewNodeEyebrow}>{node.eyebrow}</span>
                  <span className={isRoot ? styles.previewRootLabel : styles.previewChildLabel}>{node.title}</span>
                  {node.description ? <span className={styles.previewNodeDescription}>{node.description}</span> : null}
                </span>
                <span className={styles.previewNodeCount}>{fa(children.length)} {node.childrenLabel}</span>
                {hasChildren ? <ChevronDown size={16} className={styles.previewChevron} aria-hidden="true" /> : null}
              </button>
            ) : (
              <div className={styles.previewLeaf}>
                <span className={styles.previewLeafDot} aria-hidden="true" />
                <span className={styles.previewNodeEyebrow}>{node.eyebrow}</span>
                <span className={styles.previewChildLabel}>{node.title}</span>
                {node.description ? <span className={styles.previewLeafDescription}>{node.description}</span> : null}
                <span className={styles.previewLeafType}>واحد آموزشی</span>
              </div>
            )}
            {isGroup && hasChildren && expanded ? (
              <div id={`preview-branch-${node.id}`} className={styles.previewBranchContent}>
                {renderPreviewTree(children, expandedNodes, onToggle, level + 1)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const groups = ["chapter", "section", "lesson"];
const labels: Record<string, string> = { chapter: "فصل", section: "درس", video: "ویدئو", lesson: "بخش قدیمی", episode: "قسمت", task: "فعالیت", practice: "تمرین", reading: "مطالعه", project: "پروژه", milestone: "مرحله" };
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
  const activePaths = useMemo(() => paths.map(path => ({ ...path, learning_path_nodes: (path.learning_path_nodes ?? []).filter(node => !node.is_archived) })), [paths]);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const realtimePathIdsKey = useMemo(
    () => [...new Set(activePaths.map(path => path.id).filter(Boolean))].sort().join(","),
    [activePaths],
  );

  useEffect(() => {
    // Read-only manager previews must stay live too; readOnly disables progress writes, not subscriptions.
    if (!isStudentLearningRealtimeEligible(studentId)) return;

    const supabase = createBrowserClient();
    let disposed = false;
    const scheduleRefresh = () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      refreshTimer.current = setTimeout(() => {
        if (!disposed) router.refresh();
      }, 180);
    };

    let channel = supabase
      .channel(`student-learning-${studentId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "learning_paths",
          filter: `student_id=eq.${studentId}`
        },
        scheduleRefresh
      );

    // A learning path is composed of three independently-mutated tables.
    // Listen to each assigned path so node edits and progress changes refresh
    // the server-rendered tree without exposing unrelated students' events.
    const assignedPathIds = realtimePathIdsKey.split(",").filter(Boolean);
    for (const { table, filter } of getStudentLearningRealtimePathFilters(assignedPathIds)) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter },
        scheduleRefresh,
      );
    }

    // Supabase does not support Postgres Changes filters for DELETE events.
    // Listen for deletes without a server-side filter, then scope them locally.
    // REPLICA IDENTITY FULL makes the old row include path_id/student_id.
    for (const table of ["learning_paths", "learning_path_nodes", "learning_path_progress"] as const) {
      channel = channel.on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table },
        payload => {
          const scopeKey = table === "learning_paths" ? "student_id" : "path_id";
          const expected = table === "learning_paths" ? [studentId] : assignedPathIds;
          if (matchesStudentLearningRealtimeDelete(payload.old, scopeKey, expected)) {
            scheduleRefresh();
          }
        },
      );
    }

    channel = channel.subscribe(status => {
      // A fresh server read after every successful subscription also reconciles
      // changes that happened while the device was offline.
      if (status === "SUBSCRIBED") scheduleRefresh();
    });

    return () => {
      disposed = true;
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [router, studentId, realtimePathIdsKey]);
  const [progressByPath, setProgressByPath] = useState<Record<string, Record<string, Progress>>>(() => buildProgress(activePaths, studentId));
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => new Set());
  const [collapsedPreviewNodes, setCollapsedPreviewNodes] = useState<Set<string>>(() => new Set());
  const expandedPreviewNodes = useMemo(() => {
    const expanded = new Set<string>();
    const visit = (nodes: LearningPreviewTreeNode[]) => {
      for (const node of nodes) {
        if (node.children.length) expanded.add(node.id);
        visit(node.children);
      }
    };
    for (const tree of buildLearningPreviewTree(activePaths)) {
      expanded.add(tree.id);
      visit(tree.children);
    }
    return new Set([...expanded].filter(id => !collapsedPreviewNodes.has(id)));
  }, [activePaths, collapsedPreviewNodes]);
  const visibleNodeParentsByPath = useMemo(
    () => getLearningPreviewVisibleNodeParents(activePaths),
    [activePaths],
  );
  const rootNodeIds = useMemo(() => activePaths.flatMap(path => [
    path.id,
    ...[...(visibleNodeParentsByPath.get(path.id) ?? new Map<string, string | null>())]
      .filter(([, parentId]) => parentId === null)
      .map(([nodeId]) => nodeId),
  ]), [activePaths, visibleNodeParentsByPath]);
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
    const visibleParents = visibleNodeParentsByPath.get(path.id) ?? new Map<string, string | null>();
    const visibleNodesById = new Map<string, Node>();
    for (const node of path.learning_path_nodes ?? []) {
      if (
        visibleParents.has(node.id) &&
        visibleParents.get(node.id) === node.parent_id &&
        !visibleNodesById.has(node.id)
      ) visibleNodesById.set(node.id, node);
    }
    const children = [...visibleNodesById.values()]
      .filter(node => node.parent_id === parentId && !ancestors.has(node.id))
      .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
    if (!children.length) return null;

    return children.map((node, nodeIndex) => {
      const isLast = nodeIndex === children.length - 1;
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      const descendants = [...visibleNodesById.values()].some(item => item.parent_id === node.id);
      const state = progressByPath[path.id]?.[node.id] ?? { is_completed: false, completed_count: 0 };
      const isGroup = groups.includes(node.node_type) || descendants;

      if (isGroup) {
        const childCount = [...visibleNodesById.values()].filter(item => item.parent_id === node.id).length;
        const descendantIds = new Set<string>();
        const collect = (id: string, visited: Set<string>) => {
          for (const item of visibleNodesById.values()) {
            if (item.parent_id !== id || visited.has(item.id)) continue;
            visited.add(item.id);
            descendantIds.add(item.id);
            collect(item.id, visited);
          }
        };
        collect(node.id, new Set([node.id]));
        const leafNodes = [...visibleNodesById.values()].filter(item =>
          descendantIds.has(item.id) &&
          !groups.includes(item.node_type) &&
          ![...visibleNodesById.values()].some(child => child.parent_id === item.id)
        );
        const finished = leafNodes.reduce((sum, item) =>
          sum + (progressByPath[path.id]?.[item.id]?.is_completed ? 1 : 0), 0
        );

        const expanded = expandedNodes.has(node.id);
        return (
          <div
            className={styles.treeNode}
            key={node.id}
            data-last={isLast ? "true" : "false"}
            data-depth={depth}
            style={depth === 1 ? {
              "--branch-tone": /network\s*\+|networkplus/i.test(node.title) ? "#b34bc7"
                : /linux/i.test(node.title) ? "#4b8ff0"
                : nodeIndex % 2 === 0 ? "#b34bc7" : "#4b8ff0"
            } as CSSProperties : undefined}
          >
            <div className={styles.group} data-open={expanded ? "true" : "false"}>
              <div className={styles.groupCard}>
                <button
                  type="button"
                  className={styles.groupSummary}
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
              </div>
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
    const visibleParents = visibleNodeParentsByPath.get(path.id) ?? new Map<string, string | null>();
    const directChildren = [...visibleParents.values()].filter(parentId => parentId === null).length;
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

  const pathStats = useMemo(() => Object.fromEntries(activePaths.map(path => {
    const nodes = path.learning_path_nodes ?? [];
    const visibleParents = visibleNodeParentsByPath.get(path.id) ?? new Map<string, string | null>();
    const visibleNodesById = new Map<string, Node>();
    for (const node of nodes) {
      if (
        visibleParents.has(node.id) &&
        visibleParents.get(node.id) === node.parent_id &&
        !visibleNodesById.has(node.id)
      ) visibleNodesById.set(node.id, node);
    }
    const visibleNodes = [...visibleNodesById.values()];
    const leaves = visibleNodes.filter(node =>
      !groups.includes(node.node_type) &&
      !visibleNodes.some(child => child.parent_id === node.id)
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
  })), [activePaths, progressByPath, visibleNodeParentsByPath]);

  const roadmapStats = Object.values(pathStats).reduce((sum, item) => ({
    total: sum.total + item.total,
    done: sum.done + item.done,
    activities: sum.activities + item.activities
  }), { total: 0, done: 0, activities: 0 });
  const roadmapPercent = roadmapStats.total ? Math.round(roadmapStats.done / roadmapStats.total * 100) : 0;
  const structureWarnings = useMemo(() => buildLearningPreviewTree(activePaths).flatMap(tree =>
    tree.children
      .filter(node => node.node_type === "structure-warning")
      .map(node => ({
        id: node.id,
        pathTitle: tree.title,
        items: node.children.map(child => child.title),
      }))
  ), [activePaths]);

  if (readOnly) {
    return (
      <div className={styles.previewOnly}>
        <div className={styles.previewTree} role="tree" aria-label="مسیر یادگیری">
          {renderPreviewTree(
            buildLearningPreviewTree(activePaths),
            expandedPreviewNodes,
            id => setCollapsedPreviewNodes(current => {
              const next = new Set(current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            }),
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.roadmapHeading}>
        <div>
          <span>مسیرهای آموزشی</span>
          <h2>{paths.length === 1 ? paths[0].title : "مسیرهای یادگیری"}</h2>
          <p>مسیرهای آموزشی و فصل‌های قابل پیگیری در یک ساختار درختی</p>
        </div>
        <BookOpen size={21} />
      </div>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {structureWarnings.map(warning => (
        <div className={styles.error} role="alert" key={warning.id}>
          ساختار مسیر «{warning.pathTitle}» دارای {fa(warning.items.length)} مورد خارج از ساختار یا شناسه تکراری است.
          {warning.items.length ? <> موارد نیازمند بررسی: {warning.items.join("، ")}.</> : null}
          پیشرفت این موارد ممکن است با ساختار قابل مشاهده هماهنگ نباشد؛ مدیریت باید ساختار را اصلاح کند.
        </div>
      ))}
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
            <span>{fa(rootNodeIds.length - paths.length)} درس</span>
          </div>
          <div className={styles.treeTools}>
            <span>{fa(roadmapStats.activities)} واحد آموزشی</span>
            <button type="button" onClick={() => setExpandedNodes(new Set())} disabled={expandedNodes.size === 0}>جمع‌کردن همه</button>
            <button type="button" onClick={() => setExpandedNodes(new Set(rootNodeIds))} disabled={rootNodeIds.length === 0 || rootNodeIds.every(id => expandedNodes.has(id))}>نمایش درس‌ها</button>
          </div>
          <div className={styles.tree}>
            <div className={styles.treeBranches} data-multiple="true">
              {activePaths.map(path => renderPathRoot(path))}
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
      node.is_archived,
      (node.learning_path_progress ?? []).map(row => [row.student_id, row.is_completed, row.completed_count])
    ])
  ])]);

  return <StudentLearningContent key={progressKey} paths={props.paths} studentId={props.studentId} readOnly={props.readOnly} />;
}
