"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveLearningRoadmapRevision, rejectLearningRoadmapRevision } from "@/app/learning-paths/roadmap-actions";
import styles from "./roadmap-library.module.css";

type Revision = {
  id: string;
  revision_number: number;
  name: string;
  description: string | null;
  created_at: string;
  snapshot: unknown[];
};

const fa = (value: number) => value.toLocaleString("fa-IR");

export default function RoadmapRevisionQueue({ revisions }: { revisions: Revision[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reviewNote, setReviewNote] = useState("");

  function approve(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await approveLearningRoadmapRevision(id);
        if (result.error) {
          setError(result.error);
          return;
        }
        setMessage(result.success ?? "نسخه تأیید و همگام‌سازی شد.");
        router.refresh();
      } catch {
        setError("تأیید نسخه انجام نشد؛ محتوای منتشرشده و پیشرفت هنرجویان حفظ شده است.");
      }
    });
  }

  function reject(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await rejectLearningRoadmapRevision(id, reviewNote);
        if (result.error) {
          setError(result.error);
          return;
        }
        setMessage(result.success ?? "نسخه پیشنهادی رد شد.");
        setReviewNote("");
        router.refresh();
      } catch {
        setError("رد نسخه انجام نشد؛ محتوای منتشرشده بدون تغییر باقی مانده است.");
      }
    });
  }

  if (!revisions.length) return null;

  return (
    <section className={styles.editor} aria-label="نسخه‌های در انتظار تأیید">
      <div className={styles.editorHeader}>
        <div><strong>نسخه‌های در انتظار تأیید</strong><span>تا زمان تأیید، محتوای منتشرشده هنرجویان بدون تغییر می‌ماند.</span></div>
        <div className={styles.counts}><span>{fa(revisions.length)} نسخه</span></div>
      </div>
      {message && <div className={styles.success} role="status">{message}</div>}
      {error && <div className={styles.error} role="alert">{error}</div>}
      <div className={styles.cards}>
        {revisions.map(revision => (
          <article className={styles.card} key={revision.id}>
            <div className={styles.cardTop}><span className={styles.archived}>در انتظار تأیید</span><span>نسخه {fa(revision.revision_number)}</span></div>
            <h3>{revision.name}</h3>
            {revision.description && <p>{revision.description}</p>}
            <div className={styles.cardStats}>
              <span>{fa(revision.snapshot?.length ?? 0)} گره پیشنهادی</span>
              <span>{new Date(revision.created_at).toLocaleDateString("fa-IR")}</span>
            </div>
            <label className={styles.reviewNote}>
              <span>یادداشت مدیر برای رد (اختیاری)</span>
              <textarea
                value={reviewNote}
                onChange={event => setReviewNote(event.target.value)}
                maxLength={1000}
                rows={2}
                placeholder="دلیل رد نسخه را بنویسید..."
                disabled={pending}
              />
            </label>
            <div className={styles.cardActions}>
              <button type="button" className={styles.primaryButton} disabled={pending} onClick={() => approve(revision.id)}>
                {pending ? "در حال پردازش..." : "تأیید و همگام‌سازی"}
              </button>
              <button type="button" disabled={pending} onClick={() => reject(revision.id)}>
                رد نسخه
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
