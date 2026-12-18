"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useStudentPreviewState } from "@/components/student-portal/student-preview-state";

type Exercise = { id: string; name: string };
type Completion = { exercise_id: string; completed_on: string };

function getLocalDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function subscribeToLocalDay(callback: () => void) {
  window.addEventListener("focus", callback);
  document.addEventListener("visibilitychange", callback);
  return () => {
    window.removeEventListener("focus", callback);
    document.removeEventListener("visibilitychange", callback);
  };
}

function addDays(dateKey: string, amount: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function formatDay(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export default function StudentActivityGrid({
  exercises,
  completions,
}: {
  exercises: Exercise[];
  completions: Completion[];
}) {
  const today = useSyncExternalStore(subscribeToLocalDay, getLocalDateKey, () => "");
  const { completions: previewCompletions } = useStudentPreviewState();

  const exerciseIds = useMemo(() => new Set(exercises.map((exercise) => exercise.id)), [exercises]);
  const activityByDay = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const completion of completions) {
      if (!exerciseIds.has(completion.exercise_id)) continue;
      const date = completion.completed_on.slice(0, 10);
      const completedExercises = map.get(date) ?? new Set<string>();
      completedExercises.add(completion.exercise_id);
      map.set(date, completedExercises);
    }

    // Overlay preview-only changes without writing to the database.
    for (const [key, completed] of Object.entries(previewCompletions)) {
      const separatorIndex = key.lastIndexOf("|");
      const exerciseId = key.slice(0, separatorIndex);
      const date = key.slice(separatorIndex + 1);
      if (separatorIndex < 0 || !exerciseIds.has(exerciseId)) continue;
      const completedExercises = map.get(date) ?? new Set<string>();
      if (completed) completedExercises.add(exerciseId);
      else completedExercises.delete(exerciseId);
      if (completedExercises.size) map.set(date, completedExercises);
      else map.delete(date);
    }

    return map;
  }, [completions, exerciseIds, previewCompletions]);

  const days = useMemo(() => {
    if (!today) return [];
    const [year, month, day] = today.split("-").map(Number);
    const current = new Date(Date.UTC(year, month - 1, day));
    // The Persian calendar week starts on Saturday.
    const daysSinceSaturday = (current.getUTCDay() + 1) % 7;
    const weekStart = addDays(today, -daysSinceSaturday);
    const gridStart = addDays(weekStart, -23 * 7);

    return Array.from({ length: 168 }, (_, index) => {
      const date = addDays(gridStart, index);
      const count = activityByDay.get(date)?.size ?? 0;
      const ratio = exercises.length ? count / exercises.length : 0;
      const level = count === 0 ? 0 : ratio >= 1 ? 4 : ratio >= 0.75 ? 3 : ratio >= 0.5 ? 2 : 1;
      return { date, count, level, future: date > today };
    });
  }, [activityByDay, exercises.length, today]);

  const todayCount = today ? activityByDay.get(today)?.size ?? 0 : 0;
  const activeDays = days.filter((day) => !day.future && day.count > 0).length;
  const totalCompletions = days.reduce((sum, day) => sum + (day.future ? 0 : day.count), 0);
  const progress = exercises.length ? Math.round((todayCount / exercises.length) * 100) : 0;

  return (
    <section className="student-activity-grid panel" aria-label="تقویم ثبت انجام تمرین‌ها">
      <div className="student-activity-grid-heading">
        <div>
          <h3>تقویم فعالیت</h3>
          <p>میزان انجام تمرین‌ها در ۲۴ هفته اخیر</p>
        </div>
        <span className="student-activity-grid-period">۲۴ هفته</span>
      </div>

      <div className="student-activity-summary">
        <div>
          <strong>{today ? todayCount.toLocaleString("fa-IR") : "—"}</strong>
          <span>از {exercises.length.toLocaleString("fa-IR")} تمرین امروز</span>
        </div>
        <div>
          <strong>{today ? `${progress.toLocaleString("fa-IR")}%` : "—"}</strong>
          <span>پیشرفت امروز</span>
        </div>
        <div>
          <strong>{activeDays.toLocaleString("fa-IR")}</strong>
          <span>روز دارای فعالیت</span>
        </div>
        <div>
          <strong>{totalCompletions.toLocaleString("fa-IR")}</strong>
          <span>مجموع تیک‌ها</span>
        </div>
      </div>

      <div className="student-activity-grid-cells" dir="rtl">
        {today
          ? days.map((day) => (
              <span
                className={`student-activity-grid-cell level-${day.level}${day.date === today ? " is-today" : ""}${day.future ? " is-future" : ""}`}
                key={day.date}
                title={day.future ? "روز آینده" : `${formatDay(day.date)} · ${day.count.toLocaleString("fa-IR")} از ${exercises.length.toLocaleString("fa-IR")} تمرین`}
                aria-label={day.future ? "روز آینده" : `${formatDay(day.date)}، ${day.count.toLocaleString("fa-IR")} تمرین انجام‌شده`}
              />
            ))
          : Array.from({ length: 168 }, (_, index) => (
              <span className="student-activity-grid-cell is-loading" key={index} />
            ))}
      </div>

      <div className="student-activity-grid-footer">
        <span>کمتر</span>
        <i className="student-activity-grid-legend level-0" />
        <i className="student-activity-grid-legend level-1" />
        <i className="student-activity-grid-legend level-2" />
        <i className="student-activity-grid-legend level-3" />
        <i className="student-activity-grid-legend level-4" />
        <span>بیشتر</span>
        <span className="student-activity-grid-footer-note">رنگ هر مربع بر اساس تعداد تمرین‌های ثبت‌شده است.</span>
      </div>
    </section>
  );
}
