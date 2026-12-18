import { Activity, CalendarDays, Clock3, Dumbbell, ListChecks, Repeat2 } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";
import ProgramDayCounter from "@/components/student-portal/program-day-counter";
import StudentActivityGrid from "@/components/student-portal/student-activity-grid";
import ExerciseCompletionToggle from "@/components/student-portal/exercise-completion-toggle";

type Exercise = {
  id: string;
  name: string;
  instructions: string | null;
  sets_count: number;
  reps_count: number | null;
  duration_seconds: number | null;
  rest_seconds: number;
};

type Program = {
  id: string;
  title: string;
  description: string | null;
  starts_on: string | null;
  ends_on: string | null;
  sports_styles: { name: string } | null;
  training_exercises: Exercise[];
};

type Completion = {
  exercise_id: string;
  program_id: string;
  completed_on: string;
};

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function StudentTraining({
  student,
  programs,
  completions = [],
  showSignOut = true,
  interactive = true,
}: {
  student: { first_name: string; last_name: string; student_code: string };
  programs: Program[];
  completions?: Completion[];
  showSignOut?: boolean;
  interactive?: boolean;
}) {
  return (
    <main className="student-portal" dir="rtl">
      <header className="student-portal-header">
        <div className="student-portal-brand">
          <span className="student-portal-mark"><Dumbbell size={17} /></span>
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
                  <div className="training-style-icon"><Dumbbell size={18} /></div>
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
                  <ProgramDayCounter startsOn={program.starts_on} endsOn={program.ends_on} />
                ) : null}

                {exercises.length ? (
                  <StudentActivityGrid exercises={exercises} completions={programCompletions} />
                ) : null}

                {(program.starts_on || program.ends_on) ? (
                  <div className="student-portal-dates">
                    <CalendarDays size={14} />
                    {program.starts_on ? <span>شروع: {formatDate(program.starts_on)}</span> : null}
                    {program.ends_on ? <span>پایان: {formatDate(program.ends_on)}</span> : null}
                  </div>
                ) : null}

                <div className="student-portal-exercises-heading">
                  <div><ListChecks size={16} /><h3>تمرین‌های برنامه</h3></div>
                  <span>{exercises.length.toLocaleString("fa-IR")} تمرین · ثبت روزانه</span>
                </div>

                {exercises.length ? (
                  <div className="student-portal-exercises">
                    {exercises.map((exercise, index) => {
                      const completedDates = programCompletions
                        .filter((completion) => completion.exercise_id === exercise.id)
                        .map((completion) => completion.completed_on.slice(0, 10));
                      return (
                        <article className="student-portal-exercise" key={exercise.id}>
                          <div className="student-portal-exercise-number">{(index + 1).toLocaleString("fa-IR")}</div>
                          <div className="student-portal-exercise-main">
                            <h3>{exercise.name}</h3>
                            {exercise.instructions ? <p>{exercise.instructions}</p> : null}
                            <div className="student-portal-exercise-meta">
                              <span><Repeat2 size={13} />{exercise.sets_count.toLocaleString("fa-IR")} ست</span>
                              {exercise.reps_count ? <span>{exercise.reps_count.toLocaleString("fa-IR")} تکرار</span> : null}
                              {exercise.duration_seconds ? <span><Clock3 size={13} />{exercise.duration_seconds.toLocaleString("fa-IR")} ثانیه</span> : null}
                              {exercise.rest_seconds > 0 ? <span><Activity size={13} />استراحت {exercise.rest_seconds.toLocaleString("fa-IR")} ثانیه</span> : null}
                            </div>
                            <ExerciseCompletionToggle
                              exerciseId={exercise.id}
                              completedDates={completedDates}
                              startsOn={program.starts_on}
                              endsOn={program.ends_on}
                              interactive={interactive}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="student-portal-no-exercises">هنوز تمرینی برای این برنامه ثبت نشده است.</div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="panel student-portal-empty">
          <Dumbbell size={28} />
          <h2>هنوز برنامه‌ای برای شما منتشر نشده</h2>
          <p>پس از اختصاص و انتشار برنامه توسط مربی، تمرین‌ها در همین صفحه نمایش داده می‌شوند.</p>
        </section>
      )}
    </main>
  );
}
