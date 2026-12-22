"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, Trash2, FolderTree, Archive, Send, ChevronDown, Target, Search, Layers3 } from "lucide-react";
import { createLearningPath, updateLearningPathStatus } from "@/app/learning-paths/actions";
import styles from "./learning-paths-manager.module.css";

type Student = { id: string; first_name: string; last_name: string; student_code: string; auth_user_id: string | null };
type NodeDraft = { id: string; parent_id: string | null; title: string; description: string; node_type: string; completion_mode: "checkbox" | "count" | null; target_count: string; unit_label: string; estimated_minutes: string };
type ExistingNode = { id: string; parent_id: string | null; title: string; node_type: string; completion_mode: string | null; target_count: number | null; unit_label: string | null; position: number; learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[] };
type Path = { id: string; student_id: string; title: string; description: string | null; category: string; status: string; starts_on: string | null; ends_on: string | null; students: { first_name: string; last_name: string; student_code: string } | null; learning_path_nodes: ExistingNode[] };

const nodeTypes = [
  { value: "chapter", label: "عنوان فرعی / فصل" }, { value: "section", label: "عنوان اصلی / شاخه" },
  { value: "video", label: "قسمت / ویدئو" }, { value: "lesson", label: "درس" },
  { value: "task", label: "فعالیت" }, { value: "practice", label: "تمرین" },
  { value: "reading", label: "مطالعه" }, { value: "project", label: "پروژه" },
  { value: "milestone", label: "مرحله" }
];
const groupTypes = ["chapter", "section"];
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
  const [nodeType, setNodeType] = useState("section");
  const [nodeTitle, setNodeTitle] = useState("");
  const [parentId, setParentId] = useState("");
  const [completionMode, setCompletionMode] = useState<"checkbox" | "count">("checkbox");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pathTitle, setPathTitle] = useState("");
  const [pathCategory, setPathCategory] = useState("academic");
  const [templateType, setTemplateType] = useState<"study" | "language" | "blank">("study");
  const [treePattern, setTreePattern] = useState("PERSONAL/Book/");
  const [generatedType, setGeneratedType] = useState("chapter");
  const [generatedLabel, setGeneratedLabel] = useState("Chapter");
  const [generatedCount, setGeneratedCount] = useState("5");
  const [patternMessage, setPatternMessage] = useState("");
  const [pathQuery, setPathQuery] = useState("");
  const [pathStatusFilter, setPathStatusFilter] = useState("active");
  const [showBuilder, setShowBuilder] = useState(false);

  const groups = nodes.filter(node => groupTypes.includes(node.node_type));
  const selectedTypeIsGroup = groupTypes.includes(nodeType);

  function addNode() {
    const title = nodeTitle.trim();
    if (!title) { setError("ابتدا عنوان مورد را وارد کنید."); return; }
    if (nodeType !== "section" && !parentId) { setError("برای این مورد، والد را انتخاب کنید."); return; }
    if (nodes.length >= 200) { setError("سقف ۲۰۰ مورد برای هر مسیر تکمیل شده است."); return; }
    const item = emptyNode(nodeType);
    item.title = title;
    item.parent_id = parentId || null;
    item.completion_mode = selectedTypeIsGroup ? null : completionMode;
    setNodes(current => [...current, item]);
    setNodeTitle("");
    setParentId("");
    setError("");
  }

  function generateFromPattern() {
    setPatternMessage("");
    const segments = treePattern.split("/").map(part => part.trim()).filter(Boolean);
    const count = Number(generatedCount);
    if (!segments.length) { setPatternMessage("مسیر را با حداقل یک عنوان وارد کنید؛ مثال PERSONAL/Book/"); return; }
    if (!Number.isInteger(count) || count < 1 || count > 100) { setPatternMessage("تعداد باید عددی بین ۱ تا ۱۰۰ باشد."); return; }
    if (nodes.length + segments.length + count > 200) { setPatternMessage("با این تعداد، سقف ۲۰۰ گره در هر مسیر رد می‌شود."); return; }

    const next = [...nodes];
    const addOrReuseGroup = (title: string, type: string, parent_id: string | null) => {
      const existing = next.find(node => node.parent_id === parent_id && node.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase() && (parent_id === null ? node.node_type === "section" : groupTypes.includes(node.node_type)));
      if (existing) return existing.id;
      const item = emptyNode(type);
      item.title = title;
      item.parent_id = parent_id;
      item.completion_mode = null;
      next.push(item);
      return item.id;
    };

    let parent: string | null = null;
    segments.forEach((segment, index) => {
      parent = addOrReuseGroup(segment, index === 0 ? "section" : "chapter", parent);
    });
    const parentNode = next.find(node => node.id === parent);
    if (!parentNode || !groupTypes.includes(parentNode.node_type)) {
      setPatternMessage("آخرین بخش مسیر باید عنوان اصلی یا فصل باشد تا زیرشاخه بگیرد.");
      return;
    }

    let added = 0;
    for (let index = 1; index <= count; index += 1) {
      const title = `${generatedLabel.trim() || (generatedType === "chapter" ? "Chapter" : "Item")} ${index}`;
      const exists = next.some(node => node.parent_id === parent && node.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase());
      if (exists) continue;
      const item = emptyNode(generatedType);
      item.title = title;
      item.parent_id = parent;
      item.completion_mode = groupTypes.includes(generatedType) ? null : "checkbox";
      next.push(item);
      added += 1;
    }
    setNodes(next);
    setPatternMessage(added
      ? `ساختار ${segments.length} سطحی ایجاد شد و ${added} مورد زیر «${segments[segments.length - 1]}» اضافه شد.`
      : "این موارد از قبل در درخت وجود دارند؛ مورد تکراری ساخته نشد.");
    setError("");
  }

  function loadSelectedTemplate() {
    if (nodes.length > 0 && !window.confirm("بارگذاری الگو، ساختار فعلیِ ذخیره‌نشده را جایگزین می‌کند. ادامه می‌دهید؟")) return;
    const next: NodeDraft[] = [];
    const add = (title: string, node_type: string, parent_id: string | null = null, description = "") => {
      const group = groupTypes.includes(node_type);
      const item: NodeDraft = {
        id: crypto.randomUUID(), parent_id, title, description, node_type,
        completion_mode: group ? null : "checkbox",
        target_count: "", unit_label: "", estimated_minutes: ""
      };
      next.push(item);
      return item.id;
    };

    let title = "مسیر جدید";
    let category = "other";
    if (templateType === "study") {
      title = "STUDY";
      category = "academic";
      const networking = add("NETWORKING", "section");
      const network = add("Network", "chapter", networking);
      add("e1", "video", network, "قسمت آموزشی Network");
      const systems = add("SYSTEMS", "section");
      const linux = add("Linux", "chapter", systems);
      add("cha1", "video", linux, "قسمت آموزشی Linux");
    } else if (templateType === "language") {
      title = "LANGUAGE";
      category = "language";
      const english = add("ENGLISH", "section");
      const grammar = add("Grammar", "chapter", english);
      add("Unit 1", "lesson", grammar, "درس اول؛ عنوان و توضیحات قابل ویرایش است.");
      const vocabulary = add("Vocabulary", "chapter", english);
      add("Unit 1", "lesson", vocabulary, "واژگان درس اول");
      const speaking = add("SPEAKING", "section");
      add("Daily Practice", "practice", speaking, "تمرین مکالمه روزانه");
    } else {
      add("موضوع اصلی", "section");
    }

    setNodes(next);
    setPathTitle(title);
    setPathCategory(category);
    setNodeType("section");
    setParentId("");
    setCompletionMode("checkbox");
    setMessage(templateType === "study"
      ? "الگوی STUDY بارگذاری شد. عنوان مسیر، شاخه‌ها و قسمت‌ها را می‌توانید تغییر دهید."
      : templateType === "language"
        ? "الگوی زبان بارگذاری شد. نام زبان، دوره، فصل‌ها و فعالیت‌ها کاملاً قابل ویرایش‌اند."
        : "ساختار خالی آماده شد. نام مسیر و عنوان اصلی را مطابق نیاز خود تغییر دهید.");
    setError("");
  }

  function nodeDepth(node: NodeDraft) {
    let depth = 0;
    let parent = node.parent_id;
    const visited = new Set<string>([node.id]);
    while (parent) {
      if (visited.has(parent)) break;
      visited.add(parent);
      const parentNode = nodes.find(item => item.id === parent);
      if (!parentNode) break;
      depth += 1;
      parent = parentNode.parent_id;
    }
    return depth;
  }

  function updateNode(id: string, patch: Partial<NodeDraft>) {
    setNodes(current => current.map(node => node.id === id ? { ...node, ...patch } : node));
  }

  function isDescendantOf(candidateId: string, ancestorId: string) {
    let current = nodes.find(item => item.id === candidateId);
    const visited = new Set<string>();
    while (current?.parent_id) {
      if (current.parent_id === ancestorId) return true;
      if (visited.has(current.parent_id)) return false;
      visited.add(current.parent_id);
      current = nodes.find(item => item.id === current?.parent_id);
    }
    return false;
  }

  function renderDraftNodes(parentId: string | null = null, ancestors = new Set<string>()): ReactNode {
    const children = nodes.filter(node => node.parent_id === parentId && !ancestors.has(node.id));
    return children.map((node, index) => {
      const eligibleParents = nodes.filter(candidate =>
        groupTypes.includes(candidate.node_type)
        && nodes.indexOf(candidate) < nodes.indexOf(node)
        && candidate.id !== node.id
        && !isDescendantOf(candidate.id, node.id)
      );
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      return (
        <div className={styles.draftTreeItem} key={node.id} data-last={index === children.length - 1 ? "true" : "false"}>
          <article className={styles.nodeRow}>
            <span className={styles.nodeBranch} aria-hidden="true">{index === children.length - 1 ? "└──" : "├──"}</span>
            <span className={styles.nodeIndex}>{fa(nodes.indexOf(node) + 1)}</span>
            <span className={styles.nodeType}>{nodeTypes.find(t=>t.value===node.node_type)?.label}</span>
            <div className={styles.nodeFields}>
              <input aria-label="عنوان سرفصل یا فعالیت" value={node.title} onChange={e => updateNode(node.id,{title:e.target.value})} placeholder={node.node_type === "chapter" ? "مثلاً فصل اول: مبانی" : node.node_type === "video" ? "مثلاً قسمت ۱: معرفی شبکه" : "عنوان مورد"}/>
              <label className={styles.nodeParent}>والد / محل اتصال<select aria-label={`والد مورد ${fa(nodes.indexOf(node)+1)}`} value={node.parent_id ?? ""} onChange={e=>updateNode(node.id,{parent_id:e.target.value || null})}><option value="" disabled={node.node_type !== "section"}>بدون والد — فقط عنوان اصلی</option>{eligibleParents.map(group=><option key={group.id} value={group.id}>{group.title || nodeTypes.find(t=>t.value===group.node_type)?.label}</option>)}</select></label>
              {!groupTypes.includes(node.node_type) && <div className={styles.nodeMeta}>
                {node.completion_mode === "count" ? <><input type="number" min="1" max="10000" value={node.target_count} onChange={e=>updateNode(node.id,{target_count:e.target.value})} aria-label="تعداد هدف" placeholder="تعداد هدف"/><input value={node.unit_label} maxLength={40} onChange={e=>updateNode(node.id,{unit_label:e.target.value})} aria-label="واحد شمارش" placeholder="واحد؛ مثلاً ویدئو"/></> : <span>قابل تکمیل با تیک</span>}
                <input type="number" min="1" max="100000" value={node.estimated_minutes} onChange={e=>updateNode(node.id,{estimated_minutes:e.target.value})} aria-label="زمان تخمینی به دقیقه" placeholder="دقیقه (اختیاری)"/>
              </div>}
            </div>
            <button type="button" className={styles.removeNode} onClick={()=>removeNode(node.id)} aria-label="حذف مورد و زیرمجموعه‌ها"><Trash2 size={15}/></button>
          </article>
          {nodes.some(item => item.parent_id === node.id) && (
            <div className={styles.draftTreeChildren}>{renderDraftNodes(node.id, nextAncestors)}</div>
          )}
        </div>
      );
    });
  }

  function removeNode(id: string) {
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
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    formData.set("nodes_json", JSON.stringify(serializedNodes));
    startTransition(async () => {
      const result = await createLearningPath(formData);
      if (result.error) { setError(result.error); return; }
      setMessage(result.success ?? "مسیر ذخیره شد.");
      setNodes([]);
      setShowBuilder(false);
      setPathTitle("");
      setPathCategory("academic");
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
    return children.map((node, index) => {
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(node.id);
      return (
        <div className={styles.existingNode} key={node.id} data-last={index === children.length - 1 ? "true" : "false"}>
          <div className={styles.existingNodeLine} style={{ paddingInlineStart: depth * 15 }}>
            <span>{index === children.length - 1 ? "└" : "├"}</span>
            <small>{nodeTypes.find(type => type.value === node.node_type)?.label}</small>
            <strong>{node.title}</strong>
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
        <div className={styles.headingActions}><div className={styles.headingMark}><BookOpenCheck size={22}/><span>Learning paths</span></div><button type="button" className={styles.createPathButton} onClick={() => setShowBuilder(value => !value)}><Plus size={15}/>{showBuilder ? "بستن فرم ساخت" : "ساخت مسیر جدید"}</button></div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {error && <div className="student-alert student-alert-error" role="alert">{error}</div>}
      {loadError && <div className="student-alert student-alert-error" role="alert">{loadError}</div>}

      {showBuilder && <section className={`panel ${styles.builder}`}>
        <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><Target size={17}/></span><div><h2>تعریف مسیر جدید</h2><p>عنوان مسیر را آزادانه انتخاب کنید؛ سپس از الگوها شروع کنید یا ساختار اختصاصی خودتان را بسازید.</p></div></div><span className={styles.step}>۰۱ / تعریف</span></div>
        <form onSubmit={submit}>
          <div className={`${styles.formGrid} ${styles.basicFields}`}>
            <label>هنرجو *<select name="student_id" required defaultValue=""><option value="" disabled>انتخاب هنرجو</option>{students.map(student => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} — {student.student_code}{!student.auth_user_id ? " · بدون حساب فعال" : ""}</option>)}</select></label>
            <label>عنوان مسیر *<input name="title" required minLength={2} maxLength={160} value={pathTitle} onChange={e => setPathTitle(e.target.value)} placeholder="مثلاً Network+، Linux یا برنامه زبان"/></label>
          </div>
          <details className={styles.advancedSettings}>
            <summary>تنظیمات تکمیلی مسیر <span>دسته‌بندی، انتشار و زمان‌بندی</span></summary>
            <div className={styles.formGrid}>
              <label>دسته‌بندی<select name="category" value={pathCategory} onChange={e => setPathCategory(e.target.value)}><option value="academic">آموزشی / درسی</option><option value="language">زبان</option><option value="skill">کسب مهارت</option><option value="professional">مهارت شغلی</option><option value="personal">شخصی</option><option value="other">عمومی / سایر</option></select></label>
              <label>وضعیت اولیه<select name="status" defaultValue="draft"><option value="draft">پیش‌نویس</option><option value="published">انتشار برای هنرجو</option></select></label>
              <label>تاریخ شروع<input type="date" name="starts_on"/></label>
              <label>مهلت نهایی<input type="date" name="ends_on"/></label>
              <label className={styles.full}>هدف این مسیر<textarea name="description" rows={2} maxLength={2000} placeholder="هنرجو در پایان این مسیر چه چیزی یاد می‌گیرد یا انجام می‌دهد؟"/></label>
            </div>
          </details>

          <div className={styles.nodeBuilder}>
            <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>ساختار مسیر</h2><p>مسیر را از بخش اصلی به فصل‌ها و فعالیت‌های قابل پیگیری تقسیم کنید.</p></div></div><div className={styles.builderActions}><span className={styles.nodeCount}>{fa(nodes.length)} / ۲۰۰ مورد</span><select className={styles.templateSelect} aria-label="الگوی شروع مسیر" value={templateType} onChange={e => setTemplateType(e.target.value as "study" | "language" | "blank")}><option value="study">الگوی آموزشی</option><option value="language">الگوی زبان</option><option value="blank">ساختار خالی</option></select><button type="button" className={styles.templateButton} onClick={loadSelectedTemplate}>استفاده از الگو</button></div></div>
            <details className={styles.quickGuide}><summary>راهنمای ساخت پلن <span>۳ مرحله ساده</span></summary><ol><li>یک <strong>عنوان اصلی</strong> بسازید؛ مثل NETWORKING یا زبان انگلیسی.</li><li>نوع «عنوان فرعی / فصل» را انتخاب کنید، والد را مشخص کنید و فصل‌ها را اضافه کنید.</li><li>درس، ویدئو، تمرین یا پروژه را زیر فصل مربوط قرار دهید؛ سپس مسیر را ذخیره و بعد از بررسی منتشر کنید.</li></ol></details>
            <div className={`${styles.nodeControls} ${selectedTypeIsGroup ? styles.groupControls : ""}`}>
              <label>نوع مورد<select value={nodeType} onChange={e => { const value=e.target.value; setNodeType(value); if (groupTypes.includes(value)) setCompletionMode("checkbox"); if (value === "section") setParentId(""); }} >{nodeTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
              <label>عنوان مورد<input className={styles.nodeTitleInput} value={nodeTitle} maxLength={180} onChange={e=>setNodeTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addNode();}}} placeholder={nodeType === "section" ? "مثلاً NETWORKING یا زبان انگلیسی" : nodeType === "chapter" ? "مثلاً فصل اول: مبانی" : "مثلاً قسمت ۱ یا تمرین روزانه"}/></label>
              <label>اتصال به<select value={parentId} onChange={e => setParentId(e.target.value)} disabled={nodeType === "section"}><option value="">بدون والد — عنوان اصلی</option>{groups.map(group => <option key={group.id} value={group.id}>{"　".repeat(nodeDepth(group))}{group.title || nodeTypes.find(t=>t.value===group.node_type)?.label}</option>)}</select>{nodeType !== "section" && <small>والد الزامی است.</small>}</label>
              {!selectedTypeIsGroup && <label>تکمیل با<select value={completionMode} onChange={e => setCompletionMode(e.target.value as "checkbox" | "count")}><option value="checkbox">علامت انجام شد</option><option value="count">شمارش تعداد</option></select></label>}
              <button type="button" className="button button-primary" onClick={addNode} disabled={!nodeTitle.trim() || (nodeType !== "section" && !parentId)}><Plus size={15}/> افزودن</button>
            </div>

            <details className={styles.patternBuilder}>
              <summary className={styles.patternSummary}><span><strong>ساخت خودکار درخت</strong><small>ایجاد چند سطح و فصل به‌صورت یک‌جا</small></span><span className={styles.patternTag}>AUTO TREE</span></summary>
              <div className={styles.patternControls}>
                <label>مسیر سلسله‌مراتبی<input dir="ltr" value={treePattern} onChange={e=>setTreePattern(e.target.value)} placeholder="PERSONAL/Book/"/></label>
                <label>نوع زیرشاخه<select value={generatedType} onChange={e=>setGeneratedType(e.target.value)}>{nodeTypes.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
                <label>پیشوند عنوان<input value={generatedLabel} maxLength={50} onChange={e=>setGeneratedLabel(e.target.value)} placeholder="مثلاً Chapter یا Part"/></label>
                <label>تعداد<input type="number" min="1" max="100" value={generatedCount} onChange={e=>setGeneratedCount(e.target.value)}/></label>
                <button type="button" className={styles.patternButton} onClick={generateFromPattern}><FolderTree size={15}/> تولید درخت</button>
              </div>
              <div className={styles.patternHint}>مثال: PERSONAL/Book/ + نوع «عنوان فرعی / فصل» + پیشوند Chapter + تعداد ۵، پنج فصل را زیر Book می‌سازد. مسیرهای موجودِ هم‌نام دوباره ساخته نمی‌شوند.</div>
              {patternMessage && <p className={styles.patternMessage} role="status">{patternMessage}</p>}
            </details>

            {nodes.length ? (
              <details className={styles.nodeEditor}><summary>ویرایش ساختار درختی <span>{fa(nodes.length)} مورد</span></summary><div className={styles.nodeList}>{renderDraftNodes()}</div></details>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={22}/><strong>هنوز موردی اضافه نشده است</strong><span>نوع «عنوان اصلی / شاخه» را انتخاب کنید، عنوانش را بنویسید و «افزودن» را بزنید.</span></div>
            )}
          </div>
          <div className={styles.formFooter}><span>ابتدا پیش‌نویس ذخیره کنید؛ پس از بررسی، مسیر را منتشر کنید.</span><button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : "ذخیره مسیر"}</button></div>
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
            <div className={styles.pathActions}>{path.status === "draft" && <button type="button" className="button button-primary" disabled={pending} onClick={()=>changeStatus(path.id,"published")}><Send size={14}/> انتشار</button>}{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>changeStatus(path.id,"archived")}><Archive size={14}/> بایگانی</button>}</div>
          </article>;
        })}
        {!filteredPaths.length && <div className={`panel ${styles.emptyList}`}><BookOpenCheck size={25}/><strong>{paths.length ? "نتیجه‌ای پیدا نشد" : "هنوز مسیری تعریف نشده است"}</strong><span>{paths.length ? "عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." : "اولین هدف آموزشی یا مهارتی را از فرم بالا بسازید."}</span></div>}
      </div>
    </div>
  );
}
