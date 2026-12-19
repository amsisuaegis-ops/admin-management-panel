"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, Pencil, Power, Save, X, Trash2, AlertCircle, Swords, Activity, Sparkles } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";
import NumericStepper from "@/components/shared/numeric-stepper";
import FormSelect from "@/components/shared/form-select";
import specialtyStyles from "./sports-specialty.module.css";
import { saveSportStyle, setSportStyleActive } from "@/app/sports/actions";
import { createTrainingProgram } from "@/app/exercises/actions";

type Style = { id: string; name: string; description: string | null; is_active: boolean; created_at: string };
type Student = { id: string; student_code: string; first_name: string; last_name: string; auth_user_id: string | null };
type SportField = { key: string; label: string; placeholder: string; type?: "text" | "number" };
type SportProfile = { setsLabel: string; repsLabel: string; durationLabel: string; restLabel: string; fields: SportField[] };
type QuickExercise = { name: string; instructions: string; sets: string; reps: string; duration: string; rest: string; details: Record<string, string> };
type QuickExerciseTextKey = Exclude<keyof QuickExercise, "details">;
const newQuickExercise = (): QuickExercise => ({ name: "", instructions: "", sets: "3", reps: "", duration: "", rest: "60", details: {} });

function getSportFieldOptions(key: string, styleName = ""): string[] {
  if (styleName.includes("ژیمناستیک")) {
    const gymnastics: Record<string, string[]> = {
      apparatus: ["زمین", "پرش خرک", "خرک حلقه", "حلقه", "پارالل", "بارفیکس", "چوب موازنه", "پارالل ناهمسطح", "سایر"],
      skill: ["تعادل و ایستایی", "حرکات زمینی", "چرخش و غلت", "پرش و فرود", "آویز و تاب", "قدرت و انعطاف", "ترکیب مهارت‌ها", "سایر"],
      level: ["پایه", "مقدماتی", "متوسط", "پیشرفته"]
    };
    if (gymnastics[key]) return gymnastics[key];
  }
  const options: Record<string, string[]> = {
    skill: ["فرانت‌لور", "بک‌لور", "پلنچ", "هندستند", "ماسِل‌آپ", "پوش‌آپ", "پول‌آپ", "دیپس", "ایر", "سایر"],
    level: ["مقدماتی", "متوسط", "پیشرفته"],
    assistance: ["بدون وسیله", "کش کمکی", "کش مقاومتی", "پارالل", "حلقه", "دیوار", "سایر"],
    muscle: ["سینه", "پشت", "سرشانه", "بازو", "ساعد", "پا", "شکم و میان‌تنه", "تمام بدن"],
    equipment: ["بدون وسیله", "دمبل", "هالتر", "دستگاه", "کش مقاومتی", "کتل‌بل", "وزن بدن", "سایر"],
    method: ["دایره‌ای", "تناوبی", "پیوسته", "قدرتی", "استقامتی", "ترکیبی"],
    intensity: ["سبک", "متوسط", "زیاد"],
    apparatus: ["زمین", "بارفیکس", "حلقه", "پارالل", "خرک", "چوب موازنه", "سایر"],
    technique: ["ضربه مستقیم", "هوک", "آپِرکات", "دفاع", "ضربه پا", "فرم", "پرتاب", "خاک", "ترکیبی", "سایر"],
    side: ["هر دو سمت", "راست", "چپ", "دست غالب"],
    focus: ["فرم صحیح", "قدرت", "سرعت", "دقت", "تعادل", "هماهنگی", "کنترل"],
    stroke: ["سرویس", "اسمش", "دراپ", " clear", "دفاع", "دریافت"],
    court: ["حرکت در زمین", "چهارگوش", "جابه‌جایی جلو و عقب", "تمرین هدف‌گیری"],
    asana: ["کوه", "جنگجو", "درخت", "کودک", "سگ سرپایین", "پل", "سایر"],
    breath: ["آرام و پیوسته", "دم و بازدم هماهنگ", "تنفس شکمی", "تنفس کنترل‌شده"],
    position: ["خوابیده", "نشسته", "ایستاده", "چهاردست‌وپا"],
    movement: ["فرود", "تعادل", "عبور از مانع", "پرش", "دویدن", "غلت", "سایر"],
    environment: ["سالن", "تشک", "فضای کنترل‌شده", "محیط باز ایمن"]
  };
  return options[key] ?? ["عمومی", "قدرت", "استقامت", "تعادل", "انعطاف", "سایر"];
}

