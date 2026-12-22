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
  const [pathQuery, setPathQuery] = useState("");
  const [pathStatusFilter, setPathStatusFilter] = useState("active");
  const [showBuilder, setShowBuilder] = useState(false);

  const groups = nodes.filter(node => groupTypes.includes(node.node_type));
  const selectedTypeIsGroup = groupTypes.includes(nodeType);
  const eligibleGroups = groups.filter(group => nodeType === "chapter" ? group.node_type === "section" : nodeType === "section" ? false : group.node_type === "chapter");

  function addNode() {
    const title = nodeTitle.trim();
    if (!title) { setError("ابتدا عنوان مورد را وارد کنید."); return; }
    if (nodeType === "section" && parentId) { setError("ریشه مسیر نباید والد داشته باشد."); return; }
    if (nodeType !== "section" && !parentId) { setError("ابتدا والد این سطح را انتخاب کنید."); return; }
    const parent = nodes.find(node => node.id === parentId);
    if (nodeType === "chapter" && parent?.node_type !== "section") { setError("عنوان باید مستقیماً به ریشه مسیر متصل شود."); return; }
    if (!groupTypes.includes(nodeType) && parent?.node_type !== "chapter") { setError("فصل یا قسمت باید به یک عنوان متصل شود."); return; }
    if (nodes.length >= 200) { setError("سقف ۲۰۰ مورد برای هر مسیر تکمیل شده است."); return; }
    const item = emptyNode(nodeType);
    item.title = title;
    item.parent_id = parentId || null;
    item.completion_mode = selectedTypeIsGroup ? null : completionMode;
    setNodes(current => [...current, item]);
    setNodeTitle("");
    if (nodeType === "section") {
      setNodeType("chapter");
      setParentId(item.id);
    } else if (nodeType === "chapter") {
      setNodeType("video");
      setParentId(item.id);
    } else {
      setParentId(item.parent_id ?? "");
    }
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
        (node.node_type === "chapter" ? candidate.node_type === "section" : candidate.node_type === "chapter")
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
      setNodeType("section");
      setNodeTitle("");
      setParentId("");
      setShowBuilder(false);
      setPathTitle("");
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
        <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><Target size={17}/></span><div><h2>تعریف مسیر جدید</h2><p>هنرجو و نام مسیر را مشخص کنید؛ سپس ریشه، عنوان‌ها و فصل‌ها یا قسمت‌ها را به‌ترتیب بسازید.</p></div></div><span className={styles.step}>۰۱ / تعریف</span></div>
        <form onSubmit={submit}>
          <div className={`${styles.formGrid} ${styles.basicFields}`}>
            <label>هنرجو *<select name="student_id" required defaultValue=""><option value="" disabled>انتخاب هنرجو</option>{students.map(student => <option key={student.id} value={student.id}>{student.first_name} {student.last_name} — {student.student_code}{!student.auth_user_id ? " · بدون حساب فعال" : ""}</option>)}</select></label>
            <label>عنوان مسیر *<input name="title" required minLength={2} maxLength={160} value={pathTitle} onChange={e => setPathTitle(e.target.value)} placeholder="مثلاً Network+، Linux یا برنامه زبان"/></label>
          </div>

          <div className={styles.nodeBuilder}>
            <div className={styles.sectionHeading}><div><span className={styles.sectionIcon}><FolderTree size={17}/></span><div><h2>ساخت درخت مسیر</h2><p>ابتدا ریشه را بسازید، سپس عنوان‌ها و در پایان فصل‌ها یا قسمت‌ها را به آن‌ها متصل کنید.</p></div></div><span className={styles.nodeCount}>{fa(nodes.length)} / ۲۰۰ مورد</span></div>
            <div className={styles.quickGuide}><ol><li><strong>ریشه:</strong> شاخه اصلی مسیر را اضافه کنید.</li><li><strong>عنوان:</strong> عنوان را انتخاب و به ریشه وصل کنید.</li><li><strong>فصل / قسمت:</strong> مورد را به عنوان مربوط متصل کنید.</li></ol></div>
            <div className={`${styles.nodeControls} ${styles.groupControls}`}>
              <label>سطح درخت<select value={nodeType} onChange={e => { const value=e.target.value; setNodeType(value); setParentId(""); setCompletionMode("checkbox"); }}><option value="section">۱. ریشه مسیر</option><option value="chapter">۲. عنوان</option><option value="video">۳. فصل / قسمت</option></select></label>
              <label>نام مورد<input className={styles.nodeTitleInput} value={nodeTitle} maxLength={180} onChange={e=>setNodeTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addNode();}}} placeholder={nodeType === "section" ? "مثلاً NETWORKING یا Linux" : nodeType === "chapter" ? "مثلاً مبانی شبکه" : "مثلاً قسمت ۱ یا فصل اول"}/></label>
              <label>{nodeType === "section" ? "اتصال" : "والد این مورد"}<select value={parentId} onChange={e => setParentId(e.target.value)} disabled={nodeType === "section"}><option value=""> {nodeType === "section" ? "ریشه بدون والد" : "انتخاب والد"} </option>{eligibleGroups.map(group => <option key={group.id} value={group.id}>{"　".repeat(nodeDepth(group))}{group.title || nodeTypes.find(t=>t.value===group.node_type)?.label}</option>)}</select></label>
              <button type="button" className="button button-primary" onClick={addNode} disabled={!nodeTitle.trim() || (nodeType !== "section" && !parentId)}><Plus size={15}/> افزودن</button>
            </div>



            {nodes.length ? (
              <details className={styles.nodeEditor}><summary>ویرایش ساختار درختی <span>{fa(nodes.length)} مورد</span></summary><div className={styles.nodeList}>{renderDraftNodes()}</div></details>
            ) : (
              <div className={styles.treeEmpty}><FolderTree size={22}/><strong>درخت مسیر خالی است</strong><span>از سطح «ریشه مسیر» شروع کنید و سپس عنوان‌ها و فصل‌ها یا قسمت‌ها را به‌ترتیب اضافه کنید.</span></div>
            )}
          </div>
          <div className={styles.formFooter}><span>مسیر به‌صورت پیش‌نویس ذخیره می‌شود و پس از بررسی می‌توانید آن را منتشر کنید.</span><button className="button button-primary" type="submit" disabled={pending || !nodes.length}><Send size={15}/>{pending ? "در حال ذخیره..." : "ذخیره مسیر"}</button></div>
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
