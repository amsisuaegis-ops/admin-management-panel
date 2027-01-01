"use client";

import { useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, Trash2, FolderTree, Archive, RotateCcw, Send, ChevronDown, Target, Search, Layers3, ArrowUp, ArrowDown, GraduationCap } from "lucide-react";
import { createLearningPath, createLearningPathsForStudents, restoreLearningPath, updateLearningPathStatus } from "@/app/learning-paths/actions";
import StudentLearning from "@/components/student-portal/student-learning";
import LearningMindMapConnectors from "@/components/student-portal/learning-mindmap-connectors";
import NumericStepper from "@/components/shared/numeric-stepper";
import styles from "./learning-paths-manager.module.css";
import { getLearningPathRestoreStatus } from "@/lib/learning-path-status";
import { calculateLearningPathProgress } from "@/lib/learning-path-progress";
import { adaptAssignedPathNode } from "@/lib/learning-tree/adapters";
import { getManagedNodeRelations, getManagedParentCandidates, moveManagedSubtree, normalizeManagedTree, reorderManagedSiblings, type ManagedTreeRecord } from "@/lib/learning-tree/manager-operations";
type Student = { id: string; first_name: string; last_name: string; student_code: string; auth_user_id: string | null };
type NodeDraft = ManagedTreeRecord & { description: string; completion_mode: "checkbox" | "count" | null; target_count: string; unit_label: string; estimated_minutes: string; source_roadmap_id?: string | null; source_roadmap_node_id?: string | null };
type ExistingNode = { id: string; parent_id: string | null; title: string; description: string | null; node_type: string; completion_mode: string | null; target_count: number | null; unit_label: string | null; estimated_minutes: number | null; position: number; is_archived?: boolean; learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[] };
type Path = { id: string; student_id: string; updated_at: string; title: string; description: string | null; category: string; status: string; starts_on: string | null; ends_on: string | null; students: { first_name: string; last_name: string; student_code: string } | null; learning_path_nodes: ExistingNode[] };
type RoadmapTemplate = { id: string; name: string; description: string | null; status: string; learning_roadmap_nodes: { id: string; parent_id: string | null; title: string; description: string | null; node_type: "course" | "chapter" | "lesson"; estimated_minutes: number | null; position: number; is_archived?: boolean }[] };

const nodeTypes = [
  { value: "chapter", label: "فصل آموزشی" }, { value: "section", label: "درس آموزشی" },
  { value: "video", label: "ویدئو" }, { value: "lesson", label: "بخش قدیمی" }, { value: "episode", label: "قسمت" },
  { value: "task", label: "فعالیت" }, { value: "practice", label: "تمرین" },
  { value: "reading", label: "مطالعه" }, { value: "project", label: "پروژه" },
  { value: "milestone", label: "مرحله" }
];
const groupTypes = ["chapter", "section", "lesson"];
const emptyNode = (type = "chapter"): NodeDraft => ({
  id: crypto.randomUUID(), parent_id: null, title: "", description: "", node_type: type, position: 0,
  completion_mode: groupTypes.includes(type) ? null : "checkbox", target_count: "", unit_label: "", estimated_minutes: "", source_roadmap_id: null, source_roadmap_node_id: null
});

const fa = (n: number) => n.toLocaleString("fa-IR");


