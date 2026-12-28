"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, BookOpen, CheckCircle2, GraduationCap } from "lucide-react";
import styles from "./learning-workspace.module.css";

type Props = { collections: ReactNode; studentPrograms: ReactNode; collectionCount: number; programCount: number };

export default function LearningWorkspace({ collections, studentPrograms, collectionCount, programCount }: Props) {
  const [activeView, setActiveView] = useState<"collections" | "programs">("collections");
  const steps = [
    { id: "collections" as const, number: "۱", title: "ساخت محتوای آموزشی", description: "درس‌ها، فصل‌ها و قسمت‌ها را یک‌بار در کتابخانه تعریف کن.", action: "رفتن به کتابخانه محتوا", count: collectionCount, label: "مجموعه آموزشی", Icon: BookOpen },
    { id: "programs" as const, number: "۲", title: "اختصاص برنامه به هنرجو", description: "هنرجو را انتخاب کن، مجموعه را به برنامه‌اش اضافه و منتشر کن.", action: "مدیریت برنامه‌های هنرجویان", count: programCount, label: "برنامه هنرجو", Icon: GraduationCap }
  ];
  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div><span className={styles.eyebrow}>LEARNING MANAGEMENT</span><h1>مدیریت یادگیری</h1><p>ساخت محتوای آموزشی و اختصاص برنامه به هنرجویان در دو مرحله مشخص.</p></div>
        <div className={styles.summary} aria-label="خلاصه فضای یادگیری">
          <span><strong>{collectionCount.toLocaleString("fa-IR")}</strong> مجموعه آموزشی</span>
          <span><strong>{programCount.toLocaleString("fa-IR")}</strong> برنامه هنرجویان</span>
        </div>
      </header>
      <section className={styles.workflow} aria-labelledby="learning-workflow-title">
        <div className={styles.workflowHeading}>
          <div><span className={styles.workflowEyebrow}>راهنمای شروع</span><h2 id="learning-workflow-title">برای مدیریت یادگیری از کجا شروع کنم؟</h2></div>
          <span className={styles.workflowNote}><CheckCircle2 size={14}/> محتوای کتابخانه را می‌توان برای چند هنرجو دوباره استفاده کرد.</span>
        </div>
        <div className={styles.steps}>
          {steps.map(({ id, number, title, description, action, count, label, Icon }) => (
            <button key={id} type="button" className={activeView === id ? styles.activeStep : styles.step} aria-pressed={activeView === id} onClick={() => setActiveView(id)}>
              <span className={styles.stepTop}><span className={styles.stepNumber}>{number}</span><Icon size={19}/><span className={styles.stepCount}><strong>{count.toLocaleString("fa-IR")}</strong> {label}</span></span>
              <strong className={styles.stepTitle}>{title}</strong><span className={styles.stepDescription}>{description}</span>
              <span className={styles.stepAction}>{action}<ArrowLeft size={14}/></span>
            </button>
          ))}
        </div>
      </section>
      <nav className={styles.tabs} aria-label="بخش‌های مدیریت یادگیری" role="tablist">
        <button type="button" role="tab" id="learning-collections-tab" aria-selected={activeView === "collections"} aria-controls="learning-collections-panel" className={activeView === "collections" ? styles.activeTab : styles.tab} onClick={() => setActiveView("collections")}>
          <BookOpen size={16}/><span>کتابخانه محتوا</span><small>{collectionCount.toLocaleString("fa-IR")}</small>
        </button>
        <button type="button" role="tab" id="student-programs-tab" aria-selected={activeView === "programs"} aria-controls="student-programs-panel" className={activeView === "programs" ? styles.activeTab : styles.tab} onClick={() => setActiveView("programs")}>
          <GraduationCap size={17}/><span>برنامه‌های هنرجویان</span><small>{programCount.toLocaleString("fa-IR")}</small>
        </button>
      </nav>
      <section id="learning-collections-panel" role="tabpanel" aria-labelledby="learning-collections-tab" hidden={activeView !== "collections"}>{collections}</section>
      <section id="student-programs-panel" role="tabpanel" aria-labelledby="student-programs-tab" hidden={activeView !== "programs"}>{studentPrograms}</section>
    </div>
  );
}
