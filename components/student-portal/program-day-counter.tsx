"use client";

import { useMemo, type CSSProperties } from "react";

const DAY_MS = 24 * 60 * 60 * 1000;

function dateKeyToUtc(value: string): number | null {
  const key = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;

  const [year, month, day] = key.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return timestamp;
}

function getLocalTodayKey() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}

export default function ProgramDayCounter({
  startsOn,
  endsOn,
  completedDates = [],
  compactView = false,
}: {
  startsOn: string;
  endsOn: string;
  completedDates?: string[];
  compactView?: boolean;
}) {
  const progress = useMemo(() => {
    const start = dateKeyToUtc(startsOn);
    const end = dateKeyToUtc(endsOn);
    const today = dateKeyToUtc(getLocalTodayKey());

    if (start === null || end === null || today === null || end < start) {
      return { valid: false as const };
    }

    const total = Math.floor((end - start) / DAY_MS) + 1;
    const elapsed = Math.floor((today - start) / DAY_MS);
    const beforeStart = today < start;
    const finished = today > end;
    const currentDay = beforeStart ? 0 : finished ? total : elapsed + 1;
    const remaining = beforeStart ? total : finished ? 0 : Math.max(1, total - elapsed);
    const completed = new Set(
      completedDates
        .map((value) => value.slice(0, 10))
        .filter((value) => {
          const timestamp = dateKeyToUtc(value);
          return timestamp !== null && timestamp >= start && timestamp <= end;
        }),
    );
    const completedThrough = Array.from(completed).reduce((latest, value) => Math.max(latest, Math.floor(((dateKeyToUtc(value) ?? start) - start) / DAY_MS) + 1), 0);

    return {
      valid: true as const,
      total,
      currentDay,
      remaining,
      beforeStart,
      finished,
      completed,
      completedThrough,
    };
  }, [startsOn, endsOn, completedDates]);

  if (!progress.valid) {
    return (
      <div className="program-day-counter is-invalid" role="status">
        <span className="program-day-counter-kicker">{compactView ? "مدت این حرکت" : "مدت برنامه"}</span>
        <strong>تاریخ برنامه معتبر نیست</strong>
      </div>
    );
  }

  const isDense = progress.total > 30;
  const dotRadius = progress.total <= 30 ? 2.15 : progress.total <= 60 ? 1.45 : progress.total <= 120 ? 0.95 : 0.62;
  const orbitRadius = isDense ? 34 : 42;
  const progressRadius = orbitRadius;
  const progressCircumference = 2 * Math.PI * progressRadius;
  const dots = Array.from({ length: progress.total }, (_, index) => {
    const angle = (index / progress.total) * Math.PI * 2 - Math.PI / 2;
    const day = new Date((dateKeyToUtc(startsOn) ?? 0) + index * DAY_MS).toISOString().slice(0, 10);
    return {
      x: 50 + orbitRadius * Math.cos(angle),
      y: 50 + orbitRadius * Math.sin(angle),
      day,
      dayNumber: index + 1,
      completed: progress.completed.has(day),
      today: index + 1 === progress.currentDay && !progress.beforeStart && !progress.finished,
    };
  });
  const progressLength = progressCircumference * Math.min(Math.max(0, progress.completedThrough - 1) / progress.total, 1);

  return (
    <section className={`program-day-counter${compactView ? " is-exercise" : ""}`} aria-label={compactView ? "پیشرفت روزانه این حرکت" : "شمارش معکوس و پیشرفت روزانه برنامه تمرینی"}>
      <div className="program-day-counter-copy">
        <span className="program-day-counter-kicker">{compactView ? "مدت این حرکت" : "مدت برنامه"}</span>
        <strong>{compactView ? (progress.finished ? "بازه حرکت تمام شده" : progress.beforeStart ? "حرکت هنوز شروع نشده" : "پیشرفت روزانه حرکت") : progress.finished ? "دوره به پایان رسیده" : progress.beforeStart ? "شمارش معکوس تا شروع برنامه" : "شمارش معکوس روزانه"}</strong>
        <p>
          {progress.finished
            ? (compactView ? "روزهای تعریف‌شده این حرکت به پایان رسیده است." : "زمان برنامه به پایان رسیده است.")
            : progress.beforeStart
              ? (compactView ? "بازه زمانی این حرکت هنوز آغاز نشده است." : "برنامه هنوز شروع نشده است.")
              : "روز " + progress.currentDay.toLocaleString("fa-IR") + " از " + progress.total.toLocaleString("fa-IR")}
        </p>
        <span className="program-day-counter-activity">
          <i aria-hidden="true" />
          {progress.completed.size.toLocaleString("fa-IR")} روز دارای فعالیت ثبت‌شده
        </span>
      </div>
      <div className={`program-day-counter-visual${isDense ? " is-compact" : ""}`}>
        <svg viewBox="0 0 100 100" role="img" aria-label={progress.remaining.toLocaleString("fa-IR") + " روز باقی‌مانده از " + progress.total.toLocaleString("fa-IR") + "، " + progress.completed.size.toLocaleString("fa-IR") + " روز با فعالیت ثبت‌شده"}>
          <circle className="program-day-orbit" cx="50" cy="50" r={progressRadius} />
          {progress.completedThrough > 0 ? (
            <circle
              className="program-day-progress"
              cx="50"
              cy="50"
              r={progressRadius}
              strokeDasharray={`${progressLength} ${progressCircumference}`}
              transform="rotate(-90 50 50)"
            />
          ) : null}
          {progressLength > 0 ? (
            <circle
              className="program-day-progress-beam"
              cx="50"
              cy="50"
              r={progressRadius}
              strokeDasharray={`5 ${progressCircumference}`}
              transform="rotate(-90 50 50)"
              style={{ "--program-progress-length": `${progressLength}px` } as CSSProperties}
            />
          ) : null}
          {dots.map((dot) => (
            <circle
              key={dot.day}
              cx={dot.x}
              cy={dot.y}
              r={dotRadius}
              className={[
                "program-day-dot",
                dot.completed ? "is-complete" : "",
                dot.today ? "is-today" : "",
              ].filter(Boolean).join(" ")}
            >
              <title>{`روز ${dot.dayNumber} · ${dot.day}${dot.completed ? " · فعالیت ثبت شده" : ""}`}</title>
            </circle>
          ))}
        </svg>
        <div className="program-day-counter-center">
          <strong>{progress.remaining.toLocaleString("fa-IR")}</strong>
          <span>روز مانده</span>
        </div>
      </div>
      <div className="program-day-counter-total">
        <strong>{progress.total.toLocaleString("fa-IR")}</strong>
        <span>روز تعریف‌شده</span>
      </div>
    </section>
  );
}
