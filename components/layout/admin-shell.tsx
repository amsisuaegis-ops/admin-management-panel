"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownLeft, Bell, CircleHelp, Command, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, X } from "lucide-react";
import SignOutButton from "@/components/auth/sign-out-button";
import { navGroups } from "@/lib/dashboard-data";
import { getRequiredPermission } from "@/lib/auth/route-permissions";
import { createClient } from "@/lib/supabase/client";

type NavigationLabel =
  | "داشبورد"
  | "هنرجویان"
  | "مدیریت یادگیری"
  | "ترم‌ها"
  | "کلاس‌ها و جلسات"
  | "سبک‌های ورزشی"
  | "تعرفه‌ها و شهریه"
  | "درخواست‌های ثبت‌نام"
  | "تمرین‌ها"
  | "اعلان‌ها"
  | "یادآوری‌ها"
  | "تبلیغات و بنرها"
  | "تلگرام"
  | "امور مالی"
  | "گزارش‌ها"
  | "تنظیمات سایت"
  | "کاربران"
  | "نقش‌ها و دسترسی‌ها"
  | "پروژه‌ها"
  | "سفارش‌ها"
  | "ماژول‌ها"
  | "فعالیت‌ها";

const routeByLabel: Record<NavigationLabel, string> = {
  "داشبورد": "/",
  "هنرجویان": "/students",
  "مدیریت یادگیری": "/learning-paths",
  "ترم‌ها": "/terms",
  "کلاس‌ها و جلسات": "/classes",
  "سبک‌های ورزشی": "/sports",
  "تعرفه‌ها و شهریه": "/pricing",
  "درخواست‌های ثبت‌نام": "/enrollment-requests",
  "تمرین‌ها": "/exercises",
  "اعلان‌ها": "/announcements",
  "یادآوری‌ها": "/reminders",
  "تبلیغات و بنرها": "/banners",
  "تلگرام": "/telegram",
  "امور مالی": "/finance",
  "گزارش‌ها": "/reports",
  "تنظیمات سایت": "/settings",
  "کاربران": "/users",
  "نقش‌ها و دسترسی‌ها": "/roles",
  "پروژه‌ها": "/projects",
  "سفارش‌ها": "/orders",
  "ماژول‌ها": "/modules",
  "فعالیت‌ها": "/activity"
};

const quickLinks: { label: NavigationLabel; description: string }[] = [
  { label: "هنرجویان", description: "پرونده‌ها و وضعیت هنرجویان" },
  { label: "کلاس‌ها و جلسات", description: "برنامه و ظرفیت کلاس‌ها" },
  { label: "اعلان‌ها", description: "اطلاعیه‌های داخلی مجموعه" },
  { label: "گزارش‌ها", description: "گزارش‌های مدیریتی" }
];

type ThemeMode = "dark" | "light" | "system";
const THEME_STORAGE_KEY = "nova-admin-theme";
const THEME_CHANGE_EVENT = "nova-admin-theme-change";
let fallbackThemeMode: ThemeMode = "dark";

function getThemeSnapshot(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light" || saved === "system") return saved;
  } catch {
    // Use the in-memory value when browser storage is unavailable.
  }
  return fallbackThemeMode;
}

function getServerThemeSnapshot(): ThemeMode {
  return "dark";
}

function subscribeToTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

