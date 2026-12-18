"use client";

import { useMemo } from "react";

function parseLocalDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function ProgramDayCounter({ startsOn, endsOn }: { startsOn: string; endsOn: string }) {
  const progress = useMemo(() => {
    const start = parseLocalDate(startsOn);
    const end = parseLocalDate(endsOn);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const total = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    const elapsed = Math.floor((today.getTime() - start.getTime()) / 86400000);
    const remaining = Math.max(0, Math.min(total, total - Math.max(0, elapsed)));
    const currentDay = Math.max(1, Math.min(total, elapsed + 1));
    return { total, remaining, currentDay, finished: today > end };
  }, [startsOn, endsOn]);

  return (
    <div className="program-day-counter" aria-label={`مدت برنامه ${progress.total} روز`}>
      <span className="program-day-counter-kicker">مدت برنامه</span>
      <strong>{progress.finished ? "پایان‌یافته" : `روز ${progress.currentDay.toLocaleString("fa-IR")} از ${progress.total.toLocaleString("fa-IR")}`}</strong>
      <span className="program-day-counter-remaining">
        {progress.remaining.toLocaleString("fa-IR")} روز مانده
      </span>
    </div>
  );
}
