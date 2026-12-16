"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ApplicationError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Application route error:", error);
  }, [error]);

  return (
    <main className="route-state" role="alert">
      <div className="route-state-icon"><AlertTriangle size={24} /></div>
      <h1>مشکلی در بارگذاری صفحه پیش آمد</h1>
      <p>لطفاً دوباره تلاش کنید. اگر مشکل ادامه داشت، بعداً مراجعه کنید.</p>
      <button className="button button-primary" onClick={() => reset()}><RefreshCw size={16} /> تلاش دوباره</button>
    </main>
  );
}