function getSportProfile(styleName: string): SportProfile {
  const name = styleName.toLocaleLowerCase("fa");
  const field = (key: string, label: string, placeholder: string, type: "text" | "number" = "text"): SportField => ({ key, label, placeholder, type });
  if (name.includes("کلیستنیکس")) return { setsLabel: "تعداد ست", repsLabel: "تکرار مهارت", durationLabel: "زمان نگه‌داری (ثانیه)", restLabel: "استراحت بین ست (ثانیه)", fields: [field("skill", "مهارت / حرکت هدف", "مثلاً فرانت‌لور"), field("level", "سطح تمرین", "مقدماتی، متوسط یا پیشرفته"), field("assistance", "نوع کمک یا وسیله", "مثلاً کش کمکی یا بدون وسیله")] };
  if (name.includes("بدنسازی")) return { setsLabel: "تعداد ست", repsLabel: "تکرار در هر ست", durationLabel: "زمان اجرای ست (ثانیه)", restLabel: "استراحت بین ست (ثانیه)", fields: [field("muscle", "گروه عضلانی", "مثلاً سینه، پشت یا پا"), field("equipment", "وسیله / دستگاه", "مثلاً دمبل یا دستگاه"), field("load", "وزنه (کیلوگرم)", "در صورت نیاز", "number")] };
  if (name.includes("فیتنس")) return { setsLabel: "تعداد دور / ست", repsLabel: "تکرار در هر دور", durationLabel: "زمان فعالیت (ثانیه)", restLabel: "ریکاوری (ثانیه)", fields: [field("method", "روش تمرین", "مثلاً دایره‌ای، تناوبی یا پیوسته"), field("intensity", "شدت هدف", "سبک، متوسط یا بالا"), field("equipment", "تجهیزات", "در صورت نیاز")] };
  if (name.includes("ژیمناستیک")) return { setsLabel: "تعداد تلاش / ست", repsLabel: "تعداد اجرا", durationLabel: "زمان حفظ وضعیت (ثانیه)", restLabel: "استراحت بین تلاش‌ها (ثانیه)", fields: [field("apparatus", "وسیله / بخش", "مثلاً زمین، بارفیکس یا حلقه"), field("skill", "مهارت هدف", "نام مهارت مورد تمرین"), field("level", "سطح مهارت", "پایه، متوسط یا پیشرفته")] };
  if (["کاراته", "تکواندو", "بوکس", "کیک‌بوکسینگ", "جودو", "کشتی", "mma"].some(x => name.includes(x))) return { setsLabel: "تعداد راند", repsLabel: "تعداد تکنیک / تکرار", durationLabel: "مدت هر راند (ثانیه)", restLabel: "استراحت بین راندها (ثانیه)", fields: [field("technique", "تکنیک / فن", "نام تکنیک مورد تمرین"), field("side", "سمت اجرا", "مثلاً راست، چپ یا هر دو"), field("focus", "محور تمرین", "مثلاً فرم، دقت، تعادل یا هماهنگی")] };
  if (name.includes("بدمینتون")) return { setsLabel: "تعداد ست / نوبت", repsLabel: "تعداد ضربه / تکرار", durationLabel: "مدت تمرین (ثانیه)", restLabel: "استراحت (ثانیه)", fields: [field("stroke", "نوع ضربه", "مثلاً سرویس، اسمش یا دراپ"), field("court", "الگوی جابه‌جایی", "مثلاً حرکت در زمین یا تمرین هدف‌گیری"), field("side", "سمت / دست", "راست‌دست یا چپ‌دست")] };
  if (name.includes("یوگا")) return { setsLabel: "تعداد دور", repsLabel: "تعداد تکرار", durationLabel: "مدت حفظ حرکت (ثانیه)", restLabel: "زمان مکث (ثانیه)", fields: [field("asana", "نام آسانا / وضعیت", "نام حرکت یوگا"), field("side", "سمت اجرا", "راست، چپ یا هر دو"), field("breath", "الگوی تنفس", "مثلاً تنفس آرام و پیوسته")] };
  if (name.includes("پیلاتس")) return { setsLabel: "تعداد ست", repsLabel: "تکرار", durationLabel: "مدت نگه‌داری (ثانیه)", restLabel: "استراحت (ثانیه)", fields: [field("focus", "ناحیه / هدف تمرکز", "مثلاً مرکز بدن یا کنترل لگن"), field("position", "وضعیت اجرا", "خوابیده، نشسته یا ایستاده"), field("breath", "هماهنگی تنفس", "توضیح الگوی تنفس")] };
  if (name.includes("پارکور")) return { setsLabel: "تعداد تلاش", repsLabel: "تعداد تکرار", durationLabel: "زمان اجرا (ثانیه)", restLabel: "استراحت بین تلاش‌ها (ثانیه)", fields: [field("movement", "نوع مهارت جابه‌جایی", "مثلاً فرود، تعادل یا عبور از مانع"), field("environment", "محیط تمرین", "فضای کنترل‌شده و ایمن"), field("level", "سطح دشواری", "پایه، متوسط یا پیشرفته")] };
  return { setsLabel: "تعداد ست", repsLabel: "تکرار در هر ست", durationLabel: "زمان هر ست (ثانیه)", restLabel: "استراحت بین ست‌ها (ثانیه)", fields: [field("focus", "هدف / تمرکز تمرین", "توضیح هدف حرکت"), field("equipment", "تجهیزات", "در صورت نیاز")] };
}

