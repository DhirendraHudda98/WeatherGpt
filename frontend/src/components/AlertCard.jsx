import React from "react";

const SEVERITY_STYLES = {
  low: {
    border: "border-emerald-600/40",
    bg: "bg-emerald-950/30",
    badge: "bg-emerald-900/60 text-emerald-300 border border-emerald-500/40",
    icon: "✅",
    glow: "shadow-emerald-950/30",
  },
  moderate: {
    border: "border-amber-600/40",
    bg: "bg-amber-950/30",
    badge: "bg-amber-900/60 text-amber-300 border border-amber-500/40",
    icon: "⚠️",
    glow: "shadow-amber-950/30",
  },
  medium: {
    border: "border-amber-600/40",
    bg: "bg-amber-950/30",
    badge: "bg-amber-900/60 text-amber-300 border border-amber-500/40",
    icon: "⚠️",
    glow: "shadow-amber-950/30",
  },
  high: {
    border: "border-orange-600/50",
    bg: "bg-orange-950/35",
    badge: "bg-orange-900/70 text-orange-200 border border-orange-500/50",
    icon: "🔶",
    glow: "shadow-orange-950/40",
  },
  severe: {
    border: "border-red-600/60",
    bg: "bg-red-950/40",
    badge: "bg-red-900/80 text-red-200 border border-red-500/60 animate-pulse",
    icon: "🚨",
    glow: "shadow-red-950/50",
  },
};

export default function AlertCard({ alert }) {
  const style = SEVERITY_STYLES[alert.severity] ?? SEVERITY_STYLES.low;
  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 shadow-lg ${style.border} ${style.bg} ${style.glow} transition-colors`}
    >
      <div className="flex items-center gap-2.5 mb-2">
        <span className="text-xl" aria-hidden="true">{alert.icon || style.icon}</span>
        <span className="font-bold text-white text-sm sm:text-base tracking-tight">{alert.title}</span>
        <span
          className={`ml-auto text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full ${style.badge}`}
        >
          {alert.severity}
        </span>
      </div>
      <p className="text-slate-200 text-xs sm:text-sm leading-relaxed pl-7">{alert.message}</p>
      {alert.action && (
        <div className="mt-2.5 pt-2 border-t border-slate-700/50 pl-7 text-xs text-amber-300/95 flex items-start gap-1.5 font-medium">
          <span aria-hidden="true">💡</span>
          <span>{alert.action}</span>
        </div>
      )}
      {alert.url && (
        <div className="mt-2 pl-7">
          <a
            href={alert.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            Source details &rarr;
          </a>
        </div>
      )}
    </div>
  );
}
