import React, { useState, useEffect } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Square,
  Volume2,
} from "lucide-react";
import { useWeatherContext } from "../context/WeatherContext.jsx";

const SEVERITY_STYLES = {
  low: {
    border: "border-emerald-600/40 border-l-4 border-l-emerald-500",
    bg: "bg-emerald-950/30",
    badge: "bg-emerald-900 text-emerald-100 border border-emerald-400/50",
    Icon: CheckCircle2,
    iconColor: "text-emerald-400",
    glow: "shadow-emerald-950/30",
  },
  moderate: {
    border: "border-amber-600/40 border-l-4 border-l-amber-400",
    bg: "bg-amber-950/30",
    badge: "bg-amber-950 text-amber-100 border border-amber-400/60",
    Icon: AlertTriangle,
    iconColor: "text-amber-400",
    glow: "shadow-amber-950/30",
  },
  medium: {
    border: "border-amber-600/40 border-l-4 border-l-amber-400",
    bg: "bg-amber-950/30",
    badge: "bg-amber-950 text-amber-100 border border-amber-400/60",
    Icon: AlertTriangle,
    iconColor: "text-amber-400",
    glow: "shadow-amber-950/30",
  },
  high: {
    border: "border-orange-600/50 border-l-4 border-l-orange-500",
    bg: "bg-orange-950/35",
    badge: "bg-orange-950 text-orange-100 border border-orange-400/60",
    Icon: AlertOctagon,
    iconColor: "text-orange-400",
    glow: "shadow-orange-950/40",
  },
  severe: {
    border: "border-red-600/60 border-l-4 border-l-red-500",
    bg: "bg-red-950/40",
    badge: "bg-red-900 text-red-100 border border-red-400/70",
    Icon: ShieldAlert,
    iconColor: "text-red-400",
    glow: "shadow-red-950/50",
  },
};

export default function AlertCard({ alert }) {
  const { language, t } = useWeatherContext();
  const [speaking, setSpeaking] = useState(false);
  const style = SEVERITY_STYLES[alert.severity] ?? SEVERITY_STYLES.low;
  const SevIcon = style.Icon;

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const toggleSpeak = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const text = `${alert.title}. ${alert.message || ""} ${alert.action || ""}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === "hi" ? "hi-IN" : "en-IN";
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 shadow-lg ${style.border} ${style.bg} ${style.glow} transition-all duration-200 hover:-translate-y-0.5`}
    >
      <div className="flex items-center gap-2.5 mb-2">
        <SevIcon className={`w-5 h-5 shrink-0 ${style.iconColor}`} aria-hidden="true" />
        <span className="font-bold text-white text-sm sm:text-base tracking-tight">{alert.title}</span>
        <span
          className={`ml-auto text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full ${style.badge}`}
        >
          {alert.severity}
        </span>
      </div>
      <p className="text-slate-200 text-xs sm:text-sm leading-relaxed pl-7">{alert.message}</p>
      {alert.action && (
        <div className="mt-2.5 pt-2 border-t border-slate-700/50 pl-7 text-xs text-amber-300/95 flex items-start justify-between gap-2 font-medium">
          <div className="flex items-start gap-1.5">
            <span aria-hidden="true">💡</span>
            <span>{alert.action}</span>
          </div>
          <button
            type="button"
            onClick={toggleSpeak}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 text-[11px] font-semibold shrink-0"
          >
            {speaking ? <Square className="w-3 h-3" aria-hidden="true" /> : <Volume2 className="w-3 h-3" aria-hidden="true" />}
            <span>{speaking ? "Stop" : t("listenBtn")}</span>
          </button>
        </div>
      )}
    </div>
  );
}
