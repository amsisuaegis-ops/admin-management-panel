"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, Plus, Trash2, FolderTree, Archive, Send, ChevronDown, Target } from "lucide-react";
import { createLearningPath, updateLearningPathStatus } from "@/app/learning-paths/actions";
import styles from "./learning-paths-manager.module.css";

type Student = { id: string; first_name: string; last_name: string; student_code: string; auth_user_id: string | null };
type NodeDraft = { id: string; parent_id: string | null; title: string; description: string; node_type: string; completion_mode: "checkbox" | "count" | null; target_count: string; unit_label: string; estimated_minutes: string };
type ExistingNode = { id: string; parent_id: string | null; title: string; node_type: string; completion_mode: string | null; target_count: number | null; unit_label: string | null; position: number; learning_path_progress?: { is_completed: boolean; completed_count: number; student_id: string }[] };
type Path = { id: string; student_id: string; title: string; description: string | null; category: string; status: string; starts_on: string | null; ends_on: string | null; students: { first_name: string; last_name: string; student_code: string } | null; learning_path_nodes: ExistingNode[] };

const nodeTypes = [
  { value: "chapter", label: "فصل" }, { value: "section", label: "بخش" },
  { value: "video", label: "ویدئو" }, { value: "lesson", label: "درس" },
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
  const [nodeType, setNodeType] = useState("chapter");
  const [parentId, setParentId] = useState("");
  const [completionMode, setCompletionMode] = useState<"checkbox" | "count">("checkbox");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pathTitle, setPathTitle] = useState("");
  const [pathCategory, setPathCategory] = useState("academic");

  const groups = nodes.filter(node => groupTypes.includes(node.node_type));
  const selectedTypeIsGroup = groupTypes.includes(nodeType);

  function addNode() {
    const item = emptyNode(nodeType);
    item.parent_id = parentId || null;
    item.completion_mode = selectedTypeIsGroup ? null : completionMode;
    setNodes(current => [...current, item]);
    setParentId("");
  }

  function loadPersonalGrowthTemplate() {
    const next: NodeDraft[] = [];
    const add = (title: string, node_type: string, parent_id: string | null = null, description = "") => {
      const group = groupTypes.includes(node_type);
      next.push({
        id: crypto.randomUUID(), parent_id, title, description, node_type,
        completion_mode: group ? null : "checkbox",
        target_count: "", unit_label: "", estimated_minutes: ""
      });
      return next[next.length - 1].id;
    };

    const learning = add("Learning", "chapter");
    const networking = add("Networking", "section", learning);
    const network = add("Network+", "section", networking);
    for (let i = 1; i <= 20; i++) {
      add(`قسمت ${i.toLocaleString("fa-IR")}`, "video", network, "فعالیت مستقل؛ با پایان این قسمت، آن را تکمیل کنید.");
    }
    add("تکمیل دوره Network+", "milestone", network, "مهلت هدف: ۱۴ دی ۱۴۰۵");
    const linux = add("Linux", "section", learning);
    for (let i = 1; i <= 15; i++) {
      add(`فصل ${i.toLocaleString("fa-IR")}`, "lesson", linux, "فعالیت مستقل؛ با پایان این فصل، آن را تکمیل کنید.");
    }
    add("تکمیل دوره Linux", "milestone", linux, "مهلت هدف: ۱۷ دی ۱۴۰۵");
    const english = add("English", "section", learning);
    add("Arash Nia", "milestone", english, "مهلت هدف: ۱۶ فروردین ۱۴۰۶");
    add("Basic Grammar in Use", "milestone", english, "مهلت هدف: ۱۲ اردیبهشت ۱۴۰۶");
    const automation = add("Automation", "section", learning);
    add("n8n", "milestone", automation, "مهلت هدف: ۳۱ فروردین ۱۴۰۶");

    const fitness = add("Fitness", "chapter");
    const calisthenics = add("Calisthenics", "section", fitness);
    const skills = add("Skills", "section", calisthenics);
    add("Handstand", "milestone", skills);
    add("Planche", "milestone", skills);
    add("Manna", "milestone", skills);
    add("Mobility", "section", fitness);
    add("ارزیابی Mobility", "milestone", next[next.length - 1].id, "تاریخ ارزیابی: ۳۱ فروردین ۱۴۰۶");

    const development = add("Personal Development", "chapter");
    add("Career", "milestone", development);
    add("Practical Projects", "milestone", development);
    add("Portfolio", "milestone", development);

    setNodes(next);
    setPathTitle("Personal Growth Roadmap");
    setPathCategory("personal");
    setNodeType("chapter");
    setParentId("");
    setCompletionMode("checkbox");
    setMessage("الگوی رشد شخصی بارگذاری شد؛ هنرجو را انتخاب و ساختار را در صورت نیاز ویرایش کنید.");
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

  function renderDraftNodes(parentId: string | null = null, ancestors = new Set<string>()): ReactNode {
    const children = nodes.filter(node => node.parent_id === parentId && !ancestors.has(node.id));
    return children.map((node, index) => {
      const parent = nodes.find(item => item.id === node.parent_id);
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
              {parent && <small>زیرمجموعه: {parent.title || "فصل بدون عنوان"}</small>}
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

  return (
    <div className="content">
      <div className="module-heading">
        <div><div className="eyebrow"><span className="live-dot"/> طراحی هدف و برنامه آموزشی</div><h1>اهداف و مسیر یادگیری</h1><p className="module-subtitle">هدف‌های ماهانه، فصل‌ها، سرفصل‌ها و فعالیت‌های قابل پیگیری هر هنرجو</p></div>
        <div className={styles.headingMark}><BookOpenCheck size={22}/><span>Learning paths</span></div>
      </div>

      {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
      {error && <div className="student-alert student-alert-error" role="alert">{error}</div>}
      {loadError && <div className="student-alert student-alert-error" role="alert">{loadError}</div>}

      <section className={`panel ${styles.builder}`}>
        <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><Target size={17}/></span><div><h2>تعریف مسیر جدید</h2><p>ابتدا هدف و بازه زمانی را مشخص کنید؛ سپس فصل‌ها و فعالیت‌ها را به ترتیب بسازید.</p></div></div><span className={styles.step}>۰۱ / تعریف</span></div>
        <form onSubmit={submit}>
          <div className={styles.formGrid}>
            <label>هنرجو *<select name="student_id" required defaultValue=""><option value="" disabled>انتخاب هنرجو</option>{students.map(student => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} — {student.student_code}{!student.auth_user_id ? " · بدون حساب فعال" : ""}</option>)}</select></label>
            <label>عنوان هدف *<input name="title" required minLength={2} maxLength={160} value={pathTitle} onChange={e => setPathTitle(e.target.value)} placeholder="مثلاً Personal Growth Roadmap"/></label>
            <label>دسته‌بندی<select name="category" value={pathCategory} onChange={e => setPathCategory(e.target.value)}><option value="academic">هدف درسی</option><option value="skill">کسب مهارت</option><option value="professional">مهارت شغلی</option><option value="personal">هدف شخصی</option></select></label>
            <label>وضعیت اولیه<select name="status" defaultValue="draft"><option value="draft">پیش‌نویس</option><option value="published">انتشار برای هنرجو</option></select></label>
            <label>تاریخ شروع<input type="date" name="starts_on"/></label>
            <label>مهلت نهایی<input type="date" name="ends_on"/></label>
            <label className={styles.full}>توضیحات هدف<textarea name="description" rows={2} maxLength={2000} placeholder="نتیجه‌ای که انتظار می‌رود هنرجو در پایان این مسیر به آن برسد..."/></label>
          </div>

          <div className={styles.nodeBuilder}>
            <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>ساختار درختی مسیر</h2><p>شاخه‌ها و زیرشاخه‌ها را آزادانه بسازید؛ عمق درخت به چند سطح محدود نیست.</p></div></div><div className={styles.builderActions}><span className={styles.nodeCount}>{fa(nodes.length)} مورد</span><button type="button" className={styles.templateButton} onClick={loadPersonalGrowthTemplate}>بارگذاری الگوی رشد شخصی</button></div></div>
            <div className={styles.nodeControls}>
              <label>نوع مورد<select value={nodeType} onChange={e => { const value=e.target.value; setNodeType(value); if (groupTypes.includes(value)) setCompletionMode("checkbox"); }} >{nodeTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
              <label>زیرمجموعه<select value={parentId} onChange={e => setParentId(e.target.value)}><option value="">ریشه مسیر</option>{groups.map(group => <option key={group.id} value={group.id}>{"　".repeat(nodeDepth(group))}{group.title || nodeTypes.find(t=>t.value===group.node_type)?.label}</option>)}</select></label>
              {!selectedTypeIsGroup && <label>روش ثبت<select value={completionMode} onChange={e => setCompletionMode(e.target.value as "checkbox" | "count")}><option value="checkbox">تیک تکمیل فعالیت</option><option value="count">شمارنده هدف‌دار</option></select></label>}
              <button type="button" className="button button-primary" onClick={addNode}><Plus size={15}/> افزودن به درخت</button>
            </div>

            {nodes.length ? (
              <div className={styles.nodeList}>{renderDraftNodes()}</div>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={25}/><strong>درخت مسیر هنوز خالی است</strong><span>ابتدا یک فصل یا فعالیت ریشه اضافه کنید.</span></div>
            )}
          </div>
          <div className={styles.formFooter}><span>حداکثر ۲۰۰ فصل، بخش و فعالیت در هر مسیر</span><button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : "ذخیره و اختصاص مسیر"}</button></div>
        </form>
      </section>

      <div className={styles.listHeading}><div><h2>مسیرهای تعریف‌شده</h2><p>پیشرفت هنرجویان و وضعیت انتشار</p></div><span>{fa(paths.length)} مسیر</span></div>
      <div className={styles.pathGrid}>
        {paths.map(path => {
          const progress = pathProgress(path.learning_path_nodes ?? [], path.student_id);
          return <article className={`panel ${styles.pathCard}`} key={path.id}>
            <div className={styles.pathTop}><span className={`${styles.status} ${path.status === "published" ? styles.published : path.status === "archived" ? styles.archived : styles.draft}`}>{path.status === "published" ? "منتشرشده" : path.status === "archived" ? "بایگانی‌شده" : "پیش‌نویس"}</span><span className={styles.category}>{({academic:"درسی",skill:"مهارتی",professional:"شغلی",personal:"شخصی"} as Record<string,string>)[path.category] ?? "آموزشی"}</span></div>
            <h3>{path.title}</h3>
            <p className={styles.studentName}>{path.students ? `${path.students.first_name} ${path.students.last_name} · ${path.students.student_code}` : "هنرجو"}</p>
            <div className={styles.progressMeta}><span>پیشرفت ثبت‌شده</span><strong>{fa(progress.percent)}٪</strong></div>
            <div className={styles.progressTrack}><i style={{width:`${progress.percent}%`}}/></div>
            <div className={styles.progressFoot}>{fa(progress.done)} از {fa(progress.total)} واحد پیشرفت</div>
            <details className={styles.pathDetails}><summary>نمایش ساختار درختی <ChevronDown size={14}/></summary><div className={styles.existingTree}>{renderExistingNodes(path.learning_path_nodes ?? [])}</div></details>
            <div className={styles.pathActions}>{path.status === "draft" && <button type="button" className="button button-primary" disabled={pending} onClick={()=>changeStatus(path.id,"published")}><Send size={14}/> انتشار</button>}{path.status !== "archived" && <button type="button" className="button button-light" disabled={pending} onClick={()=>changeStatus(path.id,"archived")}><Archive size={14}/> بایگانی</button>}</div>
          </article>;
        })}
        {!paths.length && <div className={`panel ${styles.emptyList}`}><BookOpenCheck size={25}/><strong>هنوز مسیری تعریف نشده است</strong><span>اولین هدف آموزشی یا مهارتی را از فرم بالا بسازید.</span></div>}
      </div>
    </div>
  );
}
