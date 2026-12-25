"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, ChevronDown, ChevronUp, FolderTree, Layers3, Plus, RotateCcw, Save, Search, Send, Trash2, X } from "lucide-react";
import { archiveLearningRoadmap, restoreLearningRoadmap, saveLearningRoadmap } from "@/app/learning-paths/roadmap-actions";
import styles from "./roadmap-library.module.css";
import RoadmapRevisionQueue from "./roadmap-revision-queue";
import { getLearningRoadmapRestoreStatus } from "@/lib/learning-path-status";
import { getReusableRoadmapStructureError } from "@/lib/learning-roadmap-validation";

type RoadmapNode = {
  id: string;
  parent_id: string | null;
  title: string;
  description: string | null;
  node_type: "course" | "chapter" | "lesson";
  estimated_minutes: number | null;
  position: number;
  is_archived?: boolean;
};
type Roadmap = {
  id: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  created_at: string;
  learning_roadmap_nodes: RoadmapNode[];
};
type DraftNode = Omit<RoadmapNode, "description" | "estimated_minutes"> & {
  description: string;
  estimated_minutes: string;
};

const fa = (value: number) => value.toLocaleString("fa-IR");
const normalizeSearch = (value: string) => value
  .toLocaleLowerCase("fa")
  .replace(/[يى]/g, "ی")
  .replace(/ك/g, "ک")
  .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
  .replace(/\s+/g, " ")
  .trim();
const makeNode = (node_type: DraftNode["node_type"], parent_id: string | null, title: string): DraftNode => ({
  id: crypto.randomUUID(), parent_id, title, description: "", node_type, estimated_minutes: "", position: 0
});

