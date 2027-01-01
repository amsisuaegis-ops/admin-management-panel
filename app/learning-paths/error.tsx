"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function LearningPathsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Learning paths route error:", {
      digest: error.digest ?? null,
      error,
    });
  }, [error]);

  return (
    <main className="route-state" role="alert">
      <div className="route-state-icon">
        <AlertTriangle size={24} />
      </div>
      <h1>خطا در مدیریت یادگیری</h1>
      <p>بارگذاری این بخش با خطا مواجه شد. شناسه خطا را برای بررسی ارسال کنید.</p>
      {error.digest ? (
        <p className="route-state-diagnostic" dir="ltr">
          شناسه خطا: <code>{error.digest}</code>
        </p>
      ) : (
        <p>برای ثبت جزئیات خطا، گزارش کنسول مرورگر لازم است.</p>
      )}
      <button className="button button-primary" onClick={() => reset()}>
        <RefreshCw size={16} /> تلاش دوباره
      </button>
    </main>
  );
}
