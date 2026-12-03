import React, { useMemo, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { MapPin } from "lucide-react";

const MARKER_CONFIG = {
  severe: { fill: "#ef4444", stroke: "#fecaca", symbol: "!", label: "Severe" },
  high: { fill: "#f97316", stroke: "#fed7aa", symbol: "▲", label: "High" },
  moderate: { fill: "#f59e0b", stroke: "#fef08a", symbol: "◆", label: "Moderate" },
  medium: { fill: "#f59e0b", stroke: "#fef08a", symbol: "◆", label: "Moderate" },
  low: { fill: "#10b981", stroke: "#a7f3d0", symbol: "✓", label: "Safe" },
};

// Lightweight offline-ready GeoJSON outline of India (lon, lat)
const INDIA_GEOJSON = {
  type: "Feature",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [74.5, 36.8], [76.8, 35.6], [78.9, 34.4], [79.2, 32.3], [78.6, 30.8],
        [81.0, 29.8], [84.2, 27.6], [88.2, 27.9], [89.0, 26.8], [91.8, 27.9],
        [95.4, 28.9], [97.3, 27.8], [95.2, 26.3], [94.6, 24.1], [93.2, 22.1],
        [92.3, 23.6], [91.4, 25.1], [89.8, 25.9], [88.9, 24.4], [88.6, 21.8],
        [86.9, 20.6], [85.2, 19.3], [83.3, 17.7], [80.8, 15.8], [80.3, 13.1],
        [79.8, 10.3], [77.5, 8.1],  [76.2, 9.9],  [74.8, 12.9], [73.4, 16.5],
        [72.8, 19.1], [72.6, 21.1], [70.2, 20.8], [68.8, 22.8], [68.2, 23.8],
        [70.9, 24.6], [70.5, 27.1], [72.8, 29.1], [74.4, 31.6], [73.9, 33.8],
        [74.5, 36.8],
      ],
    ],
  },
};

/**
 * Offline-friendly interactive SVG Map of India powered by d3-geo (geoMercator)
 * with color + shape markers, hover tooltips, and click-to-open alert detail modal.
 */
