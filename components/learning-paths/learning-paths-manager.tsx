"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, Trash2, FolderTree, Archive, Send, ChevronDown, Target, Search, Layers3 } from "lucide-react";
import { createLearningPath, updateLearningPathStatus } from "@/app/learning-paths/actions";
import StudentLearning from "@/components/student-portal/student-learning";
import styles from "./learning-paths-manager.module.css";

type Student = { id: string; first_name: string; last_name: string; student_code: string; auth_user_id: string | null };
type NodeDraft = { id: string; parent_id: string | null; title: string; description: string; node_type: string; completion_mode: "checkbox" | "count" | null; target_count: string; unit_label: string; estimated_minutes: string };
type ExistingNode = { id: string; parent_id: string | null; title: string; description: string | null; node_type: string; completion_mode: string | null; target_count: number | null; unit_label: string | null; estimated_minutes: number | null; position: number; learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[] };
type Path = { id: string; student_id: string; title: string; description: string | null; category: string; status: string; starts_on: string | null; ends_on: string | null; students: { first_name: string; last_name: string; student_code: string } | null; learning_path_nodes: ExistingNode[] };

const nodeTypes = [
  { value: "chapter", label: "فصل آموزشی" }, { value: "section", label: "LEARNING TRACK" },
  { value: "video", label: "ویدئو" }, { value: "lesson", label: "درس" },
  { value: "task", label: "فعالیت" }, { value: "practice", label: "تمرین" },
  { value: "reading", label: "مطالعه" }, { value: "project", label: "پروژه" },
  { value: "milestone", label: "مرحله" }
];
const groupTypes = ["chapter", "section", "lesson"];
const emptyNode = (type = "chapter"): NodeDraft => ({
  id: crypto.randomUUID(), parent_id: null, title: "", description: "", node_type: type,
  completion_mode: groupTypes.includes(type) ? null : "checkbox", target_count: "", unit_label: "", estimated_minutes: ""
});

const fa = (n: number) => n.toLocaleString("fa-IR");