const stylePresets = [
  { group: "قدرتی و مهارتی", icon: Activity, items: [["کلیستنیکس", "تمرینات وزن بدن، قدرت نسبی، تعادل و مهارت‌های پیشرفته"], ["بدنسازی", "تمرینات قدرتی و مقاومتی"], ["فیتنس", "آمادگی جسمانی و استقامت"], ["ژیمناستیک", "قدرت، انعطاف‌پذیری و تعادل"]] },
  { group: "ورزش‌های رزمی", icon: Swords, items: [["کاراته", "آموزش تکنیک‌ها و فرم‌های کاراته"], ["تکواندو", "تکنیک‌های پا، فرم و مبارزه"], ["بوکس", "مهارت‌های پایه و آمادگی بوکس"], ["کیک‌بوکسینگ", "ترکیب تکنیک‌های مشت و لگد"], ["جودو", "فنّون پرتاب و کنترل"], ["کشتی", "تکنیک‌های پایه کشتی"], ["MMA", "تمرینات ترکیبی هنرهای رزمی"]] },
  { group: "سایر رشته‌ها", icon: Sparkles, items: [["بدمینتون", "مهارت‌های تکنیکی و آمادگی ویژه"], ["یوگا", "تنفس، انعطاف و تعادل"], ["پیلاتس", "کنترل مرکزی بدن"], ["پارکور", "مهارت‌های جابه‌جایی و کنترل بدن"]] },
];

