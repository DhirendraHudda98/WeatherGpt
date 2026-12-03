import React from "react";

/**
 * Lightweight 48-hour SVG mini sparkline showing temperature curve, rain bars, and peak risk marker.
 * Zero external runtime overhead; works 100% offline.
 */
export default function MiniSparkline({ sparkline }) {
  const points = sparkline?.points;
  if (!points || points.length < 2) return null;

  const width = 220;
  const height = 44;
  const padX = 6;
  const padY = 6;

  const temps = points.map((p) => p.temp);
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const tRange = maxT - minT || 1;

  const maxRain = Math.max(...points.map((p) => p.rain), 1);
  const peakIdx = Math.min(Math.max(sparkline.peakIdx ?? 0, 0), points.length - 1);

  const coords = points.map((p, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((p.temp - minT) / tRange) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const peakPt = coords[peakIdx];

  return (
    <div className="mt-2.5 pt-2 border-t border-white/10">
      <div className="flex items-center justify-between text-[10px] text-slate-300 mb-1">
        <span>48h Trend (Temp & Rain)</span>
        <span className="text-amber-300 font-semibold">
          Peak ~{peakPt.t} ({peakPt.temp}°C{peakPt.rain > 0 ? `, ${peakPt.rain}mm` : ""})
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-11 overflow-visible"
        role="img"
        aria-label={`48-hour temperature and rain sparkline peaking at ${peakPt.t}`}
      >
        {/* Rain bars */}
        {coords.map((c, i) => {
          if (!c.rain || c.rain <= 0) return null;
          const barH = Math.max(3, (c.rain / maxRain) * (height - padY * 2));
          return (
            <rect
              key={`r-${i}`}
              x={c.x - 3}
              y={height - padY - barH}
              width="6"
              height={barH}
              rx="1.5"
              fill="rgba(56, 189, 248, 0.45)"
            />
          );
        })}

        {/* Temperature curve */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Peak Risk Marker */}
        <circle cx={peakPt.x} cy={peakPt.y} r="3.5" fill="var(--severe)" stroke="var(--card)" strokeWidth="1" />
      </svg>
    </div>
  );
}
