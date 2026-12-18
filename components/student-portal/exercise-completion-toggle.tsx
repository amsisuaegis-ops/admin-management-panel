"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { setTrainingExerciseCompletion } from "@/app/my-training/actions";
import { useStudentPreviewState } from "@/components/student-portal/student-preview-state";

function getLocalDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function subscribeToLocalDay(callback: () => void) {
  window.addEventListener("focus", callback);
  document.addEventListener("visibilitychange", callback);
  return () => {
    window.removeEventListener("focus", callback);
    document.removeEventListener("visibilitychange", callback);
  };
}

export default function ExerciseCompletionToggle({
  exerciseId,
  completedDates,
  startsOn,
  endsOn,
  interactive = true,
  previewOnly = false,
}: {
  exerciseId: string;
  completedDates: string[];
  startsOn: string | null;
  endsOn: string | null;
  interactive?: boolean;
  previewOnly?: boolean;
}) {
  const router = useRouter();
  const { completions: previewCompletions, setCompletion: setPreviewCompletion } = useStudentPreviewState();
  const today = useSyncExternalStore(subscribeToLocalDay, getLocalDateKey, () => "");
  const [optimistic, setOptimistic] = useState<{ date: string; value: boolean; basedOn: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const completedDatesKey = completedDates.join("|");
  const previewValue = previewCompletions[`${exerciseId}|${today}`];
  const isCompleted = previewOnly && previewValue !== undefined
    ? previewValue
    : optimistic?.date === today && optimistic.basedOn === completedDatesKey
      ? optimistic.value
      : completedDates.includes(today);

  const inProgramWindow =
    Boolean(today) &&
    (!startsOn || today >= startsOn.slice(0, 10)) &&
    (!endsOn || today <= endsOn.slice(0, 10));

  function handleChange(nextCompleted: boolean) {
    if (!today || !inProgramWindow || !interactive || pending) return;

    setError("");
    startTransition(async () => {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      try {
        const result = await setTrainingExerciseCompletion({
          exerciseId,
          completedOn: today,
          completed: nextCompleted,
          timezone,
        });

        if (!result.success) {
          setError(result.error || "ثبت وضعیت انجام نشد.");
          return;
        }

        setOptimistic({ date: today, value: nextCompleted, basedOn: completedDatesKey });
        router.refresh();
      } catch {
        setError("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
      }
    });
  }

  if (previewOnly) {
    return (
      <div className="exercise-completion-wrap">
        <label className={`exercise-completion${isCompleted ? " is-complete" : ""}`}>
          <input
            type="checkbox"
            checked={isCompleted}
            disabled={!today || !inProgramWindow}
            onChange={(event) => setPreviewCompletion(exerciseId, today, event.currentTarget.checked)}
            aria-label={isCompleted ? "لغو تیک نمایشی تمرین" : "تیک نمایشی تمرین"}
          />
          <span className="exercise-completion-box" aria-hidden="true">
            {isCompleted ? <Check size={12} /> : null}
          </span>
          <span className="exercise-completion-label">
            {isCompleted ? "انجام شد" : "تکمیل"}
          </span>
        </label>
        <span className="exercise-completion-hint">نمایشی · ذخیره نمی‌شود</span>
      </div>
    );
  }

  if (!interactive) {
    return (
      <div className={`exercise-completion-preview${isCompleted ? " is-complete" : ""}`} aria-label={isCompleted ? "امروز انجام شده" : "هنوز ثبت نشده"}>
        <span className="exercise-completion-box">{isCompleted ? <Check size={12} /> : null}</span>
        <span>{isCompleted ? "انجام‌شده" : "ثبت‌نشده"}</span>
      </div>
    );
  }

  return (
    <div className="exercise-completion-wrap">
      <label className={`exercise-completion${isCompleted ? " is-complete" : ""}`}>
        <input
          type="checkbox"
          checked={isCompleted}
          disabled={!today || !inProgramWindow || pending}
          onChange={(event) => handleChange(event.currentTarget.checked)}
          aria-label={isCompleted ? "لغو ثبت انجام تمرین امروز" : "ثبت انجام تمرین امروز"}
        />
        <span className="exercise-completion-box" aria-hidden="true">
          {pending ? <LoaderCircle size={12} className="exercise-completion-spinner" /> : isCompleted ? <Check size={12} /> : null}
        </span>
        <span className="exercise-completion-label">
          {pending ? "ذخیره" : isCompleted ? "انجام شد" : "تکمیل"}
        </span>
      </label>
      {today && !inProgramWindow ? (
        <span className="exercise-completion-hint">خارج از بازه</span>
      ) : null}
      {error ? <span className="exercise-completion-error" role="alert">{error}</span> : null}
    </div>
  );
}