export default function SportsManager({ styles, students, loadError }: { styles: Style[]; students: Student[]; loadError: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Style | null>(null);
  const [open, setOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [quickStyleId, setQuickStyleId] = useState("");
  const [quickStyleName, setQuickStyleName] = useState("");
  const [quickStudentId, setQuickStudentId] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickExercises, setQuickExercises] = useState<QuickExercise[]>([newQuickExercise()]);
  const [quickStatus, setQuickStatus] = useState("draft");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const selectedQuickStudent = students.find(student => student.id === quickStudentId) ?? null;
  const isCalisthenics = quickStyleName.includes("کلیستنیکس");

  // Lock the page behind the program editor; only the dialog itself may scroll.
  useEffect(() => {
    if (!quickStyleId) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const previousBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow
    };
    const previousRoot = {
      overflow: root.style.overflow,
      overscrollBehavior: root.style.overscrollBehavior
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    return () => {
      body.style.position = previousBody.position;
      body.style.top = previousBody.top;
      body.style.left = previousBody.left;
      body.style.right = previousBody.right;
      body.style.width = previousBody.width;
      body.style.overflow = previousBody.overflow;
      root.style.overflow = previousRoot.overflow;
      root.style.overscrollBehavior = previousRoot.overscrollBehavior;
      if (previousBody.position !== "fixed") window.scrollTo(0, scrollY);
    };
  }, [quickStyleId]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveSportStyle(data);
      if (result.error) { setError(result.error); setMessage(""); return; }
      setOpen(false); setEditing(null); setError(""); setMessage(result.success ?? "ذخیره شد."); router.refresh();
    });
  }

  function updateQuickExercise(index: number, key: QuickExerciseTextKey, value: string) {
    setQuickExercises(current => current.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }

  function updateQuickDetail(index: number, key: string, value: string) {
    setQuickExercises(current => current.map((item, i) => i === index ? { ...item, details: { ...item.details, [key]: value } } : item));
  }

  function submitQuickProgram(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quickStudentId) { setError("ابتدا هنرجو را انتخاب کنید."); return; }
    if (quickStatus === "published" && !selectedQuickStudent?.auth_user_id) { setError("برای انتشار برنامه، ابتدا حساب کاربری هنرجو را از بخش هنرجویان متصل کنید؛ در حال حاضر می‌توانید برنامه را پیش‌نویس ذخیره کنید."); return; }
    const incompleteExercise = quickExercises.findIndex(item => !item.reps.trim() && !item.duration.trim());
    if (incompleteExercise !== -1) { setError(`برای حرکت شماره ${incompleteExercise + 1} تعداد تکرار یا زمان اجرا را وارد کنید.`); return; }
    const form = new FormData();
    form.set("student_id", quickStudentId); form.set("style_id", quickStyleId);
    form.set("title", quickTitle); form.set("status", quickStatus);
    form.set("description", ""); form.set("starts_on", ""); form.set("ends_on", "");
    form.set("exercise_count", String(quickExercises.length));
    const sportProfile = getSportProfile(quickStyleName);
    quickExercises.forEach((item, index) => {
      const specialtyNotes = sportProfile.fields.map(field => item.details[field.key]?.trim() ? `${field.label}: ${item.details[field.key].trim()}` : "").filter(Boolean).join(" | ");
      const combinedInstructions = [item.instructions.trim(), specialtyNotes ? `جزئیات تخصصی ${quickStyleName}: ${specialtyNotes}` : ""].filter(Boolean).join("\n");
      form.set(`exercise_${index}_name`, item.name); form.set(`exercise_${index}_instructions`, combinedInstructions);
      form.set(`exercise_${index}_sets`, item.sets); form.set(`exercise_${index}_reps`, item.reps);
      form.set(`exercise_${index}_duration`, item.duration); form.set(`exercise_${index}_rest`, item.rest);
    });
    startTransition(async () => {
      const result = await createTrainingProgram(form);
      if (result.error) { setError(result.error); return; }
      setMessage(result.success ?? "برنامه تمرینی ذخیره شد."); setError("");
      setQuickStyleId(""); setQuickStudentId(""); setQuickTitle(""); setQuickExercises([newQuickExercise()]);
      router.refresh();
    });
  }

  function toggle(style: Style) {
    startTransition(async () => {
      const result = await setSportStyleActive(style.id, !style.is_active);
      if (result.error) setError(result.error);
      else { setMessage(result.success ?? "وضعیت تغییر کرد."); setError(""); router.refresh(); }
    });
  }

  return <div className="content students-content training-content">
    <div className="module-heading"><div><div className="eyebrow"><span className="live-dot"/> مدیریت رشته‌ها و سبک‌ها</div><h1>سبک‌های ورزشی</h1><p>سبک‌های مجموعه را تعریف کنید تا در برنامه‌های تمرینی قابل انتخاب باشند.</p></div><button className="button button-primary" onClick={() => { setEditing(null); setError(""); setOpen(true); }}><Plus size={16}/> افزودن سبک</button></div>
    {message && <div className="student-alert student-alert-success" role="status">{message}</div>}
    {(error || loadError) && <div className="student-alert student-alert-error" role="alert"><AlertCircle size={16}/>{error || loadError}</div>}
    <section className="sports-presets sports-presets-compact">
      <div className="sports-presets-heading">
        <div><div className="eyebrow"><Sparkles size={13}/> شروع سریع</div><h2>انتخاب از سبک‌های پیشنهادی</h2><p>هر رشته را انتخاب کنید؛ اگر ثبت نشده باشد اضافه می‌شود و فرم برنامه‌نویسی تخصصی همان رشته باز خواهد شد.</p></div>
        <span className="sports-presets-count">{styles.length.toLocaleString("fa-IR")} سبک ثبت‌شده</span>
      </div>
