"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { linkStudentLogin } from "@/app/students/actions";

export default function StudentLinkButton({ studentId, hasEmail }: { studentId: string; hasEmail: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  function link() {
    startTransition(async () => {
      const result = await linkStudentLogin(studentId);
      setMessage(result.error ?? result.success ?? "");
      if (!result.error) router.refresh();
    });
  }
  return <div className="student-link-cell"><button type="button" className="student-edit-button" disabled={!hasEmail || pending} onClick={link}><Link2 size={14}/>{pending ? "در حال اتصال..." : "اتصال حساب"}</button>{message && <small role="status">{message}</small>}</div>;
}
