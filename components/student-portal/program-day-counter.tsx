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

  const dots = Array.from({ length: Math.min(progress.total, 60) }, (_, index) => {
    const angle = (index / Math.min(progress.total, 60)) * Math.PI * 2 - Math.PI / 2;
    return { x: 50 + 42 * Math.cos(angle), y: 50 + 42 * Math.sin(angle), active: index < progress.remaining };
  });

  return <section className="program-day-counter" aria-label={`شمارش معکوس ${progress.total} روزه برنامه`}>
    <div className="program-day-counter-copy">
      <span className="program-day-counter-kicker">مدت برنامه</span>
      <strong>{progress.finished ? "دوره به پایان رسیده" : "شمارش معکوس روزانه"}</strong>
      <p>{progress.finished ? "زمان برنامه به پایان رسیده است." : `روز ${progress.currentDay.toLocaleString("fa-IR")} از ${progress.total.toLocaleString("fa-IR")}`}</p>
    </div>
    <div className="program-day-counter-visual">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${progress.remaining} روز باقی‌مانده از ${progress.total}`}>
        {dots.map((dot, index) => <circle key={index} cx={dot.x} cy={dot.y} r={progress.total > 40 ? 1.65 : 2.15} className={dot.active ? "program-day-dot is-active" : "program-day-dot"}/>)}
      </svg>
      <div className="program-day-counter-center"><strong>{progress.remaining.toLocaleString("fa-IR")}</strong><span>روز مانده</span></div>
    </div>
    <div className="program-day-counter-total"><strong>{progress.total.toLocaleString("fa-IR")}</strong><span>روز تعریف‌شده</span></div>
  </section>;
}
