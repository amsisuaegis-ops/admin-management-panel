"use client";

import { Toaster } from "sonner";
import { useTheme } from "next-themes";

export default function AppToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="bottom-left" dir="rtl" richColors closeButton theme={resolvedTheme === "dark" ? "dark" : "light"} />;
}