export default function LearningPathsManager({ students, paths, roadmaps, loadError }: { students: Student[]; paths: Path[]; roadmaps: RoadmapTemplate[]; loadError: string | null }) {
  const router = useRouter();
  const editorMindMapRef = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<NodeDraft[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedDraftNodes, setExpandedDraftNodes] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pathTitle, setPathTitle] = useState("برنامه یادگیری جدید");
  const [additionalPathTitles, setAdditionalPathTitles] = useState<string[]>([]);
  const [pathDescription, setPathDescription] = useState("");
  const [pathCategory, setPathCategory] = useState("academic");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [studentAccountFilter, setStudentAccountFilter] = useState<"all" | "connected" | "unconnected">("all");
  const [pathQuery, setPathQuery] = useState("");
  const [pathStatusFilter, setPathStatusFilter] = useState("active");
  const [showBuilder, setShowBuilder] = useState(true);
  const [editingPathId, setEditingPathId] = useState<string | null>(null);
  const [editingPathUpdatedAt, setEditingPathUpdatedAt] = useState<string | null>(null);
  const [courseInput, setCourseInput] = useState("");
  const [chapterCounts, setChapterCounts] = useState<Record<string, string>>({});
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [builderStep, setBuilderStep] = useState(1);

  function createStandardStructure(courseNames: string[]) {
    const next: NodeDraft[] = [];
    const counts: Record<string, string> = {};
    const expanded = new Set<string>();
    for (const courseName of courseNames) {
      const course = emptyNode("section");
      course.title = courseName;
      const chapter = emptyNode("chapter");
      chapter.title = "فصل ۱";
      chapter.parent_id = course.id;
      next.push(course, chapter);
      counts[course.id] = "1";
      expanded.add(course.id);
    }
    setNodes(next);
    setChapterCounts(counts);
    setExpandedDraftNodes(expanded);
    setError("");
  }

  function addCourseFromInput() {
    const title = courseInput.trim().replace(/\s+/g, " ");
    if (!title) return;
    if (nodes.some(node => node.node_type === "section" && node.parent_id === null && node.title.localeCompare(title, undefined, { sensitivity: "base" }) === 0)) {
      setError("این درس قبلاً به ساختار اضافه شده است.");
      return;
    }
    const currentTrackCount = nodes.filter(node => node.node_type === "section" && node.parent_id === null).length;
    if (nodes.length > 198 || currentTrackCount >= 99) {
      setError("حداکثر ۹۹ درس و ۲۰۰ گره در کل برنامه مجاز است.");
      return;
    }
    const track = emptyNode("section");
    track.title = title;
    const chapter = emptyNode("chapter");
    chapter.title = "فصل ۱";
    chapter.parent_id = track.id;
    setNodes(current => [...current, track, chapter]);
    setChapterCounts(current => ({ ...current, [track.id]: "1" }));
    setExpandedDraftNodes(current => new Set(current).add(track.id));
    setCourseInput("");
    setError("");
  }

  function applyChapterCount(trackId: string) {
    const rawDesired = chapterCounts[trackId] ?? String(nodes.filter(node => node.parent_id === trackId && node.node_type === "chapter").length);
    const desired = Number(rawDesired);
    const current = nodes.filter(node => node.parent_id === trackId && node.node_type === "chapter");

    if (!rawDesired.trim() || !Number.isInteger(desired) || desired < 1 || desired > 99) {
      setError("تعداد فصل هر درس باید عددی بین ۱ تا ۹۹ باشد.");
      return;
    }
    const removedIds = new Set(current.slice(desired).map(chapter => chapter.id));
    let foundDescendants = true;
    while (foundDescendants) {
      foundDescendants = false;
      for (const node of nodes) {
        if (node.parent_id && removedIds.has(node.parent_id) && !removedIds.has(node.id)) {
          removedIds.add(node.id);
          foundDescendants = true;
        }
      }
    }

    const removedContent = nodes.some(node => removedIds.has(node.id) && node.node_type !== "chapter");
    if (removedContent) {
      setError("فصل‌های انتهایی که بخش یا قسمت دارند قابل حذف خودکار نیستند. ابتدا محتوای آن فصل‌ها را در درخت جابه‌جا یا حذف کن.");
      return;
    }

    const missing = Math.max(0, desired - current.length);
    if (nodes.length - removedIds.size + missing > 200) {
      setError("با این تعداد فصل، سقف ۲۰۰ گره برنامه رد می‌شود.");
      return;
    }

    const additions: NodeDraft[] = [];
    for (let index = current.length + 1; index <= desired; index += 1) {
      const chapter = emptyNode("chapter");
      chapter.title = "فصل " + fa(index);
      chapter.parent_id = trackId;
      additions.push(chapter);
    }

    if (!removedIds.size && !additions.length) {
      setChapterCounts(currentCounts => ({ ...currentCounts, [trackId]: String(desired) }));
      setError("");
      setMessage("تعداد فصل‌های این درس با مقدار انتخاب‌شده برابر است.");
      return;
    }

    setNodes(currentNodes => [...currentNodes.filter(node => !removedIds.has(node.id)), ...additions]);
    setChapterCounts(currentCounts => ({ ...currentCounts, [trackId]: String(desired) }));
    setExpandedDraftNodes(currentExpanded => new Set(currentExpanded).add(trackId));
    setError("");
    setMessage(desired > current.length
      ? fa(additions.length) + " فصل به درس اضافه شد."
      : fa(removedIds.size) + " فصل خالی از انتهای درس حذف شد.");
  }


  function addEpisode(chapterId: string) {
    if (nodes.length >= 200) { setError("حداکثر ۲۰۰ گره در هر برنامه مجاز است."); return; }
    const item = emptyNode("episode"); item.title = "قسمت جدید"; item.parent_id = chapterId;
    setNodes(current => [...current, item]);
    setExpandedDraftNodes(current => new Set(current).add(chapterId));
    setError("");
  }

  function openExistingPath(path: Path) {
    setSelectedNodeId(null);
    setEditingPathId(path.id); setEditingPathUpdatedAt(path.updated_at); setPathTitle(path.title); setAdditionalPathTitles([]); setSelectedStudentId(path.student_id); setSelectedStudentIds([path.student_id]);
    setPathDescription(path.description ?? ""); setPathCategory(path.category);
    setStartsOn(path.starts_on ?? ""); setEndsOn(path.ends_on ?? "");
    const orderedNodes = (path.learning_path_nodes ?? []).filter(node => !node.is_archived).slice().sort((a, b) => a.position - b.position);
    const savedNodes = orderedNodes.map(node => ({
      id: node.id,
      parent_id: node.parent_id,
      title: node.title,
      description: node.description ?? "",
      node_type: node.node_type,
      position: node.position,
      completion_mode: node.completion_mode === "count" ? "count" as const : node.completion_mode === "checkbox" ? "checkbox" as const : null,
      target_count: node.target_count == null ? "" : String(node.target_count),
      unit_label: node.unit_label ?? "",
      estimated_minutes: node.estimated_minutes == null ? "" : String(node.estimated_minutes)
    }));
    setNodes(savedNodes);
    setChapterCounts(Object.fromEntries(
      savedNodes
        .filter(node => node.node_type === "section" && node.parent_id === null)
        .map(track => [track.id, String(savedNodes.filter(node => node.parent_id === track.id && node.node_type === "chapter").length)])
    ));
    setExpandedDraftNodes(new Set(savedNodes.filter(node => node.node_type === "section" && node.parent_id === null).map(node => node.id)));
    setShowBuilder(true); setBuilderStep(3); setMessage(""); setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openBuilder() {
    if (showBuilder) {
      setShowBuilder(false);
      return;
    }
    setEditingPathId(null);
    setEditingPathUpdatedAt(null);
    setSelectedNodeId(null);
    setPathDescription(""); setPathCategory("academic"); setStartsOn(""); setEndsOn("");
    setPathTitle("برنامه یادگیری جدید");
    setAdditionalPathTitles([]);
    setSelectedStudentId("");
    setSelectedStudentIds([]);
    setChapterCounts({});
    setSelectedTemplateId("");
    setCourseInput("");
    setBuilderStep(1);
    createStandardStructure([]);
    setShowBuilder(true);
  }

  function applyRoadmapTemplate() {
    const template = roadmaps.find(item => item.id === selectedTemplateId && item.status === "active");
    if (!template) { setError("مجموعه آموزشی انتخاب‌شده در دسترس نیست."); return; }
    const rawSourceNodes = [...(template.learning_roadmap_nodes ?? [])].filter(node => !node.is_archived).sort((a, b) => a.position - b.position);
    if (!rawSourceNodes.length) { setError("این مجموعه آموزشی هنوز ساختار ندارد."); return; }
    if (rawSourceNodes.length > 200) { setError("این مجموعه بیش از ۲۰۰ گره دارد و برای برنامه اختصاصی هنرجو قابل بارگذاری نیست."); return; }
    const sourceTree = normalizeManagedTree(rawSourceNodes, "collection");
    if (!sourceTree.ok) { setError(sourceTree.error); return; }
    const sourceNodes = sourceTree.nodes;

    const newIds = new Map<string, string>(sourceNodes.map(node => [node.id, crypto.randomUUID()] as const));
    const mappedNodes: NodeDraft[] = sourceNodes.map(node => {
      const adapted = adaptAssignedPathNode({
        id: newIds.get(node.id)!,
        parent_id: node.parent_id ? newIds.get(node.parent_id) ?? null : null,
        title: node.title,
        description: node.description ?? null,
        node_type: node.node_type === "course" ? "section" : node.node_type === "lesson" ? "episode" : node.node_type,
        position: node.position,
        source_roadmap_id: template.id,
        source_roadmap_node_id: node.id,
      });
      return {
        id: adapted.id,
        parent_id: adapted.parentId,
        title: adapted.title,
        description: adapted.description ?? "",
        node_type: adapted.nodeType,
        position: node.position,
        completion_mode: null,
        target_count: "",
        unit_label: "",
        estimated_minutes: node.estimated_minutes == null ? "" : String(node.estimated_minutes),
        source_roadmap_id: template.id,
        source_roadmap_node_id: adapted.sourceId,
      };
    });
    const counts = Object.fromEntries(
      mappedNodes.filter(node => node.node_type === "section" && node.parent_id === null)
        .map(course => [course.id, String(mappedNodes.filter(node => node.parent_id === course.id && node.node_type === "chapter").length)])
    );
    setNodes(mappedNodes);
    setChapterCounts(counts);
    setExpandedDraftNodes(new Set(mappedNodes.filter(node => node.node_type === "section").map(node => node.id)));
    setPathTitle(template.name);
    if (template.description) setPathDescription(template.description);
    setCourseInput("");
    setError("");
    setMessage("ساختار مجموعه آموزشی بارگذاری شد. قسمت‌های موجود به فعالیت‌های قابل پیگیری تبدیل شدند؛ فصل‌های بدون قسمت را می‌توانی در همین ویرایشگر تکمیل کنی.");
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
    setChapterCounts(current => ({ ...current, [trackId]: String(currentCount + 1) }));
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

  function moveNode(id: string, direction: -1 | 1) {
    const node = nodes.find(item => item.id === id);
    if (!node) return;
    const siblings = nodes.filter(item => item.parent_id === node.parent_id).sort((a, b) => a.position - b.position);
    const siblingIndex = siblings.findIndex(item => item.id === id);
    const targetIndex = siblingIndex + direction;
    if (siblingIndex < 0 || targetIndex < 0 || targetIndex >= siblings.length) return;
    const orderedIds = siblings.map(item => item.id);
    [orderedIds[siblingIndex], orderedIds[targetIndex]] = [orderedIds[targetIndex], orderedIds[siblingIndex]];
    const result = reorderManagedSiblings(nodes, "assigned-path", node.parent_id, orderedIds);
    if (!result.ok) { setError(result.error); return; }
    const nextNodes = result.nodes;
    setNodes(nextNodes);
    setSelectedNodeId(id);
    setError("");
    setMessage("");
  }

  function moveNodeToParent(id: string, destinationParentId: string) {
    const node = nodes.find(item => item.id === id);
    if (!node || !destinationParentId || destinationParentId === node.parent_id) return;
    const destinationSiblings = nodes.filter(item => item.parent_id === destinationParentId && item.id !== id)
      .sort((a, b) => a.position - b.position);
    const result = moveManagedSubtree(nodes, "assigned-path", id, destinationParentId, destinationSiblings.length);
    if (!result.ok) { setError(result.error); return; }
    const nextNodes = result.nodes;
    setNodes(nextNodes);
    setChapterCounts(Object.fromEntries(
      nextNodes.filter(item => item.node_type === "section" && item.parent_id === null)
        .map(track => [track.id, String(nextNodes.filter(item => item.parent_id === track.id && item.node_type === "chapter").length)])
    ));
    setSelectedNodeId(id);
    setError("");
    setMessage("گره و تمام زیرمجموعه‌های آن به والد جدید منتقل شدند؛ شناسه‌ها و تنظیمات فعالیت‌ها حفظ شدند.");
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
      const parentCandidates = selectedNodeId === node.id
        ? getManagedParentCandidates(nodes, "assigned-path", node.id).filter(parent => parent.id !== node.parent_id)
        : [];
      const currentParent = node.parent_id ? nodes.find(item => item.id === node.parent_id) : null;
      const activityTypeOptions = nodeTypes.filter(type => !groupTypes.includes(type.value));
      return (
        <div className={styles.draftTreeItem} key={node.id} data-mindmap-node="true" data-mindmap-group="true" style={node.parent_id === null ? { "--branch-tone": /network\s*\+|networkplus/i.test(node.title) ? "#b34bc7" : /linux/i.test(node.title) ? "#4b8ff0" : index % 2 === 0 ? "#b34bc7" : "#4b8ff0" } as CSSProperties : undefined} data-node-kind={isTrack ? "track" : isChapter ? "chapter" : isLesson ? "lesson" : "activity"} data-last={index === children.length - 1 ? "true" : "false"}>
          <article className={`${styles.nodeRow} ${isTrack ? styles.trackRow : isChapter ? styles.chapterRow : styles.activityRow}`} data-mindmap-card="true" data-node-kind={isTrack ? "track" : isChapter ? "chapter" : "activity"}>
            <span className={styles.nodeBranch} aria-hidden="true">{index === children.length - 1 ? "└──" : "├──"}</span>
            <span className={styles.nodeIndex}>{fa(index + 1)}</span>
            <div className={styles.nodeFields}>
              <div className={styles.nodeTitleLine}>
                <span className={styles.nodeType}>{isTrack ? "درس" : isChapter ? "فصل" : isLesson ? "بخش قدیمی" : node.node_type === "episode" ? "قسمت" : (nodeTypes.find(type => type.value === node.node_type)?.label ?? "فعالیت")}</span>
                <button type="button" className={styles.nodeMoveButton} aria-pressed={selectedNodeId === node.id} onClick={() => setSelectedNodeId(selectedNodeId === node.id ? null : node.id)}>{selectedNodeId === node.id ? "انتخاب شد" : "انتخاب"}</button>
                <input aria-label="عنوان مورد" aria-invalid={!node.title.trim()} value={node.title} onChange={e => updateNode(node.id, { title: e.target.value })} placeholder={isTrack ? "نام درس" : isChapter ? "نام فصل" : isLesson ? "نام بخش" : node.node_type === "episode" ? "عنوان قسمت" : "عنوان فعالیت"} />
                {isTrack && <button type="button" className={styles.nodeAddButton} onClick={() => addChapter(node.id)}><Plus size={13}/> فصل</button>}
                {isChapter && <button type="button" className={styles.nodeAddButton} onClick={() => addEpisode(node.id)}><Plus size={13}/> قسمت</button>}
                {isLesson && <button type="button" className={styles.nodeAddButton} onClick={() => addActivity(node.id)}><Plus size={13}/> فعالیت</button>}
                <button type="button" className={styles.nodeMoveButton} disabled={index === 0} onClick={() => moveNode(node.id, -1)} aria-label="انتقال مورد به بالا" title="انتقال به بالا"><ArrowUp size={13}/></button>
                <button type="button" className={styles.nodeMoveButton} disabled={index === children.length - 1} onClick={() => moveNode(node.id, 1)} aria-label="انتقال مورد به پایین" title="انتقال به پایین"><ArrowDown size={13}/></button>
                {isGroup && childCount > 0 && <button type="button" className={styles.nodeExpandButton} aria-expanded={isExpanded} aria-label={isExpanded ? "جمع‌کردن زیرمجموعه‌ها" : "نمایش زیرمجموعه‌ها"} onClick={() => setExpandedDraftNodes(current => { const next = new Set(current); if (next.has(node.id)) next.delete(node.id); else next.add(node.id); return next; })}><span>{fa(childCount)}</span><ChevronDown size={14}/></button>}
                <button type="button" className={styles.removeNode} disabled={isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1} title={isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1 ? "حداقل یک درس باید باقی بماند" : "حذف مورد"} onClick={() => removeNode(node.id)} aria-label="حذف مورد و زیرمجموعه‌ها"><Trash2 size={15}/></button>
              </div>
              {selectedNodeId === node.id && (currentParent || parentCandidates.length > 0) && <div className={styles.nodeParent}>
                <span>والد فعلی: {currentParent?.title ?? "ریشه مسیر"}</span>
                {parentCandidates.length > 0 && <select aria-label={`انتقال ${node.title || "گره"} به والد دیگر`} value="" disabled={pending} onChange={event => moveNodeToParent(node.id, event.target.value)}>
                  <option value="">انتقال زیر‌درخت به والد…</option>
                  {parentCandidates.map(parent => <option key={parent.id} value={parent.id}>{parent.title}</option>)}
                </select>}
              </div>}
              {!isGroup && <details className={styles.nodeSettings}>
                <summary>تنظیم پیگیری فعالیت <span>{node.completion_mode === "count" ? "شمارش مرحله‌ای" : "چک‌لیست"}</span></summary>
                <div className={styles.nodeSettingsGrid}>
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
                </div>
              </details>}
            </div>
          </article>
          {childCount > 0 && isExpanded && <div className={styles.draftTreeChildren} data-mindmap-children="true">{renderDraftNodes(node.id, nextAncestors)}</div>}
        </div>
      );
    });
  }

  function removeNode(id: string) {
    const target = nodes.find(node => node.id === id);
    if (target?.node_type === "section" && nodes.filter(node => node.node_type === "section" && node.parent_id === null).length <= 1) {
      setError("حداقل یک درس آموزشی باید در برنامه باقی بماند.");
      return;
    }
    if (target?.node_type === "chapter" && target.parent_id) {
      const chapterCount = nodes.filter(node => node.parent_id === target.parent_id && node.node_type === "chapter").length;
      if (chapterCount <= 1) {
        setError("هر مسیر آموزشی باید حداقل یک فصل داشته باشد.");
        return;
      }
    }
    const removed = new Set([id, ...getManagedNodeRelations(nodes, "assigned-path", id).descendantIds]);
    setNodes(current => current.filter(node => !removed.has(node.id)));
    if (selectedNodeId && removed.has(selectedNodeId)) setSelectedNodeId(null);
    if (target?.node_type === "chapter" && target.parent_id) {
      const nextCount = nodes.filter(node => node.parent_id === target.parent_id && node.node_type === "chapter" && node.id !== target.id).length;
      setChapterCounts(current => ({ ...current, [target.parent_id!]: String(nextCount) }));
    }
  }

  const serializedNodes = useMemo(() => nodes.map((node, position) => ({
    id: node.id, parent_id: node.parent_id, title: node.title, description: node.description,
    node_type: node.node_type, completion_mode: node.completion_mode,
    target_count: node.completion_mode === "count" ? Number(node.target_count) : null,
    unit_label: node.completion_mode === "count" ? node.unit_label : null,
    estimated_minutes: node.estimated_minutes ? Number(node.estimated_minutes) : null,
    source_roadmap_id: node.source_roadmap_id ?? null,
    source_roadmap_node_id: node.source_roadmap_node_id ?? null, position
  })), [nodes]);

  const draftStats = useMemo(() => ({
    total: nodes.length,
    courses: nodes.filter(node => node.node_type === "section" && node.parent_id === null).length,
    chapters: nodes.filter(node => node.node_type === "chapter").length,
    episodes: nodes.filter(node => node.node_type === "episode").length,
    activities: nodes.filter(node => !groupTypes.includes(node.node_type) && node.node_type !== "episode").length,
    minutes: nodes.reduce((sum, node) => sum + (Number.isFinite(Number(node.estimated_minutes)) ? Number(node.estimated_minutes) : 0), 0),
    unnamed: nodes.filter(node => !node.title.trim()).length
  }), [nodes]);

  const selectedRoadmap = roadmaps.find(roadmap => roadmap.id === selectedTemplateId && roadmap.status === "active");
  const connectedStudentCount = students.filter(student => Boolean(student.auth_user_id)).length;
  const unconnectedStudentCount = students.length - connectedStudentCount;
  const filteredStudents = useMemo(() => {
    const query = studentQuery.trim().toLocaleLowerCase();
    return students.filter(student => {
      const matchesQuery = !query || `${student.first_name} ${student.last_name} ${student.student_code}`.toLocaleLowerCase().includes(query);
      const matchesAccount = studentAccountFilter === "all" || (studentAccountFilter === "connected" ? Boolean(student.auth_user_id) : !student.auth_user_id);
      return matchesQuery && matchesAccount;
    });
  }, [students, studentQuery, studentAccountFilter]);
  const visibleStudentIds = filteredStudents.map(student => student.id);
  const allVisibleStudentsSelected = visibleStudentIds.length > 0 && visibleStudentIds.every(id => selectedStudentIds.includes(id));
  const selectedStudents = students.filter(student => selectedStudentIds.includes(student.id));
  const selectedConnectedCount = selectedStudents.filter(student => Boolean(student.auth_user_id)).length;
  const selectedUnconnectedCount = selectedStudents.length - selectedConnectedCount;

  function updateAudience(nextIds: string[]) {
    const uniqueIds = Array.from(new Set(nextIds));
    setSelectedStudentIds(uniqueIds);
    setSelectedStudentId(uniqueIds[0] ?? "");
  }
  const audienceReady = Boolean(editingPathId) || selectedStudentIds.length > 0;
  const structureReady = nodes.length > 0 && draftStats.unnamed === 0;
  const reviewReady = audienceReady && structureReady && pathTitle.trim().length >= 2;
  const journeyState = (complete: boolean, unlocked: boolean) => complete ? "complete" : unlocked ? "current" : "waiting";

  function moveBuilderStep(target: number) {
    const next = Math.max(1, Math.min(4, target));
    if (next > builderStep + 1) {
      setError("گام‌ها را به‌ترتیب تکمیل کن تا اطلاعات و ساختار از قلم نیفتد.");
      return;
    }
    if (next > builderStep) {
      if (builderStep === 1 && (!audienceReady || pathTitle.trim().length < 2)) {
        setError(!audienceReady ? "برای ادامه، دست‌کم یک هنرجو انتخاب کن." : "عنوان برنامه را با حداقل ۲ نویسه وارد کن.");
        return;
      }
      if (builderStep === 2 && selectedTemplateId && !nodes.some(node => node.source_roadmap_id === selectedTemplateId)) {
        setError("مجموعه انتخاب‌شده هنوز بارگذاری نشده است؛ ابتدا «بارگذاری ساختار» را بزن یا شروع از صفر را انتخاب کن.");
        return;
      }
      if (builderStep === 3) {
        const roots = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
        if (!roots.length) { setError("برای ادامه، دست‌کم یک درس به ساختار اضافه کن."); return; }
        if (draftStats.unnamed) { setError("ابتدا عنوان همه گره‌های بدون نام را کامل کن."); setExpandedDraftNodes(new Set(nodes.map(node => node.id))); return; }
      }
    }
    setError("");
    setBuilderStep(editingPathId ? Math.max(3, next) : next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const addAnother = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("data-save-mode") === "add-next";
    setMessage(""); setError("");
    const trackRoots = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
    if (trackRoots.length < 1) {
      setError("ساختار باید حداقل یک درس آموزشی داشته باشد.");
      return;
    }
    const unnamedNode = nodes.find(node => !node.title.trim());
    if (unnamedNode) {
      setError("همه عنوان‌های درخت آموزشی را تکمیل کن؛ هیچ درس، فصل، بخش یا قسمتی نباید بدون عنوان ذخیره شود.");
      setExpandedDraftNodes(new Set(nodes.map(node => node.id)));
      return;
    }
    const invalidCountNode = nodes.find(node => node.completion_mode === "count" && (!Number.isInteger(Number(node.target_count)) || Number(node.target_count) < 1 || Number(node.target_count) > 10000 || !node.unit_label.trim()));
    if (invalidCountNode) {
      setError("برای فعالیت‌های شمارشی، تعداد هدف بین ۱ تا ۱۰٬۰۰۰ و واحد شمارش را مشخص کن.");
      return;
    }
    const invalidDurationNode = nodes.find(node => node.estimated_minutes.trim() && (!Number.isInteger(Number(node.estimated_minutes)) || Number(node.estimated_minutes) < 1 || Number(node.estimated_minutes) > 100000));
    if (invalidDurationNode) {
      setError("زمان تخمینی هر فعالیت باید عدد صحیحی بین ۱ تا ۱۰۰٬۰۰۰ دقیقه باشد.");
      return;
    }
    if (startsOn && endsOn && endsOn < startsOn) {
      setError("تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.");
      return;
    }
    const targetStudentIds = editingPathId ? [selectedStudentId] : selectedStudentIds;
    if (!targetStudentIds.length) {
      setError("ابتدا دست‌کم یک هنرجو را انتخاب کن.");
      return;
    }
    const tree = normalizeManagedTree(serializedNodes, "assigned-path");
    if (!tree.ok) { setError(tree.error); return; }
    const canonicalNodes = tree.nodes.map((node, position) => ({ ...node, position }));
    const formData = new FormData(event.currentTarget);
    formData.set("student_id", selectedStudentId || targetStudentIds[0]);
    const titles = [pathTitle, ...additionalPathTitles].map(title => title.trim());
    const invalidTitleIndex = titles.findIndex(title => title.length < 2 || title.length > 160);
    if (invalidTitleIndex !== -1) {
      setError(`عنوان برنامه شماره ${fa(invalidTitleIndex + 1)} باید بین ۲ تا ۱۶۰ نویسه باشد.`);
      return;
    }
    const normalizedTitles = titles.map(title => title.toLocaleLowerCase());
    if (new Set(normalizedTitles).size !== normalizedTitles.length) {
      setError("عنوان برنامه‌ها باید با یکدیگر متفاوت باشند.");
      return;
    }
    if (targetStudentIds.length > 1 && titles.length > 1) {
      setError("برای تخصیص گروهی، فعلاً یک عنوان برنامه انتخاب کن. می‌توانی همان برنامه را به چند هنرجو اختصاص بدهی.");
      return;
    }
    if (editingPathId && titles.length !== 1) {
      setError("برای ویرایش، فقط یک عنوان برنامه مجاز است.");
      return;
    }
    formData.set("nodes_json", JSON.stringify(canonicalNodes));
    if (editingPathId) {
      formData.set("path_id", editingPathId);
      if (editingPathUpdatedAt) formData.set("expected_updated_at", editingPathUpdatedAt);
    }
    if (!editingPathId && targetStudentIds.length > 1) {
      startTransition(async () => {
        const result = await createLearningPathsForStudents(formData, targetStudentIds);
        const completed = result.completedStudentIds ?? [];
        if (completed.length) {
          const remaining = targetStudentIds.filter(id => !completed.includes(id));
          updateAudience(remaining);
        }
        if (result.error) { setError(result.error); setMessage(""); router.refresh(); return; }
        setMessage(result.success ?? "تخصیص گروهی انجام شد.");
        setError("");
        setNodes([]); setShowBuilder(false); setBuilderStep(1); setPathTitle(""); setPathDescription(""); setSelectedNodeId(null);
        setSelectedStudentId(""); setSelectedStudentIds([]); setStudentQuery(""); setStudentAccountFilter("all"); setSelectedTemplateId(""); setCourseInput("");
        setExpandedDraftNodes(new Set()); setChapterCounts({});
        router.refresh();
      });
      return;
    }
    startTransition(async () => {
      let savedCount = 0;
      try {
        for (let index = 0; index < titles.length; index += 1) {
          const itemData = new FormData();
          formData.forEach((value, key) => itemData.append(key, value));
          itemData.set("title", titles[index]);
          if (index > 0) {
            itemData.delete("path_id");
            const idMap = new Map<string, string>(canonicalNodes.map(node => [node.id, crypto.randomUUID()] as const));
            const independentNodes = canonicalNodes.map(node => ({
              ...node,
              id: idMap.get(node.id)!,
              parent_id: node.parent_id ? idMap.get(node.parent_id) ?? null : null
            }));
            itemData.set("nodes_json", JSON.stringify(independentNodes));
          }
          const result = await createLearningPath(itemData);
          if (result.error) {
            if (savedCount) {
              setPathTitle(titles[savedCount]);
              setAdditionalPathTitles(titles.slice(savedCount + 1));
              router.refresh();
            }
            setError(savedCount
              ? `${fa(savedCount)} برنامه ذخیره شد؛ ثبت برنامه «${titles[index]}» ناموفق بود: ${result.error} اطلاعات برنامه‌های ذخیره‌نشده حفظ شد؛ دوباره تلاش کن.`
              : result.error);
            return;
          }
          savedCount += 1;
        }
      } catch {
        if (savedCount) {
          setPathTitle(titles[savedCount]);
          setAdditionalPathTitles(titles.slice(savedCount + 1));
          router.refresh();
        }
        setError(savedCount
          ? `${fa(savedCount)} برنامه ذخیره شد؛ ارتباط هنگام ذخیره و تخصیص بعدی قطع شد. عنوان‌های ذخیره‌نشده در فرم باقی ماندند؛ دوباره تلاش کن.`
          : "ذخیره برنامه به‌دلیل خطای ارتباط با سرور انجام نشد. اطلاعات فرم حفظ شده است؛ دوباره تلاش کن.");
        return;
      }
      setMessage(titles.length > 1
        ? `${fa(savedCount)} برنامه مستقل برای هنرجو ذخیره شد.`
        : addAnother
          ? "برنامه ذخیره شد. فرم برنامه بعدی آماده است؛ برنامه قبلی مستقل باقی می‌ماند."
          : "برنامه اختصاصی هنرجو ذخیره شد.");
      setNodes([]);
      setSelectedNodeId(null);
      setBuilderStep(1);
      setEditingPathId(null);
      setEditingPathUpdatedAt(null);
      setPathDescription(""); setPathCategory("academic"); setStartsOn(""); setEndsOn("");
      setAdditionalPathTitles([]);
      setSelectedTemplateId("");
      setCourseInput("");
      setExpandedDraftNodes(new Set());
      if (addAnother) {
        setPathTitle("برنامه یادگیری جدید");
        setAdditionalPathTitles([]);
        setChapterCounts({});
        createStandardStructure([]);
        setShowBuilder(true);
      } else {
        setShowBuilder(false);
        setPathTitle("");
        setAdditionalPathTitles([]);
        setSelectedStudentId("");
        setSelectedStudentIds([]);
      }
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

  function restorePath(id: string) {
    setMessage(""); setError("");
    startTransition(async () => {
      const result = await restoreLearningPath(id);
      if (result.error) setError(result.error);
      else { setMessage(result.success ?? "برنامه به‌صورت پیش‌نویس بازگردانده شد."); router.refresh(); }
    });
  }

  const filteredPaths = useMemo(() => paths.filter(path => {
    const query = pathQuery.trim().toLocaleLowerCase();
    const student = path.students ? `${path.students.first_name} ${path.students.last_name} ${path.students.student_code}` : "";
    const matchesQuery = !query || `${path.title} ${student}`.toLocaleLowerCase().includes(query);
    return matchesQuery && (pathStatusFilter === "all" || (pathStatusFilter === "active" ? path.status !== "archived" : path.status === pathStatusFilter));
  }), [paths, pathQuery, pathStatusFilter]);

  const pathStatusCounts = useMemo(() => ({
    total: paths.length,
    published: paths.filter(path => path.status === "published").length,
    draft: paths.filter(path => path.status === "draft").length,
    archived: paths.filter(path => path.status === "archived").length
  }), [paths]);

  return (
    <div className="content">
      <div className={styles.moduleHeading}>
        <div><h1>برنامه‌های آموزشی</h1></div>
        <div className={styles.headingActions}><button type="button" className={styles.createPathButton} onClick={openBuilder}><Plus size={15}/>{showBuilder ? "بستن فرم" : "ساخت برنامه"}</button></div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {error && <div className="student-alert student-alert-error" role="alert">{error}</div>}
      {loadError && <div className="student-alert student-alert-error" role="alert">{loadError}</div>}

      {showBuilder && <section className={`panel ${styles.builder}`}>
        <div className={styles.sectionHeading}>
          <div className={styles.builderTitleGroup}>
            <span className={styles.sectionIcon}><Target size={17}/></span>
            <div><h2>{editingPathId ? "ویرایش برنامه" : "برنامه جدید"}</h2><p>چهار گام روشن؛ از انتخاب هنرجو تا بازبینی خروجی نهایی.</p></div>
          </div>
          <button type="button" className={styles.builderCloseButton} onClick={() => setShowBuilder(false)} aria-label="بستن فرم برنامه"><span>بستن فرم</span><span aria-hidden="true">×</span></button>
        </div>
        <div className={styles.builderOverview} aria-live="polite">
          <div className={styles.builderOverviewTop}>
            <strong>نمای زنده ساختار</strong>
            <span className={draftStats.unnamed ? styles.builderNeedsAttention : styles.builderReady}>{draftStats.unnamed ? `${fa(draftStats.unnamed)} عنوان ناقص` : "ساختار آماده ویرایش"}</span>
          </div>
          <div className={styles.builderMetrics}>
            <div><strong>{fa(draftStats.courses)}</strong><span>درس</span></div>
            <div><strong>{fa(draftStats.chapters)}</strong><span>فصل</span></div>
            <div><strong>{fa(draftStats.episodes)}</strong><span>قسمت</span></div>
            <div><strong>{fa(draftStats.activities)}</strong><span>فعالیت</span></div>
          </div>
          <div className={styles.builderJourney} aria-label="مراحل ساخت برنامه">
            <div className={styles.journeyStep} data-state={journeyState(audienceReady, true)}><span>۰۱</span><div><strong>مخاطب</strong><small>{editingPathId ? "هنرجوی برنامه" : audienceReady ? `${fa(selectedStudentIds.length)} هنرجو انتخاب شد` : "انتخاب هنرجو"}</small></div></div>
            <i aria-hidden="true"/>
            <div className={styles.journeyStep} data-state={journeyState(builderStep > 2, audienceReady)}><span>۰۲</span><div><strong>منبع</strong><small>{selectedTemplateId ? "مجموعه انتخابی" : "شروع آزاد"}</small></div></div>
            <i aria-hidden="true"/>
            <div className={styles.journeyStep} data-state={journeyState(structureReady, builderStep >= 3)}><span>۰۳</span><div><strong>ساختار</strong><small>{structureReady ? `${fa(nodes.length)} گره در درخت` : "درس و فصل‌ها"}</small></div></div>
            <i aria-hidden="true"/>
            <div className={styles.journeyStep} data-state={journeyState(reviewReady, builderStep === 4)}><span>۰۴</span><div><strong>بازبینی</strong><small>{reviewReady ? "آماده ذخیره" : "پیش‌نمایش نهایی"}</small></div></div>
          </div>
        </div>
        <form className={styles.builderForm} onSubmit={submit} noValidate>
          <nav className={styles.guidedSteps} aria-label="مراحل ساخت برنامه">
            {[
              { id: 1, title: "مخاطب", detail: "انتخاب هنرجو" },
              { id: 2, title: "منبع", detail: "قالب یا شروع آزاد" },
              { id: 3, title: "ساختار", detail: "طراحی درخت" },
              { id: 4, title: "بازبینی", detail: "پیش‌نمایش و ذخیره" }
            ].map(step => (
              <button key={step.id} type="button" data-active={builderStep === step.id} data-complete={builderStep > step.id} disabled={Boolean(editingPathId) && step.id < 3} onClick={() => moveBuilderStep(step.id)}>
                <span>{builderStep > step.id ? "✓" : fa(step.id)}</span><strong>{step.title}</strong><small>{step.detail}</small>
              </button>
            ))}
          </nav>
          {builderStep === 1 && <div className={styles.guidedStage}>
          <div className={`${styles.formGrid} ${styles.basicFields}`}>
            <div className={styles.studentSelection}>
              <div className={styles.studentSelectionHeading}>
                <label>{editingPathId ? "هنرجو" : "هنرجویان هدف"}</label>
                {!editingPathId && <span className={styles.studentSelectionCount}><strong>{fa(selectedStudentIds.length)}</strong> انتخاب‌شده</span>}
              </div>
              {editingPathId ? (
                <>
                  <input type="hidden" name="student_id" value={selectedStudentId}/>
                  <select name="student_id_display" disabled value={selectedStudentId} onChange={() => undefined}>
                    {students.filter(student => student.id === selectedStudentId).map(student => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} — {student.student_code}</option>)}
                  </select>
                </>
              ) : (
                <>
                  <div className={styles.studentPickerTools}>
                    <label className={styles.studentSearch}>
                      <Search size={14}/>
                      <input value={studentQuery} onChange={event => setStudentQuery(event.target.value)} placeholder="جست‌وجوی نام یا کد هنرجو..." aria-label="جست‌وجوی هنرجو"/>
                    </label>
                    <button type="button" className={styles.studentSelectVisible} disabled={!visibleStudentIds.length} onClick={() => updateAudience(allVisibleStudentsSelected ? selectedStudentIds.filter(id => !visibleStudentIds.includes(id)) : [...selectedStudentIds, ...visibleStudentIds])}>{allVisibleStudentsSelected ? "لغو انتخاب همه" : "انتخاب همه"}</button>
                  </div>
                  <div className={styles.studentFilterBar} role="group" aria-label="فیلتر وضعیت حساب هنرجو">
                    <button type="button" data-active={studentAccountFilter === "all"} onClick={() => setStudentAccountFilter("all")}>همه <span>{fa(students.length)}</span></button>
                    <button type="button" data-active={studentAccountFilter === "connected"} onClick={() => setStudentAccountFilter("connected")}>حساب متصل <span>{fa(connectedStudentCount)}</span></button>
                    <button type="button" data-active={studentAccountFilter === "unconnected"} onClick={() => setStudentAccountFilter("unconnected")}>بدون حساب <span>{fa(unconnectedStudentCount)}</span></button>
                  </div>
                  {selectedStudents.length > 0 && <div className={styles.audienceSelectionSummary}>
                    <div><strong>{fa(selectedStudents.length)} هنرجو انتخاب شده</strong><small>{fa(selectedConnectedCount)} حساب متصل · {fa(selectedUnconnectedCount)} بدون حساب</small></div>
                    <button type="button" onClick={() => updateAudience([])}>پاک‌کردن انتخاب</button>
                  </div>}
                  {selectedStudents.length > 0 && <div className={styles.selectedStudentChips} aria-label="هنرجویان انتخاب‌شده">
                    {selectedStudents.map(student => <span key={student.id}>{student.first_name} {student.last_name}<button type="button" onClick={() => updateAudience(selectedStudentIds.filter(id => id !== student.id))} aria-label={`حذف ${student.first_name} ${student.last_name} از انتخاب`}>×</button></span>)}
                  </div>}
                  <div className={styles.studentSelectionList} role="group" aria-label="انتخاب یک یا چند هنرجو">
                  {filteredStudents.map(student => {
                    const isSelected = selectedStudentIds.includes(student.id);
                    const fullName = `${student.first_name} ${student.last_name}`.trim();
                    const initials = `${student.first_name?.[0] ?? ""}${student.last_name?.[0] ?? ""}`;
                    return <label className={styles.studentSelectionOption} key={student.id} data-selected={isSelected} data-account={student.auth_user_id ? "connected" : "unconnected"}>
                      <input type="checkbox" checked={isSelected} onChange={event => {
                        const nextIds = event.target.checked ? [...selectedStudentIds, student.id] : selectedStudentIds.filter(id => id !== student.id);
                        updateAudience(nextIds);
                      }}/>
                      <span className={styles.studentAvatar} aria-hidden="true">{initials}</span>
                      <span className={styles.studentIdentity}>
                        <strong>{fullName}</strong>
                        <small>{student.student_code}</small>
                      </span>
                      <span className={styles.studentAccountState}>
                        <i aria-hidden="true"/>
                        {student.auth_user_id ? "متصل" : "بدون حساب"}
                      </span>
                      <span className={styles.studentSelectionMark} aria-hidden="true">{isSelected ? "✓" : "+"}</span>
                    </label>;
                  })}
                  {!students.length && <span className={styles.studentSelectionEmpty}>هنرجوی فعالی برای انتخاب وجود ندارد.</span>}
                  {!!students.length && !filteredStudents.length && <span className={styles.studentSelectionEmpty}>هنرجویی با این عبارت پیدا نشد.</span>}
                  </div>
                </>
              )}
              {!editingPathId && <p className={styles.studentSelectionHint}>با انتخاب چند هنرجو، یک نسخه مستقل از برنامه برای هر نفر ساخته می‌شود؛ پیشرفت هر هنرجو جداگانه ثبت خواهد شد.</p>}
            </div>
            <div className={styles.programTitlesField}>
              <label htmlFor="primary-program-title">عنوان برنامه اختصاصی هنرجو</label>
              <input id="primary-program-title" name="title" required minLength={2} maxLength={160} value={pathTitle} onChange={e => setPathTitle(e.target.value)} placeholder="عنوان برنامه یادگیری را وارد کنید"/>
              {!editingPathId && additionalPathTitles.map((title, index) => (
                <div className={styles.additionalProgramTitle} key={index}>
                  <span className={styles.additionalProgramIndex}>{fa(index + 2)}</span>
                  <input aria-label={`عنوان برنامه اختصاصی ${index + 2}`} required minLength={2} maxLength={160} value={title} onChange={event => setAdditionalPathTitles(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="عنوان برنامه بعدی"/>
                  <button type="button" className={styles.removeProgramTitle} onClick={() => setAdditionalPathTitles(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="حذف عنوان برنامه">×</button>
                </div>
              ))}
              {!editingPathId && <button type="button" className={styles.addProgramTitle} disabled={additionalPathTitles.length >= 19} onClick={() => setAdditionalPathTitles(current => [...current, ""])}><Plus size={14}/> افزودن عنوان برنامه</button>}
              {!editingPathId && additionalPathTitles.length > 0 && <span className={styles.programTitleHint}>هر عنوان پس از ذخیره، یک برنامه مستقل برای همین هنرجو می‌شود.</span>}
            </div>
          </div>
          </div>}
          {builderStep === 1 && selectedUnconnectedCount > 0 && (
            <div className={styles.accountNotice} role="status">
              {selectedUnconnectedCount === selectedStudents.length
                ? `${fa(selectedUnconnectedCount)} هنرجوی انتخاب‌شده هنوز حساب ورود فعال ندارند؛ برنامه برای نمایش در پنل آن‌ها تا زمان فعال‌سازی حساب قابل انتشار نیست.`
                : `${fa(selectedUnconnectedCount)} نفر از هنرجویان انتخاب‌شده حساب ورود فعال ندارند؛ می‌توانی برنامه را بسازی، اما این افراد تا فعال‌سازی حساب به محتوای منتشرشده دسترسی نخواهند داشت.`}
            </div>
          )}
          {builderStep !== 1 && <input type="hidden" name="title" value={pathTitle} />}
          <input type="hidden" name="description" value={pathDescription} />
          <input type="hidden" name="category" value={pathCategory} />
          <input type="hidden" name="starts_on" value={startsOn} />
          <input type="hidden" name="ends_on" value={endsOn} />


          <div className={styles.nodeBuilder}>
            {selectedNodeId && (() => {
              const selected = nodes.find(node => node.id === selectedNodeId);
              const relations = selected ? getManagedNodeRelations(nodes, "assigned-path", selected.id) : null;
              const parent = selected?.parent_id ? nodes.find(node => node.id === selected.parent_id) : null;
              return selected && relations ? <div className={styles.accountNotice} role="status">
                گره انتخاب‌شده: <strong>{selected.title || "بدون عنوان"}</strong> · والد: <strong>{parent?.title || "ریشه مسیر"}</strong> · سطح: {fa(relations.ancestorIds.length + 1)} · زیرمجموعه: {fa(relations.descendantIds.length)}
              </div> : null;
            })()}
            {builderStep === 2 && !editingPathId && <div className={styles.guidedStage}>
            <div className={styles.stageIntro}><strong>از کجا شروع کنیم؟</strong><span>یک مجموعه آماده را بارگذاری کن یا با ساختار خالی ادامه بده؛ محتوای کتابخانه تغییر نمی‌کند.</span></div>
            {!editingPathId && (roadmaps.some(roadmap => roadmap.status === "active") ? (
              <div className={`${styles.quickSetup} ${styles.templateSource}`}>
                <label className={styles.quickSetupField}>شروع سریع از مجموعه آموزشی
                  <div className={styles.courseEntry}>
                    <select className={styles.templateSelect} value={selectedTemplateId} onChange={event => setSelectedTemplateId(event.target.value)} aria-label="انتخاب مجموعه آموزشی">
                      <option value="">انتخاب مجموعه آموزشی</option>
                      {roadmaps.filter(roadmap => roadmap.status === "active").map(roadmap => <option key={roadmap.id} value={roadmap.id}>{roadmap.name}</option>)}
                    </select>
                    <button type="button" className={styles.templateButton} onClick={applyRoadmapTemplate} disabled={!selectedTemplateId}>بارگذاری ساختار</button>
                  </div>
                </label>
                {selectedRoadmap && <div className={styles.templateInsight} role="status"><div><strong>{selectedRoadmap.name}</strong><span>{selectedRoadmap.description || "ساختار این مجموعه پس از بارگذاری، به نسخه مستقل برنامه تبدیل می‌شود."}</span></div><small>{fa(selectedRoadmap.learning_roadmap_nodes.filter(node => !node.is_archived).length)} گره آموزشی</small></div>}
              </div>
            ) : (
              <div className={styles.accountNotice} role="status">
                کتابخانه مجموعه‌های آموزشی هنوز مجموعه فعالی ندارد. ساختار فعلی این برنامه مستقل است؛ برای استفاده مجدد از قالب‌ها، ابتدا یک مجموعه آموزشی در کتابخانه بالای صفحه بساز و ذخیره کن.
                <a className={styles.templateLibraryLink} href="#learning-roadmap-library">رفتن به مجموعه‌های آموزشی</a>
              </div>
            ))}
            <div className={styles.sourceChoices}>
              <button type="button" data-selected={!selectedTemplateId} onClick={() => { setSelectedTemplateId(""); setNodes([]); setChapterCounts({}); setExpandedDraftNodes(new Set()); setCourseInput(""); setMessage("شروع آزاد انتخاب شد؛ ساختار را در مرحله بعد طراحی کن."); }}><strong>شروع از صفر</strong><span>ساخت درس‌ها و فصل‌ها از ابتدا</span></button>
              <span>{selectedTemplateId ? "مجموعه انتخاب‌شده" : "بدون قالب"}</span>
            </div>
            </div>}
            {builderStep === 3 && <div className={styles.guidedStage}>
            <div className={`${styles.sectionHeading} ${styles.structureHeading}`}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>طراحی درخت آموزشی</h2><p>درس‌ها را بساز و فصل‌ها و فعالیت‌ها را در جای درست قرار بده.</p></div></div><span className={styles.stageMarker}>مرحله ۰۳</span></div>
            {!editingPathId && <div className={`${styles.quickSetup} ${styles.manualCourseEntry}`}>
              <label className={styles.quickSetupField}>افزودن درس
                <div className={styles.courseEntry}>
                  <input value={courseInput} onChange={e => setCourseInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCourseFromInput(); } }} placeholder="نام درس یا دوره را وارد کنید" maxLength={100} aria-label="نام درس جدید"/>
                  <button type="button" className={styles.addCourseButton} onClick={addCourseFromInput} disabled={!courseInput.trim()}><Plus size={14}/> افزودن</button>
                </div>
              </label>

            </div>}
            <details className={styles.courseChapterSetup}>
              <summary className={styles.courseChapterHeader} style={{ cursor: "pointer", listStyle: "none" }}>
                <strong>توزیع فصل‌ها بین درس‌ها</strong><span>{fa(nodes.filter(node => node.node_type === "section" && node.parent_id === null).length)} درس قابل تنظیم</span>
              </summary>
              <div className={styles.courseChapterList}>
                {nodes.filter(node => node.node_type === "section" && node.parent_id === null).map((track, index) => {
                  return <div className={styles.courseChapterRow} key={track.id}>
                    <div className={styles.courseChapterIdentity}>
                      <span className={styles.courseChapterIndex}>{fa(index + 1)}</span>
                      <strong>{track.title}</strong>
                    </div>
                    <NumericStepper
                      label={`تعداد فصل ${track.title}`}
                      value={chapterCounts[track.id] ?? String(nodes.filter(node => node.parent_id === track.id && node.node_type === "chapter").length)}
                      min={1}
                      max={99}
                      placeholder="۰"
                      onChange={nextValue => setChapterCounts(current => ({ ...current, [track.id]: nextValue }))}
                    />
                    <button type="button" className={styles.applyChapterButton} onClick={() => applyChapterCount(track.id)}>اعمال</button>
                  </div>;
                })}
              </div>
            </details>
            {nodes.length ? (
              <details open className={styles.nodeEditor}><summary><strong>درخت محتوای برنامه</strong><span>{fa(nodes.length)} گره · قابل ویرایش</span></summary><div className={styles.nodeList} data-mindmap-editor="true" ref={editorMindMapRef}>
                <LearningMindMapConnectors containerRef={editorMindMapRef} className={styles.editorMindMapConnectors} />
                <div className={styles.mindMapEditorRoot} data-mindmap-root="true"><GraduationCap size={17}/><strong>{pathTitle || "برنامه یادگیری جدید"}</strong><small>{fa(nodes.filter(node => node.parent_id === null).length)} مسیر اصلی</small></div>
                <div className={styles.draftTreeBranches} data-mindmap-branches="true">{renderDraftNodes()}</div>
              </div></details>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={20}/><strong>ساختار آماده نیست</strong><span>از دکمهٔ افزودن درس، فصل، بخش یا قسمت استفاده کن.</span></div>
            )}
            </div>}
            {builderStep === 4 && <div className={styles.guidedStage}>
            <div className={styles.reviewSummary}>
              <div><small>مخاطب</small><strong>{editingPathId ? (selectedStudents[0] ? `${selectedStudents[0].first_name} ${selectedStudents[0].last_name}` : "هنرجوی برنامه") : `${fa(selectedStudents.length)} هنرجو`}</strong></div>
              <div><small>عنوان برنامه</small><strong>{pathTitle || "بدون عنوان"}</strong></div>
              <div><small>ساختار</small><strong>{fa(draftStats.courses)} درس · {fa(draftStats.chapters)} فصل · {fa(draftStats.episodes + draftStats.activities)} فعالیت</strong></div>
              <div><small>زمان تخمینی</small><strong>{draftStats.minutes ? `${fa(draftStats.minutes)} دقیقه` : "ثبت نشده"}</strong></div>
            </div>
            {selectedUnconnectedCount > 0 && <div className={styles.reviewWarning}>{fa(selectedUnconnectedCount)} هنرجو حساب ورود متصل ندارد و تا فعال‌شدن حساب، به برنامه منتشرشده دسترسی نخواهد داشت.</div>}
            {draftStats.unnamed > 0 && <div className={styles.reviewWarning}>{fa(draftStats.unnamed)} عنوان ناقص وجود دارد؛ برای اصلاح به مرحله ساختار برگرد.</div>}
            <details open className={styles.studentPreview}>
              <summary><strong>نمای هنرجو</strong><span>خروجی واقعی و همگام با ویرایشگر</span></summary>
              <StudentLearning
                readOnly
                studentId="preview"
                paths={[{
                  id: editingPathId || "learning-hub-preview",
                  title: pathTitle || "برنامه یادگیری جدید",
                  description: pathDescription || null,
                  category: pathCategory,
                  starts_on: startsOn || null,
                  ends_on: endsOn || null,
                  learning_path_nodes: serializedNodes.map(node => ({ ...node, learning_path_progress: [] }))
                }]}
              />
            </details>
            </div>}
          </div>
          <div className={styles.formFooter}>
            <span>برنامه به هنرجوی انتخاب‌شده اختصاص می‌یابد؛ پیشرفت او مستقل از مجموعه محتوایی ثبت می‌شود.</span>
            <div className={styles.formFooterActions}>
              {builderStep > (editingPathId ? 3 : 1) && <button type="button" className="button button-light" disabled={pending} onClick={() => moveBuilderStep(builderStep - 1)}>مرحله قبل</button>}
              {builderStep < 4 && <button type="button" className="button button-primary" disabled={pending} onClick={() => moveBuilderStep(builderStep + 1)}>ادامه</button>}
              {builderStep === 4 && !editingPathId && <details className={styles.moreActions}>
                <summary>عملیات بیشتر</summary>
                <button className="button button-light" type="submit" data-save-mode="add-next" disabled={pending || !nodes.length}>ذخیره و افزودن برنامه بعدی</button>
              </details>}
              {builderStep === 4 && <button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : editingPathId ? "ذخیره تغییرات" : "ذخیره برنامه"}</button>}
            </div>
          </div>
        </form>
      </section>}

      <div className={styles.listHeading}>
        <div>
          <h2>برنامه‌های هنرجویان</h2>
          <p>وضعیت و پیشرفت برنامه‌های اختصاصی هنرجویان</p>
        </div>
        <span className={styles.visibleCount}>نمایش {fa(filteredPaths.length)} از {fa(paths.length)} برنامه</span>
      </div>
      <div className={styles.pathOverview} aria-label="خلاصه وضعیت برنامه‌ها">
        <div className={styles.overviewStat}><span>کل برنامه‌ها</span><strong>{fa(pathStatusCounts.total)}</strong></div>
        <div className={styles.overviewStat}><span>منتشرشده</span><strong>{fa(pathStatusCounts.published)}</strong></div>
        <div className={styles.overviewStat}><span>پیش‌نویس</span><strong>{fa(pathStatusCounts.draft)}</strong></div>
        <div className={styles.overviewStat}><span>بایگانی‌شده</span><strong>{fa(pathStatusCounts.archived)}</strong></div>
      </div>
      <div className={styles.libraryToolbar}>
        <label className={styles.searchBox}><Search size={16}/><input value={pathQuery} onChange={e=>setPathQuery(e.target.value)} placeholder="جست‌وجوی عنوان مسیر یا هنرجو..." aria-label="جست‌وجوی مسیرها"/></label>
        <label className={styles.filterBox}><Layers3 size={15}/><select value={pathStatusFilter} onChange={e=>setPathStatusFilter(e.target.value)} aria-label="فیلتر وضعیت مسیر"><option value="active">غیربایگانی‌شده‌ها</option><option value="all">همه وضعیت‌ها</option><option value="published">منتشرشده</option><option value="draft">پیش‌نویس</option><option value="archived">بایگانی‌شده</option></select></label>
        <span className={styles.resultCount}>{fa(filteredPaths.length)} نتیجه</span>
      </div>
      <div className={styles.pathGrid}>
        {filteredPaths.map(path => {
          const pathNodes = path.learning_path_nodes ?? [];
          const activePathNodes = pathNodes.filter(node => !node.is_archived);
          const restoreStatus = getLearningPathRestoreStatus(path.status);
          const progress = calculateLearningPathProgress(activePathNodes, path.student_id);
          const pathCounts = {
            courses: activePathNodes.filter(node => node.node_type === "section" && node.parent_id === null).length,
            chapters: activePathNodes.filter(node => node.node_type === "chapter").length,
            lessons: activePathNodes.filter(node => node.node_type === "lesson").length,
            episodes: activePathNodes.filter(node => node.node_type === "episode").length,
            activities: activePathNodes.filter(node => !groupTypes.includes(node.node_type) && node.node_type !== "episode").length
          };
          return <article
            className={`panel ${styles.pathCard}`}
            key={path.id}
            role="group"
            tabIndex={0}
            aria-label={`برنامه ${path.title}؛ برای بازکردن و ویرایش روی کارت کلیک کن`}
            onClick={event => {
              const target = event.target as HTMLElement;
              if (target.closest("button, a, input, select, textarea, summary, details")) return;
              if (path.status !== "archived") openExistingPath(path);
            }}
            onKeyDown={event => {
              if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
              event.preventDefault();
              if (path.status !== "archived") openExistingPath(path);
            }}
          >
            <div className={styles.pathTop}><span className={`${styles.status} ${path.status === "published" ? styles.published : path.status === "archived" ? styles.archived : styles.draft}`}>{path.status === "published" ? "منتشرشده" : path.status === "archived" ? "بایگانی‌شده" : "پیش‌نویس"}</span><span className={styles.category}>{({academic:"درسی",language:"زبان",skill:"مهارتی",professional:"شغلی",personal:"شخصی",other:"عمومی"} as Record<string,string>)[path.category] ?? "عمومی"}</span></div>
            <h3>{path.title}</h3>
            <p className={styles.studentName}>{path.students ? `${path.students.first_name} ${path.students.last_name} · ${path.students.student_code}` : "هنرجو"}</p>
            <div className={styles.pathStats} aria-label="آمار ساختار مسیر">
              <span>{fa(pathCounts.courses)} درس</span><span>{fa(pathCounts.chapters)} فصل</span><span>{fa(pathCounts.lessons)} بخش</span><span>{fa(pathCounts.episodes)} قسمت</span><span>{fa(pathCounts.activities)} فعالیت</span>
            </div>
            <div className={styles.progressMeta}><span>پیشرفت</span><strong>{fa(progress.percent)}٪</strong></div>
            <div className={styles.progressTrack}><i style={{width:`${progress.percent}%`}}/></div>
            {progress.total > 0 && <div className={styles.progressFoot}>{fa(progress.done)} از {fa(progress.total)} واحد</div>}
            <details className={styles.pathDetails}><summary><span>ساختار مسیر</span><small>{fa(pathNodes.length)} مورد</small><ChevronDown size={14}/></summary><div className={styles.existingTree}><StudentLearning readOnly studentId={path.student_id} paths={[{ id: path.id, title: path.title, description: path.description, category: path.category, starts_on: path.starts_on, ends_on: path.ends_on, learning_path_nodes: pathNodes.map(node => ({ ...node, completion_mode: node.completion_mode === "count" ? "count" as const : node.completion_mode === "checkbox" ? "checkbox" as const : null, learning_path_progress: node.learning_path_progress ?? [] })) }]} /></div></details>
            <div className={styles.pathActions}>{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>openExistingPath(path)}>ویرایش ساختار</button>}{path.status === "draft" && <button type="button" className="button button-primary" disabled={pending} onClick={()=>changeStatus(path.id,"published")}><Send size={14}/> انتشار</button>}{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>changeStatus(path.id,"archived")}><Archive size={14}/> بایگانی</button>}{restoreStatus === "draft" && <button type="button" className="button button-light" disabled={pending} onClick={()=>restorePath(path.id)}><RotateCcw size={14}/> بازگردانی به پیش‌نویس</button>}</div>
          </article>;
        })}
        {!filteredPaths.length && <div className={`panel ${styles.emptyList}`}><BookOpenCheck size={25}/><strong>{paths.length ? "نتیجه‌ای پیدا نشد" : "هنوز مسیری تعریف نشده است"}</strong><span>{paths.length ? "عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." : "اولین هدف آموزشی یا مهارتی را از فرم بالا بسازید."}</span></div>}
      </div>
    </div>
  );
}
