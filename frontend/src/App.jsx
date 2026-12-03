import React, { Suspense, lazy, useEffect, useMemo, useRef } from "react";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { useTheme } from "next-themes";
import { LayoutGroup, motion, MotionConfig } from "motion/react";
import {
  Home,
  CalendarDays,
  Wind,
  Bot,
  AlertTriangle,
  Sprout,
  Wheat,
  Globe,
  Database,
} from "lucide-react";
import { WeatherProvider, useWeatherContext } from "./context/WeatherContext.jsx";
import { LANGUAGES } from "./i18n/translations.js";
import { formatRelativeTime } from "./utils/weatherCodes.js";
import ThemeProvider from "./components/ThemeProvider.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import Dashboard from "./pages/Dashboard.jsx";

const Forecast = lazy(() => import("./pages/Forecast.jsx"));
const AirQualityPage = lazy(() => import("./pages/AirQualityPage.jsx"));
const Assistant = lazy(() => import("./pages/Assistant.jsx"));
const OfflineStatusPage = lazy(() => import("./pages/OfflineStatusPage.jsx"));
const AlertsPage = lazy(() => import("./pages/AlertsPage.jsx"));
const HistoryPage = lazy(() => import("./pages/HistoryPage.jsx"));
const MandiPage = lazy(() => import("./pages/MandiPage.jsx"));