export default function IndiaAlertMap({ regions = [], disasterEvents = [], onSelectHub }) {
  const [hovered, setHovered] = useState(null);
  const [hoveredQuake, setHoveredQuake] = useState(null);

  const recentQuakes = useMemo(
    () =>
      (disasterEvents || []).filter(
        (e) => e.type === "earthquake" && Number(e.magnitude) >= 5 && Number(e.ageHours) <= 48
      ),
    [disasterEvents]
  );

  const { projection, indiaPath } = useMemo(() => {
    const proj = geoMercator().fitExtent(
      [
        [24, 24],
        [396, 436],
      ],
      INDIA_GEOJSON
    );
    const pathGen = geoPath(proj);
    return {
      projection: proj,
      indiaPath: pathGen(INDIA_GEOJSON) || "",
    };
  }, []);

  return (
    <div className="glass-card p-5 sm:p-6">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span>Pan-India Interactive Alert Map (Offline-Ready SVG)</span>
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Hover any marker for live metrics; click to open full alert details.
          </p>
        </div>

        {/* Accessible Shape + Color Legend */}
        <div className="flex items-center gap-3 text-xs text-slate-200 flex-wrap">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block text-[9px] text-center leading-3 font-bold text-white">!</span>
            Severe
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-orange-500 inline-block text-[8px] text-center leading-3 font-bold text-white">▲</span>
            High
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-amber-500 inline-block text-[8px] text-center leading-3 font-bold text-slate-950">◆</span>
            Moderate
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block text-[9px] text-center leading-3 font-bold text-slate-950">✓</span>
            Safe
          </span>
        </div>
      </div>

      <div className="relative flex flex-col lg:flex-row items-center gap-6">
        {/* India SVG Canvas */}
        <div className="relative w-full max-w-[440px] mx-auto bg-slate-950/70 border border-white/10 rounded-2xl p-3">
          <svg viewBox="0 0 420 460" className="w-full h-auto" role="img" aria-label="India weather alerts map">
            {/* Subtle Coordinate Grid */}
            <g stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3">
              <line x1="20" y1="120" x2="400" y2="120" />
              <line x1="20" y1="230" x2="400" y2="230" />
              <line x1="20" y1="340" x2="400" y2="340" />
              <line x1="120" y1="20" x2="120" y2="440" />
              <line x1="220" y1="20" x2="220" y2="440" />
              <line x1="320" y1="20" x2="320" y2="440" />
            </g>

            {/* India Silhouette via d3-geo Mercator projection */}
            <path
              d={indiaPath}
              fill="var(--metric-bg)"
              stroke="rgba(245, 158, 11, 0.35)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* City Markers */}
            {regions.map((hub) => {
              const coords = projection([hub.longitude, hub.latitude]);
              if (!coords) return null;
              const [x, y] = coords;
              const cfg = MARKER_CONFIG[hub.topSeverity] || MARKER_CONFIG.low;
              const isHovered = hovered?.name === hub.name;

              return (
                <g
                  key={hub.name}
                  transform={`translate(${x}, ${y})`}
                  className="cursor-pointer focus:outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${hub.name}, ${hub.state}: ${cfg.label} - ${hub.topAlert?.title}`}
                  onMouseEnter={() => setHovered(hub)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(hub)}
                  onClick={() => onSelectHub && onSelectHub(hub)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") onSelectHub && onSelectHub(hub);
                  }}
                >
                  {hub.topSeverity !== "low" && (
                    <circle r={isHovered ? 16 : 13} fill={cfg.fill} opacity="0.22" />
                  )}
                  <circle
                    r={isHovered ? 10 : 8}
                    fill={cfg.fill}
                    stroke={cfg.stroke}
                    strokeWidth="1.5"
                  />
                  <text
                    textAnchor="middle"
                    dy="3"
                    fontSize="9"
                    fontWeight="bold"
                    fill={hub.topSeverity === "moderate" || hub.topSeverity === "low" ? "#050811" : "#ffffff"}
                  >
                    {cfg.symbol}
                  </text>
                  <text
                    y="-12"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="var(--text)"
                    className="pointer-events-none select-none"
                  >
                    {hub.name}
                  </text>
                </g>
              );
            })}

            {/* Recent M>=5 Earthquakes (last 48h) */}
            {recentQuakes.map((q) => {
              const coords = projection([q.longitude, q.latitude]);
              if (!coords) return null;
              const [qx, qy] = coords;
              const qCfg = MARKER_CONFIG[q.severity] || MARKER_CONFIG.moderate;
              return (
                <g
                  key={q.id}
                  transform={`translate(${qx}, ${qy})`}
                  className="cursor-pointer focus:outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`Earthquake M${q.magnitude} near ${q.place}`}
                  onMouseEnter={() => {
                    setHovered(null);
                    setHoveredQuake(q);
                  }}
                  onFocus={() => {
                    setHovered(null);
                    setHoveredQuake(q);
                  }}
                  onClick={() => {
                    setHovered(null);
                    setHoveredQuake(q);
                  }}
                >
                  <polygon
                    points="0,-8 8,0 0,8 -8,0"
                    fill={qCfg.fill}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Hover / Focus Live Preview Panel */}
        <div className="w-full lg:flex-1 space-y-3">
          {hoveredQuake ? (
            <div className="glass-metric p-4 space-y-2 border border-rose-500/45">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-base font-extrabold text-white">
                  🌋 {hoveredQuake.title}
                </h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-900/70 text-rose-100">
                  {hoveredQuake.severity?.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Magnitude {hoveredQuake.magnitude} · Depth {hoveredQuake.depthKm ?? "N/A"} km ·{" "}
                {new Date(hoveredQuake.time).toLocaleString()}
              </p>
              {hoveredQuake.url && (
                <a
                  href={hoveredQuake.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-sky-400 hover:underline inline-block"
                >
                  USGS Event Details &rarr;
                </a>
              )}
            </div>
          ) : hovered ? (
            <div className="glass-metric p-4 space-y-2 border border-amber-500/35">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-extrabold text-white">
                    📍 {hovered.name}, {hovered.state}
                  </h4>
                  <p className="text-xs text-slate-300">{hovered.region} India</p>
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/10 text-amber-300">
                  {(MARKER_CONFIG[hovered.topSeverity] || MARKER_CONFIG.low).label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                <div className="bg-slate-950/60 rounded-lg p-2">
                  <span className="text-slate-400 block text-[10px]">Temp</span>
                  <strong className="text-white">{hovered.temp ?? "—"}°C</strong>
                </div>
                <div className="bg-slate-950/60 rounded-lg p-2">
                  <span className="text-slate-400 block text-[10px]">Rain</span>
                  <strong className="text-sky-300">{hovered.rainToday ?? 0} mm</strong>
                </div>
                <div className="bg-slate-950/60 rounded-lg p-2">
                  <span className="text-slate-400 block text-[10px]">Wind</span>
                  <strong className="text-amber-300">{hovered.wind ?? "—"} km/h</strong>
                </div>
              </div>
              <p className="text-xs font-bold text-slate-100 pt-1">{hovered.topAlert?.title}</p>
              <p className="text-xs text-slate-300">{hovered.topAlert?.message}</p>
              <button
                type="button"
                onClick={() => onSelectHub && onSelectHub(hovered)}
                className="btn-3d-shimmer text-xs w-full mt-2"
              >
                Open Full Alert Details →
              </button>
            </div>
          ) : (
            <div className="glass-metric p-6 text-center text-slate-300 text-xs space-y-2">
              <p className="text-sm font-bold text-white">Interactive Map Inspector</p>
              <p>Hover or focus any city marker on the India map to preview live temperature, rainfall, wind, and alert status.</p>
              <p className="text-slate-400">Click any marker to open its full detail modal and 48h forecast.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
