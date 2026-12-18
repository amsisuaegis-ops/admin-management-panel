import { Activity, Clock3, Dumbbell, Repeat2 } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";
import ProgramDayCounter from "@/components/student-portal/program-day-counter";

type Exercise = { id: string; name: string; instructions: string | null; sets_count: number; reps_count: number | null; duration_seconds: number | null; rest_seconds: number };
type Program = { id: string; title: string; description: string | null; starts_on: string | null; ends_on: string | null; sports_styles: { name: string } | null; training_exercises: Exercise[] };

export default function StudentTraining({
  student,
  programs,
  showSignOut = true
}: {
  student: { first_name: string; last_name: string; student_code: string };
  programs: Program[];
  showSignOut?: boolean;
}) {
  return <main className="student-portal" dir="rtl">
    <header className="student-portal-header"><div><span className="eyebrow">فضای اختصاصی هنرجو</span><h1>برنامه تمرینی من</h1><p>{student.first_name} {student.last_name} · {student.student_code}</p></div>{showSignOut ? <SignOutButton/> : null}</header>
    {programs.length ? <div className="student-portal-programs">{programs.map(program => <section className="panel student-portal-program" key={program.id}>
      <div className="student-portal-program-heading"><div className="training-style-icon"><Dumbbell size={20}/></div><div><span>{program.sports_styles?.name ?? "سبک ورزشی"}</span><h2>{program.title}</h2><p>{program.description || "برنامه تمرینی اختصاصی شما"}</p></div></div>
      {program.starts_on && program.ends_on && <ProgramDayCounter startsOn={program.starts_on} endsOn={program.ends_on}/>}
      {(program.starts_on || program.ends_on) && <div className="student-portal-dates">{program.starts_on ? "شروع: " + program.starts_on : ""}{program.ends_on ? " · پایان: " + program.ends_on : ""}</div>}
      <div className="student-portal-exercises">{(program.training_exercises ?? []).map((exercise,index) => <article className="student-portal-exercise" key={exercise.id}>
        <div className="student-portal-exercise-number">{(index + 1).toLocaleString("fa-IR")}</div><div className="student-portal-exercise-main"><h3>{exercise.name}</h3>{exercise.instructions && <p style={{whiteSpace:"pre-line"}}>{exercise.instructions}</p>}<div className="student-portal-exercise-meta"><span><Repeat2 size={14}/>{exercise.sets_count.toLocaleString("fa-IR")} ست{exercise.reps_count ? " · " + exercise.reps_count.toLocaleString("fa-IR") + " تکرار" : ""}</span>{exercise.duration_seconds && <span><Clock3 size={14}/>{exercise.duration_seconds.toLocaleString("fa-IR")} ثانیه</span>}{exercise.rest_seconds > 0 && <span><Activity size={14}/>استراحت {exercise.rest_seconds.toLocaleString("fa-IR")} ثانیه</span>}</div></div>
      </article>)}</div>
    </section>)}</div> : <section className="panel student-portal-empty"><Dumbbell size={28}/><h2>هنوز برنامه‌ای برای شما منتشر نشده</h2><p>پس از اختصاص و انتشار برنامه توسط مربی، تمرین‌ها در همین صفحه نمایش داده می‌شوند.</p></section>}
  </main>;
}
