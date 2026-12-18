"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import { setTrainingExerciseCompletion } from "@/app/my-training/actions";

function getLocalDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function ExerciseCompletionToggle({
  exerciseId,
  completedDates,
  startsOn,
  endsOn,
  interactive = true,
}: {
  exerciseId: string;
  completedDates: string[];
  startsOn: string | null;
  endsOn: string | null;
  interactive?: boolean;
}) {
  const router = useRouter();
  const [today, setToday] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const localToday = getLocalDateKey();
    setToday(localToday);
    setIsCompleted(completedDates.includes(localToday));
  }, [completedDates, exerciseId]);

  const inProgramWindow =
    Boolean(today) &&
    (!startsOn || today >= startsOn.slice(0, 10)) &&
    (!endsOn || today <= endsOn.slice(0, 10));

  function handleChange(nextCompleted: boolean) {
    if (!today || !inProgramWindow || !interactive || pending) return;

    setError("");
    startTransition(async () => {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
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

      setIsCompleted(nextCompleted);
      router.refresh();
    });
  }

  if (!interactive) {
    return (
      <div className={`exercise-completion-preview${isCompleted ? " is-complete" : ""}`}>
        <span className="exercise-completion-box">{isCompleted ? <Check size={13} /> : null}</span>
        <span>{isCompleted ? "امروز انجام شده" : "وضعیت ثبت هنرجو"}</span>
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
        />
        <span className="exercise-completion-box" aria-hidden="true">
          {pending ? <LoaderCircle size={13} className="exercise-completion-spinner" /> : isCompleted ? <Check size={13} /> : null}
        </span>
        <span className="exercise-completion-label">
          {pending ? "در حال ذخیره..." : isCompleted ? "امروز انجام شد" : "امروز انجام شد؟"}
        </span>
      </label>
      {today && !inProgramWindow ? (
        <span className="exercise-completion-hint">خارج از بازه زمانی برنامه</span>
      ) : null}
      {error ? <span className="exercise-completion-error" role="status">{error}</span> : null}
    </div>
  );
}
