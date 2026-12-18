"use client";

import { useMemo } from "react";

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
    const remaining = beforeStart ? total : finished ? 0 : total - elapsed;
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

  return (
    <div
      className="program-day-counter"
      aria-label={
        progress.beforeStart
          ? "برنامه " + progress.total + " روزه هنوز شروع نشده است"
          : progress.finished
            ? "برنامه " + progress.total + " روزه به پایان رسیده است"
            : "روز " + progress.currentDay + " از " + progress.total + " روز برنامه"
      }
    >
      <span className="program-day-counter-kicker">مدت برنامه</span>
      <strong>
        {progress.beforeStart
          ? "شروع نشده"
          : progress.finished
            ? "پایان‌یافته"
            : "روز " + progress.currentDay.toLocaleString("fa-IR") + " از " + progress.total.toLocaleString("fa-IR")}
      </strong>
      <span className="program-day-counter-remaining">
        {progress.beforeStart
          ? "در انتظار شروع"
          : progress.finished
            ? "به پایان رسیده"
            : progress.finalDay
              ? "امروز، روز پایانی"
              : progress.remaining.toLocaleString("fa-IR") + " روز در بازه"}
      </span>
    </div>
  );
}
