"use client";

import type { ReactNode } from "react";
import { BookOpen, ChevronDown, GraduationCap } from "lucide-react";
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
  programCount,
}: Props) {
  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>LEARNING MANAGEMENT</span>
          <h1>مدیریت یادگیری</h1>
        </div>
        <div className={styles.summary} aria-label="آمار مدیریت یادگیری">
          <span>
            <strong>{programCount.toLocaleString("fa-IR")}</strong>
            برنامه هنرجویان
          </span>
          <span>
            <strong>{collectionCount.toLocaleString("fa-IR")}</strong>
            مجموعه محتوا
          </span>
        </div>
      </header>

      <section className={styles.mainCard}>
        <div className={styles.mainHeading}>
          <div>
            <span className={styles.sectionEyebrow}>WORKSPACE</span>
            <h2>ساخت و تخصیص برنامه</h2>
          </div>
          <div className={styles.structureHint}>
            <GraduationCap size={15} aria-hidden="true" />
            <span>هنرجو</span>
            <i />
            <span>عنوان اصلی</span>
            <i />
            <span>درس</span>
            <i />
            <span>فصل</span>
            <i />
            <span>قسمت</span>
          </div>
        </div>

        {studentPrograms}

        <details className={styles.library}>
          <summary className={styles.librarySummary}>
            <span className={styles.libraryTitle}>
              <BookOpen size={17} aria-hidden="true" />
              <strong>کتابخانه محتوا</strong>
              <small>ساختارهای آموزشی قابل استفاده مجدد</small>
            </span>
            <span className={styles.libraryMeta}>
              <span>{collectionCount.toLocaleString("fa-IR")} مجموعه</span>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </summary>
          <div className={styles.libraryContent}>{collections}</div>
        </details>
      </section>
    </div>
  );
}
