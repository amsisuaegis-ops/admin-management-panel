"use client";

import { useSyncExternalStore } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

type ThemeMode = "dark" | "light" | "system";
const THEME_KEY = "nova-admin-theme";
const THEME_EVENT = "nova-admin-theme-change";

const choices: { id: ThemeMode; title: string; description: string; icon: typeof Sun }[] = [
  { id: "dark", title: "تیره", description: "مناسب محیط‌های کم‌نور", icon: Moon },
  { id: "light", title: "روشن", description: "نمای روشن و ساده", icon: Sun },
  { id: "system", title: "هماهنگ با دستگاه", description: "پیروی از تنظیم سیستم‌عامل", icon: Monitor }
];

function getThemeSnapshot(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
  } catch {
    // Use the safe default when browser storage is unavailable.
  }
  return "dark";
}

function getServerThemeSnapshot(): ThemeMode {
  return "dark";
}

function subscribeToTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function saveThemePreference(next: ThemeMode) {
  try {
    window.localStorage.setItem(THEME_KEY, next);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export default function SettingsManager() {
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);

  return (
    <div className="content">
      <section className="welcome-row">
        <div><div className="eyebrow"><span className="live-dot"/> ترجیحات محیط</div><h1>تنظیمات سامانه</h1><p>ظاهر محیط مدیریت را تنظیم کن.</p></div>
      </section>
      <section className="panel" aria-labelledby="appearance-title">
        <div className="panel-heading"><div><h3 id="appearance-title">ظاهر و پوسته</h3><p>انتخاب پوسته در مرورگر فعلی ذخیره می‌شود.</p></div></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginTop: 18 }}>
          {choices.map((choice) => {
            const Icon = choice.icon;
            const selected = theme === choice.id;
            return <button key={choice.id} type="button" onClick={() => saveThemePreference(choice.id)} aria-pressed={selected}
              style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "right", padding: 16, minHeight: 82, borderRadius: 12, border: selected ? "1px solid var(--purple)" : "1px solid var(--line)", background: selected ? "var(--purple-soft)" : "var(--surface)", color: "var(--text)" }}>
              <span style={{ width: 38, height: 38, display: "grid", placeItems: "center", borderRadius: 10, background: "var(--bg)" }}><Icon size={18}/></span>
              <span style={{ flex: 1 }}><strong style={{ display: "block", fontSize: 13 }}>{choice.title}</strong><small style={{ display: "block", marginTop: 4, color: "var(--muted)", fontSize: 11 }}>{choice.description}</small></span>
              {selected && <Check size={16} color="var(--purple)"/>}
            </button>;
          })}
        </div>
      </section>
      <section className="panel" style={{ marginTop: 16 }}>
        <h3 style={{ marginTop: 0 }}>دامنه ذخیره‌سازی</h3>
        <p style={{ color: "var(--muted)", fontSize: 12, lineHeight: 2, marginBottom: 0 }}>پوسته و چیدمان داشبورد فعلاً در همین مرورگر ذخیره می‌شوند و بین دستگاه‌ها یا حساب‌های مدیریتی همگام‌سازی نمی‌شوند. تنظیمات عمومی مجموعه، اتصال پیام‌رسان و کلیدهای سرویس تا زمان تعریف امن متغیرهای سرور در این صفحه قابل ویرایش نیستند.</p>
      </section>
    </div>
  );
}
