"use client";

import { useMemo } from "react";

const DAY_MS = 24 * 60 * 60 * 1000;

function dateKeyToUtc(value: string): number | null {
  const key = value.slice(0, 10);
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(key)) return null;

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

export default function ProgramDayCounter({ startsOn, endsOn }: { startsOn: string; endsOn: string }) {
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
    const finalDay = !beforeStart && !finished && today === end;

    return { valid: true as const, total, currentDay, remaining, beforeStart, finished, finalDay };
  }, [startsOn, endsOn]);

  if (!progress.valid) {
    return (
      <div className="program-day-counter is-invalid" role="status">
        <span className="program-day-counter-kicker">مدت برنامه</span>
        <strong>تاریخ برنامه معتبر نیست</strong>
      </div>
    );
  }

  const dotCount = Math.min(progress.total, 60);
  const dots = Array.from({ length: dotCount }, (_, index) => {
    const angle = (index / dotCount) * Math.PI * 2 - Math.PI / 2;
    return {
      x: 50 + 42 * Math.cos(angle),
      y: 50 + 42 * Math.sin(angle),
      active: index < progress.remaining,
    };
  });

  return (
    <section className="program-day-counter" aria-label="شمارش معکوس برنامه تمرینی">
      <div className="program-day-counter-copy">
        <span className="program-day-counter-kicker">مدت برنامه</span>
        <strong>{progress.finished ? "دوره به پایان رسیده" : progress.beforeStart ? "شمارش معکوس تا شروع برنامه" : "شمارش معکوس روزانه"}</strong>
        <p>
          {progress.finished
            ? "زمان برنامه به پایان رسیده است."
            : progress.beforeStart
              ? "برنامه هنوز شروع نشده است."
              : "روز " + progress.currentDay.toLocaleString("fa-IR") + " از " + progress.total.toLocaleString("fa-IR")}
        </p>
      </div>
      <div className="program-day-counter-visual">
        <svg viewBox="0 0 100 100" role="img" aria-label={progress.remaining.toLocaleString("fa-IR") + " روز باقی‌مانده از " + progress.total.toLocaleString("fa-IR")}>
          {dots.map((dot, index) => (
            <circle key={index} cx={dot.x} cy={dot.y} r={progress.total > 40 ? 1.65 : 2.15} className={dot.active ? "program-day-dot is-active" : "program-day-dot"} />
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