function ChapterCountPicker({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const parsed = Number(value);
  const selected = Number.isInteger(parsed) ? Math.min(99, Math.max(0, parsed)) : 0;
  const values = Array.from({ length: 100 }, (_, index) => index);

  useEffect(() => {
    const element = scroller.current;
    const active = element?.querySelector<HTMLElement>(`[data-count="${selected}"]`);
    if (element && active) {
      const delta = active.offsetTop + active.offsetHeight / 2 - (element.scrollTop + element.clientHeight / 2);
      if (Math.abs(delta) > 18) element.scrollTo({ top: element.scrollTop + delta, behavior: "smooth" });
    }
  }, [selected]);

  function syncFromScroll() {
    const element = scroller.current;
    if (!element) return;
    const center = element.scrollTop + element.clientHeight / 2;
    const items = Array.from(element.querySelectorAll<HTMLElement>("[data-count]"));
    let nearest = 0;
    let distance = Number.POSITIVE_INFINITY;
    for (const item of items) {
      const itemCenter = item.offsetTop + item.offsetHeight / 2;
      const delta = Math.abs(itemCenter - center);
      if (delta < distance) { distance = delta; nearest = Number(item.dataset.count); }
    }
    if (String(nearest) !== value) onChange(String(nearest));
  }

  return (
    <div
      className={styles.chapterPicker}
      role="group"
      aria-label={label}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width: 88, minWidth: 88 }}
    >
      <span className={styles.chapterPickerLabel} style={{ fontSize: 11, fontWeight: 650, color: "var(--foreground)" }}>تعداد موردنظر</span>
      <div
        className={styles.chapterPickerShell}
        style={{
          position: "relative", width: 82, height: 146, flex: "0 0 146px", overflow: "hidden",
          border: "1px solid color-mix(in srgb, #9b7bff 55%, var(--border))", borderRadius: 13,
          background: "linear-gradient(180deg, color-mix(in srgb, #8b5cf6 9%, var(--card)), var(--card))",
          boxShadow: "inset 0 1px 5px rgba(0,0,0,.14), 0 5px 16px rgba(0,0,0,.08)"
        }}
      >
        <span className={styles.chapterPickerHint} aria-hidden="true" style={{ position: "absolute", zIndex: 4, top: 7, right: 8, fontSize: 9, color: "var(--muted-foreground)", pointerEvents: "none" }}>فصل</span>
        <div
          className={styles.chapterPickerWindow}
          ref={scroller}
          onScroll={syncFromScroll}
          tabIndex={0}
          aria-label={label}
          style={{
            position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "stretch",
            width: "100%", height: "100%", minHeight: 0, minWidth: 0, boxSizing: "border-box",
            overflowX: "hidden", overflowY: "auto", padding: "55px 0", gap: 0,
            scrollbarWidth: "none", scrollSnapType: "y mandatory", overscrollBehavior: "contain",
            touchAction: "pan-y", WebkitOverflowScrolling: "touch"
          }}
        >
          {values.map(number => {
            const active = selected === number;
            return (
              <button
                type="button"
                key={number}
                data-count={number}
                aria-pressed={active}
                className={active ? styles.chapterPickerActive : styles.chapterPickerItem}
                onClick={() => onChange(String(number))}
                style={{
                  display: "flex", flex: "0 0 34px", alignItems: "center", justifyContent: "center",
                  boxSizing: "border-box", width: "100%", minWidth: 0, height: 34, minHeight: 34,
                  maxHeight: 34, margin: 0, padding: 0, border: 0, borderRadius: 0,
                  background: active ? "rgba(139,92,246,.16)" : "transparent",
                  color: active ? "#c4b5fd" : "var(--muted-foreground)",
                  font: "inherit", fontSize: active ? 20 : 12, fontWeight: active ? 800 : 550,
                  fontVariantNumeric: "tabular-nums", lineHeight: 1, whiteSpace: "nowrap",
                  scrollSnapAlign: "center", cursor: "pointer", textShadow: active ? "0 0 14px rgba(167,139,250,.28)" : "none"
                }}
              >
                {fa(number)}
              </button>
            );
          })}
        </div>
        <span aria-hidden="true" style={{ position: "absolute", zIndex: 3, inset: "0 0 auto", height: 38, pointerEvents: "none", background: "linear-gradient(var(--card), transparent)" }}/>
        <span aria-hidden="true" style={{ position: "absolute", zIndex: 3, inset: "auto 0 0", height: 38, pointerEvents: "none", background: "linear-gradient(transparent, var(--card))" }}/>
        <span aria-hidden="true" style={{ position: "absolute", zIndex: 2, top: 55, left: 5, right: 5, height: 34, borderTop: "1px solid rgba(167,139,250,.5)", borderBottom: "1px solid rgba(167,139,250,.5)", borderRadius: 7, background: "rgba(139,92,246,.08)", pointerEvents: "none" }}/>
      </div>
      <span className={styles.chapterPickerRange} style={{ fontSize: 9, color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>۰ — ۹۹</span>
    </div>
  );
}

function pathProgress(nodes: ExistingNode[], studentId: string) {
  const activities = nodes.filter(node => !groupTypes.includes(node.node_type));
  if (!activities.length) return { done: 0, total: 0, percent: 0 };
  let total = 0, done = 0;
  for (const node of activities) {
    const state = node.learning_path_progress?.find(item => item.student_id === studentId);
    if (node.completion_mode === "count") {
      total += node.target_count ?? 0;
      done += Math.min(state?.completed_count ?? 0, node.target_count ?? 0);
    } else {
      total += 1;
      done += state?.is_completed ? 1 : 0;
    }
  }
  return { done, total, percent: total ? Math.round(done / total * 100) : 0 };
}

export default function LearningPathsManager({ students, paths, loadError }: { students: Student[]; paths: Path[]; loadError: string | null }) {
  const router = useRouter();
  const [nodes, setNodes] = useState<NodeDraft[]>([]);
  const [expandedDraftNodes, setExpandedDraftNodes] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pathTitle, setPathTitle] = useState("");
  const [pathDescription, setPathDescription] = useState("");
  const [pathCategory, setPathCategory] = useState("academic");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [pathQuery, setPathQuery] = useState("");
  const [pathStatusFilter, setPathStatusFilter] = useState("active");
  const [showBuilder, setShowBuilder] = useState(false);
  const [editingPathId, setEditingPathId] = useState<string | null>(null);
  const [courseInput, setCourseInput] = useState("");
  const [chapterCounts, setChapterCounts] = useState<Record<string, string>>({});

  function createStandardStructure(courseNames = ["Network+", "Linux"]) {
    const next: NodeDraft[] = [];
    for (const courseName of courseNames) {
      const course = emptyNode("section");
      course.title = courseName;
      next.push(course);
    }
    setNodes(next);
    setChapterCounts({});
    setExpandedDraftNodes(new Set());
    setError("");
  }

  function addCourseFromInput() {
    const title = courseInput.trim().replace(/\s+/g, " ");
    if (!title) return;
    if (nodes.some(node => node.node_type === "section" && node.parent_id === null && node.title.localeCompare(title, undefined, { sensitivity: "base" }) === 0)) {
      setError("این دوره قبلاً به ساختار اضافه شده است.");
      return;
    }
    const currentTrackCount = nodes.filter(node => node.node_type === "section" && node.parent_id === null).length;
    if (nodes.length >= 200 || currentTrackCount >= 99) {
      setError("حداکثر ۹۹ دوره و ۲۰۰ گره در کل برنامه مجاز است.");
      return;
    }
    const track = emptyNode("section");
    track.title = title;
    setNodes(current => [...current, track]);
    setChapterCounts(current => ({ ...current, [track.id]: "0" }));
    setExpandedDraftNodes(current => new Set(current).add(track.id));
    setCourseInput("");
    setError("");
  }

  function applyChapterCount(trackId: string) {
    const desired = Number(chapterCounts[trackId] ?? "0");
    if (!Number.isInteger(desired) || desired < 0 || desired > 99) {
      setError("تعداد فصل هر دوره باید عددی بین ۰ تا ۹۹ باشد.");
      return;
    }
    const current = nodes.filter(node => node.parent_id === trackId && node.node_type === "chapter");
    if (desired < current.length) {
      setError("برای جلوگیری از حذف محتوای موجود، تعداد فصل را نمی‌توان کمتر از فصل‌های فعلی کرد. فصل‌های اضافی را از درخت حذف کن.");
      return;
    }
    const missing = desired - current.length;
    if (nodes.length + missing > 200) {
      setError("با این تعداد فصل، سقف ۲۰۰ گره برنامه رد می‌شود.");
      return;
    }
    if (!missing) {
      setError("");
      setMessage("تعداد فصل‌های این دوره از قبل مطابق مقدار انتخاب‌شده است.");
      return;
    }
    const additions: NodeDraft[] = [];
    for (let index = current.length + 1; index <= desired; index += 1) {
      const chapter = emptyNode("chapter");
      chapter.title = `فصل ${fa(index)}`;
      chapter.parent_id = trackId;
      additions.push(chapter);
    }
    setNodes(currentNodes => [...currentNodes, ...additions]);
    setExpandedDraftNodes(currentExpanded => new Set(currentExpanded).add(trackId));
    setError("");
    setMessage(`${fa(missing)} فصل به دوره اضافه شد.`);
  }

  function addTrack() {
    if (nodes.length >= 200) { setError("حداکثر ۲۰۰ گره در هر برنامه مجاز است."); return; }
    const item = emptyNode("section");
    item.title = `دوره آموزشی ${fa(nodes.filter(node => node.node_type === "section" && node.parent_id === null).length + 1)}`;
    setNodes(current => [...current, item]);
    setExpandedDraftNodes(current => new Set(current).add(item.id));
    setError("");
  }

  function addLesson(chapterId: string) {
    if (nodes.length >= 200) { setError("حداکثر ۲۰۰ گره در هر برنامه مجاز است."); return; }
    const item = emptyNode("lesson"); item.title = "درس جدید"; item.parent_id = chapterId;
    setNodes(current => [...current, item]);
    setExpandedDraftNodes(current => new Set(current).add(chapterId));
    setError("");
  }

  function openExistingPath(path: Path) {
    setEditingPathId(path.id); setPathTitle(path.title); setSelectedStudentId(path.student_id);
    setPathDescription(path.description ?? ""); setPathCategory(path.category);
    setStartsOn(path.starts_on ?? ""); setEndsOn(path.ends_on ?? "");
    const orderedNodes = (path.learning_path_nodes ?? []).slice().sort((a, b) => a.position - b.position);
    const trackTitles = new Map<string, string>(orderedNodes.filter(node => node.node_type === "section" && node.parent_id === null).map((node, index) => [
      node.id, /^(?:learning\\s*track|زیرشاخه)(?:\\s*[۰-۹0-9]+)?$/i.test(node.title.trim())
        ? index === 0 ? "Network+" : index === 1 ? "Linux" : `دوره آموزشی ${fa(index + 1)}`
        : node.title
    ] as const));
    const chapterIndexes = new Map<string, number>();
    const savedNodes = orderedNodes.map(node => {
      let title = node.title;
      if (node.node_type === "section" && trackTitles.has(node.id)) title = trackTitles.get(node.id)!;
      if (node.node_type === "chapter" && /^(?:chapter|subtopic|زیرشاخه|فصل جدید)(?:\\s*[۰-۹0-9]+)?$/i.test(title.trim())) {
        const index = (chapterIndexes.get(node.parent_id ?? "") ?? 0) + 1;
        chapterIndexes.set(node.parent_id ?? "", index);
        title = `فصل ${fa(index)}`;
      }
      return {
        id: node.id, parent_id: node.parent_id, title, description: node.description ?? "",
        node_type: node.node_type, completion_mode: node.completion_mode === "count" ? "count" as const : node.completion_mode === "checkbox" ? "checkbox" as const : null,
        target_count: node.target_count == null ? "" : String(node.target_count), unit_label: node.unit_label ?? "",
        estimated_minutes: node.estimated_minutes == null ? "" : String(node.estimated_minutes)
      };
    });
    setNodes(savedNodes);
    setExpandedDraftNodes(new Set(savedNodes.filter(node => node.node_type === "section" && node.parent_id === null).map(node => node.id)));
    setShowBuilder(true); setMessage(""); setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openBuilder() {
    if (showBuilder) {
      setShowBuilder(false);
      return;
    }
    setEditingPathId(null);
    setPathDescription(""); setPathCategory("academic"); setStartsOn(""); setEndsOn("");
    setPathTitle("Course Roadmap");
    setSelectedStudentId("");
    setChapterCounts({});
    setCourseInput("");
    setChapterCounts({});
    createStandardStructure(["Network+", "Linux"]);
    setShowBuilder(true);
  }

  function updateNode(id: string, patch: Partial<NodeDraft>) {
    setNodes(current => current.map(node => node.id === id ? { ...node, ...patch } : node));
  }

  function addChapter(trackId: string) {
    const currentCount = nodes.filter(node => node.parent_id === trackId && node.node_type === "chapter").length;
    const totalChapters = nodes.filter(node => node.node_type === "chapter").length;
    if (nodes.length >= 200 || currentCount >= 99 || totalChapters >= 198) {
      setError("حداکثر ۹۹ فصل برای هر مسیر و ۲۰۰ گره در کل برنامه مجاز است.");
      return;
    }
    const item = emptyNode("chapter");
    item.title = `فصل جدید ${fa(currentCount + 1)}`;
    item.parent_id = trackId;
    setNodes(current => [...current, item]);
    setExpandedDraftNodes(current => new Set(current).add(trackId));
    setError("");
  }

  function addActivity(chapterId: string) {
    if (nodes.length >= 200) {
      setError("حداکثر ۲۰۰ گره در هر برنامه مجاز است. برای افزودن فعالیت جدید، ابتدا یک مورد دیگر را حذف کن.");
      return;
    }
    const item = emptyNode("practice");
    item.title = "تمرین جدید";
    item.parent_id = chapterId;
    setNodes(current => [...current, item]);
    setExpandedDraftNodes(current => new Set(current).add(chapterId));
    setError("");
  }

  function renderDraftNodes(parentId: string | null = null, ancestors = new Set<string>()): ReactNode {
    const children = nodes.filter(node => node.parent_id === parentId && !ancestors.has(node.id));
    return children.map((node, index) => {
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      const isTrack = node.node_type === "section";
      const isChapter = node.node_type === "chapter";
      const isLesson = node.node_type === "lesson";
      const isGroup = isTrack || isChapter || isLesson;
      const childCount = nodes.filter(item => item.parent_id === node.id).length;
      const isExpanded = expandedDraftNodes.has(node.id);
      const activityTypeOptions = nodeTypes.filter(type => !groupTypes.includes(type.value));
      return (
        <div className={styles.draftTreeItem} key={node.id} data-last={index === children.length - 1 ? "true" : "false"}>
          <article className={`${styles.nodeRow} ${isTrack ? styles.trackRow : isChapter ? styles.chapterRow : styles.activityRow}`} data-node-kind={isTrack ? "track" : isChapter ? "chapter" : "activity"}>
            <span className={styles.nodeBranch} aria-hidden="true">{index === children.length - 1 ? "└──" : "├──"}</span>
            <span className={styles.nodeIndex}>{fa(index + 1)}</span>
            <div className={styles.nodeFields}>
              <div className={styles.nodeTitleLine}>
                <span className={styles.nodeType}>{isTrack ? "دوره" : isChapter ? "فصل" : isLesson ? "درس" : (nodeTypes.find(type => type.value === node.node_type)?.label ?? "فعالیت")}</span>
                <input aria-label="عنوان مورد" value={node.title} onChange={e => updateNode(node.id, { title: e.target.value })} placeholder={isTrack ? "نام دوره" : isChapter ? "نام فصل" : isLesson ? "نام درس" : "عنوان فعالیت"} />
                {isTrack && <button type="button" className={styles.nodeAddButton} onClick={() => addChapter(node.id)}><Plus size={13}/> فصل</button>}
                {isChapter && <button type="button" className={styles.nodeAddButton} onClick={() => addLesson(node.id)}><Plus size={13}/> درس</button>}
                {isLesson && <button type="button" className={styles.nodeAddButton} onClick={() => addActivity(node.id)}><Plus size={13}/> فعالیت</button>}
                {isGroup && childCount > 0 && <button type="button" className={styles.nodeExpandButton} aria-expanded={isExpanded} aria-label={isExpanded ? "جمع‌کردن زیرمجموعه‌ها" : "نمایش زیرمجموعه‌ها"} onClick={() => setExpandedDraftNodes(current => { const next = new Set(current); if (next.has(node.id)) next.delete(node.id); else next.add(node.id); return next; })}><span>{fa(childCount)}</span><ChevronDown size={14}/></button>}
                <button type="button" className={styles.removeNode} disabled={isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1} title={isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1 ? "حداقل یک دوره باید باقی بماند" : "حذف مورد"} onClick={() => removeNode(node.id)} aria-label="حذف مورد و زیرمجموعه‌ها"><Trash2 size={15}/></button>
              </div>
              <details className={styles.nodeSettings}>
                <summary>{isGroup ? "توضیحات و تنظیمات بخش" : "جزئیات فعالیت و روش پیگیری"} <span>{childCount ? `${fa(childCount)} زیرمجموعه` : "ویرایش جزئیات"}</span></summary>
                <div className={styles.nodeSettingsGrid}>
                  <label className={styles.nodeDescription}>توضیحات و دستورالعمل
                    <textarea value={node.description} maxLength={1500} onChange={e => updateNode(node.id, { description: e.target.value })} placeholder={isTrack ? "هدف این مسیر و مهارت‌هایی که هنرجو کسب می‌کند..." : isChapter ? "خلاصه فصل و پیش‌نیازها..." : "شرح کار، منبع مطالعه یا معیار انجام فعالیت..."}/>
                  </label>
                  {!isGroup && <>
                    <label>نوع فعالیت
                      <select value={node.node_type} onChange={e => updateNode(node.id, { node_type: e.target.value })}>
                        {activityTypeOptions.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                      </select>
                    </label>
                    <label>روش ثبت پیشرفت
                      <select value={node.completion_mode ?? "checkbox"} onChange={e => updateNode(node.id, { completion_mode: e.target.value as "checkbox" | "count", target_count: e.target.value === "count" ? (node.target_count || "10") : "", unit_label: e.target.value === "count" ? (node.unit_label || "تمرین") : "" })}>
                        <option value="checkbox">انجام شد / انجام نشده</option>
                        <option value="count">شمارش مرحله‌ای</option>
                      </select>
                    </label>
                    {node.completion_mode === "count" && <>
                      <label>تعداد هدف
                        <input type="number" min="1" max="10000" value={node.target_count} onChange={e => updateNode(node.id, { target_count: e.target.value })} placeholder="مثلاً ۱۰"/>
                      </label>
                      <label>واحد شمارش
                        <input value={node.unit_label} maxLength={40} onChange={e => updateNode(node.id, { unit_label: e.target.value })} placeholder="ویدئو، تمرین، صفحه..."/>
                      </label>
                    </>}
                    <label>زمان تخمینی (دقیقه)
                      <input type="number" min="1" max="100000" value={node.estimated_minutes} onChange={e => updateNode(node.id, { estimated_minutes: e.target.value })} placeholder="مثلاً ۳۰"/>
                    </label>
                  </>}
                </div>
              </details>
            </div>
          </article>
          {childCount > 0 && isExpanded && <div className={styles.draftTreeChildren}>{renderDraftNodes(node.id, nextAncestors)}</div>}
        </div>
      );
    });
  }

  function removeNode(id: string) {
    const target = nodes.find(node => node.id === id);
    if (target?.node_type === "section" && nodes.filter(node => node.node_type === "section" && node.parent_id === null).length <= 1) {
      setError("حداقل یک دوره آموزشی باید در برنامه باقی بماند.");
      return;
    }
    if (target?.node_type === "chapter" && target.parent_id) {
      const chapterCount = nodes.filter(node => node.parent_id === target.parent_id && node.node_type === "chapter").length;
      if (chapterCount <= 1) {
        setError("هر مسیر آموزشی باید حداقل یک فصل داشته باشد.");
        return;
      }
    }
    const removed = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const node of nodes) if (node.parent_id && removed.has(node.parent_id) && !removed.has(node.id)) {
        removed.add(node.id); changed = true;
      }
    }
    setNodes(current => current.filter(node => !removed.has(node.id)));
  }

  const serializedNodes = useMemo(() => nodes.map((node, position) => ({
    id: node.id, parent_id: node.parent_id, title: node.title, description: node.description,
    node_type: node.node_type, completion_mode: node.completion_mode,
    target_count: node.completion_mode === "count" ? Number(node.target_count) : null,
    unit_label: node.completion_mode === "count" ? node.unit_label : null,
    estimated_minutes: node.estimated_minutes ? Number(node.estimated_minutes) : null, position
  })), [nodes]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(""); setError("");
    const trackRoots = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
    if (trackRoots.length < 1 || trackRoots.some(track => !nodes.some(node => node.parent_id === track.id && node.node_type === "chapter"))) {
      setError("ساختار باید حداقل یک دوره و برای هر دوره دست‌کم یک فصل داشته باشد.");
      return;
    }
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    formData.set("nodes_json", JSON.stringify(serializedNodes));
    if (editingPathId) formData.set("path_id", editingPathId);
    startTransition(async () => {
      const result = await createLearningPath(formData);
      if (result.error) { setError(result.error); return; }
      setMessage(result.success ?? "مسیر ذخیره شد.");
      setNodes([]);
      setEditingPathId(null);
      setPathDescription(""); setPathCategory("academic"); setStartsOn(""); setEndsOn("");
      setShowBuilder(false);
      setPathTitle("");
      setSelectedStudentId("");
      setExpandedDraftNodes(new Set());
      formElement.reset();
      router.refresh();
    });
  }

  function changeStatus(id: string, status: "published" | "archived") {
    setMessage(""); setError("");
    startTransition(async () => {
      const result = await updateLearningPathStatus(id, status);
      if (result.error) setError(result.error);
      else { setMessage(result.success ?? "وضعیت به‌روزرسانی شد."); router.refresh(); }
    });
  }

  function renderExistingNodes(items: ExistingNode[], parentId: string | null = null, depth = 0, ancestors = new Set<string>()): ReactNode {
    const children = items
      .filter(node => node.parent_id === parentId && !ancestors.has(node.id))
      .sort((a, b) => a.position - b.position);
    const parent = parentId ? items.find(item => item.id === parentId) : null;
    return children.map((node, index) => {
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      const genericTitle = /^(?:زیرشاخه(?:\s*[۰-۹0-9]+)?|learning\s*track(?:\s*[۰-۹0-9]+)?|subtopic|chapter|فصل\s*جدید)$/i.test(node.title.trim());
      const displayTitle = genericTitle && node.node_type === "section"
        ? (index === 0 ? "Network+" : index === 1 ? "Linux" : `مسیر آموزشی ${fa(index + 1)}`)
        : genericTitle && node.node_type === "chapter" && parent?.node_type === "section"
          ? `فصل ${fa(index + 1)}`
          : node.title;
      const typeLabel = nodeTypes.find(type => type.value === node.node_type)?.label
        ?? (node.node_type === "chapter" ? "فصل آموزشی" : "فعالیت");
      return (
        <div className={styles.existingNode} key={node.id} data-last={index === children.length - 1 ? "true" : "false"}>
          <div className={styles.existingNodeLine} style={{ paddingInlineStart: depth * 15 }}>
            <span>{index === children.length - 1 ? "└" : "├"}</span>
            <small>{typeLabel}</small>
            <strong>{displayTitle}</strong>
          </div>
          {renderExistingNodes(items, node.id, depth + 1, nextAncestors)}
        </div>
      );
    });
  }

  const filteredPaths = useMemo(() => paths.filter(path => {
    const query = pathQuery.trim().toLocaleLowerCase();
    const student = path.students ? `${path.students.first_name} ${path.students.last_name} ${path.students.student_code}` : "";
    const matchesQuery = !query || `${path.title} ${student}`.toLocaleLowerCase().includes(query);
    return matchesQuery && (pathStatusFilter === "all" || (pathStatusFilter === "active" ? path.status !== "archived" : path.status === pathStatusFilter));
  }), [paths, pathQuery, pathStatusFilter]);

  return (
    <div className="content">
      <div className="module-heading">
        <div><div className="eyebrow"><span className="live-dot"/> طراحی هدف و برنامه آموزشی</div><h1>اهداف و مسیر یادگیری</h1><p className="module-subtitle">هدف‌های ماهانه، فصل‌ها، سرفصل‌ها و فعالیت‌های قابل پیگیری هر هنرجو</p></div>
        <div className={styles.headingActions}><div className={styles.headingMark}><BookOpenCheck size={22}/><span>Learning paths</span></div><button type="button" className={styles.createPathButton} onClick={openBuilder}><Plus size={15}/>{showBuilder ? "بستن ویرایشگر" : "مسیر جدید"}</button></div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {error && <div className="student-alert student-alert-error" role="alert">{error}</div>}
      {loadError && <div className="student-alert student-alert-error" role="alert">{loadError}</div>}

      {showBuilder && <section className={`panel ${styles.builder}`}>
        <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><Target size={17}/></span><div><h2>{editingPathId ? "ویرایش برنامه آموزشی" : "برنامه آموزشی جدید"}</h2><p>دوره‌ها، فصل‌ها، درس‌ها و فعالیت‌ها را از یک ساختار واحد مدیریت کن.</p></div></div></div>
        <form onSubmit={submit}>
          <div className={`${styles.formGrid} ${styles.basicFields}`}>
            <label>هنرجو
              {editingPathId && <input type="hidden" name="student_id" value={selectedStudentId}/>}
              <select name="student_id" required disabled={Boolean(editingPathId)} value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)}>
                <option value="" disabled>انتخاب هنرجو</option>
                {students.map(student => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} — {student.student_code}{!student.auth_user_id ? " · بدون حساب فعال" : ""}</option>)}
              </select>
            </label>
            <label>نام مسیر اصلی<input name="title" required minLength={2} maxLength={160} value={pathTitle} onChange={e => setPathTitle(e.target.value)} placeholder="Course Roadmap"/></label>
          </div>
          {selectedStudentId && !students.find(student => student.id === selectedStudentId)?.auth_user_id && (
            <div className={styles.accountNotice} role="status">این هنرجو هنوز حساب ورود فعال ندارد. می‌توانی مسیر را به‌صورت پیش‌نویس ذخیره کنی؛ برای انتشار و نمایش در پنل هنرجو ابتدا باید حساب او فعال شود.</div>
          )}
          <details className={styles.advancedSettings}>
            <summary>تنظیمات برنامه <span>توضیحات، دسته‌بندی و بازه اجرا</span></summary>
            <div className={styles.formGrid}>
              <label className={styles.full}>توضیحات کلی برنامه
                <textarea name="description" maxLength={2000} value={pathDescription} onChange={e => setPathDescription(e.target.value)} placeholder="هدف کلی، خروجی مورد انتظار و شیوه اجرای این برنامه..."/>
              </label>
              <label>دسته‌بندی
                <select name="category" value={pathCategory} onChange={e => setPathCategory(e.target.value)}>
                  <option value="academic">آموزشی</option><option value="professional">شغلی</option><option value="skill">مهارتی</option><option value="personal">شخصی</option><option value="language">زبان</option><option value="other">عمومی</option>
                </select>
              </label>
              <label>تاریخ شروع<input type="date" name="starts_on" value={startsOn} onChange={e => setStartsOn(e.target.value)}/></label>
              <label>تاریخ پایان<input type="date" name="ends_on" value={endsOn} onChange={e => setEndsOn(e.target.value)}/></label>
            </div>
          </details>

          <div className={styles.builderStats} aria-label="خلاصه ساختار برنامه">
            <div><span>دوره‌ها</span><strong>{fa(nodes.filter(node => node.node_type === "section" && node.parent_id === null).length)}</strong></div>
            <div><span>فصل‌ها</span><strong>{fa(nodes.filter(node => node.node_type === "chapter").length)}</strong></div>
            <div><span>درس‌ها</span><strong>{fa(nodes.filter(node => node.node_type === "lesson").length)}</strong></div>
            <div><span>فعالیت‌ها</span><strong>{fa(nodes.filter(node => !groupTypes.includes(node.node_type)).length)}</strong></div>
          </div>
          <div className={styles.nodeBuilder}>
            <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>ساختار آموزشی</h2><p>ابتدا دوره‌ها را تعریف کن، سپس تعداد فصل‌ها را تنظیم و درخت آموزشی را تکمیل کن.</p></div></div><span className={styles.nodeCount}>{fa(nodes.length)} گره</span></div>
            {!editingPathId && <div className={styles.quickSetup}>
              <label className={styles.quickSetupField}>۰۱ / تعریف دوره‌ها
                <div className={styles.courseEntry}>
                  <input value={courseInput} onChange={e => setCourseInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCourseFromInput(); } }} placeholder="مثلاً CCNA، Python، Network+..." maxLength={100} aria-label="نام دوره جدید"/>
                  <button type="button" className={styles.addCourseButton} onClick={addCourseFromInput} disabled={!courseInput.trim()}><Plus size={14}/> افزودن</button>
                </div>
                <small>هر دوره پس از افزودن با صفر فصل ساخته می‌شود؛ سپس تعداد فصل آن را در مرحله بعد تعیین کن.</small>
              </label>

            </div>}
            {!editingPathId && <div className={styles.courseChapterSetup}>
              <div className={styles.courseChapterHeader}>
                <div><strong>۰۲ / تعداد فصل هر دوره</strong><span>برای هر دوره جداگانه تعداد فصل را انتخاب و اعمال کن.</span></div>
                <span className={styles.courseChapterLimit}>۰ تا ۹۹ فصل</span>
              </div>
              <div className={styles.courseChapterList}>
                {nodes.filter(node => node.node_type === "section" && node.parent_id === null).map((track, index) => {
                  const count = nodes.filter(node => node.parent_id === track.id && node.node_type === "chapter").length;
                  return <div className={styles.courseChapterRow} key={track.id}>
                    <div className={styles.courseChapterIdentity}>
                      <span className={styles.courseChapterIndex}>{fa(index + 1)}</span>
                      <strong>{track.title}</strong>
                      <span className={styles.courseChapterCurrent}>{fa(count)} فصل فعلی</span>
                    </div>
                    <ChapterCountPicker
                      label={`تعداد فصل دوره ${track.title}`}
                      value={chapterCounts[track.id] ?? String(count)}
                      onChange={nextValue => setChapterCounts(current => ({ ...current, [track.id]: nextValue }))}
                    />
                    <button type="button" className={styles.applyChapterButton} onClick={() => applyChapterCount(track.id)}>اعمال تعداد</button>
                  </div>;
                })}
              </div>
            </div>}
            {nodes.length ? (
              <details open className={styles.nodeEditor}><summary>۰۳ / ویرایش ساختار درختی <span>{fa(nodes.filter(node => node.node_type === "section" && node.parent_id === null).length)} دوره · {fa(nodes.filter(node => node.node_type === "chapter").length)} فصل · {fa(nodes.filter(node => node.node_type === "lesson").length)} درس · {fa(nodes.filter(node => !groupTypes.includes(node.node_type)).length)} فعالیت</span></summary><div className={styles.nodeList}>{renderDraftNodes()}</div></details>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={20}/><strong>ساختار آماده نیست</strong><span>از دکمهٔ افزودن دوره، فصل، درس یا فعالیت استفاده کن.</span></div>
            )}
            <details className={styles.studentPreview}>
              <summary><strong>پیش‌نمایش پنل هنرجو</strong><span>برای مشاهدهٔ نسخه نهایی باز کن</span></summary>
              <StudentLearning
                readOnly
                studentId={selectedStudentId || "preview"}
                paths={[{
                  id: editingPathId || "learning-hub-preview",
                  title: pathTitle || "LEARNING HUB",
                  description: pathDescription || null,
                  category: pathCategory,
                  starts_on: startsOn || null,
                  ends_on: endsOn || null,
                  learning_path_nodes: serializedNodes.map(node => ({ ...node, learning_path_progress: [] }))
                }]}
              />
            </details>
          </div>
          <div className={styles.formFooter}><span>{editingPathId ? "ویرایش مسیر ذخیره‌شده؛ شناسه درس‌ها حفظ می‌شود تا پیشرفت هنرجو باقی بماند." : "پس از ذخیره، از کارت مسیر می‌توانی آن را منتشر کنی تا در پنل هنرجو نمایش داده شود."}</span><button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : editingPathId ? "ذخیره تغییرات مسیر" : "ذخیره LEARNING HUB"}</button></div>
        </form>
      </section>}

      <div className={styles.listHeading}><div><h2>مسیرهای تعریف‌شده</h2><p>پیشرفت هنرجویان و وضعیت انتشار</p></div><span>{fa(paths.length)} مسیر</span></div>
      <div className={styles.libraryToolbar}>
        <label className={styles.searchBox}><Search size={16}/><input value={pathQuery} onChange={e=>setPathQuery(e.target.value)} placeholder="جست‌وجوی عنوان مسیر یا هنرجو..." aria-label="جست‌وجوی مسیرها"/></label>
        <label className={styles.filterBox}><Layers3 size={15}/><select value={pathStatusFilter} onChange={e=>setPathStatusFilter(e.target.value)} aria-label="فیلتر وضعیت مسیر"><option value="active">مسیرهای فعال</option><option value="all">همه وضعیت‌ها</option><option value="published">منتشرشده</option><option value="draft">پیش‌نویس</option><option value="archived">بایگانی‌شده</option></select></label>
        <span className={styles.resultCount}>{fa(filteredPaths.length)} نتیجه</span>
      </div>
      <div className={styles.pathGrid}>
        {filteredPaths.map(path => {
          const pathNodes = path.learning_path_nodes ?? [];
          const progress = pathProgress(pathNodes, path.student_id);
          const pathCounts = {
            courses: pathNodes.filter(node => node.node_type === "section" && node.parent_id === null).length,
            chapters: pathNodes.filter(node => node.node_type === "chapter").length,
            lessons: pathNodes.filter(node => node.node_type === "lesson").length,
            activities: pathNodes.filter(node => !groupTypes.includes(node.node_type)).length
          };
          return <article className={`panel ${styles.pathCard}`} key={path.id}>
            <div className={styles.pathTop}><span className={`${styles.status} ${path.status === "published" ? styles.published : path.status === "archived" ? styles.archived : styles.draft}`}>{path.status === "published" ? "منتشرشده" : path.status === "archived" ? "بایگانی‌شده" : "پیش‌نویس"}</span><span className={styles.category}>{({academic:"درسی",language:"زبان",skill:"مهارتی",professional:"شغلی",personal:"شخصی",other:"عمومی"} as Record<string,string>)[path.category] ?? "عمومی"}</span></div>
            <h3>{path.title}</h3>
            <p className={styles.studentName}>{path.students ? `${path.students.first_name} ${path.students.last_name} · ${path.students.student_code}` : "هنرجو"}</p>
            <div className={styles.pathStats} aria-label="آمار ساختار مسیر">
              <span>{fa(pathCounts.courses)} دوره</span><span>{fa(pathCounts.chapters)} فصل</span><span>{fa(pathCounts.lessons)} درس</span><span>{fa(pathCounts.activities)} فعالیت</span>
            </div>
            <div className={styles.progressMeta}><span>پیشرفت ثبت‌شده</span><strong>{fa(progress.percent)}٪</strong></div>
            <div className={styles.progressTrack}><i style={{width:`${progress.percent}%`}}/></div>
            <div className={styles.progressFoot}>{fa(progress.done)} از {fa(progress.total)} واحد پیشرفت</div>
            <details className={styles.pathDetails}><summary>نمایش ساختار درختی <ChevronDown size={14}/></summary><div className={styles.existingTree}>{renderExistingNodes(pathNodes)}</div></details>
            <div className={styles.pathActions}>{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>openExistingPath(path)}>ویرایش ساختار</button>}{path.status === "draft" && <button type="button" className="button button-primary" disabled={pending} onClick={()=>changeStatus(path.id,"published")}><Send size={14}/> انتشار</button>}{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>changeStatus(path.id,"archived")}><Archive size={14}/> بایگانی</button>}</div>
          </article>;
        })}
        {!filteredPaths.length && <div className={`panel ${styles.emptyList}`}><BookOpenCheck size={25}/><strong>{paths.length ? "نتیجه‌ای پیدا نشد" : "هنوز مسیری تعریف نشده است"}</strong><span>{paths.length ? "عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." : "اولین هدف آموزشی یا مهارتی را از فرم بالا بسازید."}</span></div>}
      </div>
    </div>
  );
}