function NavItem({ to, label, Icon, badgeCount = 0 }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
          isActive
            ? "text-slate-950 font-extrabold"
            : "text-slate-300 hover:text-amber-300 hover:bg-white/5"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-liquid-pill"
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className="absolute inset-0 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 shadow-[0_3px_0_#b45309,0_8px_16px_-4px_rgba(245,158,11,0.45)]"
              aria-hidden="true"
            />
          )}
          <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="relative z-10">{label}</span>
          {badgeCount > 0 && (
            <span
              aria-label={`${badgeCount} active warnings`}
              className="relative z-10 ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center"
            >
              {badgeCount}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

function MobileBottomNav({ t, alertCount }) {
  const items = [
    { to: "/", label: t("navDashboard"), Icon: Home },
    { to: "/forecast", label: t("navForecast"), Icon: CalendarDays },
    { to: "/air-quality", label: "AQI", Icon: Wind },
    { to: "/assistant", label: "AI", Icon: Bot },
    { to: "/alerts", label: t("navAlerts"), Icon: AlertTriangle, badge: alertCount },
  ];

  return (
    <LayoutGroup id="mobile-nav">
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t liquid-chrome flex items-center justify-around px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        style={{ borderColor: "var(--border)" }}
      >
        {items.map((item) => {
          const ItemIcon = item.Icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl text-[11px] font-bold transition-colors ${
                  isActive ? "text-amber-400" : "text-slate-300"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-amber-500/15 border border-amber-400/30"
                      aria-hidden="true"
                    />
                  )}
                  <ItemIcon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="relative z-10 mt-0.5 truncate max-w-[60px]">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="relative z-10 absolute top-0.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}

function Navbar() {
  const {
    isOffline,
    dataSource,
    lastUpdated,
    language,
    setLanguage,
    t,
    alerts,
    units,
    toggleTempUnit,
    toggleWindUnit,
  } = useWeatherContext();

  const realAlertsCount = useMemo(
    () => (alerts || []).filter((a) => a.severity !== "low" && a.severity !== "green").length,
    [alerts]
  );

  const age = formatRelativeTime(lastUpdated);

  return (
    <header
      className="border-b liquid-chrome sticky top-0 z-50 shadow-lg"
      style={{
        borderColor: "var(--border)",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between flex-wrap gap-2">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <Sprout className="w-6 h-6 text-emerald-400 shrink-0" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <NavLink to="/" className="text-lg sm:text-xl font-black tracking-wide aurora-text">
                WeatherGPT
              </NavLink>
              <span className="hidden lg:inline-block text-[10px] uppercase font-extrabold tracking-widest text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-700/40">
                Offline-First Agro AI
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Nav Links (hidden on <768px where MobileBottomNav takes over) */}
        <LayoutGroup id="desktop-nav">
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1 flex-wrap order-3 lg:order-2">
            <NavItem to="/" label={t("navDashboard")} Icon={Home} />
            <NavItem to="/forecast" label={t("navForecast")} Icon={CalendarDays} />
            <NavItem to="/air-quality" label={t("navAirQuality")} Icon={Wind} />
            <NavItem to="/mandi" label={t("navMandi")} Icon={Wheat} />
            <NavItem to="/assistant" label={t("navAssistant")} Icon={Bot} />
            <NavItem to="/alerts" label={t("navAlerts")} Icon={AlertTriangle} badgeCount={realAlertsCount} />
          </nav>
        </LayoutGroup>

        {/* Status Area: Units + Language + Online/Source Pill + Sun/Moon ThemeToggle at far right */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap order-2 lg:order-3 ml-auto">
          {/* Units Toggle */}
          <div className="flex items-center rounded-xl liquid-pill p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={toggleTempUnit}
              aria-label={`Switch temperature unit (currently °${units.temp})`}
              title="Toggle °C / °F"
              className="min-h-[34px] px-2 rounded-lg hover:bg-amber-500/15 text-amber-300 focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none"
            >
              °{units.temp}
            </button>
            <button
              type="button"
              onClick={toggleWindUnit}
              aria-label={`Switch wind speed unit (currently ${units.wind})`}
              title="Toggle km/h / m/s"
              className="min-h-[34px] px-2 rounded-lg hover:bg-amber-500/15 text-slate-300 focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none"
            >
              {units.wind === "ms" ? "m/s" : "km/h"}
            </button>
          </div>

          {/* Language Selector */}
          <div className="flex items-center gap-1 rounded-xl liquid-pill px-2 py-1 min-h-[36px]">
            <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Select Language"
              className="bg-transparent text-xs font-bold text-amber-300 focus:outline-none cursor-pointer pr-1 max-w-[92px] sm:max-w-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-slate-950 text-slate-100">
                  {lang.nativeName} ({lang.name})
                </option>
              ))}
            </select>
          </div>

          {/* Combined Online/Offline & Source Badge */}
          <NavLink
            to="/offline-status"
            title={`Source: ${
              isOffline || dataSource === "offline-cache" ? "Offline Cache" : "Live Open-Meteo API"
            } · Last refresh: ${age.exact}`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 focus:outline-none ${
              isOffline || dataSource === "offline-cache"
                ? "bg-amber-950/90 text-amber-300 border-amber-500/60"
                : "bg-emerald-950/70 text-emerald-300 border-emerald-600/40"
            }`}
          >
            {isOffline || dataSource === "offline-cache" ? (
              <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isOffline || dataSource === "offline-cache" ? t("offlineBadge") : `${t("onlineMode")} · Open-Meteo`}
            </span>
            <span className="sm:hidden">
              {isOffline || dataSource === "offline-cache" ? "Offline" : "Live"}
            </span>
          </NavLink>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

function AppShell() {
  const { t, alerts, isOffline } = useWeatherContext();
  const { resolvedTheme } = useTheme();
  const prevOffline = useRef(isOffline);

  useEffect(() => {
    if (prevOffline.current === isOffline) return;
    prevOffline.current = isOffline;
    if (isOffline) {
      toast.warning("Switched to Offline Cache", {
        description: "Showing last cached forecast & local Ollama AI.",
      });
    } else {
      toast.success("Back Online", {
        description: "Live Open-Meteo telemetry restored.",
      });
    }
  }, [isOffline]);

  const realAlertsCount = useMemo(
    () => (alerts || []).filter((a) => a.severity !== "low" && a.severity !== "green").length,
    [alerts]
  );

  return (
    <div
      className="min-h-screen overflow-x-hidden flex flex-col pb-20 md:pb-0 selection:bg-amber-500 selection:text-slate-950"
      style={{
        paddingLeft: "env(safe-area-inset-left)",
        paddingRight: "env(safe-area-inset-right)",
      }}
    >
      <Navbar />
      <Toaster
        position="bottom-right"
        richColors
        theme={resolvedTheme === "light" ? "light" : "dark"}
      />

      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 flex-1 w-full">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="glass-card p-8 text-center text-sm" style={{ color: "var(--muted)" }}>
                Loading view…
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/forecast" element={<Forecast />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/air-quality" element={<AirQualityPage />} />
              <Route path="/mandi" element={<MandiPage />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/offline-status" element={<OfflineStatusPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="py-5 text-center text-xs border-t mt-10" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium">
            🌾 WeatherGPT · Offline-First AI Weather & Agro Advisory System
          </p>
          <p className="text-[11px]">
            Open-Meteo Verified API • Ollama llama3.2:1b Local Engine
          </p>
        </div>
      </footer>

      <MobileBottomNav t={t} alertCount={realAlertsCount} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <WeatherProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </WeatherProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
