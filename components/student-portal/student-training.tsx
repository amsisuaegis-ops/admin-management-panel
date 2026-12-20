import { Activity, CalendarDays, Clock3, Dumbbell, Info, ListChecks, Repeat2 } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";
import ProgramDayCounter from "@/components/student-portal/program-day-counter";
import StudentActivityGrid from "@/components/student-portal/student-activity-grid";
import ExerciseCompletionToggle from "@/components/student-portal/exercise-completion-toggle";
import { StudentPreviewStateProvider, useStudentPreviewState } from "@/components/student-portal/student-preview-state";

type Exercise = {
  id: string;
  name: string;
  instructions: string | null;
  sets_count: number;
  reps_count: number | null;
  duration_seconds: number | null;
  rest_seconds: number;
  active_days: number | null;
};

type Program = {
  id: string;
  title: string;
  description: string | null;
  starts_on: string | null;
  ends_on: string | null;
  created_at: string;
  sports_styles: { name: string } | null;
  training_exercises: Exercise[];
};

type Completion = {
  exercise_id: string;
  program_id: string;
  completed_on: string;
};

function addCalendarDays(value: string, amount: number) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

function ExerciseDayCounter({
  exerciseId,
  startsOn,
  endsOn,
  completedDates,
}: {
  exerciseId: string;
  startsOn: string;
  endsOn: string;
  completedDates: string[];
}) {
  const { completions: previewCompletions } = useStudentPreviewState();
  const effectiveDates = new Set(completedDates);
  const prefix = exerciseId + "|";
  for (const [key, completed] of Object.entries(previewCompletions)) {
    if (!key.startsWith(prefix)) continue;
    const date = key.slice(prefix.length);
    if (completed) effectiveDates.add(date);
    else effectiveDates.delete(date);
  }
  return <ProgramDayCounter compactView startsOn={startsOn} endsOn={endsOn} completedDates={[...effectiveDates]} />;
}

