"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Activity, Plus, Save, Trash2, AlertCircle, ClipboardList, Sparkles } from "lucide-react";
import { createTrainingProgram } from "@/app/exercises/actions";
import NumericStepper from "@/components/shared/numeric-stepper";
import FormSelect from "@/components/shared/form-select";

type Student = { id: string; student_code: string; first_name: string; last_name: string; email: string | null; auth_user_id: string | null };
type Style = { id: string; name: string };
type Exercise = { name: string; instructions: string; sets: string; reps: string; duration: string; rest: string; activeDays: string };
type Program = { id: string; title: string; status: string; created_at: string; students: { first_name: string; last_name: string; student_code: string } | null; sports_styles: { name: string } | null; training_exercises: { id: string; name: string; instructions: string | null; sets_count: number; reps_count: number | null; duration_seconds: number | null; rest_seconds: number; active_days: number | null }[] };

const emptyExercise = (): Exercise => ({ name: "", instructions: "", sets: "3", reps: "", duration: "", rest: "60", activeDays: "30" });

const movementLibraries: Record<string, { name: string; hint: string; instructions: string; mode: "reps" | "time" }[]> = {
  "کلیستنیکس": [
    { name: "Planche", hint: "قدرت و تعادل دست", instructions: "مهارت پیشرفته؛ نوع پیشرفت و زمان تمرین را متناسب با سطح هنرجو تعیین کنید.", mode: "time" },
    { name: "Handstand", hint: "تعادل روی دست", instructions: "تمرین کنترل‌شده تعادل و هم‌راستایی بدن با سطح مناسب هنرجو.", mode: "time" },
    { name: "Manna", hint: "قدرت و انعطاف", instructions: "مهارت پیشرفته؛ با آمادگی و دامنه حرکتی مناسب هنرجو.", mode: "time" },
    { name: "One-Arm Handstand", hint: "تعادل تک‌دست", instructions: "مهارت پیشرفته تعادلی؛ تمرین مرحله‌ای و تحت نظارت مربی.", mode: "time" },
    { name: "Muscle-Up", hint: "قدرت کشش و انتقال", instructions: "حرکت ترکیبی؛ کیفیت اجرا و کنترل فرود در اولویت باشد.", mode: "reps" },
    { name: "Front Lever", hint: "قدرت ایزومتریک", instructions: "تمرین ایزومتریک؛ نسخه و زمان نگه‌داری متناسب با سطح هنرجو.", mode: "time" },
  ],
  "رزمی": [
    { name: "سایه‌زنی", hint: "هماهنگی و تکنیک", instructions: "تمرین تکنیک و جابه‌جایی بدون برخورد.", mode: "time" },
    { name: "تمرین گارد و جابه‌جایی", hint: "وضعیت پایه", instructions: "تمرین کنترل‌شده گارد و حرکت پا با نظارت مربی.", mode: "time" },
    { name: "تمرین فرم", hint: "توالی تکنیک‌ها", instructions: "اجرای فرم متناسب با رشته و سطح هنرجو.", mode: "reps" },
  ],
};