<AnchoredPopover
        open={presetsOpen}
        onOpenChange={setPresetsOpen}
        className="sports-presets-popover"
        labelledBy="sports-presets-title"
        side="bottom"
        align="end"
        trigger={
          <button type="button" className="sports-open-presets" aria-haspopup="dialog" aria-expanded={presetsOpen}>
            <span className="sports-open-presets-icon"><Plus size={18}/></span>
            <span><strong>مشاهده و انتخاب سبک‌ها</strong><small>۳ دسته‌بندی · {stylePresets.reduce((total, group) => total + group.items.length, 0).toLocaleString("fa-IR")} سبک پیشنهادی</small></span>
            <span className="sports-open-presets-arrow">←</span>
          </button>
        }
      >
        <>
          <header className="sports-presets-popover-heading">
            <div><strong id="sports-presets-title">انتخاب سبک ورزشی</strong><small>یک سبک را انتخاب کنید؛ فهرست داخل همین پنل حرکت می‌کند.</small></div>
            <button type="button" className="icon-button" onClick={() => setPresetsOpen(false)} aria-label="بستن فهرست"><X size={17}/></button>
          </header>
          <div className="sports-presets-popover-scroll">
            {stylePresets.map(group => (
              <section className="sports-presets-popover-group" key={group.group}>
                <h4>{group.group}<span>{group.items.length.toLocaleString("fa-IR")}</span></h4>
                <div className="sports-presets-popover-list">
                  {group.items.map(([name]) => {
                    const existingStyle = styles.find(style => style.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
                    return (
                      <button
                        type="button"
                        className={"sports-presets-popover-option" + (existingStyle ? " is-added" : "")}
                        key={name}
                        disabled={pending}
                        onClick={() => {
                          const openProgram = (styleId: string) => {
                            setError("");
                            setPresetsOpen(false);
                            setQuickStyleId(styleId);
                            setQuickStyleName(name);
                            setQuickTitle(`برنامه ${name}`);
                            setQuickStudentId("");
                            setQuickStatus("draft");
                            setQuickExercises([newQuickExercise()]);
                          };
                          if (existingStyle) {
                            openProgram(existingStyle.id);
                            return;
                          }
                          const data = new FormData();
                          data.set("name", name);
                          data.set("description", "");
                          startTransition(async () => {
                            const result = await saveSportStyle(data);
                            if (result.error || !result.styleId) setError(result.error ?? "ثبت سبک انجام نشد.");
                            else {
                              setMessage(result.success ?? "سبک اضافه شد.");
                              openProgram(result.styleId);
                              router.refresh();
                            }
                          });
                        }}
                      >
                        <strong>{name}</strong>
                        <span>{existingStyle ? "✓ ثبت‌شده" : "+ افزودن"}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          {error && <div className="student-alert student-alert-error sports-presets-inline-error" role="alert">{error}</div>}
        </>
      </AnchoredPopover>
    </section>
    <div className="sports-custom-divider"><span>سبک‌های ثبت‌شده مجموعه</span></div>
    <div className="training-style-grid">
      {styles.map(style => <article className="panel training-style-card" key={style.id}>
        <div className="training-style-icon"><Dumbbell size={20}/></div>
        <div className="training-style-copy"><h3>{style.name}</h3><p>{style.description || "بدون توضیحات"}</p><span className={style.is_active ? "status-pill status-done" : "status-pill status-blocked"}>{style.is_active ? "فعال" : "غیرفعال"}</span></div>
        <div className="training-style-actions"><button className="student-edit-button" disabled={!style.is_active || pending} onClick={() => { setQuickStyleId(style.id); setQuickStyleName(style.name); setQuickTitle(`برنامه ${style.name}`); setQuickStudentId(""); setQuickStatus("draft"); setQuickExercises([newQuickExercise()]); setError(""); }}><Plus size={14}/> برنامه‌نویسی</button><button className="student-edit-button" onClick={() => { setEditing(style); setError(""); setOpen(true); }}><Pencil size={14}/> ویرایش</button><button className="student-edit-button" disabled={pending} onClick={() => toggle(style)}><Power size={14}/>{style.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}</button></div>
      </article>)}
      {!styles.length && <div className="panel training-empty">هنوز سبکی ثبت نشده است. برای شروع، اولین سبک ورزشی را اضافه کنید.</div>}
    </div>

    {quickStyleId && <div className="student-modal-backdrop sports-quick-program-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setQuickStyleId(""); }}><section className="student-modal sports-quick-program-modal" role="dialog" aria-modal="true" aria-labelledby="quick-training-title"><div className="student-modal-heading"><div><span className="eyebrow">برنامه تمرینی اختصاصی</span><h2 id="quick-training-title">{quickStyleName || styles.find(item => item.id === quickStyleId)?.name || "سبک ورزشی"}</h2></div><button type="button" className="icon-button" disabled={pending} onClick={() => setQuickStyleId("")} aria-label="بستن"><X size={18}/></button></div><form onSubmit={submitQuickProgram}><div className="student-form-grid sports-program-meta"><label className="sports-meta-student">هنرجو *<FormSelect popoverClassName="sports-quick-select-popover" required value={quickStudentId} onValueChange={setQuickStudentId} placeholder="انتخاب هنرجو" options={students.map(student => ({ value: student.id, label: `${student.first_name} ${student.last_name} · ${student.student_code}` }))}/></label><label>عنوان برنامه *<input required minLength={2} maxLength={160} value={quickTitle} onChange={event => setQuickTitle(event.target.value)}/></label><label>وضعیت انتشار<FormSelect popoverClassName="sports-quick-select-popover" value={quickStatus} onValueChange={setQuickStatus} options={[{ value: "draft", label: "پیش‌نویس" }, { value: "published", label: "انتشار برای هنرجو", disabled: !selectedQuickStudent?.auth_user_id }]}/></label></div>{!students.length && <p className="student-form-hint sports-no-student-note" role="note">هنرجوی فعالی ثبت نشده؛ فرم قابل بررسی است اما ذخیره برنامه به هنرجوی فعال نیاز دارد.</p>}{quickStudentId && !selectedQuickStudent?.auth_user_id && <p className="student-form-hint" role="note">این هنرجو هنوز حساب کاربری متصل ندارد؛ برنامه را می‌توانید به‌صورت پیش‌نویس ذخیره کنید. برای انتشار، حساب هنرجو را از بخش «هنرجویان» متصل کنید.</p>}<div className="training-exercises-heading"><div><h3>حرکت‌ها</h3></div><button type="button" className="student-edit-button" disabled={quickExercises.length >= 40} onClick={() => setQuickExercises(items => [...items, newQuickExercise()])}><Plus size={14}/> افزودن حرکت</button></div><div className="training-exercise-list">{quickExercises.map((item, index) => <article className="training-exercise-editor" key={index}><div className="training-exercise-title"><strong>حرکت {index + 1}</strong>{quickExercises.length > 1 && <button type="button" className="training-remove-button" onClick={() => setQuickExercises(items => items.filter((_, i) => i !== index))} aria-label="حذف حرکت"><Trash2 size={15}/></button>}</div><div className="student-form-grid sports-exercise-fields"><div className="sports-exercise-core"><label>نام حرکت / تکنیک *<input required minLength={2} maxLength={160} value={item.name} onChange={event => updateQuickExercise(index, "name", event.target.value)} placeholder="نام حرکت یا تکنیک"/></label><NumericStepper popoverClassName="sports-numeric-popover" label={getSportProfile(quickStyleName).setsLabel + " *"} value={item.sets} min={1} max={30} onChange={value => updateQuickExercise(index, "sets", value)}/><NumericStepper popoverClassName="sports-numeric-popover" label={getSportProfile(quickStyleName).repsLabel} value={item.reps} min={1} max={500} onChange={value => updateQuickExercise(index, "reps", value)}/><NumericStepper popoverClassName="sports-numeric-popover" label={getSportProfile(quickStyleName).durationLabel} value={item.duration} min={1} max={86400} step={5} onChange={value => updateQuickExercise(index, "duration", value)}/><NumericStepper popoverClassName="sports-numeric-popover" label={getSportProfile(quickStyleName).restLabel} value={item.rest} min={0} max={3600} step={5} onChange={value => updateQuickExercise(index, "rest", value)}/></div><section className={`sports-specialty-group student-form-full ${isCalisthenics ? specialtyStyles.specialtyGroup : ""}`}><div className={`sports-specialty-heading ${isCalisthenics ? specialtyStyles.specialtyHeading : ""}`}><strong>جزئیات تخصصی {quickStyleName}</strong></div><div className={`sports-specialty-grid ${isCalisthenics ? specialtyStyles.specialtyGrid : ""}`}>{getSportProfile(quickStyleName).fields.map(field => field.type === "number" ? <NumericStepper popoverClassName="sports-numeric-popover" key={field.key} label={field.label} value={item.details[field.key] ?? ""} min={0} max={500} step={0.5} onChange={value => updateQuickDetail(index, field.key, value)}/> : <label className={`sports-compact-select ${isCalisthenics ? specialtyStyles.specialtyField : ""}`} key={field.key}>{field.label}<FormSelect className={isCalisthenics ? specialtyStyles.specialtyTrigger : ""} popoverClassName={`sports-quick-select-popover ${isCalisthenics ? specialtyStyles.specialtyPopover : ""}`} value={item.details[field.key] ?? ""} onValueChange={value => updateQuickDetail(index, field.key, value)} placeholder="انتخاب کنید" searchable={false} options={getSportFieldOptions(field.key, quickStyleName).map(option => ({ value: option, label: option }))}/></label>)}</div></section><label className="student-form-full sports-coach-notes">نکات مربی <textarea rows={1} maxLength={900} value={item.instructions} onChange={event => updateQuickExercise(index, "instructions", event.target.value)} placeholder="توضیح کوتاه و نکته فنی (اختیاری)"/></label></div></article>)}</div>{error && <div className="student-alert student-alert-error" role="alert">{error}</div>}<div className="student-modal-actions"><button type="button" className="button button-secondary" disabled={pending} onClick={() => setQuickStyleId("")}>انصراف</button><button className="button button-primary" disabled={pending || !students.length}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره برنامه تمرینی"}</button></div></form></section></div>}
    {open && <div className="student-modal-backdrop"><section className="student-modal" role="dialog" aria-modal="true" aria-labelledby="style-title">
      <div className="student-modal-heading"><div><span className="eyebrow">اطلاعات سبک</span><h2 id="style-title">{editing ? "ویرایش سبک ورزشی" : "افزودن سبک ورزشی"}</h2></div><button className="icon-button" onClick={() => setOpen(false)} aria-label="بستن"><X size={18}/></button></div>
      <form onSubmit={submit}><input type="hidden" name="id" value={editing?.id ?? ""}/><div className="student-form-grid">
        <label>نام سبک ورزشی *<input name="name" required minLength={2} maxLength={100} defaultValue={editing?.name ?? ""} placeholder="مثلاً کاراته، تکواندو، ژیمناستیک"/></label>
        <label className="student-form-full">توضیحات<textarea name="description" rows={3} maxLength={1000} defaultValue={editing?.description ?? ""} placeholder="توضیح کوتاه درباره سبک..."/></label>
      </div>
      {error && <div className="student-alert student-alert-error">{error}</div>}
      <div className="student-modal-actions"><button className="button button-secondary" type="button" onClick={() => setOpen(false)}>انصراف</button><button className="button button-primary" disabled={pending}><Save size={15}/>{pending ? "در حال ذخیره..." : "ذخیره سبک"}</button></div></form>
    </section></div>}
  </div>;
}
