"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, GraduationCap } from "lucide-react";
import styles from "./learning-workspace.module.css";

type Props = {
  collections: ReactNode;
  studentPrograms: ReactNode;
  collectionCount: number;
  programCount: number;
};

export default function LearningWorkspace({
  collections,
  studentPrograms,
  collectionCount,
  programCount
}: Props) {
  const [activeView, setActiveView] = useState<"collections" | "programs">("collections");

  useEffect(() => {
    const openPrograms = () => setActiveView("programs");
    window.addEventListener("nova:assign-learning-roadmap", openPrograms);
    return () => window.removeEventListener("nova:assign-learning-roadmap", openPrograms);
  }, []);

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>LEARNING MANAGEMENT</span>
          <h1>مدیریت یادگیری</h1>
          <p>محتوای آموزشی را طراحی کن و سپس برای هنرجویان برنامه اختصاص بده.</p>
        </div>
        <div className={styles.summary} aria-label="خلاصه فضای یادگیری">
          <span><strong>{collectionCount.toLocaleString("fa-IR")}</strong> مجموعه آموزشی</span>
          <span><strong>{programCount.toLocaleString("fa-IR")}</strong> برنامه هنرجویان</span>
        </div>
      </header>

      <nav className={styles.tabs} aria-label="بخش‌های مدیریت یادگیری">
        <button
          type="button"
          className={activeView === "collections" ? styles.activeTab : styles.tab}
          aria-current={activeView === "collections" ? "page" : undefined}
          aria-controls="learning-collections-panel"
          onClick={() => setActiveView("collections")}
        >
          <BookOpen size={16} />
          <span>کتابخانه محتوا</span>
          <small>{collectionCount.toLocaleString("fa-IR")}</small>
        </button>
        <button
          type="button"
          className={activeView === "programs" ? styles.activeTab : styles.tab}
          aria-current={activeView === "programs" ? "page" : undefined}
          aria-controls="student-programs-panel"
          onClick={() => setActiveView("programs")}
        >
          <GraduationCap size={17} />
          <span>برنامه‌های هنرجویان</span>
          <small>{programCount.toLocaleString("fa-IR")}</small>
        </button>
      </nav>

      <section id="learning-collections-panel" hidden={activeView !== "collections"}>
        {collections}
      </section>
      <section id="student-programs-panel" hidden={activeView !== "programs"}>
        {studentPrograms}
      </section>
    </div>
  );
}
