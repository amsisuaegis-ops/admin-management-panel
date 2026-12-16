"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
      setIsSigningOut(false);
    }
  }

  return (
    <button className="signout-button" type="button" onClick={handleSignOut} disabled={isSigningOut} aria-label="خروج از حساب">
      <LogOut size={16}/>
      <span>{isSigningOut ? "..." : "خروج"}</span>
    </button>
  );
}
