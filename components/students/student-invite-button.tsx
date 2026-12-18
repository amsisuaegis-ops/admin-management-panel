"use client";

import { useState, useTransition } from "react";
import { Copy, Link2, MailPlus } from "lucide-react";

export default function StudentInviteButton({ studentId }: { studentId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);

  function createInviteLink() {
    startTransition(async () => {
      setMessage("");
      setInviteUrl("");
      setCopied(false);

      try {
        const response = await fetch("/api/students/" + studentId + "/invite", {
          method: "POST",
          headers: { "content-type": "application/json" }
        });
        const result = await response.json() as { message?: string; inviteUrl?: string };
        setMessage(result.message ?? "پاسخی از سرور دریافت نشد.");

        if (response.ok && result.inviteUrl) {
          setInviteUrl(result.inviteUrl);
        }
      } catch {
        setMessage("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
      }
    });
  }

  async function copyInviteLink() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setMessage("لینک اختصاصی کپی شد؛ آن را فقط برای صاحب همین پرونده ارسال کنید.");
    } catch {
      setMessage("کپی خودکار در دسترس نیست؛ لینک را از کادر انتخاب و کپی کنید.");
    }
  }

  return (
    <div className="student-link-cell">
      <button type="button" className="student-edit-button" disabled={pending} onClick={createInviteLink}>
        <MailPlus size={14}/>{pending ? "در حال ساخت لینک..." : "ساخت لینک اختصاصی"}
      </button>
      {message && <small role="status">{message}</small>}
      {inviteUrl && (
        <div className="student-invite-link">
          <input aria-label="لینک اختصاصی ورود هنرجو" dir="ltr" readOnly value={inviteUrl}/>
          <button type="button" className="student-edit-button" onClick={copyInviteLink}>
            <Copy size={13}/>{copied ? "کپی شد" : "کپی لینک"}
          </button>
          <a href={inviteUrl} target="_blank" rel="noreferrer"><Link2 size={12}/> باز کردن لینک</a>
        </div>
      )}
    </div>
  );
}
