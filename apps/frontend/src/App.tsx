import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import { useAuthStore, isSessionValid } from "./store/useAuthStore";
import { Login } from "./pages/Login";
import { Materials } from "./pages/Materials";
import { Inventory } from "./pages/Inventory";
import { Procurement } from "./pages/Procurement";
import { Production } from "./pages/Production";
import { Quality } from "./pages/Quality";
import { Dashboard } from "./pages/Dashboard";
import { AuditTrail } from "./pages/AuditTrail";
import { Reports } from "./pages/Reports";
import { Staff } from "./pages/Staff";
import { Support } from "./pages/Support";
import { Settings as SettingsPage } from "./pages/Settings";
import { 
  LogOut, 
  Target, 
  ShieldCheck, 
  Bell,
  AlertTriangle,
  ChevronRight,
  Search,
  Plus,
  Moon,
  Sun,
  LifeBuoy,
  Settings,
  Factory,
  ShoppingCart,
  CheckCircle2
} from "lucide-react";
import { SearchModal, QuickCreateModal, SupportModal, SettingsModal } from "./components/QuickModals";
import { LiveTelemetryPill } from "./components/LiveTelemetryPill";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ModuleGuard } from "./components/ModuleGuard";
import { usePermissionsStore } from "./store/usePermissionsStore";
import { useStaffStore } from "./store/useStaffStore";
import { normalizeAccentColor } from "./constants/accent";
import { getDashboardSummary } from "./api/dashboard";
import {
  computeOperationalSummary,
  type OperationalAlertItem,
  type OperationalSummaryCounts,
} from "./utils/operationalSummary";

const ALERT_BADGE_STYLES: Record<
  OperationalAlertItem["id"],
  { wrapper: string; Icon: typeof AlertTriangle }
> = {
  stock: {
    wrapper: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/60",
    Icon: AlertTriangle,
  },
  procurement: {
    wrapper: "bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 border-sky-200/60 dark:border-sky-800/60",
    Icon: ShoppingCart,
  },
  production: {
    wrapper: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-800/60",
    Icon: Target,
  },
  pending_qc: {
    wrapper: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60",
    Icon: ShieldCheck,
  },
  quality: {
    wrapper: "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/60",
    Icon: ShieldCheck,
  },
};

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const location = useLocation();
  const valid = isSessionValid(token, user);

  useEffect(() => {
    if (!valid && (token || user)) {
      logout();
    }
  }, [valid, token, user, logout]);

  if (!valid) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

