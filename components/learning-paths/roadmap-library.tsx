"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, ChevronDown, ChevronUp, FolderTree, Layers3, Plus, RotateCcw, Save, Search, Trash2, X } from "lucide-react";
import { archiveLearningRoadmap, restoreLearningRoadmap, saveLearningRoadmap } from "@/app/learning-paths/roadmap-actions";
import styles from "./roadmap-library.module.css";
import RoadmapRevisionQueue from "./roadmap-revision-queue";
import { getLearningRoadmapRestoreStatus } from "@/lib/learning-path-status";
import { getManagedNodeRelations, getManagedParentCandidates, isLastCollectionChapter, moveManagedSubtree, normalizeManagedTree, reorderManagedSiblings } from "@/lib/learning-tree/manager-operations";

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

export default function RoadmapLibrary({ roadmaps, approvedRevisionIds, pendingRevisions = [], loadError }: { roadmaps: Roadmap[]; approvedRevisionIds: Record<string, string>; pendingRevisions?: { id: string; revision_number: number; name: string; description: string | null; created_at: string; snapshot: unknown[] }[]; loadError?: string | null }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRevisionId, setEditingRevisionId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nodes, setNodes] = useState<DraftNode[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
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
    setEditingRevisionId(null);
    setName("");
    setDescription("");
    setNodes([]);
    setSelectedNodeId(null);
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
    setEditingRevisionId(approvedRevisionIds[roadmap.id] ?? null);
    setSelectedNodeId(null);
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
    const target = nodes.find(node => node.id === id);
    if (!target) return;
    const siblings = nodes.filter(node => node.parent_id === target.parent_id).sort((a, b) => a.position - b.position);
    const index = siblings.findIndex(node => node.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= siblings.length) return;
    const orderedIds = siblings.map(node => node.id);
    [orderedIds[index], orderedIds[nextIndex]] = [orderedIds[nextIndex], orderedIds[index]];
    const result = reorderManagedSiblings(nodes, "collection", target.parent_id, orderedIds);
    if (!result.ok) { setError(result.error); return; }
    setNodes(result.nodes);
    setSelectedNodeId(id);
    setError("");
    setMessage("");
  }

  function moveNodeToParent(id: string, destinationParentId: string) {
    const target = nodes.find(node => node.id === id);
    if (!target || !destinationParentId || destinationParentId === target.parent_id) return;
    if (isLastCollectionChapter(nodes, id)) {
      setError("هر درس باید دست‌کم یک فصل داشته باشد؛ ابتدا برای این درس فصل دیگری بساز.");
      return;
    }
    const destinationSiblings = nodes.filter(node => node.parent_id === destinationParentId && node.id !== id)
      .sort((a, b) => a.position - b.position);
    const result = moveManagedSubtree(nodes, "collection", id, destinationParentId, destinationSiblings.length);
    if (!result.ok) { setError(result.error); return; }
    setNodes(result.nodes);
    setSelectedNodeId(id);
    setError("");
    setMessage("گره و تمام زیرمجموعه‌های آن به والد جدید منتقل شدند.");
  }

  function addCourse() {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    const position = Math.max(-1, ...nodes.filter(node => node.parent_id === null).map(node => node.position)) + 1;
    setNodes(current => [...current, { ...makeNode("course", null, ""), position }]);
    setError("");
  }

  function addChapter(courseId: string) {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    const position = Math.max(-1, ...nodes.filter(node => node.parent_id === courseId).map(node => node.position)) + 1;
    setNodes(current => [...current, { ...makeNode("chapter", courseId, ""), position }]);
    setError("");
  }

  function addEpisode(chapterId: string) {
    if (nodes.length >= 2000) { setError("حداکثر ۲۰۰۰ گره در هر مجموعه آموزشی مجاز است."); return; }
    const position = Math.max(-1, ...nodes.filter(node => node.parent_id === chapterId).map(node => node.position)) + 1;
    setNodes(current => [...current, { ...makeNode("lesson", chapterId, ""), position }]);
    setError("");
  }

  function removeNode(id: string) {
    if (isLastCollectionChapter(nodes, id)) {
      setError("هر درس باید دست‌کم یک فصل داشته باشد؛ برای حذف کامل آن، خود درس را حذف کن.");
      return;
    }
    const removed = new Set([id, ...getManagedNodeRelations(nodes, "collection", id).descendantIds]);
    setNodes(current => current.filter(node => !removed.has(node.id)));
    if (selectedNodeId && removed.has(selectedNodeId)) setSelectedNodeId(null);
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
    const tree = normalizeManagedTree(normalized, "collection");
    if (!tree.ok) { setError(tree.error); return; }
    const canonicalNodes = tree.nodes.map((node, position) => ({ ...node, position }));
    const formData = new FormData();
    formData.set("roadmap_id", editingId ?? "");
    formData.set("expected_revision_id", editingRevisionId ?? "");
    formData.set("name", name);
    formData.set("description", description);
    formData.set("nodes_json", JSON.stringify(canonicalNodes));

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
          <div><span className={styles.eyebrow}>کتابخانه یادگیری</span><h2>مجموعه‌های آموزشی</h2></div>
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
          </div>
          <div className={styles.treeHeader}>
            <strong><FolderTree size={16}/> ساختار مجموعه</strong>
            <button type="button" className={styles.addButton} onClick={addCourse}><Plus size={14}/> افزودن درس</button>
          </div>
          {selectedNodeId && (() => {
            const selected = nodes.find(node => node.id === selectedNodeId);
            const relations = selected ? getManagedNodeRelations(nodes, "collection", selected.id) : null;
            const parent = selected?.parent_id ? nodes.find(node => node.id === selected.parent_id) : null;
            return selected && relations ? <div className={styles.counts} role="status">
              <span>گره انتخاب‌شده: {selected.title || "بدون عنوان"}</span>
              <span>والد: {parent?.title || "ریشه مجموعه"}</span>
              <span>سطح: {fa(relations.ancestorIds.length + 1)}</span>
              <span>زیرمجموعه: {fa(relations.descendantIds.length)}</span>
            </div> : null;
          })()}
          <div className={styles.editorMindmap} role="tree" aria-label={`نمودار درختی مجموعه ${name || "جدید"}`}>
            <div className={styles.editorMindmapRoot} role="treeitem" aria-level={1} aria-selected={false}>
              <span className={styles.editorMindmapRootIcon}><FolderTree size={18}/></span>
              <span className={styles.editorMindmapRootText}><small>ریشه نمودار</small><strong>{name.trim() || "برنامه یادگیری"}</strong></span>
              <span className={styles.editorMindmapRootMeta}>{fa(courses.length)} شاخه</span>
            </div>
            <div className={styles.editorMindmapBranches}>
              {courses.map((course, courseIndex) => {
                const chapters = nodes.filter(node => node.node_type === "chapter" && node.parent_id === course.id).sort((a,b) => a.position-b.position);
                const tone = /network\s*\+|networkplus/i.test(course.title) ? "purple" : /linux/i.test(course.title) ? "blue" : courseIndex % 2 === 0 ? "purple" : "blue";
                return (
                  <section className={styles.editorMindmapBranch} data-tone={tone} key={course.id} role="group">
                    <div className={styles.editorMindmapCourse} role="treeitem" aria-level={2} aria-selected={selectedNodeId === course.id}>
                      <span className={styles.editorMindmapCourseDot}/>
                      <span className={styles.editorMindmapCourseLabel}>درس {fa(courseIndex + 1)}</span>
                      <input aria-label={`عنوان درس ${courseIndex+1}`} value={course.title} onChange={event => updateNode(course.id,{title:event.target.value})} maxLength={180} placeholder="Network+ یا Linux" required/>
                      <div className={styles.editorMindmapActions}>
                        <button type="button" className={styles.iconButton} aria-pressed={selectedNodeId === course.id} onClick={() => setSelectedNodeId(selectedNodeId === course.id ? null : course.id)}>{selectedNodeId === course.id ? "انتخاب شد" : "انتخاب"}</button>
                        <button type="button" className={styles.iconButton} onClick={() => moveNode(course.id,-1)} disabled={courseIndex===0} aria-label="انتقال درس به بالا"><ChevronUp size={13}/></button>
                        <button type="button" className={styles.iconButton} onClick={() => moveNode(course.id,1)} disabled={courseIndex===courses.length-1} aria-label="انتقال درس به پایین"><ChevronDown size={13}/></button>
                        <button type="button" className={styles.iconButton} onClick={() => removeNode(course.id)} aria-label="حذف درس و زیرمجموعه‌ها"><Trash2 size={14}/></button>
                      </div>
                    </div>
                    <div className={styles.editorMindmapChildren}>
                      {chapters.map((chapter,chapterIndex) => {
                        const episodes=nodes.filter(node=>node.node_type==="lesson"&&node.parent_id===chapter.id).sort((a,b)=>a.position-b.position);
                        const chapterParentCandidates = selectedNodeId === chapter.id
                          ? getManagedParentCandidates(nodes, "collection", chapter.id).filter(parent => parent.id !== chapter.parent_id)
                          : [];
                        return (
                          <div className={styles.editorMindmapChapterGroup} key={chapter.id}>
                            <div className={styles.editorMindmapChapter} role="treeitem" aria-level={3} aria-selected={selectedNodeId === chapter.id}>
                              <span className={styles.editorMindmapIndex}>{fa(chapterIndex+1)}</span>
                              <span className={styles.editorMindmapKind}>فصل</span>
                              <input aria-label={`عنوان فصل ${chapterIndex+1} از ${course.title || "درس"}`} value={chapter.title} onChange={event=>updateNode(chapter.id,{title:event.target.value})} maxLength={180} placeholder="عنوان فصل" required/>
                              <div className={styles.editorMindmapActions}>
                                <button type="button" className={styles.iconButton} aria-pressed={selectedNodeId === chapter.id} onClick={() => setSelectedNodeId(selectedNodeId === chapter.id ? null : chapter.id)}>{selectedNodeId === chapter.id ? "انتخاب شد" : "انتخاب"}</button>
                                {selectedNodeId === chapter.id && chapterParentCandidates.length > 0 && <select className={styles.parentMoveSelect} aria-label={`انتقال فصل ${chapter.title} به درس دیگر`} value="" disabled={pending} onChange={event => moveNodeToParent(chapter.id, event.target.value)}>
                                  <option value="">انتقال به درس…</option>
                                  {chapterParentCandidates.map(parent => <option key={parent.id} value={parent.id}>{parent.title}</option>)}
                                </select>}
                                <button type="button" className={styles.iconButton} onClick={()=>moveNode(chapter.id,-1)} disabled={chapterIndex===0} aria-label="انتقال فصل به بالا"><ChevronUp size={12}/></button>
                                <button type="button" className={styles.iconButton} onClick={()=>moveNode(chapter.id,1)} disabled={chapterIndex===chapters.length-1} aria-label="انتقال فصل به پایین"><ChevronDown size={12}/></button>
                                <button type="button" className={styles.iconButton} onClick={()=>removeNode(chapter.id)} aria-label="حذف فصل و قسمت‌ها"><Trash2 size={13}/></button>
                              </div>
                            </div>
                            {episodes.length>0 && <div className={styles.editorMindmapLessons}>
                              {episodes.map((lesson,lessonIndex)=>{
                                const lessonParentCandidates = selectedNodeId === lesson.id
                                  ? getManagedParentCandidates(nodes, "collection", lesson.id).filter(parent => parent.id !== lesson.parent_id)
                                  : [];
                                return <div className={styles.editorMindmapLesson} role="treeitem" aria-level={4} aria-selected={selectedNodeId === lesson.id} key={lesson.id}>
                                  <span className={styles.editorMindmapLessonDot}/>
                                  <span>قسمت {fa(lessonIndex+1)}</span>
                                  <input aria-label={`عنوان قسمت ${lessonIndex+1}`} value={lesson.title} onChange={event=>updateNode(lesson.id,{title:event.target.value})} maxLength={180} placeholder="عنوان قسمت" required/>
                                  <div className={styles.editorMindmapActions}>
                                    <button type="button" className={styles.iconButton} aria-pressed={selectedNodeId === lesson.id} onClick={() => setSelectedNodeId(selectedNodeId === lesson.id ? null : lesson.id)}>{selectedNodeId === lesson.id ? "انتخاب شد" : "انتخاب"}</button>
                                    {selectedNodeId === lesson.id && lessonParentCandidates.length > 0 && <select className={styles.parentMoveSelect} aria-label={`انتقال قسمت ${lesson.title} به فصل دیگر`} value="" disabled={pending} onChange={event => moveNodeToParent(lesson.id, event.target.value)}>
                                      <option value="">انتقال به فصل…</option>
                                      {lessonParentCandidates.map(parent => <option key={parent.id} value={parent.id}>{parent.title}</option>)}
                                    </select>}
                                    <button type="button" className={styles.iconButton} onClick={()=>moveNode(lesson.id,-1)} disabled={lessonIndex===0} aria-label="انتقال قسمت به بالا"><ChevronUp size={12}/></button>
                                    <button type="button" className={styles.iconButton} onClick={()=>moveNode(lesson.id,1)} disabled={lessonIndex===episodes.length-1} aria-label="انتقال قسمت به پایین"><ChevronDown size={12}/></button>
                                    <button type="button" className={styles.iconButton} onClick={()=>removeNode(lesson.id)} aria-label="حذف قسمت"><Trash2 size={13}/></button>
                                  </div>
                                </div>;
                              })}
                            </div>}
                            <button type="button" className={styles.editorMindmapAddLeaf} onClick={()=>addEpisode(chapter.id)}><Plus size={12}/> افزودن قسمت</button>
                          </div>
                        );
                      })}
                      {!chapters.length && <span className={styles.editorMindmapEmpty}>هنوز فصلی به این درس اضافه نشده است.</span>}
                      <button type="button" className={styles.editorMindmapAddChapter} onClick={()=>addChapter(course.id)}><Plus size={13}/> افزودن فصل به {course.title.trim() || "این درس"}</button>
                    </div>
                  </section>
                );
              })}
              {!courses.length && <div className={styles.editorMindmapEmptyState}><BookOpen size={22}/><strong>نمودار هنوز شاخه‌ای ندارد</strong><span>برای شروع، اولین درس را اضافه کن.</span><button type="button" className={styles.addButton} onClick={createFirstCourse}><Plus size={14}/> افزودن اولین درس</button></div>}
            </div>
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
          <label className={styles.searchBox}><Search size={15}/><input type="search" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="جست‌وجوی نام مجموعه..." aria-label="جست‌وجوی مجموعه‌های آموزشی"/></label>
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

              <div className={styles.cardStats}><span>{fa(coursesCount)} درس</span><span>{fa(chaptersCount)} فصل</span><span>{fa(episodesCount)} قسمت</span></div>
              <details className={styles.preview}><summary><span>نمایش ساختار درختی</span><small>{fa(items.length)} گره</small><ChevronDown size={14}/></summary>
                <div className={styles.mindmap} role="tree" aria-label={`ساختار آموزشی ${roadmap.name}`}>
                  <div className={styles.mindmapRoot} role="treeitem" aria-level={1} aria-selected={false}>
                    <span className={styles.mindmapRootMark}><FolderTree size={15}/></span>
                    <span><small>مجموعه آموزشی</small><strong>{roadmap.name}</strong></span>
                  </div>
                  <div className={styles.mindmapBranches}>
                    {items.filter(node => node.node_type === "course" && !node.parent_id).sort((a,b)=>a.position-b.position).map((course, courseIndex) => {
                      const chapters = items.filter(node => node.node_type === "chapter" && node.parent_id === course.id).sort((a,b)=>a.position-b.position);
                      const tone = /network\s*\+|networkplus/i.test(course.title) ? "purple" : /linux/i.test(course.title) ? "blue" : courseIndex % 2 === 0 ? "purple" : "blue";
                      return (
                        <div className={styles.mindmapBranch} data-tone={tone} role="group" key={course.id}>
                          <div className={styles.mindmapCourse} role="treeitem" aria-level={2} aria-selected={false}>
                            <span className={styles.mindmapCourseDot}/>
                            <strong>{course.title.trim() || "بدون عنوان"}</strong>
                            <small>{fa(chapters.length)} فصل</small>
                          </div>
                          <div className={styles.mindmapLeaves} role="group">
                            {chapters.map((chapter, chapterIndex) => {
                              const lessons = items.filter(node => node.node_type === "lesson" && node.parent_id === chapter.id).sort((a,b)=>a.position-b.position);
                              return (
                                <div className={styles.mindmapLeafGroup} key={chapter.id}>
                                  <div className={styles.mindmapChapter} role="treeitem" aria-level={3} aria-selected={false}>
                                    <span className={styles.mindmapLeafIndex}>{fa(chapterIndex + 1)}</span>
                                    <strong>{chapter.title.trim() || "بدون عنوان"}</strong>
                                  </div>
                                  {lessons.length > 0 && <div className={styles.mindmapSubLeaves}>
                                    {lessons.map((lesson, lessonIndex) => <div className={styles.mindmapLesson} role="treeitem" aria-level={4} aria-selected={false} key={lesson.id}>
                                      <span>{fa(lessonIndex + 1)}</span>{lesson.title.trim() || "بدون عنوان"}
                                    </div>)}
                                  </div>}
                                </div>
                              );
                            })}
                            {!chapters.length && <span className={styles.mindmapEmpty}>هنوز فصلی ثبت نشده است.</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </details>
              <div className={styles.cardActions}>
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
