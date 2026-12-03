import React from "react";

/**
 * Magic UI BentoGrid container
 */
export function BentoGrid({ children, className = "" }) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-4 sm:gap-5 ${className}`}>
      {children}
    </div>
  );
}

/**
 * Magic UI + Glassmorphism + 3D BentoCard
 */
export function BentoCard({
  children,
  className = "",
  glowColor = "amber",
  colSpan = "lg:col-span-6",
}) {
  const glowMap = {
    amber: "from-amber-500/15 via-transparent to-transparent",
    emerald: "from-emerald-500/15 via-transparent to-transparent",
    sky: "from-sky-500/15 via-transparent to-transparent",
    rose: "from-rose-500/15 via-transparent to-transparent",
  };

  return (
    <div className={`bento-tile group ${colSpan} ${className}`}>
      {/* Subtle 3D Top-Corner Spotlight */}
      <div
        className={`pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-gradient-to-br ${
          glowMap[glowColor] || glowMap.amber
        } blur-2xl opacity-70 group-hover:opacity-100 transition-opacity duration-500`}
      />
      <div className="relative z-10 h-full flex flex-col">{children}</div>
    </div>
  );
}

/**
 * shadcn/ui style Glass Badge with optional pulsing dot
 */
export function MagicBadge({ children, variant = "default", pulse = false, className = "" }) {
  const variants = {
    default: "bg-white/5 text-slate-200 border-white/15",
    amber: "bg-amber-500/15 text-amber-300 border-amber-400/35",
    emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
    sky: "bg-sky-500/15 text-sky-300 border-sky-400/35",
    rose: "bg-rose-500/15 text-rose-300 border-rose-400/35",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md shadow-inner ${
        variants[variant] || variants.default
      } ${className}`}
    >
      {pulse && <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping" />}
      {children}
    </span>
  );
}