export default function TrainingManager({ students, styles, programs, loadError }: { students: Student[]; styles: Style[]; programs: Program[]; loadError: string | null }) {
  const router = useRouter();
  const [exercises, setExercises] = useState<Exercise[]>([emptyExercise()]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [selectedStyleId, setSelectedStyleId] = useState("");
  const selectedStyle = styles.find(style => style.id === selectedStyleId);
  const movementKey = selectedStyle?.name.includes("کلیستنیکس") ? "کلیستنیکس" : selectedStyle && /رزمی|کاراته|تکواندو|بوکس|کیک‌بوکسینگ|جودو|کشتی|MMA/i.test(selectedStyle.name) ? "رزمی" : "";

  function updateExercise(index: number, key: keyof Exercise, value: string) {
    setExercises(current => current.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("exercise_count", String(exercises.length));
    exercises.forEach((exercise, index) => {
      form.set(`exercise_${index}_name`, exercise.name);
      form.set(`exercise_${index}_instructions`, exercise.instructions);
      form.set(`exercise_${index}_sets`, exercise.sets);
      form.set(`exercise_${index}_reps`, exercise.reps);
      form.set(`exercise_${index}_duration`, exercise.duration);
      form.set(`exercise_${index}_rest`, exercise.rest);
      form.set(`exercise_${index}_active_days`, exercise.activeDays);
    });
    startTransition(async () => {
      const result = await createTrainingProgram(form);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setMessage(result.success ?? "برنامه ثبت شد."); setError(""); setExercises([emptyExercise()]); formElement.reset(); router.refresh();
    });
  }

  return <div className="content students-content training-content">
    <div className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> برنامه‌ریزی و اختصاص تمرین</div><h1>برنامه‌های تمرینی</h1><p>برای هر هنرجو برنامه بسازید، ست و تکرار یا زمان حرکت را تعیین و منتشر کنید.</p></div></div>
    {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
    {(error || loadError) && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{error || loadError}</div>}
    <section className="panel training-builder">
      <div className="panel-heading"><div><h3><Activity size={17}/> ساخت برنامه جدید</h3><p>برنامه منتشرشده در پنل هنرجوی انتخاب‌شده نمایش داده می‌شود.</p></div></div>
      {!students.length || !styles.length ? <div className="training-empty">برای ساخت برنامه، ابتدا باید حداقل یک هنرجوی فعال و یک سبک ورزشی فعال ثبت شده باشد.</div> : <form onSubmit={submit}>
        <div className="student-form-grid">
          <label>هنرجو *<FormSelect name="student_id" required defaultValue="" placeholder="انتخاب هنرجو" options={students.map(s => ({ value: s.id, label: `${s.first_name} ${s.last_name} · ${s.student_code}${s.auth_user_id ? " · حساب متصل" : " · بدون حساب"}` }))}/></label>
          <label>سبک ورزشی *<FormSelect name="style_id" required value={selectedStyleId} onValueChange={setSelectedStyleId} placeholder="انتخاب سبک" options={styles.map(s => ({ value: s.id, label: s.name }))}/></label>
          <label>عنوان برنامه *<input name="title" required minLength={2} maxLength={160} placeholder="مثلاً برنامه قدرت و تعادل"/></label>
          <label>وضعیت انتشار<FormSelect name="status" defaultValue="draft" options={[{ value: "draft", label: "پیش‌نویس" }, { value: "published", label: "انتشار برای هنرجو" }]}/></label>
          <label>تاریخ شروع<input name="starts_on" type="date" defaultValue={new Date().toISOString().slice(0,10)}/></label><label>مدت برنامه (روز)<input name="duration_days" type="number" min="1" max="365" defaultValue="30" inputMode="numeric" placeholder="مثلاً ۳۰ روز"/></label>
          <label className="student-form-full">توضیحات<textarea name="description" rows={2} maxLength={1500} placeholder="هدف و نکات کلی برنامه..."/></label>
        </div>
        {movementKey && <section className="movement-library"><div className="movement-library-heading"><div><span className="eyebrow"><Sparkles size={13}/> کتابخانه حرکات</span><h3>{movementKey === "کلیستنیکس" ? "مهارت‌های کلیستنیکس" : "تمرین‌های پایه رزمی"}</h3><p>روی هر کارت بزنید تا حرکت به برنامه اضافه شود.</p></div><span>{movementLibraries[movementKey].length.toLocaleString("fa-IR")} حرکت</span></div><div className="movement-pick-grid">{movementLibraries[movementKey].map((movement, i) => <button type="button" className="movement-pick-card" key={movement.name} onClick={() => setExercises(items => items.length < 40 ? [...items, { ...emptyExercise(), name: movement.name, instructions: movement.instructions, duration: movement.mode === "time" ? "20" : "", reps: movement.mode === "reps" ? "5" : "" }] : items)} disabled={exercises.length >= 40}><span className="movement-pick-index">{String(i + 1).padStart(2, "0")}</span><strong>{movement.name}</strong><small>{movement.hint}</small><span className="movement-pick-add"><Plus size={13}/> افزودن به برنامه</span></button>)}</div></section>}<div className="training-exercises-heading"><h3>حرکت‌های برنامه</h3><button type="button" className="student-edit-button" onClick={() => setExercises(items => items.length < 40 ? [...items, emptyExercise()] : items)} disabled={exercises.length >= 40}><Plus size={14}/> افزودن حرکت</button></div>
        <div className="training-exercise-list">{exercises.map((exercise, index) => <article className="training-exercise-editor" key={index}>
          <div className="training-exercise-title"><strong>حرکت {index + 1}</strong>{exercises.length > 1 && <button type="button" className="training-remove-button" onClick={() => setExercises(items => items.filter((_, i) => i !== index))} aria-label="حذف حرکت"><Trash2 size={15}/></button>}</div>
          <div className="student-form-grid">
            <label>نام حرکت *<input required minLength={2} maxLength={160} value={exercise.name} onChange={e => updateExercise(index,"name",e.target.value)} placeholder="مثلاً شنا سوئدی"/></label>
            <NumericStepper label="تعداد ست *" required min={1} max={30} value={exercise.sets} onChange={value => updateExercise(index,"sets",value)}/>
            <NumericStepper label="تکرار در هر ست" min={1} max={500} value={exercise.reps} onChange={value => updateExercise(index,"reps",value)} placeholder="مثلاً ۱۲"/>
            <NumericStepper label="زمان هر ست (ثانیه)" min={1} max={86400} step={5} value={exercise.duration} onChange={value => updateExercise(index,"duration",value)} placeholder="مثلاً ۴۵"/>
            <NumericStepper label="استراحت بین ست‌ها (ثانیه)" min={0} max={3600} step={5} value={exercise.rest} onChange={value => updateExercise(index,"rest",value)}/><NumericStepper label="تعداد روز اجرای حرکت" min={1} max={365} value={exercise.activeDays} onChange={value => updateExercise(index,"activeDays",value)}/>
            <label className="student-form-full">نکات اجرای حرکت<textarea rows={2} maxLength={1500} value={exercise.instructions} onChange={e => updateExercise(index,"instructions",e.target.value)} placeholder="نکات فنی و توضیحات لازم برای هنرجو..."/></label>
          </div>
        </article>)}</div>
        <div className="student-modal-actions"><button className="button button-primary" disabled={pending}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره برنامه تمرینی"}</button></div>
      </form>}
    </section>
    <div className="section-title-row training-list-heading"><div><h2>برنامه‌های ثبت‌شده</h2><p>وضعیت انتشار و جزئیات هر برنامه</p></div><span className="panel-kicker">{programs.length.toLocaleString("fa-IR")} برنامه</span></div>
    <div className="training-program-list">{programs.map(program => <article className="panel training-program-card" key={program.id}>
      <div className="training-program-top"><div><span className={program.status === "published" ? "status-pill status-done" : "status-pill status-wait"}>{program.status === "published" ? "منتشرشده" : program.status === "archived" ? "بایگانی" : "پیش‌نویس"}</span><h3>{program.title}</h3><p>{program.students ? `${program.students.first_name} ${program.students.last_name} · ${program.students.student_code}` : "هنرجو"} — {program.sports_styles?.name ?? "سبک ورزشی"}</p></div><ClipboardList size={20}/></div>
      <div className="training-program-exercises">{(program.training_exercises ?? []).map((item, i) => <div key={item.id}><strong>{i + 1}. {item.name}</strong>{item.instructions && <small style={{display:"block",whiteSpace:"pre-line",marginTop:"4px",color:"var(--muted-foreground, #777)"}}>{item.instructions}</small>}<span>{item.sets_count} ست{item.reps_count ? ` × ${item.reps_count} تکرار` : ""}{item.duration_seconds ? ` · ${item.duration_seconds} ثانیه` : ""}{item.rest_seconds ? ` · استراحت ${item.rest_seconds} ثانیه` : ""}{item.active_days ? ` · ${item.active_days} روز` : ""}</span></div>)}</div>
    </article>)}{!programs.length && <div className="panel training-empty">هنوز برنامه تمرینی ثبت نشده است.</div>}</div>
  </div>;
}
