"use client";

import { useState, useTransition } from "react";
import { Copy, KeyRound, Link2 } from "lucide-react";

export default function StudentPasswordResetButton({ studentId }: { studentId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [copied, setCopied] = useState(false);

  function createResetLink() {
    startTransition(async () => {
      setMessage("");
      setResetUrl("");
      setCopied(false);
      try {
        const response = await fetch("/api/students/" + studentId + "/password-reset", {
          method: "POST",
          headers: { "content-type": "application/json" }
        });
        const result = await response.json() as { message?: string; resetUrl?: string };
        setMessage(result.message ?? "پاسخی از سرور دریافت نشد.");
        if (response.ok && result.resetUrl) {
          setResetUrl(result.resetUrl);
          try {
            await navigator.clipboard.writeText(result.resetUrl);
            setCopied(true);
            setMessage("لینک بازنشانی کپی شد؛ آن را فقط در اختیار صاحب حساب قرار دهید.");
          } catch {
            window.prompt("لینک بازنشانی را کپی و فقط در اختیار صاحب حساب قرار دهید:", result.resetUrl);
          }
        }
      } catch {
        setMessage("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
      }
    });
  }

  async function copyResetLink() {
    if (!resetUrl) return;
    try {
      await navigator.clipboard.writeText(resetUrl);
      setCopied(true);
      setMessage("لینک کپی شد؛ آن را فقط در اختیار صاحب حساب قرار دهید.");
    } catch {
      setMessage("کپی خودکار در دسترس نیست؛ لینک را از کادر انتخاب و کپی کنید.");
    }
  }

  return (
    <div className="student-link-cell">
      <button type="button" className="student-edit-button" disabled={pending} onClick={createResetLink}>
        <KeyRound size={14}/>{pending ? "در حال ساخت لینک..." : "بازنشانی گذرواژه"}
      </button>
      {message && <small role="status">{message}</small>}
      {resetUrl && <div className="student-invite-link">
        <input aria-label="لینک بازنشانی گذرواژه هنرجو" dir="ltr" readOnly value={resetUrl}/>
        <button type="button" className="student-edit-button" onClick={copyResetLink}><Copy size={13}/>{copied ? "کپی شد" : "کپی لینک"}</button>
        <a href={resetUrl} target="_blank" rel="noreferrer"><Link2 size={12}/> باز کردن لینک</a>
      </div>}
    </div>
  );
}
