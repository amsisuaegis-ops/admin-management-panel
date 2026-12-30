"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Circle, Clock3, GraduationCap, Minus, Plus } from "lucide-react";
import { setLearningPathProgress } from "@/app/my-learning/actions";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { getStudentLearningRealtimePathFilters, isStudentLearningRealtimeEligible, matchesStudentLearningRealtimeDelete } from "@/lib/student-learning-realtime";
import { buildLearningPreviewTree, type LearningPreviewTreeNode } from "@/lib/learning-preview-tree";
import styles from "./student-learning.module.css";
import LearningMindMapConnectors from "./learning-mindmap-connectors";

type Node = {
  id: string; parent_id: string | null; title: string; description: string | null;
  node_type: string; completion_mode: "checkbox" | "count" | null; target_count: number | null;
  unit_label: string | null; estimated_minutes: number | null; position: number; is_archived?: boolean;
  learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[];
};
type Path = { id: string; title: string; description: string | null; category: string; starts_on: string | null; ends_on: string | null; learning_path_nodes: Node[] };
type Progress = { is_completed: boolean; completed_count: number };


const groups = ["chapter", "section", "lesson"];
const labels: Record<string, string> = { chapter: "فصل", section: "دوره", video: "ویدئو", lesson: "بخش", episode: "قسمت", task: "فعالیت", practice: "تمرین", reading: "مطالعه", project: "پروژه", milestone: "مرحله" };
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
  const mindMapRef = useRef<HTMLDivElement>(null);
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
  const learningTrees = useMemo(() => buildLearningPreviewTree(activePaths), [activePaths]);
  const learningTreeByPath = useMemo(
    () => new Map(learningTrees.map(tree => [tree.id, tree])),
    [learningTrees],
  );
  const sourceNodesByPath = useMemo(
    () => new Map(activePaths.map(path => [path.id, new Map(path.learning_path_nodes.map(node => [node.id, node]))])),
    [activePaths],
  );
  const expandableNodeIds = useMemo(() => {
    const ids: string[] = [];
    for (const tree of learningTrees) {
      ids.push(tree.id);
      const visit = (nodes: LearningPreviewTreeNode[]) => {
        for (const node of nodes) {
          if (node.node_type === "structure-warning") continue;
          if (groups.includes(node.node_type) && node.children.some(child => child.node_type !== "structure-warning")) {
            ids.push(node.id);
          }
          visit(node.children);
        }
      };
      visit(tree.children);
    }
    return ids;
  }, [learningTrees]);
  const [progressByPath, setProgressByPath] = useState<Record<string, Record<string, Progress>>>(() => buildProgress(activePaths, studentId));
  // Manager preview expansion is presentation-only and never writes student progress.
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => readOnly
    ? new Set(expandableNodeIds)
    : new Set());
  useEffect(() => {
    if (readOnly) setExpandedNodes(new Set(expandableNodeIds));
  }, [readOnly, expandableNodeIds]);
  const topLevelCourseCount = useMemo(
    () => learningTrees.reduce((sum, tree) =>
      sum + tree.children.filter(node => node.node_type !== "structure-warning").length, 0),
    [learningTrees],
  );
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

  function renderNode(path: Path, nodes: LearningPreviewTreeNode[], depth = 1): ReactNode {
    const nodesById = sourceNodesByPath.get(path.id) ?? new Map<string, Node>();
    const visibleNodes = nodes.filter(node => node.node_type !== "structure-warning");

    const collectLeaves = (node: LearningPreviewTreeNode): LearningPreviewTreeNode[] => {
      const children = node.children.filter(child => child.node_type !== "structure-warning");
      if (!children.length) return groups.includes(node.node_type) ? [] : [node];
      return children.flatMap(collectLeaves);
    };

    return visibleNodes.map((treeNode, nodeIndex) => {
      const node = nodesById.get(treeNode.id);
      if (!node) return null;
      const children = treeNode.children.filter(child => child.node_type !== "structure-warning");
      const isLast = nodeIndex === visibleNodes.length - 1;
      const isGroup = groups.includes(treeNode.node_type) || children.length > 0;
      const state = progressByPath[path.id]?.[node.id] ?? { is_completed: false, completed_count: 0 };

      if (isGroup) {
        const childCount = children.length;
        const leafNodes = collectLeaves(treeNode);
        const finished = leafNodes.reduce((sum, leaf) =>
          sum + (progressByPath[path.id]?.[leaf.id]?.is_completed ? 1 : 0), 0
        );
        const expanded = expandedNodes.has(node.id);
        const expandable = childCount > 0;

        return (
          <div
            className={styles.treeNode}
            data-mindmap-node="true"
            key={node.id}
            data-last={isLast ? "true" : "false"}
            data-depth={depth}
            style={depth === 1 ? {
              "--branch-tone": /network\s*\+|networkplus/i.test(node.title) ? "#b34bc7"
                : /linux/i.test(node.title) ? "#4b8ff0"
                : nodeIndex % 2 === 0 ? "#b34bc7" : "#4b8ff0"
            } as CSSProperties : undefined}
          >
            <div className={styles.group} data-mindmap-group="true" data-open={expanded ? "true" : "false"}>
              <div className={styles.groupCard} data-mindmap-card="true">
                <button
                  type="button"
                  className={styles.groupSummary}
                  aria-expanded={expandable ? expanded : undefined}
                  aria-controls={expandable ? "learning-node-" + node.id : undefined}
                  disabled={!expandable}
                  onClick={() => setExpandedNodes(current => {
                    const next = new Set(current);
                    if (next.has(node.id)) next.delete(node.id);
                    else next.add(node.id);
                    return next;
                  })}
                >
                  <span className={styles.groupGlyph}><BookOpen size={15} /></span>
                  <span className={styles.groupTitle}>{node.title}</span>
                  <span className={styles.groupCount}>
                    {readOnly
                      ? expandable ? <>{fa(childCount)} زیرشاخه</> : "بدون زیرشاخه"
                      : <>{fa(finished)} / {fa(leafNodes.length)}</>}
                  </span>
                  {expandable ? <ChevronDown size={15} className={styles.chevron} /> : null}
                </button>
                {node.description ? <p className={styles.groupDescription}>{node.description}</p> : null}
              </div>
              {expandable && expanded && (
                <div
                  className={styles.children}
                  id={"learning-node-" + node.id}
                  data-mindmap-children="true"
                  data-multiple={childCount > 1 ? "true" : "false"}
                >
                  {renderNode(path, children, depth + 1)}
                </div>
              )}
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
        <div className={styles.treeNode} data-mindmap-node="true" key={node.id} data-last={isLast ? "true" : "false"} data-depth={depth}>
          <article data-mindmap-activity="true" className={styles.activity + (!readOnly && activityCompleted ? " " + styles.completed : "")}>
            <div className={styles.activityIcon}>{!readOnly && activityCompleted ? <Check size={15} /> : <Circle size={14} />}</div>
            <div className={styles.activityMain}>
              <div className={styles.activityHeading}>
                <span className={styles.typeLabel}>{labels[node.node_type] ?? "فعالیت"}</span>
                <strong>{node.title}</strong>
              </div>
              {node.description ? <p className={styles.activityDescription}>{node.description}</p> : null}
              {!readOnly && (
                <div className={styles.activityMeta}>
                  {node.estimated_minutes && node.estimated_minutes > 0
                    ? <span><Clock3 size={11} />{fa(node.estimated_minutes)} دقیقه</span>
                    : null}
                  {isCount
                    ? <span>{fa(completedCount)} از {fa(targetCount)} {node.unit_label || "واحد"}</span>
                    : null}
                </div>
              )}
              {!readOnly && isCount && (
                <div
                  className={styles.countTrack}
                  role="progressbar"
                  aria-label={"پیشرفت " + node.title}
                  aria-valuemin={0}
                  aria-valuemax={targetCount}
                  aria-valuenow={Math.min(completedCount, targetCount)}
                >
                  <i style={{ width: (targetCount > 0 ? Math.min(100, completedCount / targetCount * 100) : 0) + "%" }} />
                </div>
              )}
            </div>
            {readOnly ? null : isCount ? (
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

  function renderPathRoot(path: Path, tree: LearningPreviewTreeNode): ReactNode {
    const expanded = expandedNodes.has(path.id);
    const directChildren = tree.children.filter(node => node.node_type !== "structure-warning");
    const expandable = directChildren.length > 0;
    return (
      <div className={styles.treeNode} data-mindmap-node="true" key={path.id} data-last="true" data-depth={0}>
        <div className={styles.group} data-mindmap-group="true" data-open={expanded ? "true" : "false"} data-path-root="true">
          <button
            type="button"
            className={styles.groupSummary}
            data-mindmap-card="true"
            aria-expanded={expandable ? expanded : undefined}
            aria-controls={expandable ? "learning-path-" + path.id : undefined}
            disabled={!expandable}
            onClick={() => setExpandedNodes(current => {
              const next = new Set(current);
              if (next.has(path.id)) next.delete(path.id);
              else next.add(path.id);
              return next;
            })}
          >
            <span className={styles.groupGlyph}><GraduationCap size={16} /></span>
            <span className={styles.groupTitle}>{path.title}</span>
            <span className={styles.groupCount}>{fa(directChildren.length)} دوره</span>
            {expandable ? <ChevronDown size={15} className={styles.chevron} /> : null}
          </button>
          {expandable && expanded && (
            <div className={styles.children} id={"learning-path-" + path.id} data-mindmap-children="true">
              {renderNode(path, directChildren, 1)}
            </div>
          )}
        </div>
      </div>
    );
  }

  const pathStats = useMemo(() => Object.fromEntries(activePaths.map(path => {
    const tree = learningTreeByPath.get(path.id);
    const nodesById = sourceNodesByPath.get(path.id) ?? new Map<string, Node>();
    const leaves: LearningPreviewTreeNode[] = [];
    const visit = (nodes: LearningPreviewTreeNode[]) => {
      for (const node of nodes) {
        if (node.node_type === "structure-warning") continue;
        const children = node.children.filter(child => child.node_type !== "structure-warning");
        if (!children.length) {
          if (!groups.includes(node.node_type)) leaves.push(node);
        } else {
          visit(children);
        }
      }
    };
    visit(tree?.children ?? []);

    let total = 0;
    let done = 0;
    for (const leaf of leaves) {
      const node = nodesById.get(leaf.id);
      if (!node) continue;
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
  })), [activePaths, learningTreeByPath, sourceNodesByPath, progressByPath]);

  const roadmapStats = Object.values(pathStats).reduce((sum, item) => ({
    total: sum.total + item.total,
    done: sum.done + item.done,
    activities: sum.activities + item.activities
  }), { total: 0, done: 0, activities: 0 });
  const roadmapPercent = roadmapStats.total ? Math.round(roadmapStats.done / roadmapStats.total * 100) : 0;
  const structureWarnings = learningTrees.flatMap(tree =>
    tree.children
      .filter(node => node.node_type === "structure-warning")
      .map(node => ({
        id: node.id,
        pathTitle: tree.title,
        items: node.children.map(child => child.title),
      }))
  );

  return (
    <div className={styles.page}>
      <div className={styles.roadmapHeading}>
        <div>
          <span>مسیرهای آموزشی</span>
          <h2>{paths.length === 1 ? paths[0].title : "مسیرهای یادگیری"}</h2>
          <p>نقشه یکپارچه مسیرهای آموزشی و فصل‌های قابل پیگیری</p>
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
        <section className={styles.pathCard} data-unified-roadmap="true" data-preview-density={readOnly ? "compact" : undefined}>
          {!readOnly && (
            <>
              <div className={styles.stats}>
                <div><strong>{fa(roadmapPercent)}٪</strong><span>پیشرفت کل</span></div>
                <div><strong>{fa(roadmapStats.done)} / {fa(roadmapStats.total)}</strong><span>واحد تکمیل‌شده</span></div>
              </div>
              <div className={styles.progressTrack} role="progressbar" aria-label="پیشرفت کل مسیر یادگیری" aria-valuemin={0} aria-valuemax={100} aria-valuenow={roadmapPercent}>
                <i style={{ width: `${roadmapPercent}%` }} />
              </div>
            </>
          )}
          <div className={styles.treeHeading}>
            <h3>نقشه مسیر یادگیری</h3>
            <span>{fa(topLevelCourseCount)} دوره</span>
          </div>
          <div className={styles.treeTools}>
            <span>{fa(roadmapStats.activities)} واحد آموزشی</span>
            <button type="button" onClick={() => setExpandedNodes(new Set())} disabled={expandedNodes.size === 0}>جمع‌کردن همه</button>
            <button type="button" onClick={() => setExpandedNodes(new Set(expandableNodeIds))} disabled={expandableNodeIds.length === 0 || expandableNodeIds.every(id => expandedNodes.has(id))}>بازکردن همه</button>
          </div>
          <div className={styles.tree} data-mindmap="true" ref={mindMapRef}>
            <LearningMindMapConnectors containerRef={mindMapRef} />
            <div className={styles.mindMapRoot} data-mindmap-root="true" aria-label="ریشه نقشه یادگیری">
              <GraduationCap size={19} />
              <strong>برنامه یادگیری</strong>
              <span>{fa(activePaths.length)} مسیر اصلی</span>
            </div>
            <div className={styles.treeBranches} data-mindmap-branches="true" data-multiple="true">
              {activePaths.map(path => { const tree = learningTreeByPath.get(path.id); return tree ? renderPathRoot(path, tree) : null; })}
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
