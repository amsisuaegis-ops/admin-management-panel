"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, ChevronDown, FolderTree, Layers3, Plus, Save, Trash2, X } from "lucide-react";
import { archiveLearningRoadmap, saveLearningRoadmap } from "@/app/learning-paths/roadmap-actions";
import styles from "./roadmap-library.module.css";

type RoadmapNode = {
  id: string;
  parent_id: string | null;
  title: string;
  description: string | null;
  node_type: "course" | "chapter" | "lesson";
  estimated_minutes: number | null;
  position: number;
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
const makeNode = (node_type: DraftNode["node_type"], parent_id: string | null, title: string): DraftNode => ({
  id: crypto.randomUUID(), parent_id, title, description: "", node_type, estimated_minutes: "", position: 0
});

export default function RoadmapLibrary({ roadmaps, loadError }: { roadmaps: Roadmap[]; loadError?: string | null }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nodes, setNodes] = useState<DraftNode[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const activeRoadmaps = useMemo(
    () => roadmaps.filter(item => showArchived || item.status === "active"),
    [roadmaps, showArchived]
  );

  function resetEditor() {
    setEditingId(null);
    setName("");
    setDescription("");
    setNodes([]);
    setError("");
  }

  function startNew() {
    resetEditor();
    const course = makeNode("course", null, "دوره جدید");
    const chapter = makeNode("chapter", course.id, "فصل ۱");
    setNodes([course, chapter]);
    setMessage("");
  }

  function toggleEditor() {
    if (editingId || nodes.length) resetEditor();
    else startNew();
  }

  function createFirstCourse() {
    if (nodes.some(node => node.node_type === "course")) return;
    const course = makeNode("course", null, "دوره جدید");
    const chapter = makeNode("chapter", course.id, "فصل ۱");
    setNodes(current => [...current, course, chapter]);
  }

  function editRoadmap(roadmap: Roadmap) {
    const ordered = [...(roadmap.learning_roadmap_nodes ?? [])].sort((a, b) => a.position - b.position);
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

  function addCourse() {
    if (nodes.length > 198) { setError("برای افزودن دوره و فصل پیش‌فرض، دست‌کم دو جای خالی در ساختار لازم است."); return; }
    if (nodes.filter(node => node.node_type === "course").length >= 99) {
      setError("حداکثر ۹۹ دوره در هر مسیر مجاز است.");
      return;
    }
    const course = makeNode("course", null, `دوره ${fa(nodes.filter(node => node.node_type === "course").length + 1)}`);
    const chapter = makeNode("chapter", course.id, "فصل ۱");
    setNodes(current => [...current, course, chapter]);
    setError("");
  }

  function addChapter(courseId: string) {
    if (nodes.length >= 200) { setError("حداکثر ۲۰۰ گره در هر مسیر اصلی مجاز است."); return; }
    const count = nodes.filter(node => node.node_type === "chapter" && node.parent_id === courseId).length;
    if (count >= 99) { setError("حداکثر ۹۹ فصل برای هر دوره مجاز است."); return; }
    setNodes(current => [...current, makeNode("chapter", courseId, `فصل ${fa(count + 1)}`)]);
    setError("");
  }

  function addLesson(chapterId: string) {
    if (nodes.length >= 200) { setError("حداکثر ۲۰۰ گره در هر مسیر اصلی مجاز است."); return; }
    const count = nodes.filter(node => node.node_type === "lesson" && node.parent_id === chapterId).length;
    if (count >= 200) { setError("حداکثر ۲۰۰ درس برای هر فصل مجاز است."); return; }
    setNodes(current => [...current, makeNode("lesson", chapterId, `درس ${fa(count + 1)}`)]);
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
    const formData = new FormData();
    formData.set("roadmap_id", editingId ?? "");
    formData.set("name", name);
    formData.set("description", description);
    formData.set("nodes_json", JSON.stringify(normalized));
    if (courses.length === 0 || courses.some(course => !normalized.some(node => node.parent_id === course.id && node.node_type === "chapter"))) {
      setError("برای ذخیره مسیر، حداقل یک دوره و برای هر دوره دست‌کم یک فصل لازم است.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveLearningRoadmap(formData);
        if (result.error) { setError(result.error); return; }
        setMessage(result.success ?? "مسیر ذخیره شد.");
        resetEditor();
        router.refresh();
      } catch {
        setError("ارتباط با سرور هنگام ذخیره مسیر اصلی برقرار نشد. اطلاعات فرم حفظ شده است؛ دوباره تلاش کن.");
      }
    });
  }

  function archive(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await archiveLearningRoadmap(id);
      if (result.error) setError(result.error);
      else { setMessage(result.success ?? "مسیر بایگانی شد."); if (editingId === id) resetEditor(); router.refresh(); }
    });
  }

  const courses = nodes.filter(node => node.node_type === "course" && !node.parent_id);
  const countByType = {
    courses: courses.length,
    chapters: nodes.filter(node => node.node_type === "chapter").length,
    lessons: nodes.filter(node => node.node_type === "lesson").length
  };

  return (
    <section id="learning-roadmap-library" className={styles.library}>
      <div className={styles.heading}>
        <div className={styles.headingTitle}>
          <span className={styles.icon}><Layers3 size={18}/></span>
          <div><h2>کتابخانه مسیرهای اصلی</h2><p>قالب‌های مستقل و قابل استفاده مجدد؛ جدا از برنامه‌های اختصاصی هنرجویان</p></div>
        </div>
        <button type="button" className={styles.primaryButton} onClick={toggleEditor}>
          {editingId || nodes.length ? <X size={15}/> : <Plus size={15}/>}
          {editingId || nodes.length ? "بستن ویرایشگر" : "مسیر اصلی جدید"}
        </button>
      </div>

      {loadError && <div className={styles.error} role="alert">{loadError}</div>}
      {message && <div className={styles.success} role="status">{message}</div>}
      {error && <div className={styles.error} role="alert">{error}</div>}

      {(nodes.length > 0 || editingId) && (
        <form className={styles.editor} onSubmit={submit}>
          <div className={styles.editorHeader}>
            <div><strong>{editingId ? "ویرایش مسیر اصلی" : "تعریف مسیر اصلی"}</strong><span>ساختار ثابت: دوره ← فصل ← درس</span></div>
            <div className={styles.counts}><span>{fa(countByType.courses)} دوره</span><span>{fa(countByType.chapters)} فصل</span><span>{fa(countByType.lessons)} درس</span></div>
          </div>
          <div className={styles.fields}>
            <label>نام مسیر اصلی<input value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={120} required placeholder="مثلاً Help Study یا Chill Study"/></label>
            <label>توضیحات مسیر<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={1500} rows={2} placeholder="هدف و کاربرد این مسیر اصلی..."/></label>
          </div>
          <div className={styles.treeHeader}>
            <strong><FolderTree size={16}/> ساختار مسیر</strong>
            <button type="button" className={styles.addButton} onClick={addCourse}><Plus size={14}/> افزودن دوره</button>
          </div>
          <div className={styles.tree}>
            {courses.map((course, courseIndex) => {
              const chapters = nodes.filter(node => node.node_type === "chapter" && node.parent_id === course.id);
              return (
                <article className={styles.course} key={course.id}>
                  <div className={styles.nodeLine}>
                    <span className={styles.nodeType}>دوره {fa(courseIndex + 1)}</span>
                    <input aria-label="نام دوره" value={course.title} onChange={event => updateNode(course.id, { title: event.target.value })} maxLength={180}/>
                    <button type="button" className={styles.iconButton} onClick={() => removeNode(course.id)} aria-label="حذف دوره و زیرمجموعه‌ها"><Trash2 size={15}/></button>
                  </div>
                  <textarea className={styles.description} value={course.description} onChange={event => updateNode(course.id, { description: event.target.value })} maxLength={1500} rows={1} placeholder="توضیحات دوره (اختیاری)"/>
                  <div className={styles.children}>
                    {chapters.map((chapter, chapterIndex) => {
                      const lessons = nodes.filter(node => node.node_type === "lesson" && node.parent_id === chapter.id);
                      return (
                        <div className={styles.chapter} key={chapter.id}>
                          <div className={styles.nodeLine}>
                            <span className={styles.nodeType}>فصل {fa(chapterIndex + 1)}</span>
                            <input aria-label="نام فصل" value={chapter.title} onChange={event => updateNode(chapter.id, { title: event.target.value })} maxLength={180}/>
                            <button type="button" className={styles.addButtonSmall} onClick={() => addLesson(chapter.id)}><Plus size={13}/> درس</button>
                            <button type="button" className={styles.iconButton} onClick={() => removeNode(chapter.id)} aria-label="حذف فصل و درس‌ها"><Trash2 size={14}/></button>
                          </div>
                          <textarea className={styles.description} value={chapter.description} onChange={event => updateNode(chapter.id, { description: event.target.value })} maxLength={1500} rows={1} placeholder="توضیحات فصل (اختیاری)"/>
                          <div className={styles.lessons}>
                            {lessons.map((lesson, lessonIndex) => (
                              <div className={styles.lesson} key={lesson.id}>
                                <span>درس {fa(lessonIndex + 1)}</span>
                                <input aria-label="نام درس" value={lesson.title} onChange={event => updateNode(lesson.id, { title: event.target.value })} maxLength={180}/>
                                <input className={styles.minutes} aria-label="زمان تخمینی درس به دقیقه" type="number" min="1" max="100000" value={lesson.estimated_minutes} onChange={event => updateNode(lesson.id, { estimated_minutes: event.target.value })} placeholder="دقیقه"/>
                                <button type="button" className={styles.iconButton} onClick={() => removeNode(lesson.id)} aria-label="حذف درس"><Trash2 size={14}/></button>
                              </div>
                            ))}
                            {!lessons.length && <span className={styles.emptyHint}>هنوز درسی به این فصل اضافه نشده است.</span>}
                          </div>
                        </div>
                      );
                    })}
                    <button type="button" className={styles.addChapter} onClick={() => addChapter(course.id)}><Plus size={14}/> افزودن فصل به این دوره</button>
                  </div>
                </article>
              );
            })}
            {!courses.length && <div className={styles.emptyTree}><BookOpen size={22}/><strong>هنوز دوره‌ای وجود ندارد</strong><span>برای شروع، یک دوره اضافه کن.</span><button type="button" className={styles.addButton} onClick={createFirstCourse}><Plus size={14}/> ایجاد اولین دوره</button></div>}
          </div>
          <div className={styles.footer}>
            <span>با بایگانی مسیر، اطلاعات و ساختار آن حذف نمی‌شود.</span>
            <button type="submit" className={styles.primaryButton} disabled={pending || name.trim().length < 2 || !courses.length}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره مسیر اصلی"}</button>
          </div>
        </form>
      )}

      <div className={styles.listHeader}>
        <div><strong>مسیرهای تعریف‌شده</strong><span>{fa(roadmaps.length)} مسیر</span></div>
        <label><input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)}/> نمایش بایگانی‌شده‌ها</label>
      </div>
      <div className={styles.cards}>
        {activeRoadmaps.map(roadmap => {
          const items = roadmap.learning_roadmap_nodes ?? [];
          const coursesCount = items.filter(node => node.node_type === "course").length;
          const chaptersCount = items.filter(node => node.node_type === "chapter").length;
          const lessonsCount = items.filter(node => node.node_type === "lesson").length;
          return (
            <article
              className={styles.card}
              key={roadmap.id}
              role="group"
              tabIndex={roadmap.status === "active" ? 0 : -1}
              aria-label={`مسیر اصلی ${roadmap.name}؛ برای ویرایش روی کارت کلیک کن`}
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
              <div className={styles.cardStats}><span>{fa(coursesCount)} دوره</span><span>{fa(chaptersCount)} فصل</span><span>{fa(lessonsCount)} درس</span></div>
              <details className={styles.preview}><summary>نمایش ساختار <ChevronDown size={14}/></summary>
                <div>{items.filter(node => node.node_type === "course").sort((a,b)=>a.position-b.position).map(course => (
                  <div className={styles.previewCourse} key={course.id}><strong>{course.title}</strong>
                    {items.filter(node => node.parent_id === course.id).sort((a,b)=>a.position-b.position).map(chapter => (
                      <div className={styles.previewChapter} key={chapter.id}><span>{chapter.title}</span>
                        {items.filter(node => node.parent_id === chapter.id).sort((a,b)=>a.position-b.position).map(lesson => <small key={lesson.id}>{lesson.title}</small>)}
                      </div>
                    ))}
                  </div>
                ))}</div>
              </details>
              <div className={styles.cardActions}>
                {roadmap.status === "active" && <button type="button" onClick={() => editRoadmap(roadmap)}>ویرایش</button>}
                {roadmap.status === "active" && <button type="button" className={styles.archiveButton} disabled={pending} onClick={() => archive(roadmap.id)}><Archive size={14}/> بایگانی</button>}
              </div>
            </article>
          );
        })}
        {!activeRoadmaps.length && <div className={styles.emptyList}>هنوز مسیر اصلی ثبت نشده است.</div>}
      </div>
    </section>
  );
}
