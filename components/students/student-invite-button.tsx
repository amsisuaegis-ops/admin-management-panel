"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MailPlus } from "lucide-react";

export default function StudentInviteButton({ studentId }: { studentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function invite() {
    startTransition(async () => {
      setMessage("");
      try {
        const response = await fetch(`/api/students/${studentId}/invite`, {
          method: "POST",
          headers: { "content-type": "application/json" }
        });
        const result = await response.json() as { message?: string };
        setMessage(result.message ?? "پاسخی از سرور دریافت نشد.");
        if (response.ok) router.refresh();
      } catch {
        setMessage("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
      }
    });
  }

  return (
    <div className="student-link-cell">
      <button type="button" className="student-edit-button" disabled={pending} onClick={invite}>
        <MailPlus size={14}/>{pending ? "در حال ارسال..." : "دعوت به پنل"}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
