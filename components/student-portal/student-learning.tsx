"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Circle, Clock3, Minus, Plus, Target } from "lucide-react";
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

const groups = ["chapter", "section"];
const labels: Record<string, string> = { chapter: "فصل", section: "بخش", video: "ویدئو", lesson: "درس", task: "فعالیت", practice: "تمرین", reading: "مطالعه", project: "پروژه", milestone: "مرحله" };
const fa = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0).toLocaleString("fa-IR");

function dateLabel(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "تاریخ نامعتبر";
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "تاریخ نامعتبر";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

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

        return (
          <div className={styles.treeNode} key={node.id} data-last={isLast ? "true" : "false"} data-depth={depth}>
            <details className={styles.group} open={depth === 0}>
              <summary className={styles.groupSummary} style={{ paddingInlineStart: depth * 14 }}>
                <span className={styles.groupNumber}>{fa(nodeIndex + 1)}</span>
                <span className={styles.groupGlyph}><BookOpen size={15} /></span>
                <span className={styles.groupTitle}>{node.title}</span>
                <span className={styles.groupCount}>{fa(finished)} / {fa(leafNodes.length)}</span>
                <ChevronDown size={15} className={styles.chevron} />
              </summary>
              <div className={styles.children} data-multiple={childCount > 1 ? "true" : "false"}>{renderNode(path, node.id, depth + 1, nextAncestors)}</div>
            </details>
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
            <span className={styles.activityNumber}>{fa(nodeIndex + 1)}</span>
            <div className={styles.activityIcon}>{activityCompleted ? <Check size={15} /> : <Circle size={14} />}</div>
            <div className={styles.activityMain}>
              <div className={styles.activityHeading}>
                <span className={styles.typeLabel}>{labels[node.node_type] ?? "فعالیت"}</span>
                <strong>{node.title}</strong>
              </div>
              {node.description && <p>{node.description}</p>}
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

  const hasPersonalRoadmap = paths.some(path => path.category === "personal");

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

  return (
    <div className={styles.page}>
      <div className={styles.roadmapHeading}>
        <div>
          <span>{hasPersonalRoadmap ? "PERSONAL GROWTH" : "LEARNING PLAN"}</span>
          <h2>{hasPersonalRoadmap ? "Personal Growth Roadmap" : "Course Roadmap"}</h2>
          <p>{hasPersonalRoadmap ? "نقشه یکپارچه رشد، یادگیری و مهارت‌های شما" : "تمام مسیرهای آموزشی در یک نقشه درختی یکپارچه"}</p>
        </div>
        <BookOpen size={21} />
      </div>
      {error && <div className={styles.error} role="alert">{error}</div>}
      {paths.length ? (
        <section className={styles.pathCard} data-unified-roadmap="true">
          <div className={styles.pathHeader}>
            <div className={styles.pathIcon}><Target size={18} /></div>
            <div className={styles.pathTitle}>
              <span>{hasPersonalRoadmap ? "PERSONAL ROADMAP" : "UNIFIED LEARNING MAP"}</span>
              <h2>{hasPersonalRoadmap ? "Personal Growth Roadmap" : "مسیر جامع یادگیری"}</h2>
              <p>شاخه‌ها، دوره‌ها و فعالیت‌ها در یک ساختار سلسله‌مراتبی</p>
            </div>
          </div>
          <div className={styles.stats}>
            <div><strong>{fa(roadmapPercent)}٪</strong><span>پیشرفت کل</span></div>
            <div><strong>{fa(roadmapStats.done)} / {fa(roadmapStats.total)}</strong><span>واحد تکمیل‌شده</span></div>
          </div>
          <div className={styles.progressTrack} role="progressbar" aria-label="پیشرفت کل مسیر یادگیری" aria-valuemin={0} aria-valuemax={100} aria-valuenow={roadmapPercent}>
            <i style={{ width: `${roadmapPercent}%` }} />
          </div>
          <div className={styles.treeHeading}><h3>نقشه مسیر</h3><span>{fa(paths.length)} شاخه اصلی</span></div>
          <div className={styles.tree}>
            <div className={styles.treeRoot}>
              <div className={styles.terminalPrompt} dir="ltr" aria-label="ریشه اصلی مسیر یادگیری">
                <span className={styles.promptBranch}>┌──</span>
                <span className={styles.promptIdentity}>(NOVA㉿LEARNING)</span>
                <span className={styles.promptPath}>-[PERSONAL GROWTH ROADMAP]</span>
              </div>
            </div>
            <div className={styles.treeBranches} data-multiple={paths.length > 1 ? "true" : "false"}>
              {paths.map((path, index) => {
                const stats = pathStats[path.id] ?? { total: 0, done: 0, percent: 0, activities: 0 };
                const category = ({ academic: "هدف درسی", skill: "کسب مهارت", professional: "مهارت شغلی", personal: "هدف شخصی" } as Record<string, string>)[path.category] ?? "مسیر یادگیری";
                return (
                  <div className={styles.treeNode} key={path.id} data-last={index === paths.length - 1 ? "true" : "false"} data-depth="0">
                    <details className={styles.group} open={index === 0 || hasPersonalRoadmap && path.category === "personal"}>
                      <summary className={styles.groupSummary}>
                        <span className={styles.groupGlyph}><BookOpen size={15} /></span>
                        <span className={styles.pathBranchHeading}>
                          <span className={styles.pathBranchCategory}>{category}</span>
                          <strong className={styles.groupTitle}>{path.title}</strong>
                        </span>
                        <span className={styles.groupCount}>{fa(stats.done)} / {fa(stats.total)}</span>
                        <span className={styles.pathBranchPercent}>{fa(stats.percent)}٪</span>
                        <ChevronDown size={15} className={styles.chevron} />
                      </summary>
                      {(path.starts_on || path.ends_on || path.description) && (
                        <div className={styles.pathBranchMeta}>
                          {path.description && <p>{path.description}</p>}
                          {path.starts_on && <span>شروع: {dateLabel(path.starts_on)}</span>}
                          {path.ends_on && <span>پایان: {dateLabel(path.ends_on)}</span>}
                        </div>
                      )}
                      <div className={styles.children} data-multiple={(path.learning_path_nodes ?? []).filter(node => node.parent_id === null).length > 1 ? "true" : "false"}>
                        {renderNode(path, null, 1)}
                      </div>
                    </details>
                  </div>
                );
              })}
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
