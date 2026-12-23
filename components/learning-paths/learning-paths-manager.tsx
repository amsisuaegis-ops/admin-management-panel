"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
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
  const [networkCount, setNetworkCount] = useState("20");
  const [linuxCount, setLinuxCount] = useState("15");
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

  function createStandardStructure(networkTotal = Number(networkCount), linuxTotal = Number(linuxCount)) {
    const network = emptyNode("section");
    network.title = "Network+";
    const linux = emptyNode("section");
    linux.title = "Linux";
    const next: NodeDraft[] = [network];
    for (let index = 1; index <= networkTotal; index += 1) {
      const item = emptyNode("chapter");
      item.title = `فصل ${fa(index)}`;
      item.parent_id = network.id;
      next.push(item);
    }
    next.push(linux);
    for (let index = 1; index <= linuxTotal; index += 1) {
      const item = emptyNode("chapter");
      item.title = `فصل ${fa(index)}`;
      item.parent_id = linux.id;
      next.push(item);
    }
    setNodes(next);
    setExpandedDraftNodes(new Set([network.id, linux.id]));
    setError("");
  }

  function updateStandardStructure() {
    const networkTotal = Number(networkCount);
    const linuxTotal = Number(linuxCount);
    const activityCount = nodes.filter(node => !groupTypes.includes(node.node_type)).length;
    if (!Number.isInteger(networkTotal) || !Number.isInteger(linuxTotal)
      || networkTotal < 1 || linuxTotal < 1
      || networkTotal > 99 || linuxTotal > 99
      || networkTotal + linuxTotal > 198
      || networkTotal + linuxTotal + 2 + activityCount > 200) {
      setError("تعداد فصل‌ها باید برای هر مسیر بین ۱ تا ۹۹ و مجموع آن‌ها حداکثر ۱۹۸ باشد.");
      return;
    }
    const roots = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
    if (roots.length < 2) {
      setError("برای تنظیم تعداد فصل‌های دو دورهٔ اول، ابتدا یک دورهٔ دوم اضافه کن.");
      return;
    }
    const currentRoots = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
    const requestedCounts = new Map([[currentRoots[0].id, networkTotal], [currentRoots[1].id, linuxTotal]]);
    const wouldDiscardConfiguredChapters = currentRoots.some(root => {
      const existing = nodes.filter(node => node.parent_id === root.id && node.node_type === "chapter");
      return existing.slice(requestedCounts.get(root.id) ?? 0).some(chapter =>
        Boolean(chapter.description.trim()) ||
        !/^فصل\s+[۰-۹0-9]+$/u.test(chapter.title.trim()) ||
        nodes.some(item => item.parent_id === chapter.id)
      );
    });
    if (wouldDiscardConfiguredChapters) {
      setError("کاهش تعداد فصل‌ها ممکن است عنوان، توضیحات یا فعالیت‌های ثبت‌شده را حذف کند. ابتدا فصل‌های اضافی را از خود درخت حذف کن.");
      return;
    }
    const syncChildren = (root: NodeDraft, count: number) => {
      const existing = nodes.filter(node => node.parent_id === root.id && node.node_type === "chapter");
      const retained = existing.slice(0, count).map((node, index) =>
        /^فصل\s+[۰-۹0-9]+$/u.test(node.title.trim())
          ? { ...node, title: `فصل ${fa(index + 1)}` }
          : node
      );
      const collectDescendants = (parentId: string): NodeDraft[] =>
        nodes.filter(node => node.parent_id === parentId).flatMap(node => [node, ...collectDescendants(node.id)]);
      const retainedTree = retained.flatMap(chapter => [chapter, ...collectDescendants(chapter.id)]);
      const added = Array.from({ length: Math.max(0, count - retained.length) }, (_, index) => {
        const item = emptyNode("chapter");
        item.title = `فصل ${fa(retained.length + index + 1)}`;
        item.parent_id = root.id;
        return item;
      });
      return [...retainedTree, ...added];
    };
    const collectTrackTree = (root: NodeDraft): NodeDraft[] => {
      const collect = (parentId: string): NodeDraft[] =>
        nodes.filter(node => node.parent_id === parentId).flatMap(node => [node, ...collect(node.id)]);
      return [root, ...collect(root.id)];
    };
    setNodes(currentRoots.flatMap((root, index) => index === 0
      ? [root, ...syncChildren(root, networkTotal)]
      : index === 1
        ? [root, ...syncChildren(root, linuxTotal)]
        : collectTrackTree(root)));
    setError("");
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
    const roots = savedNodes.filter(node => node.node_type === "section" && node.parent_id === null);
    setNetworkCount(String(savedNodes.filter(node => node.parent_id === roots[0]?.id && node.node_type === "chapter").length || 1));
    setLinuxCount(String(savedNodes.filter(node => node.parent_id === roots[1]?.id && node.node_type === "chapter").length || 1));
    setExpandedDraftNodes(new Set(savedNodes.filter(node => groupTypes.includes(node.node_type)).map(node => node.id)));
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
    setNetworkCount("20");
    setLinuxCount("15");
    createStandardStructure(20, 15);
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
    const tracks = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
    if (tracks[0]?.id === trackId) setNetworkCount(String(currentCount + 1));
    else if (tracks[1]?.id === trackId) setLinuxCount(String(currentCount + 1));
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
            <span className={styles.nodeIndex}>{fa(nodes.indexOf(node) + 1)}</span>
            <div className={styles.nodeFields}>
              <div className={styles.nodeTitleLine}>
                <span className={styles.nodeType}>{isTrack ? "دوره آموزشی" : isChapter ? "فصل" : isLesson ? "درس" : (nodeTypes.find(type => type.value === node.node_type)?.label ?? "فعالیت")}</span>
                <input aria-label="عنوان مورد" value={node.title} onChange={e => updateNode(node.id, { title: e.target.value })} placeholder={isTrack ? "نام مسیر آموزشی" : isChapter ? "نام فصل" : "عنوان فعالیت"} />
                {isTrack && <button type="button" className={styles.nodeAddButton} onClick={() => addChapter(node.id)}><Plus size={13}/> افزودن فصل</button>}
                {isChapter && <button type="button" className={styles.nodeAddButton} onClick={() => addLesson(node.id)}><Plus size={13}/> افزودن درس</button>}
                {isLesson && <button type="button" className={styles.nodeAddButton} onClick={() => addActivity(node.id)}><Plus size={13}/> افزودن فعالیت</button>}
                {isGroup && childCount > 0 && <button type="button" className={styles.nodeExpandButton} aria-expanded={isExpanded} aria-label={isExpanded ? "جمع‌کردن زیرمجموعه‌ها" : "نمایش زیرمجموعه‌ها"} onClick={() => setExpandedDraftNodes(current => { const next = new Set(current); if (next.has(node.id)) next.delete(node.id); else next.add(node.id); return next; })}><ChevronDown size={15}/></button>}
                <button type="button" className={styles.removeNode} disabled={(isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1) || (isChapter && nodes.filter(item => item.parent_id === node.parent_id && item.node_type === "chapter").length <= 1)} title={isTrack && nodes.filter(item => item.node_type === "section" && item.parent_id === null).length <= 1 ? "حداقل یک دوره باید باقی بماند" : isChapter && nodes.filter(item => item.parent_id === node.parent_id && item.node_type === "chapter").length <= 1 ? "هر دوره باید حداقل یک فصل داشته باشد" : "حذف مورد"} onClick={() => removeNode(node.id)} aria-label="حذف مورد و زیرمجموعه‌ها"><Trash2 size={15}/></button>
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
    if (target?.node_type === "chapter" && target.parent_id) {
      const tracks = nodes.filter(node => node.node_type === "section" && node.parent_id === null);
      const remaining = Math.max(0, nodes.filter(node => node.parent_id === target.parent_id && node.node_type === "chapter").length - 1);
      if (tracks[0]?.id === target.parent_id) setNetworkCount(String(remaining));
      else setLinuxCount(String(remaining));
    }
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
      setNetworkCount("20");
      setLinuxCount("15");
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
  const publishedCount = paths.filter(path => path.status === "published").length;
  const draftCount = paths.filter(path => path.status === "draft").length;
  const archivedCount = paths.filter(path => path.status === "archived").length;

  return (
    <div className="content">
      <div className="module-heading">
        <div><div className="eyebrow"><span className="live-dot"/> طراحی هدف و برنامه آموزشی</div><h1>اهداف و مسیر یادگیری</h1><p className="module-subtitle">هدف‌های ماهانه، فصل‌ها، سرفصل‌ها و فعالیت‌های قابل پیگیری هر هنرجو</p></div>
        <div className={styles.headingActions}><div className={styles.headingMark}><BookOpenCheck size={22}/><span>Learning paths</span></div><button type="button" className={styles.createPathButton} onClick={openBuilder}><Plus size={15}/>{showBuilder ? "بستن فرم ساخت" : "ساخت LEARNING HUB"}</button></div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {error && <div className="student-alert student-alert-error" role="alert">{error}</div>}
      {loadError && <div className="student-alert student-alert-error" role="alert">{loadError}</div>}

      {showBuilder && <section className={`panel ${styles.builder}`}>
        <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><Target size={17}/></span><div><h2>ساخت LEARNING HUB</h2><p>دوره‌ها، فصل‌ها، درس‌ها و فعالیت‌ها را در یک درخت قابل ویرایش مدیریت کن.</p></div></div><span className={styles.nodeCount}>{fa(nodes.length)} مورد</span></div>
        <form onSubmit={submit}>
          <div className={`${styles.formGrid} ${styles.basicFields}`}>
            <label>هنرجو
              {editingPathId && <input type="hidden" name="student_id" value={selectedStudentId}/>}\n              <select name="student_id" required disabled={Boolean(editingPathId)} value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)}>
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

          <div className={styles.trackSetup}>
            <div className={styles.trackSetupHeading}><strong>دوره‌های آموزشی</strong><span>هر تعداد دوره مانند Network+، Linux یا درس‌های دیگر اضافه کن.</span></div>
            <div className={styles.trackSetupGrid}>
              <label><span>{nodes.filter(node => node.node_type === "section" && node.parent_id === null)[0]?.title ?? "دوره اول"}</span><input type="number" min="1" max="99" value={networkCount} onChange={e=>setNetworkCount(e.target.value)} aria-label="تعداد فصل‌های Network+"/><small>فصل آموزشی</small></label>
              <label><span>{nodes.filter(node => node.node_type === "section" && node.parent_id === null)[1]?.title ?? "دوره دوم"}</span><input type="number" min="1" max="99" value={linuxCount} onChange={e=>setLinuxCount(e.target.value)} aria-label="تعداد فصل‌های Linux"/><small>فصل آموزشی</small></label>
              <button type="button" className="button button-light" onClick={updateStandardStructure}>به‌روزرسانی تعداد فصل‌ها</button><button type="button" className="button button-light" onClick={addTrack}><Plus size={14}/> افزودن دوره</button>
            </div>
          </div>

          <div className={styles.nodeBuilder}>
            <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>درخت برنامه آموزشی</h2><p>دوره، فصل، درس و فعالیت را در همان ساختاری بساز که هنرجو مشاهده می‌کند.</p></div></div><span className={styles.nodeCount}>{fa(nodes.length)} گره</span></div>
            {nodes.length ? (
              <details open className={styles.nodeEditor}><summary>{pathTitle || "Course Roadmap"} <span>{fa(nodes.filter(node => node.node_type === "section" && node.parent_id === null).length)} مسیر · {fa(nodes.filter(node => node.node_type === "chapter").length)} فصل · {fa(nodes.filter(node => !groupTypes.includes(node.node_type)).length)} فعالیت</span></summary><div className={styles.nodeList}>{renderDraftNodes()}</div></details>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={20}/><strong>ساختار آماده نیست</strong><span>تعداد فصل‌ها را وارد و ساختار را به‌روزرسانی کنید.</span></div>
            )}
            <section className={styles.studentPreview}>
              <div><strong>پیش‌نمایش زنده پنل هنرجو</strong><span>این همان درختی است که پس از انتشار در صفحه اهداف و یادگیری نمایش داده می‌شود.</span></div>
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
            </section>
          </div>
          <div className={styles.formFooter}><span>{editingPathId ? "ویرایش مسیر ذخیره‌شده؛ شناسه درس‌ها حفظ می‌شود تا پیشرفت هنرجو باقی بماند." : "پس از ذخیره، از کارت مسیر می‌توانی آن را منتشر کنی تا در پنل هنرجو نمایش داده شود."}</span><button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : editingPathId ? "ذخیره تغییرات مسیر" : "ذخیره LEARNING HUB"}</button></div>
        </form>
      </section>}

      <div className={styles.listHeading}><div><h2>مسیرهای تعریف‌شده</h2><p>پیشرفت هنرجویان و وضعیت انتشار</p></div><span>{fa(paths.length)} مسیر</span></div>
      <div className={styles.overviewStrip}>
        <div className={styles.overviewTile}><span>همه مسیرها</span><strong>{fa(paths.length)}</strong><small>تعریف‌شده در سامانه</small></div>
        <div className={styles.overviewTile}><span>منتشرشده</span><strong>{fa(publishedCount)}</strong><small>قابل مشاهده برای هنرجو</small></div>
        <div className={styles.overviewTile}><span>پیش‌نویس</span><strong>{fa(draftCount)}</strong><small>در انتظار انتشار</small></div>
        <div className={styles.overviewTile}><span>بایگانی</span><strong>{fa(archivedCount)}</strong><small>مسیرهای غیرفعال</small></div>
      </div>
      <div className={styles.libraryToolbar}>
        <label className={styles.searchBox}><Search size={16}/><input value={pathQuery} onChange={e=>setPathQuery(e.target.value)} placeholder="جست‌وجوی عنوان مسیر یا هنرجو..." aria-label="جست‌وجوی مسیرها"/></label>
        <label className={styles.filterBox}><Layers3 size={15}/><select value={pathStatusFilter} onChange={e=>setPathStatusFilter(e.target.value)} aria-label="فیلتر وضعیت مسیر"><option value="active">مسیرهای فعال</option><option value="all">همه وضعیت‌ها</option><option value="published">منتشرشده</option><option value="draft">پیش‌نویس</option><option value="archived">بایگانی‌شده</option></select></label>
        <span className={styles.resultCount}>{fa(filteredPaths.length)} نتیجه</span>
      </div>
      <div className={styles.pathGrid}>
        {filteredPaths.map(path => {
          const progress = pathProgress(path.learning_path_nodes ?? [], path.student_id);
          return <article className={`panel ${styles.pathCard}`} key={path.id}>
            <div className={styles.pathTop}><span className={`${styles.status} ${path.status === "published" ? styles.published : path.status === "archived" ? styles.archived : styles.draft}`}>{path.status === "published" ? "منتشرشده" : path.status === "archived" ? "بایگانی‌شده" : "پیش‌نویس"}</span><span className={styles.category}>{({academic:"درسی",language:"زبان",skill:"مهارتی",professional:"شغلی",personal:"شخصی",other:"عمومی"} as Record<string,string>)[path.category] ?? "عمومی"}</span></div>
            <h3>{path.title}</h3>
            <p className={styles.studentName}>{path.students ? `${path.students.first_name} ${path.students.last_name} · ${path.students.student_code}` : "هنرجو"}</p>
            <div className={styles.progressMeta}><span>پیشرفت ثبت‌شده</span><strong>{fa(progress.percent)}٪</strong></div>
            <div className={styles.progressTrack}><i style={{width:`${progress.percent}%`}}/></div>
            <div className={styles.progressFoot}>{fa(progress.done)} از {fa(progress.total)} واحد پیشرفت</div>
            <details className={styles.pathDetails}><summary>نمایش ساختار درختی <ChevronDown size={14}/></summary><div className={styles.existingTree}>{renderExistingNodes(path.learning_path_nodes ?? [])}</div></details>
            <div className={styles.pathActions}>{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>openExistingPath(path)}>ویرایش ساختار</button>}{path.status === "draft" && <button type="button" className="button button-primary" disabled={pending} onClick={()=>changeStatus(path.id,"published")}><Send size={14}/> انتشار</button>}{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>changeStatus(path.id,"archived")}><Archive size={14}/> بایگانی</button>}</div>
          </article>;
        })}
        {!filteredPaths.length && <div className={`panel ${styles.emptyList}`}><BookOpenCheck size={25}/><strong>{paths.length ? "نتیجه‌ای پیدا نشد" : "هنوز مسیری تعریف نشده است"}</strong><span>{paths.length ? "عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." : "اولین هدف آموزشی یا مهارتی را از فرم بالا بسازید."}</span></div>}
      </div>
    </div>
  );
}