function MainLayout() {
  const { user, logout } = useAuthStore();
  const { canAccess } = usePermissionsStore();
  const staffCount = useStaffStore((s) => s.staff.length);
  const location = useLocation();

  const notifRef = useRef<HTMLDivElement>(null);

  // Operational Notification Center State & Live Nav Summary
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [opSummary, setOpSummary] = useState<OperationalSummaryCounts>(() =>
    computeOperationalSummary(null)
  );
  const [dismissedAlertSig, setDismissedAlertSig] = useState("");

  useEffect(() => {
    let ignore = false;
    const loadSummary = async () => {
      try {
        const data = await getDashboardSummary();
        if (!ignore) {
          setOpSummary(computeOperationalSummary(data));
        }
      } catch {
        // Keep zeroed counts if summary is temporarily unavailable
      }
    };
    loadSummary();

    const handleRefresh = () => {
      loadSummary();
    };
    window.addEventListener("mfg-operations-updated", handleRefresh);
    return () => {
      ignore = true;
      window.removeEventListener("mfg-operations-updated", handleRefresh);
    };
  }, [location.pathname]);

  const visibleAlerts = opSummary.alerts.filter((item) =>
    canAccess(user?.role, item.moduleName)
  );
  const alertSignature = visibleAlerts.map((item) => `${item.id}:${item.count}`).join("|");
  const unreadCount = alertSignature && alertSignature !== dismissedAlertSig ? visibleAlerts.length : 0;

  // Quick Utilities Modals State
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("mfg-theme-mode");
    if (saved === "dark" || saved === "light") return saved;
    return "light";
  });
  const [themeToast, setThemeToast] = useState<string | null>(null);

  // Sync theme mode to documentElement class (.dark) and localStorage
  useEffect(() => {
    if (themeMode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("mfg-theme-mode", themeMode);
  }, [themeMode]);

  // Sync and listen to brand accent color changes
  const [accentColor, setAccentColor] = useState<string>(() => {
    return normalizeAccentColor(localStorage.getItem("mfg-accent-color"));
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accentColor);
    localStorage.setItem("mfg-accent-color", accentColor);
  }, [accentColor]);

  useEffect(() => {
    const handleAccentChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      const newColor = normalizeAccentColor(customEvent.detail || localStorage.getItem("mfg-accent-color"));
      setAccentColor(newColor);
      document.documentElement.setAttribute("data-accent", newColor);
    };
    window.addEventListener("mfg-accent-change", handleAccentChange);
    window.addEventListener("storage", handleAccentChange);
    return () => {
      window.removeEventListener("mfg-accent-change", handleAccentChange);
      window.removeEventListener("storage", handleAccentChange);
    };
  }, []);

  const toggleThemeMode = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    setThemeToast(
      next === "dark"
        ? "Dark Mode active · Industrial graphite theme enabled"
        : "Light Mode active · Clean theme enabled"
    );
    setTimeout(() => setThemeToast(null), 3000);
  };

  // Keyboard shortcut Ctrl+K / Cmd+K for Quick Search
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  // Close notifications popover on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    if (notificationsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [notificationsOpen]);

  const breadcrumb = (() => {
    const tab = new URLSearchParams(location.search).get("tab");
    const pathname = location.pathname;

    if (pathname === "/") return { domain: null, current: "Dashboard" };
    if (pathname === "/procurement") {
      const subLabel =
        tab === "po"
          ? "Purchase Orders"
          : tab === "suppliers"
            ? "Suppliers"
            : "Purchase Requests";
      return {
        domain: { name: "Procurement", path: "/procurement", isLink: Boolean(tab && tab !== "pr") },
        current: subLabel,
      };
    }
    if (pathname === "/inventory" || pathname === "/materials") {
      const stockHome = canAccess(user?.role, "Inventory & Stock") ? "/inventory" : "/materials";
      return {
        domain: {
          name: "Stock",
          path: stockHome,
          isLink: pathname === "/materials" && stockHome !== "/materials",
        },
        current: pathname === "/materials" ? "Material Master" : "Inventory Stock",
      };
    }
    if (pathname === "/production" || pathname === "/quality") {
      const mfgHome = canAccess(user?.role, "Production Orders") ? "/production" : "/quality";
      const subLabel =
        pathname === "/quality" || tab === "quality"
          ? "Quality Control"
          : tab === "orders"
            ? "Work Orders"
            : "Scheduling";
      return {
        domain: {
          name: "Manufacturing",
          path: mfgHome,
          isLink: subLabel !== "Scheduling" && `${pathname}${tab ? `?tab=${tab}` : ""}` !== mfgHome,
        },
        current: subLabel,
      };
    }
    if (pathname === "/staff") return { domain: null, current: "People" };
    if (pathname === "/reports") return { domain: null, current: "Reporting" };
    if (pathname === "/audit") return { domain: null, current: "Audit" };
    if (pathname === "/support") return { domain: null, current: "Support" };
    if (pathname === "/settings") return { domain: null, current: "Settings" };
    return { domain: null, current: "Dashboard" };
  })();

  const navPillClass = (isActive: boolean) =>
    isActive
      ? "brand-bg shadow-xs font-bold"
      : "text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-stone-800/80";

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] dark:bg-[#0F1013] text-slate-800 dark:text-stone-100 transition-colors duration-150">

      {/* ── Floating Dark Capsule Dock ── */}
      <aside
        aria-label="Quick Utility Dock"
        className="brand-dark-surface hidden md:flex fixed left-3.5 top-28 z-40 flex-col items-center py-3 px-1.5 bg-[#18181B] text-stone-300 rounded-full border border-stone-800/90 shadow-2xl shadow-black/40 gap-3 animate-in fade-in duration-200"
      >
        {/* 1. Quick Search */}
        <button
          onClick={() => setSearchModalOpen(true)}
          className="p-2 brand-hover-bg rounded-full transition-colors cursor-pointer text-stone-300"
          title="Search (Ctrl+K)"
          aria-label="Search operations"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* 2. Quick Create (+) */}
        <button
          onClick={() => setQuickCreateOpen(true)}
          className="p-2 brand-icon brand-hover-bg rounded-full transition-colors cursor-pointer"
          title="Quick Action"
          aria-label="Quick Action"
        >
          <Plus className="w-4.5 h-4.5" />
        </button>

        {/* 3. Theme Toggle (Moon / Sun) */}
        <div className="relative group">
          <button
            onClick={toggleThemeMode}
            className="p-2 hover:text-white hover:bg-stone-800 rounded-full transition-colors cursor-pointer text-stone-300 relative"
            title={themeMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle theme mode"
          >
            {themeMode === "dark" ? (
              <Sun className="w-4 h-4 brand-icon transition-transform duration-200 hover:rotate-45" />
            ) : (
              <Moon className="w-4 h-4 text-stone-300 transition-transform duration-200 hover:-rotate-12" />
            )}
          </button>
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-white dark:bg-stone-800 text-slate-900 dark:text-white font-semibold text-xs rounded-xl shadow-lg border border-stone-200/90 dark:border-stone-700 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 flex items-center">
            {themeMode === "dark" ? "Light Mode" : "Dark Mode"}
            <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-white dark:border-r-stone-800" />
          </div>
        </div>

        {/* Divider */}
        <div className="w-5 h-px bg-stone-700/80 my-0.5" />

        {/* 4. Support (Circular button with signature tooltip badge) */}
        <div className="relative group">
          <Link
            to="/support"
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer ${
              location.pathname === "/support"
                ? "brand-bg"
                : "bg-[#27272A] text-white hover:bg-stone-700"
            }`}
            title="Support & SOP Help Center"
            aria-label="Support"
          >
            <LifeBuoy className="w-4 h-4" />
          </Link>
          <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-white dark:bg-stone-800 text-slate-900 dark:text-white font-semibold text-xs rounded-xl shadow-lg border border-stone-200/90 dark:border-stone-700 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 flex items-center">
            Support
            <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-white dark:border-r-stone-800" />
          </div>
        </div>

        {/* 5. Settings (Gear with dedicated /settings route) */}
        {canAccess(user?.role, "System Settings") && (
          <div className="relative group">
            <Link
              to="/settings"
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer ${
                location.pathname === "/settings"
                  ? "brand-bg"
                  : "text-stone-300 hover:text-white hover:bg-stone-800"
              }`}
              title="Settings & System Preferences"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-white dark:bg-stone-800 text-slate-900 dark:text-white font-semibold text-xs rounded-xl shadow-lg border border-stone-200/90 dark:border-stone-700 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 flex items-center">
              Settings
              <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-white dark:border-r-stone-800" />
            </div>
          </div>
        )}
      </aside>

      {/* ── Main Content Area (Full-width canvas) ── */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">

        {/* ── Top Header with Navigation Options ── */}
        <header className="h-16 shrink-0 border-b border-stone-200/80 dark:border-stone-800 bg-[#FAF9F6] dark:bg-[#141519] flex justify-between items-center px-4 sm:px-6 z-20 relative gap-3 sm:gap-6 transition-colors duration-150">
          <div
            className="absolute inset-x-0 top-0 h-[2.5px] brand-bg transition-colors duration-200 pointer-events-none"
            aria-hidden="true"
          />
          
          {/* Left: Brand Platform Logo & Navigation Buttons (Full to the left for spacious room) */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            {/* Brand Platform Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-xl brand-bg flex items-center justify-center shadow-xs transition-colors">
                <Factory className="w-4 h-4" />
              </div>
              <div className="leading-tight hidden sm:block">
                <span className="font-bold text-xs tracking-tight text-slate-900 dark:text-white uppercase block">
                  MfgOps
                </span>
                <span className="text-[10px] text-stone-400 dark:text-stone-500 font-medium tracking-wider uppercase block">
                  Platform
                </span>
              </div>
            </div>

            <div className="h-5 w-px bg-stone-200/80 dark:bg-stone-800 hidden sm:block shrink-0" />

            {/* Top Navigation Bar with Pill Choices - Full Left & Spacious */}
            <div className="flex items-center gap-1 bg-stone-100/90 dark:bg-stone-900/90 p-1 rounded-full border border-stone-200/80 dark:border-stone-800 shadow-2xs overflow-x-auto scrollbar-none">
              {canAccess(user?.role, "Dashboard") && (
                <Link
                  to="/"
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/")}`}
                >
                  Dashboard
                </Link>
              )}
              {canAccess(user?.role, "Procurement & POs") && (
                <Link
                  to="/procurement"
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/procurement")}`}
                >
                  <span>Procurement</span>
                  {opSummary.procurement > 0 && (
                    <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${location.pathname === "/procurement" ? "brand-chip" : "brand-bg"}`}>
                      {opSummary.procurement}
                    </span>
                  )}
                </Link>
              )}
              {(canAccess(user?.role, "Inventory & Stock") || canAccess(user?.role, "Materials Master")) && (
                <Link
                  to={canAccess(user?.role, "Inventory & Stock") ? "/inventory" : "/materials"}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/inventory" || location.pathname === "/materials")}`}
                >
                  <span>Stock</span>
                  {opSummary.stock > 0 && (
                    <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${location.pathname === "/inventory" || location.pathname === "/materials" ? "brand-chip" : "brand-bg"}`}>
                      {opSummary.stock}
                    </span>
                  )}
                </Link>
              )}
              {(canAccess(user?.role, "Production Orders") || canAccess(user?.role, "Quality Control")) && (() => {
                const mfgBadgeCount =
                  (canAccess(user?.role, "Production Orders") ? opSummary.productionActive : 0) +
                  (canAccess(user?.role, "Quality Control") ? opSummary.qualityPending : 0);
                return (
                  <Link
                    to={canAccess(user?.role, "Production Orders") ? "/production" : "/quality"}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/production" || location.pathname === "/quality")}`}
                  >
                    <span>Manufacturing</span>
                    {mfgBadgeCount > 0 && (
                      <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${location.pathname === "/production" || location.pathname === "/quality" ? "brand-chip" : "brand-bg"}`}>
                        {mfgBadgeCount}
                      </span>
                    )}
                  </Link>
                );
              })()}
              {canAccess(user?.role, "Staff & Shifts") && (
                <Link
                  to="/staff"
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/staff")}`}
                >
                  <span>People</span>
                  {staffCount > 0 && (
                    <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.2 ${location.pathname === "/staff" ? "brand-chip" : "bg-stone-500 text-white"}`}>
                      {staffCount}
                    </span>
                  )}
                </Link>
              )}
              {canAccess(user?.role, "Reporting & OEE") && (
                <Link
                  to="/reports"
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/reports")}`}
                >
                  Reporting
                </Link>
              )}
              {canAccess(user?.role, "Audit & Traceability") && (
                <Link
                  to="/audit"
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${navPillClass(location.pathname === "/audit")}`}
                >
                  Audit
                </Link>
              )}
            </div>
          </div>

          {/* Right: Quick Tools, Alerts & User Profile */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Quick Search Button */}
            <button
              onClick={() => setSearchModalOpen(true)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs text-stone-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white transition-colors shadow-2xs cursor-pointer"
              title="Quick Search (Ctrl+K)"
              aria-label="Search operations"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.2 text-[10px] bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded text-stone-500 dark:text-stone-400 font-mono">⌘K</kbd>
            </button>

            {/* Operational Notification Center */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative p-2 text-stone-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-full transition-colors focus:outline-none cursor-pointer"
                aria-label="Operational Notifications"
                aria-expanded={notificationsOpen}
                title="Operational Notifications"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 brand-bg rounded-full ring-2 ring-white dark:ring-[#141519]" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#18181B] border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in duration-150">
                  <div className="p-3.5 border-b border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/80 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-800 dark:text-stone-200">
                        Operational Alerts
                      </span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 brand-soft font-bold text-[10px] rounded-full border">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => setDismissedAlertSig(alertSignature)}
                        className="text-xs brand-text hover:underline font-medium transition-colors cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-stone-100 dark:divide-stone-800 max-h-80 overflow-y-auto">
                    {visibleAlerts.length === 0 ? (
                      <div className="p-6 text-center space-y-1.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" />
                        <p className="text-xs font-semibold text-slate-800 dark:text-stone-200">
                          All caught up
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-stone-400">
                          No active operational alerts right now.
                        </p>
                      </div>
                    ) : (
                      visibleAlerts.map((alert) => {
                        const style = ALERT_BADGE_STYLES[alert.id];
                        const AlertIcon = style.Icon;
                        return (
                          <Link
                            key={alert.id}
                            to={alert.to}
                            onClick={() => setNotificationsOpen(false)}
                            className="p-3 hover:bg-stone-50 dark:hover:bg-stone-900/60 transition-colors flex items-start gap-3 text-left"
                          >
                            <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 border ${style.wrapper}`}>
                              <AlertIcon className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-slate-800 dark:text-stone-200">
                                {alert.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                                {alert.subtitle}
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-stone-400 dark:text-stone-600 self-center shrink-0" />
                          </Link>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Role Badge, Name, Avatar & Sign Out */}
            <div className="flex items-center gap-2 pl-2 border-l border-stone-200/80 dark:border-stone-800">
              <span className="text-xs font-medium bg-stone-100 dark:bg-stone-800 text-slate-700 dark:text-stone-300 px-2.5 py-1 rounded-full border border-stone-200 dark:border-stone-700 hidden sm:inline-block">
                {user?.role} Access
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-stone-200 hidden md:inline truncate max-w-[120px]">
                {user?.name}
              </span>
              <div
                className="w-8 h-8 rounded-full brand-bg font-semibold text-xs flex items-center justify-center shrink-0 border brand-border-soft shadow-2xs transition-colors"
                title={`${user?.name} (${user?.role})`}
              >
                {(user?.name || "OP").split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}
              </div>
              <button
                onClick={logout}
                className="p-1.5 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg text-stone-400 hover:text-slate-800 dark:hover:text-white transition-colors focus:outline-none cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* ── Page Content Canvas (with clearance for floating dock on md screens) ── */}
        <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable] bg-[#FAF9F6] dark:bg-[#0F1013] p-4 md:p-8 md:pl-20 transition-colors duration-150">
          <div className="max-w-[1536px] mx-auto">
            {/* Navigation Breadcrumb (Top-Left, reserves height & right space for desktop telemetry pill) */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-medium min-h-[42px] sm:pr-72 pb-2 sm:pb-0"
            >
              <Link
                to="/"
                className="text-stone-400 dark:text-stone-500 brand-hover-text hover:underline transition-colors cursor-pointer"
                title="Back to Dashboard"
              >
                Operations
              </Link>
              <span className="text-stone-300 dark:text-stone-700 select-none">/</span>

              {breadcrumb.domain && breadcrumb.domain.name !== breadcrumb.current && (
                <>
                  {breadcrumb.domain.isLink ? (
                    <Link
                      to={breadcrumb.domain.path}
                      className="text-stone-500 dark:text-stone-400 brand-hover-text hover:underline font-semibold transition-colors cursor-pointer"
                      title={`Back to ${breadcrumb.domain.name}`}
                    >
                      {breadcrumb.domain.name}
                    </Link>
                  ) : (
                    <span className="text-stone-500 dark:text-stone-400 font-semibold">
                      {breadcrumb.domain.name}
                    </span>
                  )}
                  <span className="text-stone-300 dark:text-stone-700 select-none">/</span>
                </>
              )}

              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                {breadcrumb.current}
              </span>
            </nav>

            {/* Sticky Live Operational Shift Clock & Floor Telemetry Capsule (Follows Scroll) */}
            <div className="sticky top-0 z-20 flex justify-end sm:-mt-[42px] mb-4 pointer-events-none">
              <div className="pointer-events-auto">
                <LiveTelemetryPill className="shadow-sm" />
              </div>
            </div>

            <ErrorBoundary fallbackTitle="Operational Module Error">
              <Routes>
                <Route path="/" element={<ModuleGuard moduleName="Dashboard"><Dashboard /></ModuleGuard>} />
                <Route path="/materials" element={<ModuleGuard moduleName="Materials Master"><Materials /></ModuleGuard>} />
                <Route path="/inventory" element={<ModuleGuard moduleName="Inventory & Stock"><Inventory /></ModuleGuard>} />
                <Route path="/procurement" element={<ModuleGuard moduleName="Procurement & POs"><Procurement /></ModuleGuard>} />
                <Route path="/production" element={<ModuleGuard moduleName="Production Orders"><Production /></ModuleGuard>} />
                <Route path="/orders" element={<Navigate to="/production?tab=orders" replace />} />
                <Route path="/quality" element={<ModuleGuard moduleName="Quality Control"><Quality /></ModuleGuard>} />
                <Route path="/staff" element={<ModuleGuard moduleName="Staff & Shifts"><Staff /></ModuleGuard>} />
                <Route path="/reports" element={<ModuleGuard moduleName="Reporting & OEE"><Reports /></ModuleGuard>} />
                <Route path="/audit" element={<ModuleGuard moduleName="Audit & Traceability"><AuditTrail /></ModuleGuard>} />
                <Route path="/support" element={<Support />} />
                <Route path="/settings" element={<ModuleGuard moduleName="System Settings"><SettingsPage /></ModuleGuard>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </ErrorBoundary>
          </div>
        </div>
      </main>

      {/* ── Utility Modals ── */}
      <ErrorBoundary>
        <SearchModal isOpen={searchModalOpen} onClose={() => setSearchModalOpen(false)} />
        <QuickCreateModal isOpen={quickCreateOpen} onClose={() => setQuickCreateOpen(false)} />
        <SupportModal isOpen={supportModalOpen} onClose={() => setSupportModalOpen(false)} />
        <SettingsModal isOpen={settingsModalOpen} onClose={() => setSettingsModalOpen(false)} />
      </ErrorBoundary>

      {/* ── Theme Mode Indicator Toast ── */}
      {themeToast && (
        <div className="brand-dark-surface fixed top-20 right-8 z-50 bg-[#18181B] text-white text-xs px-4 py-2.5 rounded-full shadow-2xl border border-stone-700/80 flex items-center gap-2.5 animate-in slide-in-from-top-2 duration-200">
          {themeMode === "dark" ? (
            <Sun className="w-3.5 h-3.5 brand-icon shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 brand-icon shrink-0" />
          )}
          <span className="font-medium">{themeToast}</span>
        </div>
      )}
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