export default function AdminShell({ children, activeSection }: { children: React.ReactNode; activeSection: string }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navGroupPreference, setNavGroupPreference] = useState<{ route: string; group: string | null } | null>(null);
  const sidebarPreferenceLoaded = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);
  const themeMode = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);
  const [searchQuery, setSearchQuery] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [allowedPaths, setAllowedPaths] = useState<string[]>([]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try { setSidebarCollapsed(window.localStorage.getItem("nova-sidebar-collapsed") === "true"); } catch { /* Keep the expanded default. */ }
      sidebarPreferenceLoaded.current = true;
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!sidebarPreferenceLoaded.current) return;
    try { window.localStorage.setItem("nova-sidebar-collapsed", String(sidebarCollapsed)); } catch { /* Sidebar remains usable without storage. */ }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!sidebarOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileCloseButtonRef.current?.focus();

    const drawer = document.getElementById("admin-mobile-navigation");
    const keepFocusInsideDrawer = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !drawer) return;
      const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    drawer?.addEventListener("keydown", keepFocusInsideDrawer);
    return () => {
      document.body.style.overflow = previousOverflow;
      drawer?.removeEventListener("keydown", keepFocusInsideDrawer);
      if (mobileMenuButtonRef.current?.isConnected) mobileMenuButtonRef.current.focus();
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSidebarOpen(false); setHelpOpen(false); setNotificationsOpen(false); setSearchQuery("");
    };
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("keydown", handleShortcut);
    return () => { window.removeEventListener("keydown", handleEscape); window.removeEventListener("keydown", handleShortcut); };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadNavigationPermissions() {
      try {
        const supabase = createClient();
        const paths = Array.from(new Set(navGroups.flatMap((group) =>
          group.items.map((item) => routeByLabel[item.label as NavigationLabel] ?? "/access-denied")
        )));
        const checks = await Promise.all(paths.map(async (path) => {
          const permission = getRequiredPermission(path);
          if (!permission) return { path, allowed: false };
          const { data, error } = await supabase.rpc("has_permission", {
            required_permission: permission
          });
          return { path, allowed: !error && data === true };
        }));

        if (active) setAllowedPaths(checks.filter((item) => item.allowed).map((item) => item.path));
      } catch {
        if (active) setAllowedPaths([]);
      }
    }

    void loadNavigationPermissions();
    return () => { active = false; };
  }, []);

  const visibleNavGroups = useMemo(() => navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) =>
      allowedPaths.includes(routeByLabel[item.label as NavigationLabel] ?? "/access-denied")
    ) }))
    .filter((group) => group.items.length > 0), [allowedPaths]);

  const activeRouteGroup = visibleNavGroups.find((group) =>
    group.title !== "نمای کلی" && group.items.some((item) => item.label === activeSection)
  );
  const expandedNavGroup = navGroupPreference?.route === activeSection
    ? navGroupPreference.group
    : activeRouteGroup?.title ?? null;

  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.body.dataset.theme = themeMode === "system" ? (prefersDark ? "dark" : "light") : themeMode;
    };

    applyTheme();
    if (themeMode !== "system") return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [themeMode]);

  function cycleThemeMode() {
    const current = getThemeSnapshot();
    const next: ThemeMode = current === "dark" ? "light" : current === "light" ? "system" : "dark";
    fallbackThemeMode = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The in-memory preference still works for this session.
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase("fa");
    if (!query) return [];
    return visibleNavGroups.flatMap((group) => group.items)
      .filter((item) => item.label.toLocaleLowerCase("fa").includes(query))
      .slice(0, 7);
  }, [searchQuery, visibleNavGroups]);

  return (
    <main className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {sidebarOpen && <button type="button" className="mobile-backdrop" aria-label="بستن منو" onClick={() => setSidebarOpen(false)} />}
      <aside id="admin-mobile-navigation" className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`} aria-label="منوی اصلی پنل" role={sidebarOpen ? "dialog" : undefined} aria-modal={sidebarOpen ? true : undefined}>
        <div className="brand">
          <div className="brand-mark"><Command size={21} /></div>
          <div><strong>نُوا<span>پنل</span></strong><small>مرکز مدیریت هوشمند</small></div>
          <button ref={mobileCloseButtonRef} type="button" className="icon-button close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="بستن منو"><X size={18}/></button>
        </div>
        <div className="workspace-switch">
          <div className="workspace-avatar">N</div>
          <div className="workspace-copy"><strong>فضای کاری اصلی</strong><small>پلن سازمانی</small></div>
        </div>
        <nav className="navigation" aria-label="منوی اصلی">
          {visibleNavGroups.map((group, index) => {
            if (group.title === "نمای کلی") {
              return group.items.map((item) => {
                const Icon = item.icon;
                const href = routeByLabel[item.label as NavigationLabel] ?? "/access-denied";
                return <Link key={item.label} href={href} onClick={() => setSidebarOpen(false)} className={`nav-link nav-overview-link ${activeSection === item.label ? "active" : ""}`} title={item.label} aria-current={activeSection === item.label ? "page" : undefined}>
                  <Icon size={18}/><span>{item.label}</span>
                </Link>;
              });
            }

            const GroupIcon = group.icon;
            const expanded = expandedNavGroup === group.title;
            const panelId = `navigation-group-items-${index}`;

            return <section className={`nav-group ${expanded ? "is-expanded" : ""}`} key={group.title}>
              <button
                type="button"
                className="nav-heading"
                onClick={() => setNavGroupPreference({ route: activeSection, group: expanded ? null : group.title })}
                aria-expanded={expanded}
                aria-controls={panelId}
                title={group.title}
              >
                <span className="nav-heading-icon"><GroupIcon size={17}/></span>
                <span className="nav-heading-label">{group.title}</span>
                <span className="nav-group-count">{group.items.length.toLocaleString("fa-IR")}</span>
                <span className="nav-heading-switch" aria-hidden="true"><span className="nav-heading-switch-thumb"/></span>
              </button>
              <div id={panelId} className={`nav-group-items ${expanded ? "is-open" : ""}`} aria-hidden={!expanded} inert={!expanded}>
                <div className="nav-group-items-inner">
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const href = routeByLabel[item.label as NavigationLabel] ?? "/access-denied";
                    return <Link key={item.label} href={href} onClick={() => setSidebarOpen(false)} className={`nav-link ${activeSection === item.label ? "active" : ""}`} title={item.label} aria-current={activeSection === item.label ? "page" : undefined}>
                      <Icon size={17}/><span>{item.label}</span>
                    </Link>;
                  })}
                </div>
              </div>
            </section>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={18}/></div>
            <strong>به راهنمایی نیاز دارید؟</strong>
            <p>دسترسی سریع به بخش‌های پرکاربرد پنل.</p>
            <button type="button" aria-expanded={helpOpen} onClick={() => setHelpOpen((open) => !open)}>
              {helpOpen ? "بستن راهنما" : "مشاهده راهنما"} <ArrowDownLeft size={14}/>
            </button>
            {helpOpen && <div className="shell-help-popover">
              <strong>راهنمای سریع</strong>
              {quickLinks.filter((item) => allowedPaths.includes(routeByLabel[item.label])).map((item) => <Link key={item.label} href={routeByLabel[item.label as NavigationLabel] ?? "/access-denied"} onClick={() => { setHelpOpen(false); setSidebarOpen(false); }}>
                <span>{item.label}</span><small>{item.description}</small>
              </Link>)}
              <p>راهنمای جامع و آموزش گام‌به‌گام هنوز به پنل متصل نشده است.</p>
            </div>}
          </div>
          <div className="profile-row"><div className="profile-avatar">N</div><div className="profile-copy"><strong>حساب واردشده</strong><small>دسترسی کنترل‌شده</small></div><SignOutButton/></div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-right">
            <button className="icon-button desktop-sidebar-toggle" type="button" onClick={() => setSidebarCollapsed((current) => !current)} aria-label={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"} aria-pressed={sidebarCollapsed} title={sidebarCollapsed ? "بازکردن نوار کناری" : "جمع‌کردن نوار کناری"}>{sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
            <button ref={mobileMenuButtonRef} className="icon-button mobile-menu" type="button" onClick={() => setSidebarOpen(true)} aria-label="بازکردن منو" aria-expanded={sidebarOpen} aria-controls="admin-mobile-navigation"><Menu size={20}/></button>
            <div className="breadcrumb"><span>مرکز مدیریت</span><span className="crumb-slash">/</span><strong>{activeSection}</strong></div>
          </div>
          <div className="topbar-left">
            <button className="icon-button theme-toggle" type="button" onClick={cycleThemeMode} aria-label={`پوسته فعلی: ${themeMode === "dark" ? "تیره" : themeMode === "light" ? "روشن" : "سیستمی"}؛ برای تغییر کلیک کنید`} title={`پوسته: ${themeMode === "dark" ? "تیره" : themeMode === "light" ? "روشن" : "هماهنگ با دستگاه"}`}>
              {themeMode === "dark" ? <Sun size={18}/> : themeMode === "light" ? <Moon size={18}/> : <Monitor size={18}/>}
            </button>
            <div className="shell-search-wrap">
              <div className="search-box" role="search">
                <Search size={16}/>
                <input ref={searchInputRef} aria-label="جستجوی بخش‌های پنل" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setSearchQuery(""); if (event.key === "Enter" && searchResults[0]) { window.location.href = routeByLabel[searchResults[0].label as NavigationLabel] ?? "/access-denied"; setSearchQuery(""); } }} placeholder="جستجو و رفتن به بخش..." />
                {searchQuery && <button type="button" className="shell-search-clear" onClick={() => setSearchQuery("")} aria-label="پاک کردن جستجو"><X size={13}/></button>}
              </div>
              {searchQuery.trim() && <div className="shell-search-results" aria-label="نتایج جستجو">
                {searchResults.length ? searchResults.map((item) => {
                  const Icon = item.icon;
                  return <Link key={item.label} href={routeByLabel[item.label as NavigationLabel] ?? "/access-denied"} onClick={() => setSearchQuery("")}>
                    <Icon size={15}/><span>{item.label}</span><small>رفتن به بخش</small>
                  </Link>;
                }) : <p>بخشی با این عنوان پیدا نشد.</p>}
              </div>}
            </div>
            <div className="shell-notification-wrap">
              <button className="icon-button notification-button" type="button" aria-label="وضعیت اعلان‌ها" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={19}/></button>
              {notificationsOpen && <div className="shell-notification-popover">
                <div><strong>مرکز اعلان‌ها</strong><button type="button" className="shell-popover-close" onClick={() => setNotificationsOpen(false)} aria-label="بستن"><X size={14}/></button></div>
                <p>فید اعلان‌های سیستمی هنوز به این بخش متصل نشده است.</p>
                {allowedPaths.includes("/announcements") && <Link href="/announcements" onClick={() => setNotificationsOpen(false)}>مدیریت اعلان‌های داخلی</Link>}
              </div>}
            </div>
            <div className="top-divider"/><div className="top-user"><div className="profile-avatar small">N</div><span>حساب کاربری</span></div>
          </div>
        </header>
        {children}
      </section>
    </main>
  );
}