export default function StudentTraining({
  student,
  programs,
  completions = [],
  showSignOut = true,
  interactive = true,
  previewOnly = false,
}: {
  student: { first_name: string; last_name: string; student_code: string };
  programs: Program[];
  completions?: Completion[];
  showSignOut?: boolean;
  interactive?: boolean;
  previewOnly?: boolean;
}) {
  return (
    <StudentPreviewStateProvider enabled={previewOnly}>
    <main className="student-portal" dir="rtl">
      <header className="student-portal-header">
        <div className="student-portal-brand">
          <span className="student-portal-mark"><Dumbbell size={16} /></span>
          <div>
            <span className="eyebrow">فضای اختصاصی هنرجو</span>
            <h1>برنامه تمرینی من</h1>
          </div>
        </div>
        <div className="student-portal-account">
          <span className="student-portal-student-name">{student.first_name} {student.last_name}</span>
          <span className="student-portal-student-code">{student.student_code}</span>
          {showSignOut ? <SignOutButton /> : null}
        </div>
      </header>

      {programs.length ? (
        <div className="student-portal-programs">
          {programs.map((program) => {
            const exercises = program.training_exercises ?? [];
            const programCompletions = completions.filter((completion) => completion.program_id === program.id);
            return (
              <section className="panel student-portal-program" key={program.id}>
                <div className="student-portal-program-heading">
                  <div className="training-style-icon"><Dumbbell size={16} /></div>
                  <div className="student-portal-program-title">
                    <div className="student-portal-program-kicker">
                      <span>{program.sports_styles?.name ?? "سبک ورزشی"}</span>
                      <span className="student-portal-published">منتشرشده</span>
                    </div>
                    <h2>{program.title}</h2>
                    {program.description ? <p>{program.description}</p> : null}
                  </div>
                </div>

                {program.starts_on && program.ends_on ? (
                  <ProgramDayCounter startsOn={program.starts_on} endsOn={program.ends_on} completedDates={Array.from(new Set(programCompletions.map((completion) => completion.completed_on.slice(0, 10))))} />
                ) : null}

                {exercises.length ? (
                  <StudentActivityGrid exercises={exercises} completions={programCompletions} />
                ) : null}

                {(program.starts_on || program.ends_on) ? (
                  <div className="student-portal-dates">
                    <CalendarDays size={13} />
                    {program.starts_on ? <span>شروع {formatDate(program.starts_on)}</span> : null}
                    {program.ends_on ? <span>پایان {formatDate(program.ends_on)}</span> : null}
                  </div>
                ) : null}

                <div className="student-portal-exercises-heading">
                  <div><ListChecks size={15} /><h3>تمرین‌ها</h3></div>
                  <span>{exercises.length.toLocaleString("fa-IR")} مورد · تیک روزانه</span>
                </div>

                {exercises.length ? (
                  <div className="student-portal-exercises">
                    {exercises.map((exercise, index) => {
                      const completedDates = programCompletions
                        .filter((completion) => completion.exercise_id === exercise.id)
                        .map((completion) => completion.completed_on.slice(0, 10));
                      const exerciseStart = (program.starts_on ?? program.created_at).slice(0, 10);
                      const configuredExerciseEnd = exercise.active_days
                        ? addCalendarDays(exerciseStart, exercise.active_days - 1)
                        : program.ends_on?.slice(0, 10) ?? null;
                      const exerciseEnd = program.ends_on && configuredExerciseEnd
                        ? (program.ends_on.slice(0, 10) < configuredExerciseEnd ? program.ends_on.slice(0, 10) : configuredExerciseEnd)
                        : configuredExerciseEnd ?? program.ends_on?.slice(0, 10) ?? null;
                      return (
                        <article className="student-portal-exercise" key={exercise.id}>
                          <div className="student-portal-exercise-number">{(index + 1).toLocaleString("fa-IR")}</div>
                          <div className="student-portal-exercise-main">
                            <h3>{exercise.name}</h3>
                            <div className="student-portal-exercise-meta">
                              <span className="exercise-meta-sets"><Repeat2 size={12} />{exercise.sets_count.toLocaleString("fa-IR")} ست</span>
                              {exercise.reps_count ? <span className="exercise-meta-reps">{exercise.reps_count.toLocaleString("fa-IR")} تکرار</span> : null}
                              {exercise.duration_seconds ? <span className="exercise-meta-duration"><Clock3 size={12} />{exercise.duration_seconds.toLocaleString("fa-IR")} ثانیه</span> : null}
                              {exercise.rest_seconds > 0 ? <span className="exercise-meta-rest"><Activity size={12} />استراحت {exercise.rest_seconds.toLocaleString("fa-IR")} ثانیه</span> : null}
                              {exercise.active_days ? <span className="exercise-meta-days"><CalendarDays size={12} />{exercise.active_days.toLocaleString("fa-IR")} روز برنامه</span> : null}
                            </div>
                            {exerciseEnd ? <ExerciseDayCounter exerciseId={exercise.id} startsOn={exerciseStart} endsOn={exerciseEnd} completedDates={completedDates} /> : null}
                            {exercise.instructions ? (
                              <details className="student-portal-exercise-details">
                                <summary aria-label={"نمایش توضیحات " + exercise.name} title="توضیحات تمرین">
                                  <Info size={14} aria-hidden="true" />
                                </summary>
                                <p>{exercise.instructions}</p>
                              </details>
                            ) : null}
                          </div>
                          <ExerciseCompletionToggle
                            exerciseId={exercise.id}
                            completedDates={completedDates}
                            startsOn={exerciseStart}
                            endsOn={exerciseEnd}
                            interactive={interactive}
                            previewOnly={previewOnly}
                          />
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="student-portal-no-exercises">تمرینی برای این برنامه ثبت نشده است.</div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel student-portal-empty">
          <Dumbbell size={26} />
          <h2>هنوز برنامه‌ای منتشر نشده</h2>
          <p>پس از انتشار برنامه توسط مربی، تمرین‌ها اینجا نمایش داده می‌شوند.</p>
        </section>
      )}
    </main>
    </StudentPreviewStateProvider>
  );
}