export default function RoadmapLibrary({ roadmaps, pendingRevisions = [], assignedCounts = {}, loadError }: { roadmaps: Roadmap[]; pendingRevisions?: { id: string; revision_number: number; name: string; description: string | null; created_at: string; snapshot: unknown[] }[]; assignedCounts?: Record<string, number>; loadError?: string | null }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nodes, setNodes] = useState<DraftNode[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [archiveConfirmId, setArchiveConfirmId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const activeRoadmaps = useMemo(() => {
    const query = normalizeSearch(searchTerm);
    return roadmaps.filter(item => {
      const visibleStatus = showArchived || item.status === "active";
      const searchable = normalizeSearch(`${item.name} ${item.description ?? ""}`);
      return visibleStatus && (!query || searchable.includes(query));
    });
  }, [roadmaps, showArchived, searchTerm]);

  function resetEditor() {
    setEditorOpen(false);
    setEditingId(null);
    setName("");
    setDescription("");
    setNodes([]);
    setError("");
  }

  function startNew() {
    resetEditor();
    setEditorOpen(true);
    setMessage("");
  }

  function toggleEditor() {
    if (editorOpen) resetEditor();
    else startNew();
  }

  function createFirstCourse() {
    if (nodes.some(node => node.node_type === "course")) return;
    setNodes(current => [...current, makeNode("course", null, "")]);
  }

  function editRoadmap(roadmap: Roadmap) {
    const ordered = [...(roadmap.learning_roadmap_nodes ?? [])].filter(node => !node.is_archived).sort((a, b) => a.position - b.position);
    setEditorOpen(true);
    setEditingId(roadmap.id);
    setName(roadmap.name);
    setDescription(roadmap.description ?? "");
    setNodes(ordered.map(node => ({
      ...node,
      description: node.description ?? "",
      estimated_minutes: node.estimated_minutes == null ? "" : String(node.estimated_minutes)
    })));
    setError("");
    setMessage("");
  }

  function updateNode(id: string, patch: Partial<DraftNode>) {
    setNodes(current => current.map(node => node.id === id ? { ...node, ...patch } : node));
  }

  function moveNode(id: string, direction: -1 | 1) {
    setNodes(current => {
      const target = current.find(node => node.id === id);
      if (!target) return current;

      const childrenByParent = new Map<string | null, DraftNode[]>();
      for (const node of current) {
        const siblings = childrenByParent.get(node.parent_id) ?? [];
        siblings.push(node);
        childrenByParent.set(node.parent_id, siblings);
      }

      const siblings = childrenByParent.get(target.parent_id) ?? [];
      const index = siblings.findIndex(node => node.id === id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= siblings.length) return current;

      [siblings[index], siblings[nextIndex]] = [siblings[nextIndex], siblings[index]];

      const ordered: DraftNode[] = [];
      const visit = (parentId: string | null) => {
        for (const child of childrenByParent.get(parentId) ?? []) {
          ordered.push(child);
          visit(child.id);
        }
      };
      visit(null);
      return ordered.length === current.length ? ordered : current;
    });
    setError("");
  }

  function addCourse() {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    setNodes(current => [...current, makeNode("course", null, "")]);
    setError("");
  }

  function addChapter(courseId: string) {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    setNodes(current => [...current, makeNode("chapter", courseId, "")]);
    setError("");
  }

  function addEpisode(chapterId: string) {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    setNodes(current => [...current, makeNode("lesson", chapterId, "")]);
    setError("");
  }

  function removeNode(id: string) {
    const removed = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const node of nodes) {
        if (node.parent_id && removed.has(node.parent_id) && !removed.has(node.id)) {
          removed.add(node.id);
          changed = true;
        }
      }
    }
    setNodes(current => current.filter(node => !removed.has(node.id)));
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    const normalized = nodes.map((node, position) => ({
      ...node,
      description: node.description.trim(),
      estimated_minutes: node.estimated_minutes.trim() ? Number(node.estimated_minutes) : null,
      position
    }));
    const structureError = getReusableRoadmapStructureError(normalized);
    if (structureError) { setError(structureError); return; }
    const formData = new FormData();
    formData.set("roadmap_id", editingId ?? "");
    formData.set("name", name);
    formData.set("description", description);
    formData.set("nodes_json", JSON.stringify(normalized));

    startTransition(async () => {
      try {
        const result = await saveLearningRoadmap(formData);
        if (result.error) { setError(result.error); return; }
        setMessage(result.success ?? "مجموعه آموزشی ذخیره شد.");
        resetEditor();
        router.refresh();
      } catch {
        setError("ارتباط با سرور هنگام ذخیره مجموعه آموزشی برقرار نشد. اطلاعات فرم حفظ شده است؛ دوباره تلاش کن.");
      }
    });
  }

  function archive(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await archiveLearningRoadmap(id);
        if (result.error) { setError(result.error); return; }
        setArchiveConfirmId(null);
        setMessage(result.success ?? "مجموعه آموزشی بایگانی شد.");
        if (editingId === id) resetEditor();
        router.refresh();
      } catch {
        setError("ارتباط با سرور هنگام بایگانی مجموعه برقرار نشد. دوباره تلاش کن.");
      }
    });
  }

  function restore(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await restoreLearningRoadmap(id);
        if (result.error) { setError(result.error); return; }
        setMessage(result.success ?? "مجموعه آموزشی بازگردانی شد.");
        router.refresh();
      } catch {
        setError("ارتباط با سرور هنگام بازگردانی مجموعه برقرار نشد. دوباره تلاش کن.");
      }
    });
  }

  const courses = nodes.filter(node => node.node_type === "course" && !node.parent_id);
  const countByType = {
    courses: courses.length,
    chapters: nodes.filter(node => node.node_type === "chapter").length,
    episodes: nodes.filter(node => node.node_type === "lesson").length
  };

  return (
    <section id="learning-roadmap-library" className={styles.library}>
      <div className={styles.heading}>
        <div className={styles.headingTitle}>
          <span className={styles.icon}><Layers3 size={18}/></span>
          <div><span className={styles.eyebrow}>کتابخانه یادگیری</span><h2>مجموعه‌های آموزشی</h2><p>محتوای پایه را یک‌بار طراحی کن و در برنامه هنرجویان دوباره به‌کار ببر.</p></div>
        </div>
        <button type="button" className={styles.primaryButton} onClick={toggleEditor}>
          {editorOpen ? <X size={15}/> : <Plus size={15}/>}
          {editorOpen ? "بستن ویرایشگر" : "ساخت مجموعه"}
        </button>
      </div>

      <div className={styles.overview} aria-label="خلاصه مجموعه‌های آموزشی">
        <div className={styles.metric}><span>کل مجموعه‌ها</span><strong>{fa(roadmaps.length)}</strong></div>
        <div className={styles.metric}><span>مجموعه‌های فعال</span><strong>{fa(roadmaps.filter(item => item.status === "active").length)}</strong></div>
        <div className={styles.metric}><span>بایگانی‌شده</span><strong>{fa(roadmaps.filter(item => item.status === "archived").length)}</strong></div>
        <div className={styles.metric}><span>مجموع گره‌های آموزشی</span><strong>{fa(roadmaps.reduce((sum, item) => sum + (item.learning_roadmap_nodes?.length ?? 0), 0))}</strong></div>
      </div>

      {loadError && <div className={styles.error} role="alert">{loadError}</div>}
      <RoadmapRevisionQueue revisions={pendingRevisions} />
      {message && <div className={styles.success} role="status">{message}</div>}
      {error && <div className={styles.error} role="alert">{error}</div>}

      {editorOpen && (
        <form className={styles.editor} onSubmit={submit}>
          <div className={styles.editorHeader}>
            <div><strong>{editingId ? "ویرایش مجموعه آموزشی" : "تعریف مجموعه آموزشی"}</strong><span>ساختار: مجموعه ← درس ← فصل ← قسمت</span></div>
            <div className={styles.counts}><span>{fa(countByType.courses)} درس</span><span>{fa(countByType.chapters)} فصل</span><span>{fa(countByType.episodes)} قسمت</span></div>
          </div>
          <div className={styles.fields}>
            <label>عنوان مجموعه آموزشی<input value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={120} required placeholder="مثلاً مبانی شبکه"/></label>
            <label>توضیحات مجموعه<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={1500} rows={2} placeholder="هدف و توضیحات مجموعه آموزشی (اختیاری)"/></label>
          </div>
          <div className={styles.treeHeader}>
            <strong><FolderTree size={16}/> ساختار مجموعه</strong>
            <button type="button" className={styles.addButton} onClick={addCourse}><Plus size={14}/> افزودن درس</button>
          </div>
          <div className={styles.tree}>
            {courses.map((course, courseIndex) => {
              const chapters = nodes.filter(node => node.node_type === "chapter" && node.parent_id === course.id);
              return (
                <article className={styles.course} key={course.id}>
                  <div className={styles.nodeLine}>
                    <span className={styles.nodeType}>درس {fa(courseIndex + 1)}</span>
                    <input aria-label="عنوان درس" value={course.title} onChange={event => updateNode(course.id, { title: event.target.value })} maxLength={180} placeholder="عنوان درس را وارد کنید" required/>
                    <button type="button" className={styles.iconButton} onClick={() => moveNode(course.id, -1)} disabled={courseIndex === 0} aria-label="انتقال درس به بالا"><ChevronUp size={14}/></button>
                    <button type="button" className={styles.iconButton} onClick={() => moveNode(course.id, 1)} disabled={courseIndex === courses.length - 1} aria-label="انتقال درس به پایین"><ChevronDown size={14}/></button>
                    <button type="button" className={styles.iconButton} onClick={() => removeNode(course.id)} aria-label="حذف درس و زیرمجموعه‌ها"><Trash2 size={15}/></button>
                  </div>
                  <textarea className={styles.description} value={course.description} onChange={event => updateNode(course.id, { description: event.target.value })} maxLength={1500} rows={1} placeholder="توضیحات درس (اختیاری)"/>
                  <div className={styles.children}>
                    {chapters.map((chapter, chapterIndex) => {
                      const episodes = nodes.filter(node => node.node_type === "lesson" && node.parent_id === chapter.id);
                      return (
                        <div className={styles.chapter} key={chapter.id}>
                          <div className={styles.nodeLine}>
                            <span className={styles.nodeType}>فصل {fa(chapterIndex + 1)}</span>
                            <input aria-label="عنوان فصل" value={chapter.title} onChange={event => updateNode(chapter.id, { title: event.target.value })} maxLength={180} placeholder="عنوان فصل را وارد کنید" required/>
                            <button type="button" className={styles.iconButton} onClick={() => moveNode(chapter.id, -1)} disabled={chapterIndex === 0} aria-label="انتقال فصل به بالا"><ChevronUp size={13}/></button>
                            <button type="button" className={styles.iconButton} onClick={() => moveNode(chapter.id, 1)} disabled={chapterIndex === chapters.length - 1} aria-label="انتقال فصل به پایین"><ChevronDown size={13}/></button>
                            <button type="button" className={styles.addButtonSmall} onClick={() => addEpisode(chapter.id)}><Plus size={13}/> قسمت</button>
                            <button type="button" className={styles.iconButton} onClick={() => removeNode(chapter.id)} aria-label="حذف فصل و قسمت‌ها"><Trash2 size={14}/></button>
                          </div>
                          <textarea className={styles.description} value={chapter.description} onChange={event => updateNode(chapter.id, { description: event.target.value })} maxLength={1500} rows={1} placeholder="توضیحات فصل (اختیاری)"/>
                          <div className={styles.lessons}>
                            {episodes.map((lesson, lessonIndex) => (
                              <div className={styles.lesson} key={lesson.id}>
                                <span>قسمت {fa(lessonIndex + 1)}</span>
                                <input aria-label="عنوان قسمت" value={lesson.title} onChange={event => updateNode(lesson.id, { title: event.target.value })} maxLength={180} placeholder="عنوان قسمت را وارد کنید" required/>
                                <input className={styles.minutes} aria-label="زمان تخمینی قسمت به دقیقه" type="number" min="1" max="100000" value={lesson.estimated_minutes} onChange={event => updateNode(lesson.id, { estimated_minutes: event.target.value })} placeholder="دقیقه"/>
                                <button type="button" className={styles.iconButton} onClick={() => moveNode(lesson.id, -1)} disabled={lessonIndex === 0} aria-label="انتقال قسمت به بالا"><ChevronUp size={13}/></button>
                                <button type="button" className={styles.iconButton} onClick={() => moveNode(lesson.id, 1)} disabled={lessonIndex === episodes.length - 1} aria-label="انتقال قسمت به پایین"><ChevronDown size={13}/></button>
                                <button type="button" className={styles.iconButton} onClick={() => removeNode(lesson.id)} aria-label="حذف قسمت"><Trash2 size={14}/></button>
                              </div>
                            ))}
                            {!episodes.length && <span className={styles.emptyHint}>هنوز قسمتی به این فصل اضافه نشده است.</span>}
                          </div>
                        </div>
                      );
                    })}
                    {!chapters.length && <span className={styles.emptyHint}>هنوز فصلی به این درس اضافه نشده است.</span>}
                    <button type="button" className={styles.addChapter} onClick={() => addChapter(course.id)}><Plus size={14}/> افزودن فصل به این درس</button>
                  </div>
                </article>
              );
            })}
            {!courses.length && <div className={styles.emptyTree}><BookOpen size={22}/><strong>هنوز درسی به این مجموعه اضافه نشده است</strong><span>می‌توانی ابتدا مجموعه را ذخیره کنی و بعداً درس‌ها را اضافه کنی.</span><button type="button" className={styles.addButton} onClick={createFirstCourse}><Plus size={14}/> افزودن اولین درس</button></div>}
          </div>
          <div className={styles.footer}>
            <span>برای ذخیره، هر درس باید دست‌کم یک فصل داشته باشد؛ افزودن قسمت اختیاری است و می‌توانی محتوای فصل‌ها را بعداً تکمیل کنی.</span>
            <button type="submit" className={styles.primaryButton} disabled={pending || name.trim().length < 2}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره مجموعه آموزشی"}</button>
          </div>
        </form>
      )}

      <div className={styles.listHeader}>
        <div className={styles.listTitle}><strong>همه مجموعه‌ها</strong><span>{fa(activeRoadmaps.length)} مورد نمایش</span></div>
        <div className={styles.listTools}>
          <label className={styles.searchBox}><Search size={15}/><input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="جست‌وجوی نام یا توضیحات..." aria-label="جست‌وجوی مجموعه‌های آموزشی"/></label>
          <label className={styles.archiveToggle}><input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)}/> بایگانی‌شده‌ها</label>
        </div>
      </div>
      <div className={styles.cards}>
        {activeRoadmaps.map(roadmap => {
          const items = (roadmap.learning_roadmap_nodes ?? []).filter(node => !node.is_archived);
          const restoreStatus = getLearningRoadmapRestoreStatus(roadmap.status);
          const coursesCount = items.filter(node => node.node_type === "course").length;
          const chaptersCount = items.filter(node => node.node_type === "chapter").length;
          const episodesCount = items.filter(node => node.node_type === "lesson").length;
          return (
            <article
              className={styles.card}
              key={roadmap.id}
              role="group"
              tabIndex={roadmap.status === "active" ? 0 : -1}
              aria-label={`مجموعه آموزشی ${roadmap.name}؛ برای ویرایش روی کارت کلیک کن`}
              onClick={event => {
                const target = event.target as HTMLElement;
                if (target.closest("button, a, input, select, textarea, summary, details")) return;
                if (roadmap.status === "active") editRoadmap(roadmap);
              }}
              onKeyDown={event => {
                if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                event.preventDefault();
                if (roadmap.status === "active") editRoadmap(roadmap);
              }}
            >
              <div className={styles.cardTop}><span className={roadmap.status === "active" ? styles.active : styles.archived}>{roadmap.status === "active" ? "فعال" : "بایگانی‌شده"}</span><span>{new Date(roadmap.created_at).toLocaleDateString("fa-IR")}</span></div>
              <h3>{roadmap.name}</h3>
              {roadmap.description && <p>{roadmap.description}</p>}
              <div className={styles.cardStats}><span>{fa(coursesCount)} درس</span><span>{fa(chaptersCount)} فصل</span><span>{fa(episodesCount)} قسمت</span><span>{fa(assignedCounts[roadmap.id] ?? 0)} برنامه متصل</span></div>
              <details className={styles.preview}><summary><span>نمایش ساختار درختی</span><small>{fa(items.length)} گره</small><ChevronDown size={14}/></summary>
                <ul className={styles.previewTree}>
                  {items.filter(node => node.node_type === "course" && !node.parent_id).sort((a,b)=>a.position-b.position).map(course => {
                    const chapters = items.filter(node => node.node_type === "chapter" && node.parent_id === course.id).sort((a,b)=>a.position-b.position);
                    return (
                      <li className={styles.previewTreeItem} key={course.id}>
                        <div className={styles.previewTreeNode}>
                          <span className={styles.previewTreeType}>درس</span>
                          <strong className={styles.previewTreeTitle}>{course.title.trim() || "بدون عنوان"}</strong>
                          {chapters.length > 0 && <small>{fa(chapters.length)} فصل</small>}
                        </div>
                        {chapters.length > 0 && <ul className={styles.previewTreeChildren}>
                          {chapters.map(chapter => {
                            const lessons = items.filter(node => node.node_type === "lesson" && node.parent_id === chapter.id).sort((a,b)=>a.position-b.position);
                            return (
                              <li className={styles.previewTreeItem} key={chapter.id}>
                                <div className={styles.previewTreeNode}>
                                  <span className={styles.previewTreeType}>فصل</span>
                                  <strong className={styles.previewTreeTitle}>{chapter.title.trim() || "بدون عنوان"}</strong>
                                  {lessons.length > 0 && <small>{fa(lessons.length)} قسمت</small>}
                                </div>
                                {lessons.length > 0 && <ul className={styles.previewTreeChildren}>
                                  {lessons.map(lesson => <li className={styles.previewTreeItem} key={lesson.id}>
                                    <div className={styles.previewTreeNode}>
                                      <span className={styles.previewTreeType}>قسمت</span>
                                      <strong className={styles.previewTreeTitle}>{lesson.title.trim() || "بدون عنوان"}</strong>
                                    </div>
                                  </li>)}
                                </ul>}
                              </li>
                            );
                          })}
                        </ul>}
                      </li>
                    );
                  })}
                </ul>
              </details>
              <div className={styles.cardActions}>
                {roadmap.status === "active" && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("nova:assign-learning-roadmap", { detail: { roadmapId: roadmap.id } }))}><Send size={14}/> اختصاص به هنرجو</button>}
                {roadmap.status === "active" && <button type="button" onClick={() => editRoadmap(roadmap)}>ویرایش</button>}
                {roadmap.status === "active" && (archiveConfirmId === roadmap.id ? <span className={styles.archiveConfirm}><span>بایگانی شود؟</span><button type="button" disabled={pending} onClick={() => archive(roadmap.id)}>{pending ? "در حال انجام..." : "بله، بایگانی کن"}</button><button type="button" disabled={pending} onClick={() => setArchiveConfirmId(null)}>انصراف</button></span> : <button type="button" className={styles.archiveButton} disabled={pending} onClick={() => setArchiveConfirmId(roadmap.id)}><Archive size={14}/> بایگانی</button>)}
                {restoreStatus === "active" && <button type="button" className={styles.archiveButton} disabled={pending} onClick={() => restore(roadmap.id)}><RotateCcw size={14}/> بازگردانی به فعال</button>}
              </div>
            </article>
          );
        })}
        {!activeRoadmaps.length && <div className={styles.emptyList}><BookOpen size={22}/><strong>{searchTerm.trim() ? "نتیجه‌ای پیدا نشد" : showArchived ? "مجموعه‌ای در این فهرست نیست" : "هنوز مجموعه آموزشی نساخته‌ای"}</strong><span>{searchTerm.trim() ? "نام یا توضیحات را با عبارت دیگری جست‌وجو کن." : "اولین مجموعه را بساز و درس‌ها و فصل‌هایش را به‌تدریج اضافه کن."}</span>{searchTerm.trim() ? <button type="button" className={styles.addButton} onClick={() => setSearchTerm("")}>پاک کردن جست‌وجو</button> : !showArchived && <button type="button" className={styles.addButton} onClick={startNew}><Plus size={14}/> ساخت اولین مجموعه</button>}</div>}
      </div>
    </section>
  );
}
